"use client";

import { useFormStatus } from "react-dom";
import { switchProduct } from "@/app/admin/actions";
import { cn } from "@/components/ui";

/** Switches an offer's sales and landing pages on or off. `blocked` says what's missing before it can go on. */
export function OnOffSwitch({ id, title, on, blocked }: { id: string; title: string; on: boolean; blocked: string | null }) {
  return (
    <form action={switchProduct} className="flex items-center gap-2.5">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="on" value={on ? "0" : "1"} />
      <Track title={title} on={on} disabled={!on && !!blocked} />
      {!on && blocked && <span className="text-[13px] text-steel">{blocked}</span>}
    </form>
  );
}

function Track({ title, on, disabled }: { title: string; on: boolean; disabled: boolean }) {
  const { pending } = useFormStatus();
  const shown = pending ? !on : on;
  return (
    <button type="submit" role="switch" aria-checked={on} aria-label={title} disabled={disabled || pending} className="group inline-flex min-h-11 items-center gap-2.5 disabled:cursor-not-allowed disabled:opacity-60">
      <span aria-hidden="true" className={cn("relative h-7 w-12 rounded-full transition-colors duration-200", shown ? "bg-emerald-600" : "bg-steel-light")}>
        <span className={cn("absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow transition-transform duration-200", shown && "translate-x-5")} />
      </span>
      <span className={cn("w-7 text-left text-[14px] font-semibold", shown ? "text-emerald-700" : "text-steel")}>{shown ? "On" : "Off"}</span>
    </button>
  );
}
