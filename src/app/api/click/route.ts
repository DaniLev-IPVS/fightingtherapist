import { countVisit } from "@/lib/tracking";

const BOT = /bot|crawl|spider|preview|facebookexternalhit|headless|lighthouse/i;
const tag = (v: unknown) => (typeof v === "string" && /^[a-z0-9-]{1,200}$/.test(v) ? v : null);

/** Counts a visit through a tagged link. Keeps a number per link and day, nothing about the visitor. */
export async function POST(request: Request) {
  if (BOT.test(request.headers.get("user-agent") ?? "bot")) return new Response(null, { status: 204 });
  try {
    const body = (await request.json()) as { campaign?: unknown; content?: unknown };
    const campaign = tag(body.campaign);
    const content = tag(body.content);
    if (campaign && content) await countVisit(campaign, content);
  } catch (error) {
    console.error("[click] not counted", error);
  }
  return new Response(null, { status: 204 });
}
