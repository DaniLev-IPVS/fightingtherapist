import Image from "next/image";
import { CopyLink } from "@/components/admin/copy-link";
import { CopyTracked } from "@/components/admin/tracked-links";
import { cn } from "@/components/ui";
import { page } from "@/content/interactive";
import { site } from "@/content/site";
import { INTERACTIVE_PATH } from "@/lib/interactive";
import type { Category } from "@/lib/utm";

const btn =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-[4px] px-5 font-mono text-[13px] uppercase tracking-[0.1em] transition-colors focus-visible:outline-white";
const onBlue = cn(btn, "border border-white/45 text-white hover:border-white hover:bg-white/10");

/** The interactive landing page, first on Products: solid blue like the main button, with the page's opening picture. */
export function InteractiveCard({ categories }: { categories: Category[] }) {
  const url = `${site.url}${INTERACTIVE_PATH}`;
  return (
    <section
      aria-labelledby="interactive-card"
      className="relative isolate flex flex-col overflow-hidden rounded-[10px] bg-blue text-white shadow-[0_18px_40px_-18px_rgb(10_143_214/0.65)] lg:min-h-[270px] lg:flex-row"
    >
      {/* Darkens the blue under the text so it reads easily */}
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-ink/25 to-transparent" />

      <div className="flex min-w-0 flex-1 flex-col items-start justify-center gap-5 p-6 sm:p-8">
        <div className="flex flex-col gap-3">
          <h2 id="interactive-card" className="display text-[34px] sm:text-[40px]">{page.name}</h2>
          <p className="max-w-[52ch] text-[17px] leading-snug">
            One link for every program that&apos;s on. People pick a program, answer its questions, and show up in Leads with all their answers.
          </p>
        </div>
        <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap">
          <CopyTracked path={INTERACTIVE_PATH} page={page.name} categories={categories} label="Copy UTM link" className={cn(btn, "bg-paper font-bold text-charcoal hover:bg-blue-wash")} />
          <CopyLink path={url} label="Copy link" className={onBlue} />
          <a href={INTERACTIVE_PATH} target="_blank" rel="noopener noreferrer" className={onBlue}>
            Open
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
              <path d="M6 3h7v7M13 3L5 11" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </a>
        </div>
        <p className="select-all break-all font-mono text-[13px]">{url.replace("https://", "")}</p>
      </div>

      <div aria-hidden="true" className="relative order-first h-44 bg-[#131b2c] lg:order-none lg:h-auto lg:w-[36%] lg:[clip-path:polygon(16%_0,100%_0,100%_100%,0_100%)]">
        {(["m", "f"] as const).map((sex) => (
          <div key={sex} className={cn("absolute inset-y-0 w-1/2 [mask-image:linear-gradient(90deg,transparent,#000_18%,#000_82%,transparent)]", sex === "m" ? "left-[4%] lg:left-[10%]" : "right-[4%] lg:right-0")}>
            <Image src={`/interactive/body-${sex}-f.jpg`} alt="" fill loading="eager" sizes="(min-width: 1024px) 220px, 50vw" className="object-cover object-[50%_6%]" />
          </div>
        ))}
      </div>
    </section>
  );
}
