/** Works out the marketing channel a lead came from, for the CRM's "Source" column. */

export const SOURCES = [
  { value: "instagram", label: "Instagram" },
  { value: "tiktok", label: "TikTok" },
  { value: "facebook", label: "Facebook" },
  { value: "youtube", label: "YouTube" },
  { value: "google", label: "Google" },
  { value: "email", label: "Email" },
  { value: "referral", label: "Other website" },
  { value: "direct", label: "Direct" },
  { value: "other", label: "Other" },
] as const;

export type SourceValue = (typeof SOURCES)[number]["value"];

export type TouchLike = {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  fbclid?: string;
  gclid?: string;
  ttclid?: string;
  referrer?: string;
};

const MATCHERS: [SourceValue, RegExp][] = [
  ["instagram", /instagram|^ig$|l\.instagram/i],
  ["tiktok", /tiktok/i],
  ["facebook", /facebook|^fb$|^meta$|fb\.com|m\.facebook/i],
  ["youtube", /youtube|youtu\.be|^yt$/i],
  ["google", /google|^gads$|^adwords$/i],
  ["email", /mail|newsletter|klaviyo|resend/i],
];

/** Click IDs win, then utm_source, then the referrer's host. */
export function sourceFromTouch(t: TouchLike | null | undefined): SourceValue {
  if (!t) return "direct";
  if (t.ttclid) return "tiktok";
  if (t.gclid) return "google";
  const utm = t.utm_source?.trim();
  if (utm) {
    for (const [value, re] of MATCHERS) if (re.test(utm)) return value;
    if (t.fbclid) return t.utm_medium && /ig|instagram/i.test(t.utm_medium) ? "instagram" : "facebook";
    return "other";
  }
  if (t.fbclid) return "facebook";
  if (t.referrer) {
    let host = "";
    try {
      host = new URL(t.referrer).hostname;
    } catch {
      return "referral";
    }
    for (const [value, re] of MATCHERS) if (re.test(host)) return value;
    return "referral";
  }
  return "direct";
}

/** Short names for the kinds of links in src/lib/utm.ts, as shown on a lead. */
const DETAILS: Record<string, string> = {
  bio: "Bio",
  post: "Post",
  comment: "Comment",
  story: "Story",
  dm: "DM",
  paid: "Ad",
  email: "Email",
  partner: "Partner",
  offline: "In person",
};

/** For links tagged elsewhere, like Instagram's own "link_in_bio" on profile links. First match wins. */
const DETAIL_WORDS: [string, RegExp][] = [
  ["Ad", /\b(ads?|paid|cpc|ppc|cpm|sponsored)\b/],
  ["Bio", /\b(bio|linktree|profile)\b/],
  ["Comment", /\bcomments?\b/],
  ["Story", /\b(story|stories)\b/],
  ["DM", /\b(dms?|direct message|manychat)\b/],
  ["Reel", /\breels?\b/],
  ["Post", /\b(posts?|video|description)\b/],
];

/** Where on the platform a visit came from (bio, comment, ad...), or null when the link didn't say. */
export function detailFromTouch(t: TouchLike | null | undefined): string | null {
  if (!t) return null;
  const known = DETAILS[t.utm_medium?.trim().toLowerCase() ?? ""];
  if (known) return known;
  if (t.gclid || t.ttclid) return "Ad";
  // The medium says the most, so it's read before the other tags.
  for (const tag of [t.utm_medium, t.utm_content, t.utm_campaign, t.utm_term]) {
    const words = tag?.toLowerCase().replace(/[^a-z0-9]+/g, " ");
    const hit = words && DETAIL_WORDS.find(([, re]) => re.test(words));
    if (hit) return hit[0];
  }
  const source = sourceFromTouch(t);
  if (t.utm_source || !t.referrer) return null;
  if (source === "google") return "Search";
  if (source === "referral") {
    try {
      return new URL(t.referrer).hostname.replace(/^www\./, "");
    } catch {
      return null;
    }
  }
  return null;
}

/** The detail for a saved lead. The first visit decides, like the source; the last one fills in when it came from the same place. */
export function leadDetail(source: string, attribution: { first?: TouchLike | null; last?: TouchLike | null } | null | undefined) {
  const { first, last } = attribution ?? {};
  return detailFromTouch(first) ?? (last && sourceFromTouch(last) === source ? detailFromTouch(last) : null);
}

/** "Instagram, Bio", or just "Instagram" when that's all we know. */
export const sourcePath = (source: string, detail: string | null) =>
  detail && detail !== sourceLabel(source) ? `${sourceLabel(source)}, ${detail}` : sourceLabel(source);

export function sourceLabel(value: string) {
  return SOURCES.find((s) => s.value === value)?.label ?? value;
}
