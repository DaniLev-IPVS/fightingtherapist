"use client";

import { useState } from "react";
import { landingApplyPath, landingPath, salesApplyPath, salesPath } from "@/lib/product-options";
import type { Category } from "@/lib/utm";
import { CopyTracked } from "./tracked-links";
import { btnGhost } from "./ui";

const absolute = (path: string) => new URL(path, window.location.origin).toString();

/** Copies an absolute link built from the current origin. */
export function CopyLink({ path, label, className = btnGhost }: { path: string; label: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(absolute(path));
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        } catch {
          window.prompt("Copy this link:", absolute(path));
        }
      }}
    >
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </button>
  );
}

const seg =
  "inline-flex items-center gap-1.5 px-3 py-2 font-mono text-[11.5px] uppercase tracking-[0.1em] transition-colors";

/**
 * One public page of a product: its name, an Open button (new tab) and a Copy
 * button that asks where the link will be shared, so it can be tracked. Open is disabled while the product is off.
 */
export function PageLink({ path, label, live, page, categories }: { path: string; label: string; live: boolean; page: string; categories: Category[] }) {
  return (
    <div className="flex items-stretch overflow-hidden rounded-[6px] border border-line bg-paper">
      <span className={`${seg} flex-1 border-r border-line text-steel`}>{label}</span>
      {live ? (
        <a
          href={path}
          target="_blank"
          rel="noopener noreferrer"
          className={`${seg} border-r border-line text-blue hover:bg-blue-wash`}
          aria-label={`Open the ${label.toLowerCase()} in a new tab`}
        >
          Open
          <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" aria-hidden="true">
            <path d="M6 3h7v7M13 3L5 11" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </a>
      ) : (
        <span className={`${seg} cursor-not-allowed border-r border-line text-steel/50`} title="Switch this on to open its pages">
          Open
        </span>
      )}
      <CopyTracked path={path} page={page} categories={categories} className={`${seg} text-charcoal hover:bg-off-white`} />
    </div>
  );
}

/** Every public page of an offer. Each opens or copies on its own: sales or landing, with the basic or the advanced form. */
export function PageLinks({ slug, title, live, advanced, categories }: { slug: string; title: string; live: boolean; advanced: boolean; categories: Category[] }) {
  const link = (path: string, label: string) => <PageLink path={path} label={label} live={live} page={`${title}: ${label.toLowerCase()}`} categories={categories} />;
  return (
    <div className="grid w-full gap-2 sm:w-auto sm:grid-cols-[auto_auto]">
      {link(salesPath(slug), advanced ? "Sales page, basic form" : "Sales page")}
      {link(landingPath(slug), advanced ? "Landing page, basic form" : "Landing page")}
      {advanced && (
        <>
          {link(salesApplyPath(slug), "Sales page, advanced form")}
          {link(landingApplyPath(slug), "Landing page, advanced form")}
        </>
      )}
    </div>
  );
}
