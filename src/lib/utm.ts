/** Tagged links: the pages, the kinds of places, and how a link is put together. Safe for the browser. */
import { page as interactivePage } from "@/content/interactive";
import { site } from "@/content/site";
import { INTERACTIVE_PATH } from "@/lib/interactive";

export const PLATFORMS = [
  { value: "instagram", label: "Instagram" },
  { value: "tiktok", label: "TikTok" },
  { value: "facebook", label: "Facebook" },
  { value: "youtube", label: "YouTube" },
  { value: "google", label: "Google" },
  { value: "email", label: "Email" },
  { value: "other", label: "Somewhere else" },
] as const;

export const KINDS = [
  { value: "bio", label: "Profile or bio link" },
  { value: "post", label: "Post, video or description" },
  { value: "comment", label: "Comment" },
  { value: "story", label: "Story" },
  { value: "dm", label: "Direct message" },
  { value: "paid", label: "Paid ad" },
  { value: "email", label: "Email" },
  { value: "partner", label: "Partner, podcast or website" },
  { value: "offline", label: "Printed or in person" },
] as const;

export const platformLabel = (v: string) => PLATFORMS.find((p) => p.value === v)?.label ?? v;
export const kindLabel = (v: string) => KINDS.find((k) => k.value === v)?.label ?? v;

export type Category = { id: string; name: string; slug: string; source: string; medium: string; archived_at: string | null };

export const slugify = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

const MAIN_PAGES: Record<string, string> = { "/": "Homepage", "/programs": "Programs", "/results": "Results", "/about": "About Zack", "/contact": "Contact" };
export const mainPages = Object.entries(MAIN_PAGES).map(([path, label]) => ({ path, label }));

export type PageInfo = { slug: string | null; page: string; content: string };

/** What a path is, and its part of utm_content. Null for anything that isn't a public page. */
export function pageInfo(path: string): PageInfo | null {
  if (path === INTERACTIVE_PATH) return { slug: null, page: interactivePage.name, content: "interactive" };
  if (MAIN_PAGES[path]) return { slug: null, page: MAIN_PAGES[path], content: path === "/" ? "home" : path.slice(1) };
  const m = path.match(/^\/(programs|go)\/([a-z0-9-]{1,80})(\/apply)?$/);
  if (!m) return null;
  const kind = m[1] === "go" ? "landing" : "sales";
  const form = m[3] ? "advanced" : "basic";
  return { slug: m[2], page: `${kind === "landing" ? "Landing" : "Sales"} page, ${form} form`, content: `${m[2]}-${kind}-${form}` };
}

/** The full link to share. Always the real domain, wherever the dashboard is open. */
export function taggedUrl(path: string, c: Pick<Category, "source" | "medium" | "slug">, content: string) {
  const q = new URLSearchParams({ utm_source: c.source, utm_medium: c.medium, utm_campaign: c.slug, utm_content: content });
  return `${site.url}${path === "/" ? "/" : path}?${q}`;
}

export const RANGES = [
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
] as const;
export const rangeFrom = (v: unknown) => RANGES.find((r) => String(r.days) === v)?.days ?? 30;
