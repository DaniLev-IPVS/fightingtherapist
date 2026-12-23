import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { DayBars } from "@/components/admin/day-bars";
import { TrackingNav } from "@/components/admin/tracking-nav";
import { GymPage, PageHeader } from "@/components/admin/ui";
import { cn } from "@/components/ui";
import { steps as applicationSteps } from "@/content/questionnaire";
import { posthogStatus, siteNumbers, type SiteNumbers } from "@/lib/posthog";
import { listProducts } from "@/lib/products";
import { sourceLabel } from "@/lib/source";
import { leadNumbers } from "@/lib/tracking";
import { rangeFrom } from "@/lib/utm";

export const metadata = { title: "Tracking & analytics" };

const panel = "flex min-w-0 flex-col gap-4 rounded-[16px] border border-white/10 bg-ink/60 p-5 backdrop-blur-md";
const num = (v: number) => new Intl.NumberFormat("en-CA").format(v);
const pct = (part: number, of: number) => (of > 0 ? `${Math.round((part / of) * 1000) / 10}%` : "—");

export default async function TrackingPage({ searchParams }: PageProps<"/admin/tracking">) {
  const days = rangeFrom((await searchParams).range);
  const [leads, products] = await Promise.all([leadNumbers(days), listProducts()]);
  const titles = new Map(products.map((p) => [p.slug, p.title]));
  const change = leads.leads - leads.before;

  return (
    <GymPage>
      <PageHeader dark title="Tracking & analytics" intro="Who visits, where they come from, and who gets in touch." />
      <TrackingNav active="/admin/tracking" days={days} />

      <section aria-label="Leads" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Leads" value={num(leads.leads)} sub={change === 0 ? `Same as the ${days} days before` : `${num(Math.abs(change))} ${change > 0 ? "more" : "fewer"} than the ${days} days before`} />
        <Tile label="Became clients" value={num(leads.clients)} sub={leads.leads ? `${pct(leads.clients, leads.leads)} of these leads` : "Of these leads"} />
        <Tile label="Visits from your links" value={num(leads.linkVisits)} sub="Counted by the site" href={`/admin/tracking/links?range=${days}`} />
        <Tile label="Leads per day" value={(Math.round((leads.leads / days) * 10) / 10).toString()} sub={`Average over ${days} days`} />
      </section>

      <Suspense key={days} fallback={<div className={cn(panel, "min-h-[280px] text-mist")}>Loading visit numbers from PostHog…</div>}>
        <Visits days={days} leads={leads.leads} />
      </Suspense>

      <section className={panel}>
        <Title>Leads per day</Title>
        <DayBars title="Leads per day" data={leads.daily.map((d) => ({ day: d.day, value: d.leads }))} one="lead" many="leads" />
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className={panel}>
          <Title>Where leads came from</Title>
          <Bars rows={leads.bySource.map((s) => ({ label: sourceLabel(s.name), value: s.leads }))} empty="No leads in this range." />
        </section>
        <section className={panel}>
          <Title>Which pages brought leads</Title>
          <Bars
            rows={leads.byPage.map((p) => ({
              label: p.page_type === "interactive" ? `Interactive landing page, ${titles.get(p.offer ?? "") ?? p.offer}` : p.offer ? `${titles.get(p.offer) ?? p.offer}, ${p.page_type} page, ${p.advanced ? "advanced" : "basic"} form` : `${p.page_type[0].toUpperCase()}${p.page_type.slice(1)} page`,
              value: p.leads,
            }))}
            empty="No leads in this range."
          />
        </section>
      </div>
    </GymPage>
  );
}

/** Everything that comes from PostHog. The rest of the page works without it. */
async function Visits({ days, leads }: { days: 7 | 30 | 90; leads: number }) {
  const status = posthogStatus();
  if (!status.sending || !status.reading) return <Connect {...status} />;
  let data: SiteNumbers;
  try {
    data = await siteNumbers(days);
  } catch (error) {
    console.error("[tracking] PostHog read failed", error);
    return (
      <section className={panel}>
        <Title>Visits</Title>
        <p className="text-[15px] text-mist">PostHog didn&apos;t answer. Refresh in a minute. If it keeps happening, check that its personal API key and project number are right in Vercel.</p>
      </section>
    );
  }

  const form = (name: string) => data.forms.find((f) => f.form === name) ?? { started: 0, sent: 0 };
  const basic = form("basic");
  const application = form("application");
  const interactive = form("interactive");
  const byDay = new Map(data.daily.map((d) => [d.day, d.visitors]));
  const reached = slides(data.steps);

  return (
    <>
      <section aria-label="Visits" className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Tile label="Visitors" value={num(data.visitors)} sub="Who accepted cookies" />
        <Tile label="Pages viewed" value={num(data.views)} sub={data.visitors ? `${Math.round((data.views / data.visitors) * 10) / 10} per visitor` : undefined} />
        <Tile label="Basic form finished" value={pct(basic.sent, basic.started)} sub={`${num(basic.sent)} of ${num(basic.started)} who started`} />
        <Tile label="Application finished" value={pct(application.sent, application.started)} sub={`${num(application.sent)} of ${num(application.started)} who started`} />
        <Tile label="Interactive page finished" value={pct(interactive.sent, interactive.started)} sub={`${num(interactive.sent)} of ${num(interactive.started)} who started`} />
      </section>

      <section className={panel}>
        <Title>Visitors per day</Title>
        <DayBars title="Visitors per day" data={lastDays(days).map((day) => ({ day, value: byDay.get(day) ?? 0 }))} one="visitor" many="visitors" />
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className={panel}>
          <Title>Most visited pages</Title>
          <Bars rows={data.pages.map((p) => ({ label: p.path, value: p.visitors }))} empty="No visits recorded yet." />
        </section>
        <section className={panel}>
          <Title>Where visitors came from</Title>
          <Bars rows={data.sources.map((s) => ({ label: s.name === "$direct" ? "Direct, or unknown" : s.name, value: s.visitors }))} empty="No visits recorded yet." />
        </section>
        <section className={panel}>
          <Title>How far people get in the application</Title>
          <Bars rows={reached} empty="Nobody has opened the application in this range." />
        </section>
        <section className={panel}>
          <Title>Countries</Title>
          <Bars rows={data.countries.map((c) => ({ label: c.name, value: c.visitors }))} empty="No visits recorded yet." />
          <Title>Devices</Title>
          <Bars rows={data.devices.map((d) => ({ label: d.name, value: d.visitors }))} empty="No visits recorded yet." />
        </section>
      </div>
      <p className="max-w-[80ch] text-[14px] text-steel-light">
        Visit numbers come from PostHog, update every few minutes and leave out people who declined cookies. Leads come from the site&apos;s own records and include everyone{leads ? "" : ", once there are some"}.
      </p>
    </>
  );
}

/** Application slides in order. Slides that depend on the chosen program are reported together. */
function slides(people: Record<string, number>) {
  const rows: { label: string; value: number }[] = [];
  for (const s of applicationSteps) {
    if (s.program === undefined) rows.push({ label: s.id === "about" ? "About you" : s.id === "finish" ? "Last slide" : s.questions[0].label.en, value: people[s.id] ?? 0 });
    else if (!rows.some((r) => r.label === PROGRAM_SLIDES)) rows.push({ label: PROGRAM_SLIDES, value: people["program questions"] ?? 0 });
  }
  return rows.some((r) => r.value) ? rows : [];
}
const PROGRAM_SLIDES = "Questions about their program";

/** The last n days in Toronto, oldest first, as YYYY-MM-DD. */
function lastDays(n: number) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const end = Date.parse(`${today}T12:00:00Z`);
  return Array.from({ length: n }, (_, i) => new Date(end - (n - 1 - i) * 86_400_000).toISOString().slice(0, 10));
}

function Connect({ sending, reading }: { sending: boolean; reading: boolean }) {
  return (
    <section className={panel}>
      <Title>Visits will show here once PostHog is connected</Title>
      <p className="max-w-[70ch] text-[15px] text-mist">
        Leads and tagged links already work without it. To see visitors, pages and how far people get in the forms, add these to the project&apos;s environment variables in Vercel, from Zack&apos;s PostHog account, then redeploy:
      </p>
      <ul className="flex flex-col gap-2 text-[15px] text-mist">
        <Step done={sending} name="NEXT_PUBLIC_POSTHOG_KEY">The project API key, which starts with phc_</Step>
        <Step done={reading} name="POSTHOG_PROJECT_ID">The project&apos;s number, in its settings</Step>
        <Step done={reading} name="POSTHOG_PERSONAL_API_KEY">A personal API key that can only read queries (query:read)</Step>
      </ul>
    </section>
  );
}

function Step({ done, name, children }: { done: boolean; name: string; children: ReactNode }) {
  return (
    <li className="flex flex-wrap items-baseline gap-x-3">
      <span className={cn("w-[62px] text-[13px] font-semibold", done ? "text-emerald-300" : "text-amber-200")}>{done ? "Added" : "Missing"}</span>
      <code className="break-all font-mono text-[13px] text-white">{name}</code>
      <span className="text-[14px]">{children}</span>
    </li>
  );
}

function Title({ children }: { children: ReactNode }) {
  return <h2 className="text-[18px] font-bold text-white">{children}</h2>;
}

function Bars({ rows, empty }: { rows: { label: string; value: number }[]; empty: string }) {
  if (!rows.length) return <p className="text-[15px] text-mist">{empty}</p>;
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r) => (
        <li key={r.label} className="flex flex-col gap-1">
          <div className="flex justify-between gap-4 text-[14px] text-mist">
            <span className="min-w-0 break-words">{r.label}</span>
            <span className="font-mono text-white">{num(r.value)}</span>
          </div>
          <div className="h-2">
            <div className="h-2 rounded-r-[4px] bg-blue" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Tile({ label, value, sub, href }: { label: string; value: string; sub?: string; href?: string }) {
  const body = (
    <>
      <span className="text-[14px] font-semibold text-steel">{label}</span>
      <span className="display text-[32px] leading-none text-charcoal">{value}</span>
      {sub && <span className="text-[13px] text-steel">{sub}</span>}
    </>
  );
  const cls = cn("flex flex-col gap-2 rounded-[14px] bg-paper p-4", href && "hover:ring-2 hover:ring-blue");
  return href ? <Link href={href} className={cls}>{body}</Link> : <div className={cls}>{body}</div>;
}
