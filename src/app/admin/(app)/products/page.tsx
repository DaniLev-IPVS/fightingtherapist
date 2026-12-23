import Link from "next/link";
import { cantSwitchOn, closeLabel, formatPrice, hasAdvancedForm, kindLabel, listProducts, type Product } from "@/lib/products";
import { Card, PageHeader, btnGhost, btnPrimary, formatDate } from "@/components/admin/ui";
import { CopyLink, PageLinks } from "@/components/admin/copy-link";
import { CopyTracked } from "@/components/admin/tracked-links";
import { page as interactivePage } from "@/content/interactive";
import { site } from "@/content/site";
import { INTERACTIVE_PATH } from "@/lib/interactive";
import { listCategories } from "@/lib/tracking";
import type { Category } from "@/lib/utm";
import { OnOffSwitch } from "@/components/admin/on-off";

export const metadata = { title: "Products" };

export default async function ProductsPage() {
  const [products, all] = await Promise.all([listProducts(), listCategories()]);
  const categories = all.filter((c) => !c.archived_at);
  const on = products.filter((p) => p.status === "published");
  const off = products.filter((p) => p.status !== "published");
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Products"
        intro="Switch an offer on to put its sales and landing pages live. Off hides them and takes the offer out of the site's menus. Nothing is deleted."
        actions={<Link href="/admin/products/new" className={btnPrimary}>Add product</Link>}
      />

      <Card className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="text-[18px] font-bold text-charcoal">{interactivePage.name}</h2>
          <p className="max-w-[60ch] text-[15px] text-steel">
            One page for every program that&apos;s on. People pick a program and answer its questions, and each one becomes a lead for that program with all their answers.
          </p>
          <p className="break-all font-mono text-[13px] text-charcoal">{site.url}{INTERACTIVE_PATH}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={INTERACTIVE_PATH} target="_blank" rel="noopener noreferrer" className={btnGhost}>Open</a>
          <CopyLink path={`${site.url}${INTERACTIVE_PATH}`} label="Copy link" />
          <CopyTracked path={INTERACTIVE_PATH} page={interactivePage.name} categories={categories} label="Copy UTM link" className={btnPrimary} />
        </div>
      </Card>

      {products.length === 0 ? (
        <Card className="flex flex-col items-start gap-3">
          <p className="text-[15px] text-steel">No products yet. Add a coaching offer, PDF guide or video lesson and write its page text.</p>
          <Link href="/admin/products/new" className={btnPrimary}>Add the first product</Link>
        </Card>
      ) : (
        <>
          <Group title="On" products={on} categories={categories} empty="Nothing is on, so no sales or landing pages are live." />
          {off.length > 0 && <Group title="Off" products={off} categories={categories} />}
        </>
      )}
    </div>
  );
}

function Group({ title, products, categories, empty }: { title: string; products: Product[]; categories: Category[]; empty?: string }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-[18px] font-bold text-charcoal">
        {title} <span className="font-normal text-steel">({products.length})</span>
      </h2>
      {products.length === 0 && <p className="text-[15px] text-steel">{empty}</p>}
      <ul className="flex flex-col gap-3">
        {products.map((p) => {
          const live = p.status === "published";
          return (
            <li key={p.id}>
              <Card className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
                <div className="flex min-w-0 items-center gap-5">
                  <OnOffSwitch id={p.id} title={`${p.title} pages`} on={live} blocked={cantSwitchOn(p)} />
                  <div className="flex min-w-0 flex-col gap-1">
                    <Link href={`/admin/products/${p.id}`} className="text-[18px] font-bold text-charcoal hover:text-blue">
                      {p.title}
                    </Link>
                    <div className="flex flex-wrap items-center gap-x-2 text-[13px] text-steel">
                      <span>{kindLabel(p.kind)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{closeLabel(p.close)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatPrice(p)}</span>
                      <span aria-hidden="true">·</span>
                      <span>Edited {formatDate(p.updated_at)}</span>
                    </div>
                  </div>
                </div>
                <PageLinks slug={p.slug} title={p.title} categories={categories} live={live} advanced={hasAdvancedForm(p)} />
              </Card>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
