import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getPublishedProduct, hasAdvancedForm, listPublishedProducts, offOrMissing } from "@/lib/products";
import { OfferPageFallback, LandingPage } from "@/components/offer-pages";

/** The landing page with the advanced form. Title, preview and noindex are the landing page's own. */
export { generateMetadata } from "../page";

export async function generateStaticParams() {
  const products = (await listPublishedProducts()).filter(hasAdvancedForm);
  return products.length ? products.map((p) => ({ slug: p.slug })) : [{ slug: "__none__" }];
}

export default function LandingApplyRoute({ params }: PageProps<"/go/[slug]/apply">) {
  return (
    <Suspense fallback={<OfferPageFallback />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: Pick<PageProps<"/go/[slug]/apply">, "params">) {
  const { slug } = await params;
  const product = (await getPublishedProduct(slug)) ?? (await offOrMissing(slug));
  if (!hasAdvancedForm(product)) notFound();
  return <LandingPage product={product} form="advanced" />;
}
