import Link from "next/link";
import type { ReactNode } from "react";
import { archiveTracking } from "@/app/admin/actions";
import { CategoryName, LinkMaker, NewCategory, type PageGroup } from "@/components/admin/tracked-links";
import { CopyLink } from "@/components/admin/copy-link";
import { TrackingNav } from "@/components/admin/tracking-nav";
import { Card, GymPage, PageHeader, formatDate } from "@/components/admin/ui";
import { cn } from "@/components/ui";
import { formatMoney } from "@/lib/pipeline";
import { linkVisitors, posthogStatus } from "@/lib/posthog";
import { hasAdvancedForm, landingApplyPath, landingPath, listProducts, salesApplyPath, salesPath } from "@/lib/products";
import { listCategories, listLinks, type TrackedLink } from "@/lib/tracking";
import { INTERACTIVE_PATH } from "@/lib/interactive";
import { mainPages, pageInfo, rangeFrom, taggedUrl, type Category } from "@/lib/utm";

export const metadata = { title: "UTM links" };

const num = (v: number) => new Intl.NumberFormat("en-CA").format(v);
const rate = (part: number, of: number) => (of > 0 ? `${Math.round((part / of) * 100)}%` : "—");

export default async function UtmLinksPage({ searchParams }: PageProps<"/admin/tracking/links">) {
  const sp = await searchParams;
  const days = rangeFrom(sp.range);
  const showArchived = sp.archived === "1";
  const status = posthogStatus();
  const [categories, links, products, visitors] = await Promise.all([
    listCategories(),
    listLinks(days),
    listProducts(),
    status.reading
      ? linkVisitors(days).catch((e) => {
          console.error("[tracking] PostHog read failed", e);
          return null;
        })
      : null,
  ]);

  const titles = new Map(products.map((p) => [p.slug, { title: p.title, on: p.status === "published" }]));
  const live = categories.filter((c) => !c.archived_at);
  const archivedLinks = links.filter((l) => l.archived_at);
  const archivedCategories = categories.filter((c) => c.archived_at);
  // Categories that bring something in come first, then those with links, then the empty ones.
  const weight = new Map(categories.map((c) => [c.id, [0, 0, 0]]));
  for (const l of links) {
    const w = weight.get(l.category_id);
    if (w) [l.leads, l.visits, 1].forEach((v, i) => (w[i] += v));
  }
  const shown = (showArchived ? categories : live).toSorted((a, b) => {
    const [x, y] = [weight.get(a.id)!, weight.get(b.id)!];
    return y[0] - x[0] || y[1] - x[1] || y[2] - x[2] || a.name.localeCompare(b.name);
  });
  const picked = shown.find((c) => c.slug === sp.category);
  const groups: PageGroup[] = [
    { label: "All programs", pages: [{ path: INTERACTIVE_PATH, label: pageInfo(INTERACTIVE_PATH)!.page }] },
    ...products
      .filter((p) => p.status === "published")
      .map((p) => ({
        label: p.title,
        pages: [landingPath(p.slug), salesPath(p.slug), ...(hasAdvancedForm(p) ? [landingApplyPath(p.slug), salesApplyPath(p.slug)] : [])].map((path) => ({ path, label: pageInfo(path)!.page })),
      })),
    { label: "Main site", pages: mainPages },
  ];
  const pill = (on: boolean) => cn("rounded-full border px-3.5 py-2 text-[14px] transition-colors", on ? "border-white bg-white/10 font-semibold text-white" : "border-white/15 text-mist hover:border-white/40 hover:text-white");
  const to = (extra: Record<string, string | undefined>) => {
    const q = new URLSearchParams({ range: String(days) });
    for (const [k, v] of Object.entries({ archived: showArchived ? "1" : undefined, ...extra })) if (v) q.set(k, v);
    return `/admin/tracking/links?${q}`;
  };

  return (
    <GymPage>
      <PageHeader dark title="Tracking & analytics" intro="Every link you've made, where it's shared, and what it brings in." />
      <TrackingNav active="/admin/tracking/links" days={days} query={{ category: picked?.slug, archived: showArchived ? "1" : undefined }} />

      <Card className="flex flex-col gap-4 rounded-[14px]">
        <h2 className="text-[18px] font-bold text-charcoal">Make a link</h2>
        <LinkMaker groups={groups} categories={live} />
      </Card>

      <div className="flex flex-col gap-3">
        <nav aria-label="Categories" className="flex flex-wrap gap-2">
          <Link href={to({ category: undefined })} aria-current={!picked ? "true" : undefined} className={pill(!picked)}>All categories</Link>
          {shown.map((c) => (
            <Link key={c.id} href={to({ category: c.slug })} aria-current={picked?.id === c.id ? "true" : undefined} className={pill(picked?.id === c.id)}>{c.name}</Link>
          ))}
        </nav>
        <NewCategory />
      </div>

      {(picked ? [picked] : shown).map((c) => (
        <CategoryCard
          key={c.id}
          category={c}
          links={links.filter((l) => l.category_id === c.id && (showArchived || !l.archived_at))}
          titles={titles}
          visitors={visitors}
        />
      ))}

      <div className="flex flex-col gap-2 text-[14px] text-steel-light">
        {(archivedLinks.length > 0 || archivedCategories.length > 0) && (
          <Link href={showArchived ? to({ archived: undefined }) : to({ archived: "1" })} className="self-start text-blue-pale hover:underline">
            {showArchived ? "Hide archived" : `Show archived (${archivedLinks.length + archivedCategories.length})`}
          </Link>
        )}
        <p className="max-w-[80ch]">
          Visits are counted by the site itself, once per browser tab. A lead counts for the link that first brought them, or their last one if they first found the site another way.
          {status.reading ? " Visitors come from PostHog and only include people who accepted cookies, so they're usually lower than visits." : ""}
        </p>
        {status.reading && !visitors && <p className="text-amber-200">PostHog didn&apos;t answer, so its visitor numbers are missing for now.</p>}
      </div>
    </GymPage>
  );
}

function CategoryCard({ category: c, links, titles, visitors }: { category: Category; links: TrackedLink[]; titles: Map<string, { title: string; on: boolean }>; visitors: Record<string, number> | null }) {
  const sum = (k: "visits" | "leads" | "clients" | "monthly_cents") => links.reduce((t, l) => t + l[k], 0);
  const seen = (l: TrackedLink) => visitors?.[`${c.slug}|${l.content}`] ?? 0;
  return (
    <Card className={cn("flex flex-col gap-4 rounded-[14px]", c.archived_at && "opacity-75")}>
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
        <div className="flex flex-col gap-1.5">
          <CategoryName category={c} />
          <p className="font-mono text-[12px] text-steel">{c.source} / {c.medium} / {c.slug}</p>
        </div>
        <dl className="flex flex-wrap gap-x-8 gap-y-2">
          <Figure label="Links" value={num(links.length)} />
          <Figure label="Visits" value={num(sum("visits"))} />
          <Figure label="Leads" value={num(sum("leads"))} />
          <Figure label="Clients" value={num(sum("clients"))} />
          <Figure label="Per month" value={formatMoney(sum("monthly_cents"))} />
        </dl>
      </div>

      {links.length === 0 ? (
        <p className="text-[15px] text-steel">No links here yet. Make one above, or use Copy next to any page in Products.</p>
      ) : (
        <div className="-mx-5 overflow-x-auto px-5">
          <table className="w-full min-w-[820px] text-left text-[15px] text-charcoal">
            <thead>
              <tr className="border-b border-line text-[13px] text-steel">
                <th className="py-2 pr-4 font-semibold">Page</th>
                <Num head>Visits</Num>
                {visitors && <Num head>Visitors (PostHog)</Num>}
                <Num head>Leads</Num>
                <Num head>Visits to leads</Num>
                <Num head>Clients</Num>
                <Num head>Per month</Num>
                <th className="py-2 pl-4"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {links.map((l) => {
                const info = pageInfo(l.path);
                const offer = info?.slug ? titles.get(info.slug) : null;
                const name = info?.slug ? (offer?.title ?? info.slug) : (info?.page ?? l.path);
                return (
                  <tr key={l.id} className={cn("border-b border-line align-top last:border-0", l.archived_at && "text-steel")}>
                    <td className="max-w-[340px] py-3 pr-4">
                      <p className="font-semibold">{name}</p>
                      <p className="text-[14px] text-steel">
                        {[info?.slug ? info.page : null, l.note].filter(Boolean).join(" · ") || (l.path === INTERACTIVE_PATH ? "All programs" : "Main site")}
                      </p>
                      <p className="break-all font-mono text-[12px] text-steel">{l.content}</p>
                      <p className="text-[12.5px] text-steel">
                        Made {formatDate(l.created_at)}
                        {l.archived_at && ", archived"}
                        {offer && !offer.on && <span className="font-semibold text-red-700"> · This offer is off, so the link opens Programs</span>}
                      </p>
                    </td>
                    <Num>{num(l.visits)}</Num>
                    {visitors && <Num>{num(seen(l))}</Num>}
                    <Num>{num(l.leads)}</Num>
                    <Num>{rate(l.leads, l.visits)}</Num>
                    <Num>{num(l.clients)}</Num>
                    <Num>{l.monthly_cents ? formatMoney(l.monthly_cents) : "—"}</Num>
                    <td className="py-3 pl-4">
                      <div className="flex justify-end gap-2">
                        {!l.archived_at && <CopyLink path={taggedUrl(l.path, c, l.content)} label="Copy" className={small} />}
                        <Archive what="link" id={l.id} archived={!!l.archived_at} label={`${name}, ${l.content}`} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <div className="flex justify-end">
        <Archive what="category" id={c.id} archived={!!c.archived_at} label={c.name} />
      </div>
    </Card>
  );
}

const small = "inline-flex min-h-9 items-center rounded-[4px] border border-line bg-paper px-3 font-mono text-[11.5px] uppercase tracking-[0.08em] text-charcoal hover:border-charcoal/40";

/** Archiving hides it here. Links already shared keep working and counting. */
function Archive({ what, id, archived, label }: { what: "link" | "category"; id: string; archived: boolean; label: string }) {
  const verb = archived ? "Bring back" : "Archive";
  return (
    <form action={archiveTracking}>
      <input type="hidden" name="what" value={what} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="archived" value={archived ? "0" : "1"} />
      <button type="submit" aria-label={`${verb} ${label}`} className={cn(small, "text-steel")}>{what === "category" ? `${verb} category` : verb}</button>
    </form>
  );
}

function Num({ children, head }: { children: ReactNode; head?: boolean }) {
  return head ? <th className="px-3 py-2 text-right font-semibold">{children}</th> : <td className="px-3 py-3 text-right tabular-nums">{children}</td>;
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col">
      <dt className="text-[13px] text-steel">{label}</dt>
      <dd className="display text-[26px] leading-none text-charcoal">{value}</dd>
    </div>
  );
}
