import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublishedProduct, hasAdvancedForm, listPublishedProducts, offOrMissing, salesPath } from "@/lib/products";
import { OfferPageFallback, SalesPage } from "@/components/offer-pages";
import { generateMetadata as salesMetadata } from "../page";

/** The sales page with the advanced form. Same page otherwise, so search engines are pointed at the basic one. */
export async function generateStaticParams() {
  const products = (await listPublishedProducts()).filter(hasAdvancedForm);
  return products.length ? products.map((p) => ({ slug: p.slug })) : [{ slug: "__none__" }];
}

export async function generateMetadata({ params }: PageProps<"/programs/[slug]/apply">): Promise<Metadata> {
  const { slug } = await params;
  return { ...(await salesMetadata({ params, searchParams: Promise.resolve({}) })), alternates: { canonical: salesPath(slug) } };
}

export default function SalesApplyRoute({ params }: PageProps<"/programs/[slug]/apply">) {
  return (
    <Suspense fallback={<OfferPageFallback />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: Pick<PageProps<"/programs/[slug]/apply">, "params">) {
  const { slug } = await params;
  const product = (await getPublishedProduct(slug)) ?? (await offOrMissing(slug));
  if (!hasAdvancedForm(product)) notFound();
  return <SalesPage product={product} form="advanced" />;
}
