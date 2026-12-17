import { Suspense } from "react";
import type { Metadata } from "next";
import { getPublishedProduct, listPublishedProducts, offOrMissing, salesPath } from "@/lib/products";
import { JsonLd } from "@/components/json-ld";
import { OfferPageFallback, SalesPage } from "@/components/offer-pages";
import { breadcrumbJsonLd, pageMetadata, productJsonLd } from "@/lib/seo";

/** Published products are prerendered; new ones render on first visit and are then cached. */
export async function generateStaticParams() {
  const products = await listPublishedProducts();
  return products.length ? products.map((p) => ({ slug: p.slug })) : [{ slug: "__none__" }];
}

export async function generateMetadata({ params }: PageProps<"/programs/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const product = (await getPublishedProduct(slug)) ?? (await offOrMissing(slug));
  const { headline, subheadline } = product.sales_page;
  return pageMetadata({
    path: salesPath(product.slug),
    title: product.title,
    // Search gets the plain summary of the offer; link previews get the page's headline.
    description: product.summary || subheadline || undefined,
    share: { title: headline, description: subheadline, image: product.image, imageAlt: product.title },
  });
}

export default function SalesRoute({ params }: PageProps<"/programs/[slug]">) {
  return (
    <Suspense fallback={<OfferPageFallback />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: Pick<PageProps<"/programs/[slug]">, "params">) {
  const { slug } = await params;
  const product = (await getPublishedProduct(slug)) ?? (await offOrMissing(slug));
  const trail = [
    { name: "Home", path: "/" },
    { name: "Programs", path: "/programs" },
    { name: product.title, path: salesPath(product.slug) },
  ];
  return (
    <>
      <JsonLd data={productJsonLd(product)} />
      <JsonLd data={breadcrumbJsonLd(trail)} />
      <SalesPage product={product} />
    </>
  );
}
