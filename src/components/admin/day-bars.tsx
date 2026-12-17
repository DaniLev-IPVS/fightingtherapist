"use client";

import { useState } from "react";
import { cn } from "@/components/ui";

const dayLabel = (d: string) => new Intl.DateTimeFormat("en-CA", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));
const num = (v: number) => new Intl.NumberFormat("en-CA").format(v);

/** A round number at or above the tallest bar, so the axis reads cleanly. */
function niceMax(v: number) {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 4, 5, 10].map((m) => m * p).find((m) => m >= v) ?? v;
}

/** One number per day. Point at a day, or move with the arrow keys, to read it. */
export function DayBars({ data, one, many, title }: { data: { day: string; value: number }[]; one: string; many: string; title: string }) {
  const [at, setAt] = useState<number | null>(null);
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
  const unit = (v: number) => `${num(v)} ${v === 1 ? one : many}`;
  const on = at != null ? data[at] : null;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-3">
        <div aria-hidden="true" className="flex h-[180px] flex-col justify-between text-right font-mono text-[11px] leading-none text-steel-light">
          <span>{num(max)}</span><span>{num(max / 2)}</span><span>0</span>
        </div>
        <div
          className="relative h-[180px] min-w-0 flex-1 outline-offset-4"
          role="group"
          tabIndex={0}
          aria-label={`${title}, ${data.length} days. Use the left and right arrow keys to read each day.`}
          onMouseLeave={() => setAt(null)}
          onBlur={() => setAt(null)}
          onKeyDown={(e) => {
            const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
            if (!step) return;
            e.preventDefault();
            setAt((i) => Math.min(data.length - 1, Math.max(0, (i ?? (step > 0 ? -1 : data.length)) + step)));
          }}
        >
          <div aria-hidden="true" className="absolute inset-0 flex flex-col justify-between">
            {[0, 1, 2].map((i) => <span key={i} className={cn("h-px w-full", i === 2 ? "bg-white/25" : "bg-white/10")} />)}
          </div>
          <div aria-hidden="true" className="absolute inset-0 flex items-end gap-[2px]">
            {data.map((d, i) => (
              <span key={d.day} onMouseEnter={() => setAt(i)} className="flex h-full min-w-0 flex-1 items-end justify-center">
                <span
                  className={cn("block w-full max-w-[24px] rounded-t-[4px] transition-colors", at === i ? "bg-blue-pale" : "bg-blue")}
                  style={{ height: d.value ? `max(3px, ${(d.value / max) * 100}%)` : 0 }}
                />
              </span>
            ))}
          </div>
          {on && at != null && (
            <p
              role="status"
              className="pointer-events-none absolute top-0 z-10 whitespace-nowrap rounded-[6px] border border-white/15 bg-charcoal px-3 py-1.5 text-[13px] text-mist shadow-lg"
              style={{ left: `${((at + 0.5) / data.length) * 100}%`, transform: `translateX(${at < data.length * 0.2 ? "0" : at > data.length * 0.8 ? "-100%" : "-50%"})` }}
            >
              <strong className="text-white">{unit(on.value)}</strong> {dayLabel(on.day)}
            </p>
          )}
        </div>
      </div>
      <div aria-hidden="true" className="ml-10 flex justify-between font-mono text-[11px] text-steel-light">
        {data.length > 0 && <><span>{dayLabel(data[0].day)}</span><span>{dayLabel(data[data.length - 1].day)}</span></>}
      </div>
      <details className="text-[13px] text-steel-light">
        <summary className="cursor-pointer hover:text-white">Show as a table</summary>
        <div className="mt-2 max-h-[220px] overflow-y-auto">
          <table className="w-full text-left text-mist">
            <thead><tr><th className="py-1 font-semibold">Day</th><th className="py-1 text-right font-semibold">{many[0].toUpperCase() + many.slice(1)}</th></tr></thead>
            <tbody>{[...data].reverse().map((d) => <tr key={d.day} className="border-t border-white/10"><td className="py-1">{dayLabel(d.day)}</td><td className="py-1 text-right font-mono">{num(d.value)}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
