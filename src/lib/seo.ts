import type { Metadata } from "next";
import { seo, site } from "@/content/site";
import { salesPath, type PublicProduct } from "@/lib/product-options";

const abs = (path: string) => (/^https?:\/\//.test(path) ? path : `${site.url}${path === "/" ? "" : path}`);

type PageSeo = {
  path: string;
  title: string;
  description?: string;
  /** Headline and text for link previews, when they should differ from search results. */
  share?: { title?: string; description?: string; image?: string | null; imageAlt?: string };
};

/**
 * Canonical link plus a complete share card for one page. Next replaces `openGraph`
 * whole instead of merging it, so every page has to send all of it.
 */
export function pageMetadata({ path, title, description, share }: PageSeo): Metadata {
  return {
    title: path === "/" ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: site.name,
      locale: "en_CA",
      url: path,
      title: share?.title || title,
      description: share?.description || description,
      images: share?.image ? [{ url: share.image, alt: share.imageAlt || title }] : [seo.image],
    },
  };
}

/* ── Structured data (schema.org) ── */

const ORG = `${site.url}/#organization`;
const PERSON = `${site.url}/#zack`;
const WEBSITE = `${site.url}/#website`;

/**
 * The business, Zack and the site, on every public page. Review stars are left out on
 * purpose: Google doesn't allow a business to mark up its own rating.
 */
export const siteGraph = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": ORG,
      name: site.name,
      url: site.url,
      logo: abs("/images/logo.png"),
      image: abs(seo.image.url),
      description: site.description,
      email: site.email,
      telephone: site.phoneHref.replace("tel:", ""),
      founder: { "@id": PERSON },
      sameAs: Object.values(site.social),
    },
    {
      "@type": "Person",
      "@id": PERSON,
      name: site.person,
      alternateName: "Zack Benbouchta",
      jobTitle: "Certified Athletic Therapist",
      description: seo.about.description,
      url: abs("/about"),
      image: abs("/images/hero/zack-studio-portrait.jpg"),
      worksFor: { "@id": ORG },
      hasCredential: { "@type": "EducationalOccupationalCredential", name: "Certified Athletic Therapist, CAT(C)" },
      knowsAbout: ["Athletic therapy", "Injury rehabilitation", "Strength training", "Sports nutrition", "Weight cutting", "Mixed martial arts"],
      sameAs: Object.values(site.social),
    },
    { "@type": "WebSite", "@id": WEBSITE, name: site.name, url: site.url, inLanguage: "en", publisher: { "@id": ORG } },
  ],
};

export const profileJsonLd = {
  "@context": "https://schema.org",
  "@type": "ProfilePage",
  url: abs("/about"),
  isPartOf: { "@id": WEBSITE },
  mainEntity: { "@id": PERSON },
};

export function breadcrumbJsonLd(trail: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((t, i) => ({ "@type": "ListItem", position: i + 1, name: t.name, item: abs(t.path) })),
  };
}

/** A coaching offer is a Service; a PDF or lesson is a Product. The price is only sent when there is one. */
export function productJsonLd(p: PublicProduct) {
  const url = abs(salesPath(p.slug));
  const price = p.close === "free" ? 0 : p.close === "buy" ? p.price_cents : null;
  return {
    "@context": "https://schema.org",
    "@type": p.kind === "coaching" ? "Service" : "Product",
    name: p.title,
    description: p.summary || p.sales_page.subheadline || undefined,
    url,
    image: p.image ? abs(p.image) : undefined,
    ...(p.kind === "coaching" ? { serviceType: p.title, provider: { "@id": ORG } } : { brand: { "@id": ORG } }),
    ...(price != null && {
      offers: { "@type": "Offer", url, price: (price / 100).toFixed(2), priceCurrency: p.currency, availability: "https://schema.org/InStock" },
    }),
  };
}
