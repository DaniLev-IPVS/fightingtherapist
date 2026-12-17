import Link from "next/link";
import { cn } from "@/components/ui";
import { RANGES } from "@/lib/utm";

const TABS = [
  { href: "/admin/tracking", label: "Overview" },
  { href: "/admin/tracking/links", label: "UTM links" },
];

/** The two tabs, then the date range that scopes everything under it. */
export function TrackingNav({ active, days, query = {} }: { active: "/admin/tracking" | "/admin/tracking/links"; days: number; query?: Record<string, string | undefined> }) {
  const href = (path: string, range: number, extra: Record<string, string | undefined> = {}) => {
    const q = new URLSearchParams({ range: String(range) });
    for (const [k, v] of Object.entries(extra)) if (v) q.set(k, v);
    return `${path}?${q}`;
  };
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <nav aria-label="Tracking and analytics" className="flex gap-1 rounded-[8px] bg-white/[0.06] p-1">
        {TABS.map((t) => (
          <Link
            key={t.href}
            href={href(t.href, days)}
            aria-current={t.href === active ? "page" : undefined}
            className={cn("rounded-[6px] px-4 py-2 text-[15px] font-semibold transition-colors", t.href === active ? "bg-white text-charcoal" : "text-mist hover:text-white")}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      <div role="group" aria-label="Date range" className="flex gap-1">
        {RANGES.map((r) => (
          <Link
            key={r.days}
            href={href(active, r.days, query)}
            aria-current={r.days === days ? "true" : undefined}
            className={cn("rounded-full border px-3.5 py-2 text-[14px] transition-colors", r.days === days ? "border-white bg-white/10 font-semibold text-white" : "border-white/15 text-mist hover:border-white/40 hover:text-white")}
          >
            Last {r.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
