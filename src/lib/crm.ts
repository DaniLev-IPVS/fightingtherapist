import "server-only";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/dal";
import { leadDetail, sourceFromTouch, type TouchLike } from "@/lib/source";
import type { NewLead } from "@/lib/alerts";
import { checkInteractive } from "@/lib/interactive";
import { programLabel, type LeadInput } from "@/lib/leads";
import { checkAnswers, cleanHandle, isLang, type SavedAnswer } from "@/lib/questionnaire";
import { isStage, stageOf, type BoardLead, type Counter, type Stage } from "@/lib/pipeline";

export { STAGES as STATUSES, isStage as isStatus, stageLabel as statusLabel } from "@/lib/pipeline";
export type Status = Stage;

export type Lead = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  /** Used on earlier forms; `email` and `phone` are from the newest one. */
  other_emails: string[];
  other_phones: string[];
  goal: string;
  message: string | null;
  answers: SavedAnswer[];
  offer: string | null;
  page_type: string;
  status: Status;
  source: string;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  referrer: string | null;
  landing_page: string | null;
  attribution: { first?: Record<string, string>; last?: Record<string, string>; page?: string } | null;
  calls: number;
  follow_ups: number;
  booked_follow_ups: number;
  monthly_cents: number | null;
  deal_cents: number | null;
  photo: string | null;
  photo_thumb: string | null;
  instagram: string | null;
  next_follow_up: string | null;
  last_contact_at: string | null;
  stage_changed_at: string;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type LeadEvent = {
  id: string;
  type: "created" | "note" | "status" | "message_out" | "message_in" | "call" | "follow_up" | "update";
  body: string | null;
  meta: Record<string, string> | null;
  author_name: string | null;
  created_at: string;
};

type Attribution = { first?: TouchLike & Record<string, string>; last?: TouchLike & Record<string, string>; page?: string };

const clip = (v: unknown, n: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : null);

type Known = Pick<Lead, "id" | "name" | "email" | "phone" | "goal" | "message" | "answers" | "offer" | "source" | "attribution" | "other_emails" | "other_phones"> & { last_form: string };

const DAY = 24 * 60 * 60 * 1000;

/**
 * Public: called by /api/leads. The first touch decides the source (how they found Zack).
 * Someone who already has a card (same email or same phone) gets that card updated instead of a second one.
 * The newest email and phone become the main ones and the ones before are kept as secondary.
 * Returns what to alert Zack about, or null when a repeat adds nothing new.
 */
export async function saveLead(input: LeadInput, userAgent: string | null): Promise<NewLead | null> {
  const attribution = (input.attribution && typeof input.attribution === "object" ? input.attribution : null) as Attribution | null;
  const first = attribution?.first ?? attribution?.last ?? null;
  const source = sourceFromTouch(first);
  const { answers } = input.interactive
    ? checkInteractive(input.interactive)
    : input.answers
      ? checkAnswers(input.answers, isLang(input.lang) ? input.lang : "en")
      : { answers: [] };
  const instagram = cleanHandle(answers.find((a) => a.id === "instagram")?.answer) || null;
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const phone = clip(input.phone, 40);
  const message = clip(input.message, 2000);
  const offer = clip(input.offer, 120);
  // Last ten digits, so "+1 (514) 555-0100" and "514-555-0100" are the same phone.
  const digits = (phone ?? "").replace(/\D/g, "").slice(-10);
  const samePhone = digits.length === 10 ? digits : null;
  const isNewPhone = (p: string | null) => (p ?? "").replace(/\D/g, "").slice(-10) !== digits;

  const sql = db();
  const [, added, matches] = await sql.transaction([
    // One form at a time, so two sent at the same moment can't both make a card.
    sql`select pg_advisory_xact_lock(hashtext('save-lead'))`,
    sql`
      with new as (
        insert into leads (name, email, phone, goal, message, answers, instagram, offer, page_type, source,
          utm_source, utm_medium, utm_campaign, utm_content, utm_term, referrer, landing_page, attribution, user_agent)
        select
          ${name}, ${email}, ${phone}, ${input.goal},
          ${message}, ${JSON.stringify(answers)}::jsonb, ${instagram}, ${offer}, ${input.pageType ?? "other"}, ${source},
          ${clip(first?.utm_source, 200)}, ${clip(first?.utm_medium, 200)}, ${clip(first?.utm_campaign, 200)},
          ${clip(first?.utm_content, 200)}, ${clip(first?.utm_term, 200)}, ${clip(first?.referrer, 300)},
          ${clip(first?.landing_page, 300)}, ${attribution ? JSON.stringify(attribution) : null}::jsonb, ${clip(userAgent, 300)}
        where not exists (
          select 1 from leads where lower(email) = ${email} or ${email} = any(other_emails)
            or exists (select 1 from unnest(other_phones || phone) p where right(regexp_replace(p, '\\D', '', 'g'), 10) = ${samePhone}::text)
        )
        returning id, name, email, phone, goal, message, source, created_at
      ), logged as (
        insert into lead_events (lead_id, type, body) select id, 'created', message from new
      )
      select * from new`,
    sql`
      select id, name, email, phone, other_emails, other_phones, goal, message, answers, offer, source, attribution,
        (select coalesce(max(e.created_at), l.created_at) from lead_events e
          where e.lead_id = l.id and (e.type = 'created' or e.meta->>'form' = 'again')) as last_form
      from leads l
      where lower(email) = ${email} or ${email} = any(other_emails)
        or exists (select 1 from unnest(other_phones || phone) p where right(regexp_replace(p, '\\D', '', 'g'), 10) = ${samePhone}::text)
      order by (lower(email) = ${email} or ${email} = any(other_emails)) desc, created_at
      limit 1`,
  ]);
  if (added[0]) return { ...(added[0] as Omit<NewLead, "sourceDetail">), sourceDetail: leadDetail(source, attribution) };

  const known = matches[0] as Known;
  // "Not sure yet" never replaces a program they already picked.
  const goal = input.goal === "other" ? known.goal : input.goal;
  const answered = new Map(answers.map((a) => [a.id, a.answer]));
  const replaced = known.answers.filter((a) => answered.has(a.id) && answered.get(a.id) !== a.answer);
  const newAnswers = replaced.length > 0 || answers.some((a) => !known.answers.some((k) => k.id === a.id));
  const newPhone = phone !== null && isNewPhone(known.phone);
  const newEmail = email !== known.email.toLowerCase();
  const otherPhones = newPhone ? [...(known.phone ? [known.phone] : []), ...known.other_phones.filter(isNewPhone)] : known.other_phones;
  const otherEmails = newEmail ? [known.email.toLowerCase(), ...known.other_emails.filter((e) => e !== email)] : known.other_emails;
  // The name stays as it is on the card. What changed goes on the timeline.
  const notes = [
    message && message !== known.message ? message : null,
    goal !== known.goal ? `Interest: ${programLabel(known.goal)}, now ${programLabel(goal)}` : null,
    newPhone ? `New phone: ${phone}` : null,
    newEmail ? `New email: ${email}` : null,
    name.toLowerCase() !== known.name.trim().toLowerCase() ? `Name given: ${name}` : null,
    newAnswers ? "Answers updated" : null,
    ...replaced.map((a) => `Before, ${a.question}: ${a.answer}`),
  ].filter(Boolean);
  const [, [event]] = await sql.transaction([
    sql`update leads set
          goal = ${goal}, message = coalesce(${message}, message),
          email = ${newEmail ? email : known.email}, phone = ${newPhone ? phone : known.phone},
          other_emails = ${otherEmails}::text[], other_phones = ${otherPhones}::text[],
          instagram = coalesce(instagram, ${instagram}), offer = coalesce(${offer}, offer),
          answers = ${JSON.stringify([...answers, ...known.answers.filter((a) => !answered.has(a.id))])}::jsonb,
          page_type = coalesce(${answers.length ? (input.pageType ?? "other") : null}, page_type),
          updated_at = now()
        where id = ${known.id}`,
    sql`insert into lead_events (lead_id, type, body, meta)
        values (${known.id}, 'update', ${notes.join("\n") || null}, ${JSON.stringify({ form: "again" })})
        returning id, created_at`,
  ]);
  const newOffer = offer !== null && offer !== known.offer;
  if (!notes.length && !newOffer && Date.now() - new Date(known.last_form).getTime() < DAY) return null;
  return {
    id: known.id, name: known.name, email: newEmail ? email : known.email, phone: newPhone ? phone : known.phone, goal, message,
    source: known.source, sourceDetail: leadDetail(known.source, known.attribution),
    created_at: event.created_at, again: event.id,
  };
}

export type LeadFilters = { status?: string; source?: string; q?: string };
export type ListLead = BoardLead & { email: string; utm_campaign: string | null; utm_medium: string | null };

const OPEN = ["new", "no_answer", "follow_up", "booked", "booked_follow_up"];

/** Cards for the board and rows for the list. Leaves out full photos; attribution is boiled down to `source_detail`. */
export async function listLeads(filters: LeadFilters = {}) {
  await requireAdmin();
  const status = isStage(filters.status) ? filters.status : null;
  const source = filters.source?.trim() || null;
  const q = filters.q?.trim() ? `%${filters.q.trim().toLowerCase()}%` : null;
  const rows = await db()`
    select id, name, email, phone, goal, source, status, calls, follow_ups, booked_follow_ups,
      deal_cents, monthly_cents, photo_thumb, to_char(next_follow_up, 'YYYY-MM-DD') as next_follow_up,
      utm_campaign, utm_medium, created_at, stage_changed_at,
      attribution->'first' as first_touch, attribution->'last' as last_touch
    from leads
    where (${status}::text is null or status = ${status})
      and (${source}::text is null or source = ${source})
      and (${q}::text is null or lower(name) like ${q} or lower(email) like ${q} or coalesce(phone, '') like ${q}
        or array_to_string(other_emails || other_phones, ' ') like ${q})
    order by stage_changed_at desc
    limit 1000`;
  return rows.map(({ first_touch, last_touch, ...l }) => ({
    ...l,
    source_detail: leadDetail(l.source, { first: first_touch, last: last_touch }),
  })) as ListLead[];
}

const TORONTO_DAY = `date_trunc('day', now() at time zone 'America/Toronto') at time zone 'America/Toronto'`;
const TORONTO_MONTH = `date_trunc('month', now() at time zone 'America/Toronto') at time zone 'America/Toronto'`;

export async function leadStats() {
  await requireAdmin();
  const sql = db();
  const [byStatus, bySource, totals, funnel] = await Promise.all([
    sql`select status, count(*)::int as n, coalesce(sum(deal_cents), 0)::int as deal from leads group by status`,
    sql`select source, count(*)::int as n from leads where created_at > now() - interval '30 days' group by source order by n desc`,
    sql.query(
      `select
        (select count(*)::int from leads where created_at > now() - interval '7 days') as last7,
        (select count(*)::int from leads where closed_at >= ${TORONTO_MONTH}) as closed_month,
        (select count(*)::int from lead_events where type = 'call' and created_at >= ${TORONTO_DAY}) as calls_today,
        (select count(*)::int from lead_events where type in ('call', 'follow_up') and created_at > now() - interval '7 days') as touches_week,
        (select coalesce(sum(monthly_cents), 0)::int from leads where status = 'closed') as monthly,
        (select coalesce(sum(deal_cents), 0)::int from leads where status = any($1)) as potential,
        (select count(*)::int from leads where status = any($1)
           and next_follow_up <= (now() at time zone 'America/Toronto')::date) as due`,
      [OPEN],
    ),
    // Furthest stage each lead reached in the last 90 days, from its current stage and its history.
    sql`
      with reached as (
        select l.id, l.status as s from leads l where l.created_at > now() - interval '90 days'
        union all
        select e.lead_id, e.meta->>'to' from lead_events e join leads l on l.id = e.lead_id
        where e.type = 'status' and l.created_at > now() - interval '90 days'
      )
      select
        count(distinct id)::int as leads,
        count(distinct id) filter (where s in ('follow_up', 'booked', 'booked_follow_up', 'closed', 'past_client'))::int as talked,
        count(distinct id) filter (where s in ('booked', 'booked_follow_up', 'closed', 'past_client'))::int as booked,
        count(distinct id) filter (where s in ('closed', 'past_client'))::int as closed
      from reached`,
  ]);
  const t = totals[0] ?? {};
  return {
    byStatus: Object.fromEntries(byStatus.map((r) => [r.status, r.n])) as Record<string, number>,
    dealByStatus: Object.fromEntries(byStatus.map((r) => [r.status, r.deal])) as Record<string, number>,
    bySource: bySource as { source: string; n: number }[],
    last7: (t.last7 as number) ?? 0,
    closedThisMonth: (t.closed_month as number) ?? 0,
    callsToday: (t.calls_today as number) ?? 0,
    touchesWeek: (t.touches_week as number) ?? 0,
    monthlyCents: (t.monthly as number) ?? 0,
    potentialCents: (t.potential as number) ?? 0,
    followUpsDue: (t.due as number) ?? 0,
    funnel: (funnel[0] ?? { leads: 0, talked: 0, booked: 0, closed: 0 }) as { leads: number; talked: number; booked: number; closed: number },
  };
}

export async function getLead(id: string) {
  await requireAdmin();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const sql = db();
  const [lead] = await sql`select *, to_char(next_follow_up, 'YYYY-MM-DD') as next_follow_up from leads where id = ${id}`;
  if (!lead) return null;
  const events = await sql`
    select e.id, e.type, e.body, e.meta, e.created_at, u.name as author_name
    from lead_events e left join admin_users u on u.id = e.author_id
    where e.lead_id = ${id} order by e.created_at desc`;
  return { lead: lead as Lead, events: events as LeadEvent[] };
}

/** Moves a lead to a stage. Moving into "No answer" counts as one more call that wasn't picked up. */
export async function setLeadStatus(id: string, status: Stage) {
  const user = await requireAdmin();
  const sql = db();
  const [prev] = await sql`select status from leads where id = ${id}`;
  if (!prev || prev.status === status) return;
  const missedCall = status === "no_answer";
  await sql.transaction([
    sql`update leads set status = ${status}, stage_changed_at = now(), updated_at = now(),
          closed_at = case when ${status}::text = 'closed' then coalesce(closed_at, now()) else closed_at end,
          calls = calls + ${missedCall ? 1 : 0},
          last_contact_at = case when ${missedCall}::boolean then now() else last_contact_at end
        where id = ${id}`,
    sql`insert into lead_events (lead_id, type, meta, author_id)
        values (${id}, 'status', ${JSON.stringify({ from: prev.status, to: status })}, ${user.id})`,
    ...(missedCall
      ? [sql`insert into lead_events (lead_id, type, meta, author_id) values (${id}, 'call', ${JSON.stringify({ outcome: "no_answer" })}, ${user.id})`]
      : []),
  ]);
}

const COUNTER_EVENT: Record<Counter, { type: "call" | "follow_up"; phase?: string }> = {
  calls: { type: "call" },
  follow_ups: { type: "follow_up", phase: "before_call" },
  booked_follow_ups: { type: "follow_up", phase: "after_call" },
};

/** +1 (logged on the timeline) or -1 (a correction, not logged) on a counter. */
export async function bumpCounter(id: string, counter: Counter, delta: 1 | -1, outcome?: string) {
  const user = await requireAdmin();
  const sql = db();
  // Column names can't be parameters; `counter` is checked against the three allowed names.
  const col = ({ calls: "calls", follow_ups: "follow_ups", booked_follow_ups: "booked_follow_ups" } as const)[counter];
  const update = sql.query(
    `update leads set ${col} = greatest(0, ${col} + $2), updated_at = now(),
       last_contact_at = case when $2 > 0 then now() else last_contact_at end
     where id = $1`,
    [id, delta],
  );
  if (delta < 0) return void (await update);
  const ev = COUNTER_EVENT[counter];
  await sql.transaction([
    update,
    sql`insert into lead_events (lead_id, type, meta, author_id)
        values (${id}, ${ev.type}, ${JSON.stringify({ ...(ev.phase ? { phase: ev.phase } : {}), ...(outcome ? { outcome } : {}) })}, ${user.id})`,
  ]);
}

export type LeadDetails = {
  name: string;
  email: string;
  phone: string | null;
  instagram: string | null;
  goal: string;
  monthly_cents: number | null;
  deal_cents: number | null;
  next_follow_up: string | null;
};

export async function updateLeadDetails(id: string, d: LeadDetails) {
  const user = await requireAdmin();
  const sql = db();
  await sql.transaction([
    sql`update leads set name = ${d.name}, email = ${d.email}, phone = ${d.phone},
          other_emails = array_remove(other_emails, lower(${d.email})), other_phones = array_remove(other_phones, ${d.phone}), instagram = ${d.instagram},
          goal = ${d.goal}, monthly_cents = ${d.monthly_cents}, deal_cents = ${d.deal_cents},
          next_follow_up = ${d.next_follow_up}::date, updated_at = now()
        where id = ${id}`,
    sql`insert into lead_events (lead_id, type, body, author_id) values (${id}, 'update', 'Details updated', ${user.id})`,
  ]);
}

export async function setLeadPhoto(id: string, photo: string | null, thumb: string | null) {
  await requireAdmin();
  await db()`update leads set photo = ${photo}, photo_thumb = ${thumb}, updated_at = now() where id = ${id}`;
}

export async function addLeadNote(id: string, body: string) {
  const user = await requireAdmin();
  const text = body.trim().slice(0, 5000);
  if (!text) return;
  const sql = db();
  await sql.transaction([
    sql`insert into lead_events (lead_id, type, body, author_id) values (${id}, 'note', ${text}, ${user.id})`,
    sql`update leads set updated_at = now() where id = ${id}`,
  ]);
}

export async function deleteLead(id: string) {
  await requireAdmin();
  await db()`delete from leads where id = ${id}`;
}

export { stageOf };
