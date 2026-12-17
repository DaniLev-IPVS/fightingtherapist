import Image from "next/image";
import type { ReactNode } from "react";
import { ui } from "@/content/questionnaire";
import { offerImages, quoteForGoal, reviews as allReviews } from "@/content/site";
import { formatPrice, lines, type PublicProduct } from "@/lib/product-options";
import type { GoalValue } from "@/lib/leads";
import { ApplicationForm } from "@/components/application-form";
import { LeadForm } from "@/components/lead-form";
import { TestimonialWall } from "@/components/testimonial-wall";
import { ProofBar, StatsRow } from "@/components/sections";
import { Arrow, Button, Container, Eyebrow, Stars, cn } from "@/components/ui";

/*
 * Shared pieces for /programs/[slug] (sales page) and /go/[slug] (landing page).
 * Headings here are plain and specific. No slogan lines: proof is shown, not announced.
 */

/** basic = name, email and a message. advanced = Zack's full coaching application. */
export type FormVariant = "basic" | "advanced";

const photos = (p: PublicProduct) => offerImages[p.goal] ?? offerImages.other;
const heroImage = (p: PublicProduct) => p.image || photos(p).win.src;

/** "Short bold line: one sentence" per line. */
function parsePairs(text?: string) {
  return lines(text).map((l) => {
    const i = l.indexOf(":");
    return i > 0 ? { title: l.slice(0, i).trim(), text: l.slice(i + 1).trim() } : { title: l, text: "" };
  });
}
type Pair = ReturnType<typeof parsePairs>[number];

/** "The usual way | with Zack" per line. */
function parseCompare(text?: string) {
  return lines(text)
    .map((l) => l.split("|").map((x) => x.trim()))
    .filter((x) => x.length === 2 && x[0] && x[1]) as [string, string][];
}

/** next/image only optimizes local files; dashboard https links load as-is. */
function Photo({ src, alt, className, sizes, preload }: { src: string; alt: string; className?: string; sizes: string; preload?: boolean }) {
  return <Image src={src} alt={alt} fill sizes={sizes} preload={preload} unoptimized={src.startsWith("http")} className={className} />;
}

function Check({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={cn("h-4 w-4 shrink-0", className)} fill="none" aria-hidden="true">
      <path d="M4 10.5l4 4 8-9" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Cross({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={cn("h-4 w-4 shrink-0", className)} fill="none" aria-hidden="true">
      <path d="M5.5 5.5l9 9m0-9l-9 9" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

function CheckBadge() {
  return (
    <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue text-white">
      <Check className="h-5 w-5" />
    </span>
  );
}

/** Small proof line: credentials as support, never the headline. */
export function ProofLine({ className }: { className?: string }) {
  return (
    <p className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-mist", className)}>
      <Stars className="text-[14px]" />
      <span>5.0 from 69 Google reviews</span>
      <span aria-hidden="true" className="text-steel-light">·</span>
      <span>CAT(C) athletic therapist</span>
      <span aria-hidden="true" className="text-steel-light">·</span>
      <span>50+ fights</span>
    </p>
  );
}

/** The close: contact form, free-download email, or (once Stripe is connected) checkout. */
export function OfferForm({ product, pageType, form, tone = "dark", cta }: { product: PublicProduct; pageType: "sales" | "landing"; form: FormVariant; tone?: "dark" | "light"; cta?: string }) {
  const goal = product.goal as GoalValue;
  if (product.close === "free") {
    return <LeadForm tone={tone} pageType={pageType} offer={product.slug} defaultGoal={goal} hideGoal minimal submitLabel={cta || "Send me the download"} />;
  }
  if (form === "advanced") {
    return <ApplicationForm tone={tone} pageType={pageType} offer={product.slug} goal={goal} image={heroImage(product)} />;
  }
  // "buy" falls back to the contact form until Stripe checkout is connected.
  return <LeadForm tone={tone} pageType={pageType} offer={product.slug} defaultGoal={goal} hideGoal submitLabel={cta || "Send"} />;
}

function PriceTag({ product, dark = false }: { product: PublicProduct; dark?: boolean }) {
  const showPrice = product.close === "free" || product.price_cents != null;
  if (!showPrice && !product.price_note) return null;
  return (
    <div className="flex flex-col gap-1">
      {showPrice && <span className={cn("display text-[48px] leading-none", dark ? "text-off-white" : "text-charcoal")}>{formatPrice(product)}</span>}
      {product.price_note && <span className={cn("font-mono text-[12px] uppercase tracking-[0.1em]", dark ? "text-mist" : "text-steel")}>{product.price_note}</span>}
    </div>
  );
}

/** Shown for a moment while an offer page loads. */
export function OfferPageFallback() {
  return <div aria-hidden="true" className="min-h-[86svh] bg-charcoal" />;
}

/* ───────────────────────── Proof blocks ───────────────────────── */

/** A client's own words, large, over a photo of the result. */
function QuoteBand({ goal, photo }: { goal: string; photo: { src: string; alt: string } }) {
  const review = allReviews.find((r) => r.name === quoteForGoal[goal]);
  if (!review) return null;
  return (
    <section className="relative isolate overflow-hidden bg-charcoal py-24 text-off-white sm:py-32">
      <Photo src={photo.src} alt="" sizes="100vw" className="-z-20 object-cover object-[70%_center]" />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-charcoal via-charcoal/90 to-charcoal/30 max-md:bg-charcoal/85" />
      <Container>
        <figure className="flex max-w-[820px] flex-col gap-6">
          <span aria-hidden="true" className="display text-[120px] leading-[0.5] text-blue">“</span>
          <blockquote className="text-[22px] font-semibold leading-snug sm:text-[30px]">{review.quote}</blockquote>
          <figcaption className="flex items-center gap-3 font-mono text-[12px] uppercase tracking-[0.14em] text-mist">
            <Stars className="text-[13px]" /> {review.name} · Google review
          </figcaption>
        </figure>
      </Container>
    </section>
  );
}

/** The benefits as one list beside a photo of the result. No boxes, no grid. */
function BenefitList({
  items,
  photo,
  title,
  tone = "dark",
  children,
}: {
  items: Pair[];
  photo: { src: string; alt: string };
  title: ReactNode;
  tone?: "dark" | "light";
  children?: ReactNode;
}) {
  const dark = tone === "dark";
  return (
    <section className={cn("py-20 sm:py-28", dark ? "bg-charcoal text-off-white" : "bg-off-white text-charcoal")}>
      <Container className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
        <div className="relative aspect-[4/5] overflow-hidden rounded-[6px] bg-ink max-lg:max-h-[560px] max-lg:w-full lg:sticky lg:top-24 lg:self-start">
          <Photo src={photo.src} alt={photo.alt} sizes="(min-width: 1024px) 40vw, 100vw" className="object-cover" />
        </div>
        <div className="flex flex-col gap-8">
          <h2 className="display text-[40px] leading-[0.95] sm:text-[56px]">{title}</h2>
          <ul className={cn("flex flex-col border-b", dark ? "border-line-dark" : "border-line")}>
            {items.map((o) => (
              <li key={o.title} className={cn("flex gap-5 border-t py-7 sm:gap-6 sm:py-8", dark ? "border-line-dark" : "border-line")}>
                <CheckBadge />
                <div className="flex flex-col gap-2">
                  <p className="display text-[30px] leading-[0.95] sm:text-[38px]">{o.title}</p>
                  {o.text && <p className={cn("max-w-[56ch] text-[18px] leading-relaxed", dark ? "text-mist" : "text-steel")}>{o.text}</p>}
                </div>
              </li>
            ))}
          </ul>
          {children}
        </div>
      </Container>
    </section>
  );
}

function CoachBand() {
  return (
    <section className="bg-paper py-16 sm:py-20">
      <Container className="flex flex-col gap-10">
        <div className="grid items-center gap-8 md:grid-cols-[220px_1fr] md:gap-12">
          <div className="relative aspect-square w-[160px] overflow-hidden rounded-[6px] bg-charcoal md:w-full">
            <Image src="/images/services/fight-1.jpg" alt="Zack celebrating a win in the Karate Combat pit" fill sizes="220px" className="object-cover object-[50%_20%]" />
          </div>
          <div className="flex flex-col gap-3">
            <Eyebrow>Who you&apos;ll work with</Eyebrow>
            <p className="display text-[34px] leading-[0.95] text-charcoal sm:text-[44px]">Zakaria “Zack” Benbouchta</p>
            <p className="max-w-[64ch] text-[17px] leading-relaxed text-steel">
              A certified athletic therapist, CAT(C), with more than 10 years in practice and over 100 clients coached.
              He&apos;s also a fighter with 50+ amateur and pro bouts, including Karate Combat, so he has been through the
              injuries, camps and weight cuts himself.
            </p>
          </div>
        </div>
        <StatsRow className="border-t border-line pt-8" />
      </Container>
    </section>
  );
}

function CloseSection({ product, title, text, cta, form }: { product: PublicProduct; title: string; text?: string; cta: string; form: FormVariant }) {
  return (
    <section id="start" className="scroll-mt-20 bg-charcoal py-20 text-off-white sm:py-28">
      <Container className="grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
        <div className="flex flex-col gap-6">
          <h2 className="display text-[44px] leading-[0.92] sm:text-[60px]">{title}</h2>
          {text && <p className="max-w-[48ch] text-[19px] leading-relaxed text-mist">{text}</p>}
          <PriceTag product={product} dark />
          <p className="max-w-[46ch] text-[15px] text-steel-light">
            {product.close === "free"
              ? "Enter your name and email and the download opens right away."
              : form === "advanced"
                ? ui.thanks[0].en
                : "Zack reads every message himself and replies within 24 hours, usually by email."}
          </p>
        </div>
        <div className="rounded-[6px] border border-line-dark bg-charcoal-2 p-6 sm:p-8">
          <OfferForm product={product} pageType="sales" cta={cta} form={form} />
        </div>
      </Container>
    </section>
  );
}

function NoBadge() {
  return (
    <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#fde8e8] text-[#d64545]">
      <Cross className="h-4 w-4" />
    </span>
  );
}

function YesBadge() {
  return (
    <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue text-white">
      <Check className="h-4 w-4" />
    </span>
  );
}

/**
 * What you don't get vs what you get, point by point. Desktop: two rounded cards
 * whose rows line up (subgrid). Phone: one rounded card per pair.
 */
function Comparison({ rows, left, title, joined }: { rows: [string, string][]; left: string; title: string; joined: boolean }) {
  const span = { gridRow: `span ${rows.length + 1}` };
  return (
    // Follows straight on from the problem (same background), so problem and solution read as one story.
    <section className={cn("pb-20 sm:pb-28", joined ? "bg-paper pt-2 sm:pt-4" : "bg-off-white pt-20 sm:pt-28")}>
      <Container className="flex flex-col gap-10">
        <h2 className="display max-w-[22ch] text-[34px] leading-[0.95] text-charcoal sm:text-[44px]">{title}</h2>

        {/* Desktop */}
        <div className="relative hidden gap-6 md:grid md:grid-cols-2" style={{ gridTemplateRows: `repeat(${rows.length + 1}, auto)` }}>
          <div className="grid grid-rows-subgrid gap-3 rounded-[24px] border border-line bg-paper p-6 lg:p-8" style={span}>
            <p className="flex items-center gap-3 pb-2 font-mono text-[12px] uppercase tracking-[0.12em] text-steel">
              <NoBadge /> {left}
            </p>
            {rows.map(([no]) => (
              <p key={no} className="flex items-center gap-4 rounded-[16px] bg-off-white px-5 py-4 text-[17px] text-steel">
                <NoBadge />
                {no}
              </p>
            ))}
          </div>
          <div className="grid grid-rows-subgrid gap-3 rounded-[24px] bg-charcoal p-6 shadow-[0_24px_60px_rgba(9,16,28,0.25)] lg:p-8" style={span}>
            <p className="flex items-center gap-3 pb-2 font-mono text-[12px] uppercase tracking-[0.12em] text-blue-pale">
              <YesBadge /> Working with Zack
            </p>
            {rows.map(([, yes]) => (
              <p key={yes} className="flex items-center gap-4 rounded-[16px] bg-white/[0.06] px-5 py-4 text-[17px] font-semibold text-off-white">
                <YesBadge />
                {yes}
              </p>
            ))}
          </div>
          <span aria-hidden="true" className="absolute left-1/2 top-7 flex h-12 w-12 -translate-x-1/2 items-center justify-center rounded-full border-4 border-off-white bg-blue font-mono text-[12px] uppercase tracking-[0.08em] text-white lg:top-9">
            vs
          </span>
        </div>

        {/* Phone */}
        <ul className="flex flex-col gap-3 md:hidden">
          {rows.map(([no, yes]) => (
            <li key={no} className="overflow-hidden rounded-[20px] border border-line bg-paper">
              <p className="flex items-center gap-3 px-4 py-3.5 text-[15px] text-steel">
                <NoBadge />
                {no}
              </p>
              <p className="flex items-center gap-3 bg-charcoal px-4 py-3.5 text-[15px] font-semibold text-off-white">
                <YesBadge />
                {yes}
              </p>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

/* ───────────────────────── Opening ───────────────────────── */

/**
 * The opening both pages share: a big headline, the subheadline, then the form.
 * On laptops the headline runs over two wide lines and scales with the window
 * height, so the form's first fields show without scrolling on a 13-inch screen.
 */
function OfferHero({ product, pageType, headline, subheadline, cta, form }: { product: PublicProduct; pageType: "sales" | "landing"; headline?: string; subheadline?: string | null; cta: string; form: FormVariant }) {
  const s = product.sales_page;
  return (
    <section className="relative isolate overflow-hidden bg-charcoal text-off-white">
      <Photo src={heroImage(product)} alt="" preload sizes="100vw" className="-z-20 object-cover object-[65%_30%] opacity-45" />
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(9,16,28,0.92)_0%,rgba(9,16,28,0.78)_45%,rgba(9,16,28,0.97)_100%)]" />
      <Container className={cn("flex flex-col items-center pb-16 text-center sm:pb-24", pageType === "sales" ? "pt-24 lg:pt-[100px]" : "pt-[84px] lg:pt-10")}>
        {s.callout && <p className="eyebrow max-w-[60ch] text-blue-pale lg:max-w-[96ch]">{s.callout}</p>}
        <h1 className="display mt-3 max-w-[15ch] text-balance text-[44px] leading-[0.9] sm:text-[68px] lg:max-w-[32ch] lg:text-[clamp(56px,9.5svh,92px)]">{headline || product.title}</h1>
        {subheadline && <p className="mt-4 max-w-[46ch] text-balance text-[18px] leading-normal text-mist sm:text-[20px] lg:max-w-[80ch]">{subheadline}</p>}
        <ProofLine className="mt-3 justify-center" />

        {/* The sales page has the fixed site header, so the form stops lower there. */}
        <div
          id="form"
          className={cn(
            "mt-6 w-full max-w-[620px] rounded-[14px] bg-paper p-6 text-left text-charcoal shadow-[0_40px_100px_rgba(0,0,0,0.5)] sm:p-8",
            pageType === "sales" ? "scroll-mt-24" : "scroll-mt-8",
          )}
        >
          <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <p className="display text-[32px] leading-none sm:text-[38px]">{product.landing_page.formTitle || s.closeTitle || `Start ${product.title}`}</p>
            <PriceTag product={product} />
          </div>
          <OfferForm product={product} pageType={pageType} tone="light" cta={cta} form={form} />
        </div>
      </Container>
    </section>
  );
}

/* ───────────────────────── Sales page ───────────────────────── */

export function SalesPage({ product, form = "basic" }: { product: PublicProduct; form?: FormVariant }) {
  const s = product.sales_page;
  const cta = s.cta || "Get started";
  const { pain, win, again } = photos(product);
  const problem = lines(s.problem);
  const compare = parseCompare(s.compare);
  const outcomes = parsePairs(s.outcomes);
  const steps = parsePairs(s.steps);
  const included = lines(s.included);

  return (
    <>
      {/* 1. Same opening as the landing page: headline, form, client testimonials */}
      <OfferHero product={product} pageType="sales" headline={s.headline} subheadline={s.subheadline || product.summary} cta={cta} form={form} />
      <TestimonialWall goal={product.goal} cta={cta} height="short" exclude={quoteForGoal[product.goal]} />

      {/* 2. The problem, in the reader's words */}
      {problem.length > 0 && (
        <section className="bg-paper pb-14 pt-20 sm:pb-16 sm:pt-28">
          <Container className="grid items-center gap-10 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
            <div className="relative aspect-[4/5] overflow-hidden rounded-[6px] bg-charcoal max-lg:max-h-[560px]">
              <Photo src={pain.src} alt={pain.alt} sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
            </div>
            <div className="flex flex-col gap-6">
              {s.problemTitle && <h2 className="display text-[38px] leading-[0.95] text-charcoal sm:text-[52px]">{s.problemTitle}</h2>}
              <div className="flex flex-col gap-5 text-[19px] leading-relaxed text-steel">
                {problem.map((p, i) => (
                  <p key={i} className={i === problem.length - 1 && problem.length > 1 ? "font-semibold text-charcoal" : undefined}>
                    {p}
                  </p>
                ))}
              </div>
            </div>
          </Container>
        </section>
      )}

      {/* 3. What's different */}
      {compare.length > 0 && (
        <Comparison rows={compare} left={s.compareLeft || "The usual way"} title={s.compareTitle || "What's different about working with Zack"} joined={problem.length > 0} />
      )}

      {/* 4. Benefits */}
      {outcomes.length > 0 && (
        <BenefitList items={outcomes} photo={win} title={s.outcomesTitle || "What you get"}>
          <div>
            <Button href="#start" size="lg">{cta} <Arrow /></Button>
          </div>
        </BenefitList>
      )}

      {/* 5. A client in their own words */}
      <QuoteBand goal={product.goal} photo={again} />

      {/* 6. How it works */}
      {steps.length > 0 && (
        <section className="bg-paper py-20 sm:py-28">
          <Container className="flex flex-col gap-12">
            <h2 className="display text-[38px] leading-[0.95] text-charcoal sm:text-[52px]">How it works</h2>
            <ol className="grid gap-10 md:grid-cols-3 md:gap-8">
              {steps.map((st, i) => (
                <li key={st.title} className="flex flex-col gap-3 border-t-2 border-blue pt-6">
                  <span className="display text-[64px] leading-none text-blue/30">{i + 1}</span>
                  <p className="display text-[28px] leading-[0.95] text-charcoal">{st.title}</p>
                  {st.text && <p className="text-[17px] leading-relaxed text-steel">{st.text}</p>}
                </li>
              ))}
            </ol>
          </Container>
        </section>
      )}

      {/* 7. What's included */}
      {included.length > 0 && (
        <section className="bg-off-white py-20 sm:py-28">
          <Container className="grid gap-10 lg:grid-cols-[1.2fr_1fr] lg:gap-16">
            <div className="flex flex-col gap-6">
              <h2 className="display text-[38px] leading-[0.95] text-charcoal sm:text-[52px]">What&apos;s included</h2>
              <ul className="flex flex-col divide-y divide-line border-y border-line">
                {included.map((item) => (
                  <li key={item} className="flex gap-4 py-4 text-[18px] text-charcoal">
                    <Check className="mt-1.5 text-blue" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-col gap-6 self-start rounded-[6px] bg-charcoal p-8 text-off-white">
              <p className="eyebrow text-blue-pale">{product.title}</p>
              <PriceTag product={product} dark />
              <Button href="#start" size="lg" className="w-full">{cta} <Arrow /></Button>
            </div>
          </Container>
        </section>
      )}

      {/* 8. Who you'll work with */}
      <CoachBand />

      {/* 9. Close */}
      <CloseSection product={product} title={s.closeTitle || `Start ${product.title}`} text={s.outcomeAgain} cta={cta} form={form} />
      <ProofBar />
    </>
  );
}

/* ───────────────────────── Landing page ───────────────────────── */

/**
 * Ad and bio traffic. One job: get the form filled. A massive headline, the
 * subheadline, the form, then a page and a half of client testimonials that
 * end in a button back up to the form.
 */
export function LandingPage({ product, form = "basic" }: { product: PublicProduct; form?: FormVariant }) {
  const l = product.landing_page;
  const s = product.sales_page;
  const cta = l.cta || s.cta || "Get started";

  return (
    <>
      <OfferHero product={product} pageType="landing" headline={l.headline || s.headline} subheadline={l.subheadline || s.subheadline} cta={cta} form={form} />
      <TestimonialWall goal={product.goal} cta={cta} />
    </>
  );
}
