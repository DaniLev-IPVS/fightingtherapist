import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublishedProduct, landingPath, listPublishedProducts } from "@/lib/products";
import { OfferPageFallback, LandingPage } from "@/components/offer-pages";
import { pageMetadata } from "@/lib/seo";

export async function generateStaticParams() {
  const products = await listPublishedProducts();
  return products.length ? products.map((p) => ({ slug: p.slug })) : [{ slug: "__none__" }];
}

export async function generateMetadata({ params }: PageProps<"/go/[slug]">): Promise<Metadata> {
  const product = await getPublishedProduct((await params).slug);
  if (!product) notFound();
  const l = product.landing_page;
  return {
    ...pageMetadata({
      path: landingPath(product.slug),
      title: product.title,
      description: l.subheadline || product.summary || undefined,
      share: { title: l.headline || product.sales_page.headline, image: product.image, imageAlt: product.title },
    }),
    // Ad and bio traffic only: the sales page is the one search engines should find.
    robots: { index: false, follow: true },
  };
}

export default function LandingRoute({ params }: PageProps<"/go/[slug]">) {
  return (
    <Suspense fallback={<OfferPageFallback />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: Pick<PageProps<"/go/[slug]">, "params">) {
  const product = await getPublishedProduct((await params).slug);
  if (!product) notFound();
  return <LandingPage product={product} />;
}
