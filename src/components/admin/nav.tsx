"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/components/ui";

const LINKS: { href: string; label: string; short?: string; exact?: boolean }[] = [
  { href: "/admin", label: "Dashboard", exact: true },
  { href: "/admin/leads", label: "Leads" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/tracking", label: "Tracking & analytics", short: "Tracking" },
  { href: "/admin/alerts", label: "Alerts" },
];

export function AdminNav() {
  return <NavLinks path={usePathname()} />;
}

/** Without a path nothing is highlighted: used as the prerendered fallback. */
export function NavLinks({ path }: { path: string | null }) {
  return (
    <nav aria-label="Admin" className="-mx-2 flex w-[calc(100%+16px)] min-w-0 justify-between gap-1 overflow-x-auto md:mx-0 md:w-auto md:justify-start [scrollbar-width:none] md:flex-col md:overflow-visible [&::-webkit-scrollbar]:hidden">
      {LINKS.map((l) => {
        const on = path != null && (l.exact ? path === l.href : path.startsWith(l.href));
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={on ? "page" : undefined}
            className={cn(
              "shrink-0 rounded-[4px] px-1.5 py-2 font-mono text-[11px] uppercase tracking-[0.03em] transition-colors md:px-3 md:text-[12px] md:tracking-[0.1em]",
              on ? "bg-white/10 text-white" : "text-mist hover:bg-white/5 hover:text-white",
            )}
          >
            {l.short ? (
              <>
                <span className="md:hidden">{l.short}</span>
                <span className="max-md:hidden">{l.label}</span>
              </>
            ) : (
              l.label
            )}
          </Link>
        );
      })}
    </nav>
  );
}
