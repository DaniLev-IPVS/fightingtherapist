import "server-only";
import { cacheLife, cacheTag } from "next/cache";

/**
 * Reads numbers back from PostHog for the dashboard. Sending happens in src/lib/analytics.ts.
 * Needs a personal API key with only the "query:read" scope, and the project's number, both
 * from Zack's own account. PostHog only sees visitors who accepted cookies.
 */
const HOST = (process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com").replace(".i.posthog.com", ".posthog.com").replace(/\/$/, "");
const PROJECT = process.env.POSTHOG_PROJECT_ID;
const API_KEY = process.env.POSTHOG_PERSONAL_API_KEY;

export const posthogStatus = () => ({
  sending: Boolean(process.env.NEXT_PUBLIC_POSTHOG_KEY),
  reading: Boolean(PROJECT && API_KEY),
});

type Row = (string | number | null)[];

async function query(name: string, sql: string): Promise<Row[]> {
  const res = await fetch(`${HOST}/api/projects/${PROJECT}/query/`, {
    method: "POST",
    headers: { Authorization: `Bearer ${API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ name, query: { kind: "HogQLQuery", query: sql } }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`PostHog answered ${res.status} to ${name}`);
  return ((await res.json()) as { results?: Row[] }).results ?? [];
}

const n = (v: unknown) => Number(v) || 0;
const s = (v: unknown) => (v == null ? "" : String(v));

export type SiteNumbers = {
  visitors: number;
  views: number;
  daily: { day: string; visitors: number }[];
  pages: { path: string; visitors: number; views: number }[];
  sources: { name: string; visitors: number }[];
  countries: { name: string; visitors: number }[];
  devices: { name: string; visitors: number }[];
  forms: { form: string; started: number; sent: number }[];
  /** People who reached each slide of the application, by slide id. */
  steps: Record<string, number>;
};

/**
 * Everything on the overview tab. `days` only ever comes from a fixed list.
 * Cached for a few minutes; a failed read throws, so errors aren't cached.
 */
export async function siteNumbers(days: 7 | 30 | 90): Promise<SiteNumbers> {
  "use cache";
  cacheLife("minutes");
  cacheTag("posthog");
  const day = "toDate(toTimeZone(timestamp, 'America/Toronto'))";
  const since = `${day} > toDate(toTimeZone(now(), 'America/Toronto')) - ${days}`;
  const views = `from events where event = '$pageview' and ${since}`;
  const top = (name: string, expr: string, limit: number) =>
    query(name, `select ${expr} as name, uniq(person_id) as visitors ${views} group by name order by visitors desc limit ${limit}`);
  const [totals, daily, pages, sources, countries, devices, forms, steps] = await Promise.all([
    query("admin totals", `select uniq(person_id), count() ${views}`),
    query("admin daily", `select toString(${day}) as d, uniq(person_id) ${views} group by d order by d limit 100`),
    query("admin pages", `select properties.$pathname as p, uniq(person_id) as v, count() ${views} group by p order by v desc limit 10`),
    top("admin sources", "coalesce(nullIf(properties.utm_source, ''), nullIf(properties.$referring_domain, ''), '$direct')", 8),
    top("admin countries", "coalesce(nullIf(properties.$geoip_country_name, ''), 'Unknown')", 6),
    top("admin devices", "coalesce(nullIf(properties.$device_type, ''), 'Unknown')", 4),
    query(
      "admin forms",
      `select properties.form as f, uniqIf(person_id, event = 'form started'), uniqIf(person_id, event = 'form sent')
       from events where event in ('form started', 'form sent') and ${since} group by f`,
    ),
    query(
      "admin steps",
      `select properties.step_id as id, uniq(person_id) from events where event = 'application step reached' and ${since} group by id limit 100`,
    ),
  ]);
  const list = (rows: Row[]) => rows.map((r) => ({ name: s(r[0]), visitors: n(r[1]) }));
  return {
    visitors: n(totals[0]?.[0]),
    views: n(totals[0]?.[1]),
    daily: daily.map((r) => ({ day: s(r[0]), visitors: n(r[1]) })),
    pages: pages.map((r) => ({ path: s(r[0]), visitors: n(r[1]), views: n(r[2]) })),
    sources: list(sources),
    countries: list(countries),
    devices: list(devices),
    forms: forms.map((r) => ({ form: s(r[0]), started: n(r[1]), sent: n(r[2]) })),
    steps: Object.fromEntries(steps.map((r) => [s(r[0]), n(r[1])])),
  };
}

/** Visitors per tagged link, keyed "utm_campaign|utm_content". */
export async function linkVisitors(days: 7 | 30 | 90): Promise<Record<string, number>> {
  "use cache";
  cacheLife("minutes");
  cacheTag("posthog");
  const rows = await query(
    "admin tagged links",
    `select properties.utm_campaign as c, properties.utm_content as k, uniq(person_id) from events
     where event = '$pageview' and toDate(toTimeZone(timestamp, 'America/Toronto')) > toDate(toTimeZone(now(), 'America/Toronto')) - ${days}
       and properties.utm_campaign is not null and properties.utm_content is not null
     group by c, k limit 2000`,
  );
  return Object.fromEntries(rows.map((r) => [`${s(r[0])}|${s(r[1])}`, n(r[2])]));
}
