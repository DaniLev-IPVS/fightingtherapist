@AGENTS.md

# The Fighting Therapist

Next.js 16 (App Router, Cache Components on) + Tailwind v4, deployed on Vercel. Repo: DaniLev-IPVS/fightingtherapist.

## Commands
- `npm run dev -- --port 3100` · `npm run build` · `npm run lint`
- `npm run db:migrate` applies `db/migrations/*.sql` to Neon (`DATABASE_URL` in `.env.local`)
- `npm run db:seed-offers` adds the five coaching offers to products (skips ones that exist)
- `npm run admin:add -- email "Name" "temp-password"` creates an admin who must change the password on first sign-in (temp expires in 7 days)

## Conventions
- All site facts, offers, reviews and press live in `src/content/site.ts`. Change copy there, not in components.
- Design tokens are in `src/app/globals.css` (`@theme`): charcoal, logo blue, off-white, steel. No dark-mode switch.
- Name is "Zakaria Benbouchta", short form "Zack". Credentials: CAT(C), 10+ years, 100+ clients, 50+ fights.
- Offer page copy (sales/landing): plain sentences to the reader about their real situation. No slogan or tagline lines ("Real clients. Real comebacks."), no repeating the same point across sections. Both pages open the same way (`OfferHero`): big headline (sized to the window height so the form fields show without scrolling on a 13-inch laptop, about 1440x700), subheadline, form, then the testimonial wall (`src/components/testimonial-wall.tsx`), so proof stays high. Never use AI or stock before/after photos as client results; only real ones with permission.
- Review quotes are verbatim excerpts from Google reviews; an ellipsis marks a cut. Never paraphrase inside quote marks.
- Homepage reviews are the wall in `src/components/review-wall.tsx` (drifting columns, filter chips, click to read in full). It shows `wallReviews` from `site.ts`: the twelve written-up `reviews` plus `moreReviews` (shorter excerpts; headline and tag are optional there).
- Mouse effects: add `data-tilt` (card leans toward the pointer) or `data-glow` (light follows the pointer) to a `relative` element; `src/components/scroll-effects.tsx` runs them.
- Every form posts to `/api/leads` with attribution from `src/lib/attribution.ts` (UTM, click IDs, referrer, first and last touch); leads are stored in Neon and the first touch sets `source`.
- Lead source: `src/lib/source.ts` works out the platform (saved as `source`) and where on it (bio, comment, ad..., read from the saved attribution, never stored). Show both with `SourcePath` (`src/components/admin/source-path.tsx`): platform logo, then the detail.
- New-lead alerts: `src/lib/alerts.ts`, run by `/api/leads` after the response. Emails (Resend) and texts (our Quo number, or Twilio when Quo's keys are absent) go to the lists in `alert_contacts`, edited at /admin/alerts; phone notifications go to the devices in `push_devices`, switched on at the same page. The admin has its own home-screen app (`public/admin.webmanifest`, `public/admin-sw.js`) because iPhones only allow notifications there. Needs `RESEND_API_KEY`, `QUO_API_KEY`, `QUO_PHONE_NUMBER_ID` (starts with PN; Twilio instead: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM`), `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`; a channel without its keys is skipped and logged. `LEAD_ALERT_FROM` overrides the sender. Keep form answers out of notifications.
- Analytics: PostHog in Zack's own account (never the Influity one), in `src/lib/analytics.ts` and `src/components/analytics.tsx`. It loads only after the visitor accepts the banner (`src/content/consent.ts`), never in the admin, and records sessions only on pages without a form. Use `track()` for events; never send form answers, names, emails or phones, and keep `ph-no-capture` on every form. Needs `NEXT_PUBLIC_POSTHOG_KEY` (no key = no banner, no tracking).
- Tracking: /admin/tracking (overview) and /admin/tracking/links (UTM links). Categories are the places traffic comes from; a link is one page plus one category (`src/lib/utm.ts` builds it, `src/lib/tracking.ts` stores it and credits leads to it). `utm_campaign` is the category, `utm_content` the page; both stay fixed once made. `/api/click` counts visits per link and day without storing anything about the visitor. Visitor numbers are read from PostHog in `src/lib/posthog.ts` and need `POSTHOG_PROJECT_ID` and `POSTHOG_PERSONAL_API_KEY`.
- Every offer has four pages: `/programs/[slug]` (sales) and `/go/[slug]` (landing) with the basic `LeadForm`, and the same two plus `/apply` with the advanced `ApplicationForm` (`src/components/application-form.tsx`): a small card that grows into full-screen slides. `?lang=fr` opens it in French.
- Interactive landing page: `/go/interactive`, one page for all three programs, with its own bare layout (`src/app/(interactive)`). Questions, branches, reviews and body map are in `src/content/interactive.ts`; `src/lib/interactive.ts` decides which are asked and re-checks them on the server; the page is `src/components/interactive`, its pictures and loops `public/interactive`. The program picked is the lead's `goal`, every question and answer goes in `answers`, and `page_type` is `interactive`. A visitor is saved only after the last question. Its plain and UTM links are at the top of /admin/products. The changing body is an illustration, never a client result.
- In the admin, leads show their program's name (`programLabel()` in `src/lib/leads.ts`).
- The advanced form's questions are Zack's Tally application, word for word in English and French, in `src/content/questionnaire.ts` (one entry per slide). Answers are checked in `src/lib/questionnaire.ts` and saved on the lead as `answers` (`{id, question, answer}`), shown on the admin lead page.
- Offers switch on and off at /admin/products (`status`: published = on, draft = off). On now: Back to Action (`rehab`), Fighter Performance (`fight-camp`), Strength & Transformation (`nutrition`). Off offers leave the menus (`activeOffers()`), their links go to the offer that covers them (`programLinks()`), and their pages send people to /programs.
- Products (coaching offers, PDFs, lessons) live in Neon, edited at /admin/products. Each published product gets a sales page at `/programs/[slug]` and a landing page at `/go/[slug]` (`src/components/offer-pages.tsx`); saving in the dashboard refreshes them via `updateTag("products")`. The `goal` field links a coaching product to its offer in `site.ts` and picks its reviews.
- Lead pipeline stages, counters and the monthly client goal live in `src/lib/pipeline.ts` (client-safe). The board (`src/components/admin/pipeline-board.tsx`) drags with pointer events so it works on phones (long-press, then drop on a column or the bottom dock). Lead photos are resized in the browser and stored as small JPEG data URLs (`photo`, `photo_thumb`).
- Admin lives in `src/app/admin` (sign-in, CRM, products). Every data function calls `requireAdmin()` from `src/lib/auth/dal.ts`; `src/proxy.ts` only bounces signed-out visitors.
- SEO: titles, descriptions and the share image are in `seo` in `site.ts`; every public page calls `pageMetadata()` from `src/lib/seo.ts` (canonical, link preview), which also holds the structured data. Never mark up the Google rating there (against Google's rules). Link to an offer with `programLinks()`, not `/programs#key`.
- Icons are the fist from the logo, white on blue: `favicon.ico`, `icon.png`, `apple-icon.png` in `src/app`, plus `public/icons` for the manifest. The share image has the review count written on it, so remake it when that changes.
- `next/image`: use `preload` (not `priority`); allowed qualities are 75 and 85.
- Old WordPress URLs redirect from `next.config.ts` (`moved` is permanent; `parked` is temporary, for the blog and French pages that may return). Remove an entry when its real page comes back.
- English first; French comes after launch, so keep copy in data files.

## Roadmap (each step confirmed by Daniel before the next)
1-3 done: audit, wireframes (`docs/`). 4 main site. 5 backend: auth, CRM, products dashboard. 6 sales + landing pages per offer and product (pages built; Stripe checkout and file uploads still to do). 7 client portal.
