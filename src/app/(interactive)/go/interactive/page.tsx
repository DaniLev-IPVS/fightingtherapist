import type { Metadata } from "next";
import { Interactive } from "@/components/interactive/interactive";
import { page, programOrder } from "@/content/interactive";
import { INTERACTIVE_PATH } from "@/lib/interactive";
import { listPublishedProducts } from "@/lib/products";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = {
  ...pageMetadata({ path: INTERACTIVE_PATH, title: page.metaTitle, description: page.metaDescription, share: { title: page.title } }),
  // Like the other landing pages: for ads, bio links and messages, not for search.
  robots: { index: false, follow: true },
};

/** Only offers programs that are switched on in the dashboard. All of them if the database is down. */
export default async function InteractivePage() {
  const slugs = new Map((await listPublishedProducts()).filter((p) => p.kind === "coaching").map((p) => [p.goal as string, p.slug]));
  const all = programOrder.map((program) => ({ program, slug: slugs.get(program) ?? program }));
  const on = all.filter((o) => slugs.has(o.program));
  return <Interactive offers={on.length ? on : all} />;
}
