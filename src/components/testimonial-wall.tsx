import Image from "next/image";
import { googleRating, resultsByGoal, reviewImages, reviewTagsForGoal, site, wallReviews, type WallReview } from "@/content/site";
import { Button, Container, Stars, cn } from "@/components/ui";

/*
 * The wall of testimonials under the form on the landing and sales pages: client
 * reviews with the client's own picture from Google, fading into a button that
 * takes the reader back up to the form.
 */

/**
 * Reviews for an offer: this offer's clients first, the ones with a picture leading,
 * and another client's photo every fourth card.
 */
function pickReviews(goal: string, count: number, exclude?: string) {
  const tags: string[] = reviewTagsForGoal[goal] ?? [];
  const results = new Set((resultsByGoal[goal] ?? []).map((r) => r.name));
  const usable = wallReviews.filter((r) => r.quote.length >= 80 && r.name !== exclude);
  const score = (r: WallReview) => {
    const img = reviewImages[r.name];
    return (img?.photo ? 8 : 0) + (img?.avatar ? 4 : 0) + (results.has(r.name) ? 3 : 0) + (r.featured ? 1 : 0);
  };
  const byScore = (a: WallReview, b: WallReview) => score(b) - score(a);
  const matching = usable.filter((r) => tags.includes(r.tag ?? "")).sort(byScore);
  const photos = usable.filter((r) => !tags.includes(r.tag ?? "") && reviewImages[r.name]?.photo).sort(byScore);
  const others = usable.filter((r) => !tags.includes(r.tag ?? "") && !reviewImages[r.name]?.photo).sort(byScore);

  const list: WallReview[] = [];
  while (list.length < count && (matching.length || photos.length || others.length)) {
    const next = list.length % 4 === 3 && photos.length ? photos.shift() : matching.shift() ?? photos.shift() ?? others.shift();
    if (next) list.push(next);
  }
  return list;
}

/** Deal the cards into columns left to right, so the photo cards spread out. */
function deal<T>(items: T[], columns: number) {
  return Array.from({ length: columns }, (_, c) => items.filter((_, i) => i % columns === c));
}

function Avatar({ review }: { review: WallReview }) {
  const src = reviewImages[review.name]?.avatar;
  if (src) {
    return (
      <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full bg-mist ring-2 ring-paper">
        <Image src={src} alt="" fill sizes="44px" className="object-cover" />
      </span>
    );
  }
  return (
    <span aria-hidden="true" className="display flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-charcoal text-[20px] text-blue-pale ring-2 ring-paper">
      {review.name.charAt(0)}
    </span>
  );
}

function Testimonial({ review }: { review: WallReview }) {
  const photo = reviewImages[review.name]?.photo;
  return (
    <figure data-tilt className="relative overflow-hidden rounded-[14px] bg-paper shadow-[0_1px_0_rgba(14,26,43,0.06),0_14px_40px_rgba(14,26,43,0.08)] ring-1 ring-line">
      {photo && (
        <div className="relative aspect-[4/3] bg-charcoal">
          <Image src={photo.src} alt={photo.alt} fill sizes="(min-width: 1024px) 380px, (min-width: 640px) 45vw, 100vw" className="object-cover object-[50%_30%]" />
        </div>
      )}
      <div className="flex flex-col gap-3 p-5 sm:p-6">
        <Stars className="text-[14px]" />
        {review.headline && <p className="display text-[24px] leading-[0.95] text-charcoal">{review.headline}</p>}
        <blockquote className="text-[16px] leading-relaxed text-steel">“{review.quote}”</blockquote>
        <figcaption className="flex items-center gap-3 border-t border-line pt-4">
          <Avatar review={review} />
          <span className="flex flex-col">
            <span className="text-[15px] font-semibold text-charcoal">{review.name}</span>
            <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-steel">
              Google review{review.tag ? ` · ${review.tag}` : ""}
            </span>
          </span>
        </figcaption>
      </div>
    </figure>
  );
}

function Columns({ reviews, columns, className }: { reviews: WallReview[]; columns: number; className: string }) {
  return (
    <div className={cn("items-start gap-5", className)} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {deal(reviews, columns).map((col, i) => (
        // Middle column starts lower, so the wall doesn't read as rows.
        <div key={i} className={cn("flex flex-col gap-5", columns === 3 && i === 1 && "pt-16", columns === 2 && i === 1 && "pt-12")}>
          {col.map((r) => (
            <Testimonial key={r.name} review={r} />
          ))}
        </div>
      ))}
    </div>
  );
}

/**
 * `height`: "tall" is a page and a half (landing page); "short" is one page, for the
 * sales page, which carries on below. `exclude` skips a client quoted elsewhere on the page.
 */
export function TestimonialWall({
  goal,
  cta,
  formId = "form",
  height = "tall",
  exclude,
}: {
  goal: string;
  cta: string;
  formId?: string;
  height?: "tall" | "short";
  exclude?: string;
}) {
  const reviews = pickReviews(goal, 21, exclude);
  return (
    <section aria-label="Client reviews" className="bg-off-white pt-12 sm:pt-16">
      <Container className="flex flex-col gap-8">
        <a
          href={site.googleReviewsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[15px] text-steel hover:text-charcoal"
        >
          <span className="display text-[34px] leading-none text-charcoal">{googleRating.score}</span>
          <Stars className="text-[16px]" />
          <span>{googleRating.count} Google reviews · read them all</span>
        </a>

        {/* The reviews are cut off at a set height and fade into the button. */}
        <div className={cn("relative overflow-hidden", height === "short" ? "max-h-[100svh]" : "max-h-[150svh]")}>
          <Columns reviews={reviews.slice(0, 8)} columns={1} className="grid sm:hidden" />
          <Columns reviews={reviews.slice(0, 14)} columns={2} className="hidden sm:grid lg:hidden" />
          <Columns reviews={reviews} columns={3} className="hidden lg:grid" />
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[38svh] bg-gradient-to-t from-off-white via-off-white/85 to-transparent" />
        </div>
      </Container>

      <div className="relative -mt-20 flex flex-col items-center gap-4 px-6 pb-20 text-center sm:pb-28">
        <Button href={`#${formId}`} size="lg">
          {cta}
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
            <path d="M8 13V3m0 0L3.5 7.5M8 3l4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Button>
        <p className="text-[15px] text-steel">Zack reads every message himself and replies within 24 hours.</p>
      </div>
    </section>
  );
}
