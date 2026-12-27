"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { errorText, programForGoal, ui, type Lang, type Question } from "@/content/questionnaire";
import { track } from "@/lib/analytics";
import { getAttribution } from "@/lib/attribution";
import { announceSent, useSentElsewhere } from "@/lib/lead-sent";
import { GOALS, validateLead, type GoalValue, type LeadErrors, type LeadInput } from "@/lib/leads";
import { checkAnswer, stepsFor, type AnswerInput, type AnswerValue } from "@/lib/questionnaire";
import { Arrow, cn } from "@/components/ui";

type Props = {
  tone?: "dark" | "light";
  pageType: "sales" | "landing";
  offer: string;
  goal: GoalValue;
  /** Photo behind the full-screen slides. */
  image: string;
};

const subscribe = () => () => {};
const langFromUrl = (): Lang => (new URLSearchParams(window.location.search).get("lang") === "fr" ? "fr" : "en");
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms: number) => new Promise((r) => setTimeout(r, calm() ? 0 : ms));

/**
 * The advanced form: Zack's coaching application. It starts as a small card with name and
 * email. Starting it grows the card into a full-screen dialog that asks one thing per slide.
 * Closing shrinks it back and keeps the answers. Add ?lang=fr to a link to open it in French.
 */
export function ApplicationForm({ tone = "dark", pageType, offer, goal: offerGoal, image }: Props) {
  const id = useId();
  const goal = GOALS.some((g) => g.value === offerGoal) ? offerGoal : "other";
  const urlLang = useSyncExternalStore(subscribe, langFromUrl, () => "en" as Lang);
  const [picked, setPicked] = useState<Lang | null>(null);
  const lang = picked ?? urlLang;

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [answers, setAnswers] = useState<AnswerInput>({ program: programForGoal[goal] });
  const [index, setIndex] = useState(0);
  const [back, setBack] = useState(false);
  const [begun, setBegun] = useState(false);
  const [open, setOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  const card = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const slide = useRef<HTMLDivElement>(null);
  const company = useRef<HTMLInputElement>(null);
  const busy = useRef(false);
  const furthest = useRef(-1);

  const steps = stepsFor(answers);
  const step = steps[Math.min(index, steps.length - 1)];
  const last = index >= steps.length - 1;
  const sent = status === "sent";
  useSentElsewhere(offer, () => setStatus("sent"));
  const progress = sent ? 1 : (index + 1) / (steps.length + 1);
  const dark = tone === "dark";

  // Each new slide: type straight away with a keyboard, or announce the question on touch so no keyboard jumps up.
  useEffect(() => {
    if (!open) return;
    const root = slide.current;
    const field = root?.querySelector<HTMLElement>("input:not([type=checkbox]), textarea");
    const typing = field && window.matchMedia("(hover: hover)").matches;
    (typing ? field : root?.querySelector<HTMLElement>("[data-title]"))?.focus({ preventScroll: true });
    if (root?.parentElement) root.parentElement.scrollTop = 0;
  }, [open, index, sent]);

  // How far people get, for spotting where they give up. Slides that depend on an answer share one name, so no answer is sent.
  const stepName = step.program === undefined ? step.id : "program questions";
  useEffect(() => {
    if (!open || index <= furthest.current) return;
    furthest.current = index;
    track("application step reached", { form: "application", page_type: pageType, offer, lang, step: index + 1, step_id: stepName });
  }, [open, index, stepName, pageType, offer, lang]);

  /* ── Grow from the card, shrink back into it ── */

  function cardShape() {
    const r = card.current!.getBoundingClientRect();
    return `inset(${r.top}px ${window.innerWidth - r.right}px ${window.innerHeight - r.bottom}px ${r.left}px round 14px)`;
  }

  function enter() {
    const d = dialog.current!;
    d.showModal();
    document.documentElement.style.overflow = "hidden";
    setOpen(true);
    if (calm()) return;
    d.animate([{ clipPath: cardShape() }, { clipPath: "inset(0px 0px 0px 0px round 0px)" }], { duration: 680, easing: "cubic-bezier(0.76, 0, 0.18, 1)" });
    d.querySelector("[data-veil]")?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 620, easing: "ease-in" });
    d.querySelector("[data-stage]")?.animate(
      [{ opacity: 0, transform: "translateY(28px)" }, { opacity: 0, transform: "translateY(28px)", offset: 0.45 }, { opacity: 1, transform: "none" }],
      { duration: 950, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" },
    );
  }

  async function leave() {
    const d = dialog.current;
    if (!d?.open || busy.current) return;
    busy.current = true;
    if (!calm()) {
      d.querySelector("[data-veil]")?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: "ease-out", fill: "forwards" });
      d.animate([{ clipPath: "inset(0px 0px 0px 0px round 0px)" }, { clipPath: cardShape() }], { duration: 460, easing: "cubic-bezier(0.6, 0, 0.2, 1)", fill: "forwards" });
      await wait(450);
    }
    d.close();
    for (const a of d.getAnimations({ subtree: true })) a.cancel();
    busy.current = false;
  }

  /* ── Moving between slides ── */

  async function go(to: number) {
    if (busy.current) return;
    busy.current = true;
    const goingBack = to < index;
    if (!calm()) {
      slide.current?.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translateX(${goingBack ? 60 : -60}px)` }], { duration: 190, easing: "ease-in", fill: "forwards" });
      await wait(180);
    }
    setBack(goingBack);
    setErrors({});
    setIndex(to);
    busy.current = false;
  }

  function set(qid: string, value: AnswerValue) {
    setAnswers((a) => ({ ...a, [qid]: value }));
    setErrors((e) => (e[qid] ? { ...e, [qid]: "" } : e));
  }

  /** Picking an option is the answer, so move on once the choice has been seen. */
  async function pick(qid: string, value: number) {
    if (busy.current) return;
    set(qid, value);
    await wait(340);
    if (!last) await go(index + 1);
  }

  async function next() {
    const found: Record<string, string> = {};
    for (const q of step.questions) {
      const { error } = checkAnswer(q, answers[q.id], lang);
      if (error) found[q.id] = error;
    }
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      document.getElementById(`${id}-${first}`)?.focus();
      return;
    }
    if (last) await send();
    else await go(index + 1);
  }

  async function send() {
    setStatus("sending");
    const payload: Partial<LeadInput> = { name, email, goal, offer, pageType, answers, lang, company: company.current?.value ?? "" };
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, attribution: getAttribution() }),
      });
      const data = (await res.json()) as { ok: boolean; errors?: LeadErrors };
      if (res.ok && data.ok) {
        setStatus("sent");
        announceSent({ offer });
        track("form sent", { form: "application", page_type: pageType, offer, lang });
        return;
      }
      setStatus("error");
      const at = steps.findIndex((s) => s.questions.some((q) => data.errors?.answers?.[q.id]));
      if (at >= 0) {
        await go(at);
        setErrors(data.errors?.answers ?? {});
      }
    } catch {
      setStatus("error");
    }
  }

  function begin(e: FormEvent) {
    e.preventDefault();
    const bad = validateLead({ name, email, goal });
    const found: Record<string, string> = {};
    if (bad.name) found.name = errorText.name[lang];
    if (bad.email) found.email = errorText.email[lang];
    setErrors(found);
    if (found.name || found.email) {
      document.getElementById(`${id}-${found.name ? "name" : "email"}`)?.focus();
      return;
    }
    if (!begun) track("form started", { form: "application", page_type: pageType, offer, lang });
    setBegun(true);
    enter();
  }

  /** A to F picks an option, 1 to 0 picks on the scale, Cmd or Ctrl + Enter moves on from a long answer. */
  function onKey(e: KeyboardEvent) {
    const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      void next();
      return;
    }
    if (typing || sent || e.metaKey || e.ctrlKey || e.altKey || step.questions.length !== 1) return;
    const q = step.questions[0];
    if (q.type === "choice") {
      const n = e.key.length === 1 ? e.key.toLowerCase().charCodeAt(0) - 97 : -1;
      if (n >= 0 && n < (q.options?.length ?? 0)) void pick(q.id, n);
    } else if (q.type === "scale" && /^\d$/.test(e.key)) {
      void pick(q.id, Number(e.key) || 10);
    }
  }

  const field = cn(
    "w-full rounded-[4px] border px-4 py-3 text-[16px] outline-none transition-colors",
    dark
      ? "border-line-dark bg-charcoal-2 text-off-white placeholder:text-steel-light focus:border-blue-bright"
      : "border-line bg-paper text-charcoal placeholder:text-steel focus:border-blue",
  );
  const label = cn("text-[14px] font-semibold", dark ? "text-mist" : "text-charcoal");
  const cardError = cn("text-[13px]", dark ? "text-[#ff8a80]" : "text-red-700");

  return (
    <div ref={card} lang={lang} className="ph-no-capture">
      {sent ? (
        <div role="status" className="flex flex-col gap-2">
          <p className={cn("display text-[30px] leading-none", dark ? "text-off-white" : "text-charcoal")}>{ui.thanksTitle[lang]}</p>
          <p className={dark ? "text-mist" : "text-steel"}>{ui.thanks[1][lang]}</p>
        </div>
      ) : (
        <form onSubmit={begin} noValidate className="flex flex-col gap-4">
          {/* The switch floats so the intro wraps around it on phones. */}
          <div>
            <div className="float-right mb-1 ml-4"><LangSwitch lang={lang} onPick={setPicked} dark={dark} /></div>
            <p className={cn("text-[16px] leading-snug", dark ? "text-mist" : "text-steel")}>{ui.intro[lang]}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-name`} className={label}>{ui.name[lang]}</label>
              <input id={`${id}-name`} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder={ui.namePlaceholder[lang]} className={field} aria-invalid={!!errors.name} aria-describedby={errors.name ? `${id}-name-err` : undefined} />
              {errors.name && <p id={`${id}-name-err`} className={cardError}>{errors.name}</p>}
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-email`} className={label}>{ui.email[lang]}</label>
              <input id={`${id}-email`} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder={ui.emailPlaceholder[lang]} className={field} aria-invalid={!!errors.email} aria-describedby={errors.email ? `${id}-email-err` : undefined} />
              {errors.email && <p id={`${id}-email-err`} className={cardError}>{errors.email}</p>}
            </div>
          </div>
          {/* Honeypot: hidden from people, filled by bots */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label htmlFor={`${id}-company`}>Company</label>
            <input ref={company} id={`${id}-company`} tabIndex={-1} autoComplete="off" />
          </div>
          <button type="submit" className="group mt-1 inline-flex items-center justify-center gap-2 rounded-[4px] bg-blue px-7 py-4 font-mono text-[13px] uppercase tracking-[0.12em] text-white transition-colors hover:bg-blue-bright">
            {(begun ? ui.resume : ui.begin)[lang]}
            <Arrow className="transition-transform duration-300 group-hover:translate-x-1" />
          </button>
        </form>
      )}

      <dialog
        ref={dialog}
        aria-label={ui.title[lang]}
        onCancel={(e) => {
          e.preventDefault();
          void leave();
        }}
        onClose={() => {
          document.documentElement.style.overflow = "";
          setOpen(false);
        }}
        onKeyDown={onKey}
        className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-ink p-0 text-left text-off-white backdrop:bg-transparent"
      >
        {/* The photo drifts sideways as the application moves along. */}
        <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
          <div className="absolute inset-0 transition-transform duration-[1100ms] ease-out" style={{ transform: `scale(1.18) translateX(${5 - progress * 10}%)` }}>
            <Image src={image} alt="" fill sizes="100vw" unoptimized={image.startsWith("http")} className="object-cover object-[65%_30%] opacity-75" />
          </div>
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(9,16,28,0.94)_0%,rgba(9,16,28,0.8)_50%,rgba(9,16,28,0.5)_100%)] max-md:bg-ink/80" />
        </div>

        <div data-stage className="relative flex h-full flex-col" style={{ paddingTop: "env(safe-area-inset-top, 0px)", paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
          <div
            role="progressbar"
            aria-label={ui.title[lang]}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
            className="h-1 shrink-0 bg-white/10"
          >
            <div className="h-full origin-left bg-blue-bright transition-transform duration-700 ease-out" style={{ transform: `scaleX(${progress})` }} />
          </div>

          <div className="gutter flex h-[68px] shrink-0 items-center justify-between gap-4">
            <p className="eyebrow truncate text-blue-pale">{sent ? "The Fighting Therapist" : step.section[lang]}</p>
            <div className="flex items-center gap-3">
              {!sent && <LangSwitch lang={lang} onPick={setPicked} dark />}
              <button type="button" onClick={() => void leave()} aria-label={ui.close[lang]} className="grid h-11 w-11 place-items-center rounded-full border border-white/20 text-white transition-colors hover:border-white hover:bg-white/10">
                <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
              </button>
            </div>
          </div>

          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void next();
            }}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="gutter flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden">
              <div key={sent ? "sent" : step.id} ref={slide} className={cn("app-slide m-auto w-full max-w-[760px] py-6", back && "app-slide-back")}>
                {sent ? (
                  <Thanks lang={lang} onDone={() => void leave()} />
                ) : (
                  <div className={cn("flex flex-col", step.questions.length > 1 ? "gap-7" : "gap-8")}>
                    {step.questions.map((q) => (
                      <Ask
                        key={q.id}
                        id={`${id}-${q.id}`}
                        q={q}
                        lang={lang}
                        solo={step.questions.length === 1}
                        value={answers[q.id]}
                        error={errors[q.id]}
                        onChange={(v) => set(q.id, v)}
                        onPick={(v) => void pick(q.id, v)}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>

            {!sent && (
              <div className="gutter shrink-0 border-t border-white/10 bg-ink/60 py-4 backdrop-blur">
                <div className="mx-auto flex max-w-[760px] items-center justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => (index === 0 ? void leave() : void go(index - 1))}
                    className="inline-flex min-h-12 items-center gap-2 rounded-[4px] px-3 font-mono text-[12px] uppercase tracking-[0.12em] text-mist transition-colors hover:text-white"
                  >
                    <Arrow className="rotate-180" /> {ui.back[lang]}
                  </button>
                  <p className="font-mono text-[12px] tabular-nums text-steel-light" aria-live="polite">
                    <span className="sr-only">{ui.step[lang]} </span>
                    {index + 1} <span aria-hidden="true">/</span><span className="sr-only">{ui.of[lang]}</span> {steps.length}
                  </p>
                  <button type="submit" disabled={status === "sending"} className="inline-flex min-h-12 items-center gap-2 rounded-[4px] bg-blue px-5 font-mono text-[12px] uppercase tracking-[0.1em] text-white transition-colors hover:bg-blue-bright disabled:opacity-60 sm:px-7 sm:text-[13px]">
                    {status === "sending" ? ui.sending[lang] : last ? ui.submit[lang] : ui.next[lang]}
                    <Arrow className="max-sm:hidden" />
                  </button>
                </div>
                {status === "error" && !Object.values(errors).some(Boolean) && (
                  <p role="alert" className="mx-auto mt-3 max-w-[760px] text-[14px] text-[#ff8a80]">{ui.failed[lang]}</p>
                )}
              </div>
            )}
          </form>
        </div>
        {/* Card colour while it grows or shrinks, so the card itself seems to open up. */}
        <div data-veil aria-hidden="true" className={cn("pointer-events-none absolute inset-0 opacity-0", dark ? "bg-charcoal-2" : "bg-paper")} />
      </dialog>
    </div>
  );
}

function LangSwitch({ lang, onPick, dark }: { lang: Lang; onPick: (l: Lang) => void; dark: boolean }) {
  return (
    <div role="group" aria-label="Language / Langue" className={cn("flex shrink-0 overflow-hidden rounded-full border", dark ? "border-white/20" : "border-line")}>
      {(["en", "fr"] as const).map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          aria-pressed={lang === l}
          aria-label={l === "en" ? "English" : "Français"}
          onClick={() => onPick(l)}
          className={cn(
            "grid h-9 min-w-10 place-items-center px-2 font-mono text-[12px] uppercase transition-colors",
            lang === l ? "bg-blue text-white" : dark ? "text-mist hover:text-white" : "text-steel hover:text-charcoal",
          )}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

type AskProps = {
  id: string;
  q: Question;
  lang: Lang;
  /** Alone on its slide: the question is the headline. */
  solo: boolean;
  value: AnswerValue | undefined;
  error?: string;
  onChange: (v: AnswerValue) => void;
  onPick: (v: number) => void;
};

const optionBox = "rounded-[8px] border bg-white/[0.04] text-left backdrop-blur-sm transition-[border-color,background-color,transform] duration-200 hover:border-blue-bright hover:bg-blue/15 active:scale-[0.985]";

function Ask({ id, q, lang, solo, value, error, onChange, onPick }: AskProps) {
  const errorId = error ? `${id}-err` : undefined;
  const noteId = q.note ? `${id}-note` : undefined;
  const describedBy = [noteId, errorId].filter(Boolean).join(" ") || undefined;
  const size = solo ? "font-display text-[30px] font-bold leading-[1.08] sm:text-[42px]" : "text-[18px] font-semibold leading-snug sm:text-[20px]";
  const problem: ReactNode = error ? <p id={errorId} role="alert" className="text-[15px] text-[#ff8a80]">{error}</p> : null;
  const note: ReactNode = q.note && <p id={noteId} className="text-[15px] italic text-mist">{q.note[lang]}</p>;
  const optional = !q.required && <span className="text-[0.8em] font-normal text-steel-light"> ({ui.optional[lang]})</span>;

  if (q.type === "check") {
    return (
      <div className="flex flex-col gap-2">
        <label className={cn("flex cursor-pointer items-start gap-4 p-4", optionBox, value === true ? "border-blue-bright bg-blue/20" : "border-white/20")}>
          <input id={id} type="checkbox" checked={value === true} onChange={(e) => onChange(e.target.checked)} aria-invalid={!!error} aria-describedby={describedBy} className="mt-1 h-5 w-5 shrink-0 accent-blue" />
          <span className="text-[16px] leading-snug">
            {q.label[lang]}
            {optional}
            {q.note && <span id={noteId} className="mt-1 block text-[14px] italic text-mist">{q.note[lang]}</span>}
          </span>
        </label>
        {problem}
      </div>
    );
  }

  if (q.type === "choice" || q.type === "scale") {
    const scale = q.type === "scale";
    const options = scale ? Array.from({ length: 10 }, (_, i) => ({ value: i + 1, text: String(i + 1) })) : (q.options ?? []).map((o, i) => ({ value: i, text: o[lang] }));
    return (
      <div role="group" aria-labelledby={`${id}-title`} aria-describedby={describedBy} className="flex flex-col gap-7">
        <p id={`${id}-title`} data-title tabIndex={-1} className={cn(size, "outline-none")}>{q.label[lang]}{optional}</p>
        <div className={scale ? "grid grid-cols-5 gap-2 sm:grid-cols-10" : "grid gap-3"}>
          {options.map((o, i) => {
            const on = value === o.value;
            return (
              <button
                key={o.value}
                id={i === 0 ? id : undefined}
                type="button"
                aria-pressed={on}
                onClick={() => onPick(o.value)}
                style={{ "--i": i } as React.CSSProperties}
                className={cn(
                  "app-option",
                  optionBox,
                  on ? "border-blue-bright bg-blue/30" : "border-white/20",
                  scale ? "display grid min-h-14 place-items-center text-[24px]" : "flex min-h-14 items-center gap-4 px-4 py-3 text-[17px] leading-snug sm:text-[19px]",
                )}
              >
                {!scale && (
                  <span aria-hidden="true" className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-[4px] border font-mono text-[12px] transition-colors", on ? "border-blue-bright bg-blue text-white" : "border-white/25 text-mist")}>
                    {on ? <Tick className="h-3.5 w-3.5" /> : String.fromCharCode(65 + i)}
                  </span>
                )}
                {o.text}
              </button>
            );
          })}
        </div>
        {problem}
      </div>
    );
  }

  const shared = {
    id,
    value: typeof value === "string" ? value : "",
    placeholder: q.placeholder?.[lang],
    "aria-invalid": !!error,
    "aria-describedby": describedBy,
    className: cn(
      "w-full border-0 border-b-2 bg-transparent px-0 py-3 text-off-white outline-none transition-colors placeholder:text-steel-light focus:border-blue-bright",
      error ? "border-[#ff8a80]" : "border-white/25",
      solo ? "text-[20px] sm:text-[24px]" : "text-[18px] sm:text-[20px]",
    ),
  };
  return (
    <div className={cn("flex flex-col", solo ? "gap-5" : "gap-1")}>
      <label htmlFor={id} data-title tabIndex={-1} className={cn(size, "outline-none")}>{q.label[lang]}{optional}</label>
      {note}
      {q.type === "long" ? (
        <textarea {...shared} rows={solo ? 4 : 2} maxLength={2000} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input
          {...shared}
          type="text"
          inputMode={q.type === "number" ? "numeric" : undefined}
          maxLength={q.type === "number" ? 3 : 200}
          autoComplete={q.id === "country" ? "country-name" : q.id === "occupation" ? "organization-title" : "off"}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {problem}
    </div>
  );
}

function Tick({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
  );
}

function Thanks({ lang, onDone }: { lang: Lang; onDone: () => void }) {
  return (
    <div role="status" className="flex flex-col items-start gap-6">
      <svg viewBox="0 0 64 64" className="h-20 w-20 text-blue-bright" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="32" cy="32" r="29" pathLength={1} className="app-draw" />
        <path d="M20 33.5l8.5 8.5L45 25" pathLength={1} className="app-draw app-draw-late" />
      </svg>
      <h2 data-title tabIndex={-1} className="display text-[44px] leading-[0.92] outline-none sm:text-[68px]">{ui.thanksTitle[lang]}</h2>
      {ui.thanks.map((t) => (
        <p key={t.en} className="max-w-[52ch] text-[18px] leading-relaxed text-mist sm:text-[20px]">{t[lang]}</p>
      ))}
      <p className="text-[18px] font-semibold">Zack</p>
      <button type="button" onClick={onDone} className="inline-flex min-h-12 items-center rounded-[4px] border border-white/40 px-6 font-mono text-[13px] uppercase tracking-[0.12em] transition-colors hover:border-white hover:bg-white/10">
        {ui.done[lang]}
      </button>
    </div>
  );
}
