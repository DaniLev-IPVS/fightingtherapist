import "server-only";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/dal";
import { pageInfo, slugify, taggedUrl, type Category } from "@/lib/utm";

const TODAY = "(now() at time zone 'America/Toronto')::date";
/** Leads came in on or after the first day of the range (Toronto time). */
const LEAD_SINCE = `(l.created_at at time zone 'America/Toronto')::date > ${TODAY} - $1::int`;

/**
 * The tagged link each lead is credited to: the one that first brought them, or the one
 * from their last visit when they first came some other way.
 */
const LEAD_LINK = `
  select l.id, l.status, l.monthly_cents, l.created_at, coalesce(
    (select k.id from utm_links k join traffic_categories c on c.id = k.category_id
      where c.slug = l.utm_campaign and k.content = l.utm_content),
    (select k.id from utm_links k join traffic_categories c on c.id = k.category_id
      where c.slug = l.attribution->'last'->>'utm_campaign' and k.content = l.attribution->'last'->>'utm_content')
  ) as link_id
  from leads l`;

export async function listCategories(): Promise<Category[]> {
  await requireAdmin();
  return (await db()`select id, name, slug, source, medium, archived_at from traffic_categories order by name`) as Category[];
}

export type TrackedLink = {
  id: string;
  category_id: string;
  path: string;
  note: string | null;
  content: string;
  created_at: string;
  archived_at: string | null;
  visits: number;
  leads: number;
  clients: number;
  monthly_cents: number;
};

/** Every tagged link with its numbers for the range. */
export async function listLinks(days: number): Promise<TrackedLink[]> {
  await requireAdmin();
  return (await db().query(
    `with credited as (${LEAD_LINK} where ${LEAD_SINCE})
     select k.id, k.category_id, k.path, k.note, k.content, k.created_at, k.archived_at,
       coalesce((select sum(v.visits) from utm_link_visits v where v.link_id = k.id and v.day > ${TODAY} - $1::int), 0)::int as visits,
       count(x.id)::int as leads,
       count(x.id) filter (where x.status in ('closed', 'past_client'))::int as clients,
       coalesce(sum(x.monthly_cents) filter (where x.status = 'closed'), 0)::int as monthly_cents
     from utm_links k left join credited x on x.link_id = k.id
     group by k.id order by leads desc, visits desc, k.created_at desc`,
    [days],
  )) as TrackedLink[];
}

/** The lead side of the overview. These come from the site's own database, so they count everyone. */
export async function leadNumbers(days: number) {
  await requireAdmin();
  const sql = db();
  const [daily, totals, bySource, byPage, visits] = await Promise.all([
    sql.query(
      `select to_char(d, 'YYYY-MM-DD') as day, count(l.id)::int as leads
       from generate_series(${TODAY} - ($1::int - 1), ${TODAY}, interval '1 day') d
       left join leads l on (l.created_at at time zone 'America/Toronto')::date = d::date
       group by d order by d`,
      [days],
    ),
    sql.query(
      `select count(*)::int as leads, count(*) filter (where l.status in ('closed', 'past_client'))::int as clients,
         (select count(*)::int from leads p where (p.created_at at time zone 'America/Toronto')::date > ${TODAY} - 2 * $1::int
            and (p.created_at at time zone 'America/Toronto')::date <= ${TODAY} - $1::int) as before
       from leads l where ${LEAD_SINCE}`,
      [days],
    ),
    sql.query(`select l.source as name, count(*)::int as leads from leads l where ${LEAD_SINCE} group by 1 order by 2 desc`, [days]),
    sql.query(
      `select l.offer, l.page_type, jsonb_array_length(l.answers) > 0 as advanced, count(*)::int as leads,
         count(*) filter (where l.status in ('closed', 'past_client'))::int as clients
       from leads l where ${LEAD_SINCE} group by 1, 2, 3 order by 4 desc limit 12`,
      [days],
    ),
    sql.query(`select coalesce(sum(visits), 0)::int as n from utm_link_visits where day > ${TODAY} - $1::int`, [days]),
  ]);
  return {
    daily: daily as { day: string; leads: number }[],
    leads: (totals[0]?.leads as number) ?? 0,
    clients: (totals[0]?.clients as number) ?? 0,
    before: (totals[0]?.before as number) ?? 0,
    bySource: bySource as { name: string; leads: number }[],
    byPage: byPage as { offer: string | null; page_type: string; advanced: boolean; leads: number; clients: number }[],
    linkVisits: (visits[0]?.n as number) ?? 0,
  };
}

/* ── Changes ── */

export async function createCategory(name: string, source: string, medium: string): Promise<Category> {
  await requireAdmin();
  const base = slugify(name);
  // Two names can shorten to the same tag ("Podcast!" and "Podcast"), so number the second one.
  for (let i = 1; i < 50; i++) {
    const slug = i === 1 ? base : `${base}-${i}`;
    const [row] = await db()`
      insert into traffic_categories (name, slug, source, medium)
      values (${name}, ${slug}, ${source === "other" ? slug : source}, ${medium})
      on conflict (slug) do nothing returning id, name, slug, source, medium, archived_at`;
    if (row) return row as Category;
  }
  throw new Error("Couldn't find a free tag for this category.");
}

export async function categoryNameTaken(name: string, exceptId?: string) {
  const rows = await db()`select 1 from traffic_categories where lower(name) = lower(${name}) and (${exceptId ?? null}::uuid is null or id <> ${exceptId ?? null}::uuid)`;
  return rows.length > 0;
}

/** Only the name changes. The tags stay, so links already out there keep counting. */
export async function renameCategory(id: string, name: string) {
  await requireAdmin();
  await db()`update traffic_categories set name = ${name} where id = ${id}`;
}

export async function setCategoryArchived(id: string, archived: boolean) {
  await requireAdmin();
  await db()`update traffic_categories set archived_at = case when ${archived} then now() end where id = ${id}`;
}

export async function setLinkArchived(id: string, archived: boolean) {
  await requireAdmin();
  await db()`update utm_links set archived_at = case when ${archived} then now() end where id = ${id}`;
}

/** Finds or makes the link for a page and a category, and returns it ready to share. */
export async function ensureLink(categoryId: string, path: string, note: string | null): Promise<string | null> {
  const user = await requireAdmin();
  const info = pageInfo(path);
  const sql = db();
  const [c] = (await sql`select id, name, slug, source, medium, archived_at from traffic_categories where id = ${categoryId} and archived_at is null`) as Category[];
  if (!info || !c) return null;
  const tag = note ? slugify(note) : "";
  const content = tag ? `${info.content}-${tag}` : info.content;
  await sql`
    insert into utm_links (category_id, path, note, content, created_by)
    values (${c.id}, ${path}, ${note}, ${content}, ${user.id})
    on conflict (category_id, content) do update set archived_at = null`;
  return taggedUrl(path, c, content);
}

/** Public: one more visit through a tagged link. Unknown tags are ignored. */
export async function countVisit(campaign: string, content: string) {
  await db().query(
    `insert into utm_link_visits (link_id, day, visits)
     select k.id, ${TODAY}, 1 from utm_links k join traffic_categories c on c.id = k.category_id
     where c.slug = $1 and k.content = $2
     on conflict (link_id, day) do update set visits = utm_link_visits.visits + 1`,
    [campaign, content],
  );
}
