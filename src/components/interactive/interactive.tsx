"use client";

import "./interactive.css";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type PointerEvent } from "react";
import { areaGroups, areas as AREAS, page, programQuestion, programs, reviewFor, sexQuestion, text, type Field, type Program, type Sex } from "@/content/interactive";
import { site } from "@/content/site";
import { track } from "@/lib/analytics";
import { getAttribution } from "@/lib/attribution";
import { areaLabel, capital, fieldError, fill, stepsFor } from "@/lib/interactive";
import type { LeadInput } from "@/lib/leads";
import { cn } from "@/components/ui";
import { PHOTO, spots, type View } from "./spots";

type Offer = { program: Program; slug: string };
type State = { at: number; sex: Sex | null; program: Program | null; view: View; areas: string[]; picks: Record<string, number>; fields: Record<Field, string> };
const EMPTY: State = { at: 0, sex: null, program: null, view: "f", areas: [], picks: {}, fields: { name: "", age: "", email: "", phone: "" } };

/** Before a program's own steps: male or female, then which program. */
const FIRST = 2;
const INPUTS: Record<Field, { type: string; autoComplete?: string; inputMode?: "numeric" }> = {
  name: { type: "text", autoComplete: "given-name" },
  age: { type: "text", inputMode: "numeric" },
  email: { type: "email", autoComplete: "email" },
  phone: { type: "tel", autoComplete: "tel" },
};

function useMedia(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const m = window.matchMedia(query);
      m.addEventListener("change", onChange);
      return () => m.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/**
 * The interactive landing page: one question at a time beside an athlete who changes with the
 * program (points to tap, a body that changes shape, shadowboxing). The last answer sends
 * everything to /api/leads as a lead for the program picked.
 */
export function Interactive({ offers }: { offers: Offer[] }) {
  const [s, setState] = useState(EMPTY);
  const [error, setError] = useState<string>();
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  /** The program being pointed at, so its body shows before it's picked. */
  const [peek, setPeek] = useState<Program | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const company = useRef<HTMLInputElement>(null);
  const sending = useRef(false);
  const moved = useRef(false);
  const wide = useMedia("(min-width: 900px)");

  const steps = s.program ? stepsFor(s.program, s.picks) : [];
  const step = s.at >= FIRST ? steps[s.at - FIRST] : undefined;
  const done = s.program !== null && s.at === FIRST + steps.length;
  const onMap = step?.kind === "map";
  const mode = s.at === 1 && peek ? peek : s.program;
  const set = (patch: Partial<State>) => setState((now) => ({ ...now, ...patch }));

  // Each new screen starts at the top, on its field or its question.
  useEffect(() => {
    if (!moved.current) return;
    window.scrollTo({ top: 0, behavior: "instant" });
    root.current?.querySelector<HTMLElement>(".panel .field, .panel h2[tabindex]")?.focus({ preventScroll: true });
  }, [s.at, status]);

  /** Moves one step on, with what was just answered. The step after the last question sends it all. */
  function forward(patch: Partial<State> = {}) {
    const next = { ...s, ...patch, at: s.at + 1 };
    moved.current = true;
    setError(undefined);
    setPeek(null);
    setState(next);
    if (next.program && next.at === FIRST + stepsFor(next.program, next.picks).length) void send(next);
  }

  function back() {
    setError(undefined);
    setStatus("idle");
    set({ at: Math.max(0, s.at - 1) });
  }

  function restart() {
    setError(undefined);
    setStatus("idle");
    setState(EMPTY);
  }

  function pickSex(sex: Sex) {
    if (!moved.current) track("form started", { form: "interactive", page_type: "interactive" });
    // Fetched early so the loops are ready when a program is pointed at.
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      for (const clip of ["transform", "fight"]) void fetch(`/interactive/${clip}-${sex}.mp4`).catch(() => {});
    }
    forward({ sex });
  }

  async function send(all: State) {
    if (sending.current || !all.program || !all.sex) return;
    sending.current = true;
    setStatus("sending");
    const payload: LeadInput = {
      name: all.fields.name.trim(),
      email: all.fields.email.trim(),
      phone: all.fields.phone.trim(),
      goal: all.program,
      offer: offers.find((o) => o.program === all.program)?.slug ?? all.program,
      pageType: "interactive",
      interactive: { sex: all.sex, program: all.program, areas: all.areas, age: all.fields.age, picks: all.picks },
      attribution: getAttribution(),
      company: company.current?.value ?? "",
    };
    try {
      const res = await fetch("/api/leads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const ok = res.ok && ((await res.json()) as { ok: boolean }).ok;
      setStatus(ok ? "sent" : "failed");
      if (ok) track("form sent", { form: "interactive", page_type: "interactive" });
    } catch {
      setStatus("failed");
    } finally {
      sending.current = false;
    }
  }

  function submitField(e: FormEvent, id: Field) {
    e.preventDefault();
    const bad = fieldError(id, s.fields[id]);
    if (!bad) return forward({ fields: { ...s.fields, [id]: s.fields[id].trim() } });
    setError(bad);
    root.current?.querySelector<HTMLElement>(".panel .field")?.focus();
  }

  /* ── Areas: a point is one side, a name in the list is both ── */

  function tapPoint(id: string, side: string) {
    const key = side ? `${id}:${side}` : id;
    // Past the body map there's no way to continue with nothing picked, so the last one stays.
    if (!onMap && s.areas.length === 1 && s.areas[0] === key) return;
    set({ areas: s.areas.includes(key) ? s.areas.filter((k) => k !== key) : [...s.areas.filter((k) => k !== id), key] });
  }

  function tapName(id: string) {
    const same = (k: string) => k.split(":")[0] === id;
    if (s.areas.some(same)) return set({ areas: s.areas.filter((k) => !same(k)) });
    const here = spots[`${s.sex ?? "m"}-${s.view}`];
    set({ areas: [...s.areas, id], view: here[id] ? s.view : s.view === "f" ? "b" : "f" });
  }

  const hover = (program: Program | null) => (e: PointerEvent) => {
    if (e.pointerType !== "touch") setPeek(program);
  };

  const total = FIRST + (s.program ? steps.length : 12);
  const continueLabel = s.areas.length === 1 ? `Continue with ${areaLabel(s.areas[0])}` : `Continue with ${s.areas.length} areas`;
  const filled = (q: string) => fill(q, { areas: s.areas, name: s.fields.name.trim() });
  const screen = s.at === 0 ? "start" : cn(onMap ? "map" : "going", mode && `p-${mode}`);

  return (
    <div ref={root} className={cn("finder ph-no-capture", screen)}>
      <header className="top">
        <div>
          <Link href="/" aria-label={`${site.name}, home`}>
            <Image src="/images/logo-light.png" alt={site.name} width={96} height={67} preload />
          </Link>
          {s.at > 0 && status !== "sending" && status !== "sent" && <button type="button" className="again l" onClick={back}>← {text.back}</button>}
          {s.at > 0 && status !== "sending" && <button type="button" className="again r" onClick={restart}>{text.restart}</button>}
        </div>
      </header>

      <div className="cols">
        {s.at === 0 && <h1>{page.title}</h1>}
        {s.sex && s.at > 0 && (
          <div className="stage">
            {onMap && <h2 className="phone-only">{step.question}</h2>}
            {mode === "rehab" && (
              <div className="tools">
                <div className="seg" role="group" aria-label="View">
                  {(["f", "b"] as const).map((v) => (
                    <button key={v} type="button" aria-pressed={s.view === v} onClick={() => set({ view: v })}>{v === "f" ? text.front : text.rear}</button>
                  ))}
                </div>
              </div>
            )}
            <Figure sex={s.sex} mode={mode} view={s.view} areas={s.areas} live={onMap || (wide && (step?.kind === "choice" || step?.kind === "field"))} onTap={tapPoint} />
            {mode === "rehab" && <p className="key"><span><i />Muscles</span><span className="joint"><i />Joints</span></p>}
            {onMap && s.areas.length > 0 && <button type="button" className="cta phone-only" onClick={() => forward()}>{continueLabel}</button>}
          </div>
        )}

        <section className="panel" aria-label="Questions">
          {s.at > 0 && !done && (
            <div className="prog" role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((s.at / total) * 100)}>
              <i style={{ width: `${(s.at / total) * 100}%` }} />
            </div>
          )}

          {s.at === 0 && (
            <>
              <h2 tabIndex={-1}>{sexQuestion.question}</h2>
              <div className="who">
                {(["m", "f"] as const).map((v) => (
                  <button key={v} type="button" onClick={() => pickSex(v)}>
                    <Image src={`/interactive/body-${v}-f.jpg`} alt="" width={PHOTO.width} height={PHOTO.height} sizes="(min-width: 700px) 320px, 45vw" preload />
                    <b>{sexQuestion.options[v]}</b>
                  </button>
                ))}
              </div>
            </>
          )}

          {s.at === 1 && (
            <>
              <h2 tabIndex={-1}>{programQuestion}</h2>
              <div className="opts">
                {offers.map(({ program }) => (
                  <button
                    key={program}
                    type="button"
                    className="opt pic"
                    aria-pressed={s.program === program}
                    onPointerEnter={hover(program)}
                    onPointerLeave={hover(null)}
                    onClick={() => forward(s.program === program ? {} : { program, picks: {}, areas: [], view: "f" })}
                  >
                    <Image src={`/interactive/program-${program}.jpg`} alt="" width={184} height={138} />
                    <div>
                      <b>{programs[program].name}</b>
                      <span>{programs[program].sub}</span>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}

          {step?.kind === "choice" && (
            <>
              <h2 tabIndex={-1}>{filled(step.question)}</h2>
              {step.sub && <p className="sub">{step.sub}</p>}
              <div className="opts">
                {step.options.map((o, i) => (
                  <button key={o} type="button" className="opt" aria-pressed={s.picks[step.id] === i} onClick={() => forward({ picks: { ...s.picks, [step.id]: i } })}>
                    <b>{o}</b>
                  </button>
                ))}
              </div>
            </>
          )}

          {step?.kind === "field" && (
            <form key={step.id} noValidate onSubmit={(e) => submitField(e, step.id)}>
              <h2><label htmlFor={`fi-${step.id}`}>{filled(step.question)}</label></h2>
              <input
                id={`fi-${step.id}`}
                className="field"
                {...INPUTS[step.id]}
                maxLength={200}
                value={s.fields[step.id]}
                onChange={(e) => {
                  set({ fields: { ...s.fields, [step.id]: e.target.value } });
                  setError(undefined);
                }}
                aria-invalid={!!error}
                aria-describedby="fi-error"
              />
              <p className="er" id="fi-error" role="alert">{error}</p>
              <button type="submit" className="cta">{text.next}</button>
              {step.id !== "age" && (
                <p className="note">
                  {text.contactNote}{" "}
                  <Link href="/privacy" target="_blank">{text.privacy}</Link>
                </p>
              )}
            </form>
          )}

          {step?.kind === "map" && (
            <>
              <h2 className="wide-only" tabIndex={-1}>{step.question}</h2>
              <p className="sub">{step.sub}</p>
              <p className="picked" role="status">{s.areas.length ? s.areas.map((k) => capital(areaLabel(k))).join(", ") : text.nothingPicked}</p>
              <button type="button" className="cta" disabled={!s.areas.length} onClick={() => forward()}>{text.next}</button>
              <details>
                <summary>{text.list}</summary>
                {areaGroups.map((g) => (
                  <div key={g.kind}>
                    <p className="grp">{g.label}</p>
                    <div className="chips">
                      {Object.entries(AREAS).filter(([, a]) => a.kind === g.kind).map(([id, a]) => (
                        <button key={id} type="button" className="chip" aria-pressed={s.areas.some((k) => k.split(":")[0] === id)} onClick={() => tapName(id)}>{a.name}</button>
                      ))}
                    </div>
                  </div>
                ))}
              </details>
            </>
          )}

          {step?.kind === "alert" && (
            <>
              <h2 tabIndex={-1}>{text.alertTitle}</h2>
              <Urgent />
              <button type="button" className="cta" onClick={() => forward()}>{text.alertNext}</button>
            </>
          )}

          {done && status === "failed" && (
            <>
              <h2 tabIndex={-1}>{text.failedTitle}</h2>
              <p className="sub">{text.failed}</p>
              <button type="button" className="cta" onClick={() => void send(s)}>{text.retry}</button>
              <Contact />
            </>
          )}
          {done && (status === "sending" || status === "idle") && <h2 tabIndex={-1} role="status">{text.sending}…</h2>}
          {done && status === "sent" && s.program && (
            <Result program={s.program} slug={offers.find((o) => o.program === s.program)?.slug ?? s.program} name={s.fields.name.trim()} areas={s.areas} want={s.picks.want} urgent={steps.some((x) => x.kind === "alert")} />
          )}
        </section>
      </div>

      {/* Honeypot: hidden from people, filled by bots */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="fi-company">Company</label>
        <input ref={company} id="fi-company" tabIndex={-1} autoComplete="off" />
      </div>
    </div>
  );
}

/* ── The athlete ── */

type FigureProps = { sex: Sex; mode: Program | null; view: View; areas: string[]; live: boolean; onTap: (id: string, side: string) => void };

function Figure({ sex, mode, view, areas, live, onTap }: FigureProps) {
  const calm = useMedia("(prefers-reduced-motion: reduce)");
  const [playing, setPlaying] = useState<string | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const clip = mode === "nutrition" ? `transform-${sex}` : mode === "fight-camp" ? `fight-${sex}` : null;
  const shown: View = mode === "rehab" ? view : "f";
  const who = sex === "m" ? "Male" : "Female";

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    v.muted = true;
    v.play().catch(() => {});
  }, [clip, calm]);

  return (
    <div className="fig">
      {(["f", "b"] as const).map((v) => (
        <Image
          key={`${sex}-${v}`}
          src={`/interactive/body-${sex}-${v}.jpg`}
          alt={v === shown && !clip ? `${who} athlete, ${v === "f" ? "front" : "back"} view` : ""}
          fill
          sizes="(min-width: 900px) 360px, 320px"
          loading="eager"
          className={cn((v !== shown || mode === "fight-camp") && "off")}
        />
      ))}
      {mode === "fight-camp" && <Image key={`fight-${sex}`} src={`/interactive/fight-${sex}.jpg`} alt={`${who} athlete in a fighting stance`} fill sizes="(min-width: 900px) 360px, 320px" loading="eager" className="still" />}
      {clip && !calm && (
        <video
          // Its own key: sharing one with the fight photo left that photo on screen in the other programs.
          key={`clip-${clip}`}
          ref={video}
          src={`/interactive/${clip}.mp4`}
          muted
          loop
          playsInline
          preload="auto"
          aria-label={mode === "fight-camp" ? "Athlete shadowboxing" : "Body changing from heavier to average, lean and muscular"}
          onPlaying={() => setPlaying(clip)}
          className={cn(playing === clip && "on")}
        />
      )}
      {mode === "rehab" &&
        Object.entries(spots[`${sex}-${shown}`]).flatMap(([id, points]) =>
          points.map(([x, y], i) => {
            // The athlete faces us from the front, so their right side is on our left.
            const side = AREAS[id].center ? "" : (i === 0) === (shown === "f") ? "R" : "L";
            const key = side ? `${id}:${side}` : id;
            const on = areas.includes(id) || areas.includes(key);
            return (
              <button
                key={key}
                type="button"
                className={cn("hs", AREAS[id].kind, on && "sel")}
                style={{ left: `${(x / PHOTO.width) * 100}%`, top: `${(y / PHOTO.height) * 100}%` }}
                aria-pressed={on}
                aria-label={capital(areaLabel(key))}
                disabled={!live}
                onClick={() => onTap(id, side)}
              >
                <i />
                <b>{AREAS[id].name}</b>
              </button>
            );
          }),
        )}
    </div>
  );
}

/* ── Last screen ── */

function Urgent() {
  return <p className="alert"><b>{text.alertLead}</b> {text.alert}</p>;
}

function Contact() {
  return (
    <p className="note">
      {text.questions} <a href={`mailto:${site.email}`}>{site.email}</a> · <a href={site.phoneHref}>{site.phone}</a>
    </p>
  );
}

function Result({ program, slug, name, areas, want, urgent }: { program: Program; slug: string; name: string; areas: string[]; want?: number; urgent: boolean }) {
  const p = programs[program];
  const review = reviewFor(program, areas, want);
  return (
    <>
      {urgent && <Urgent />}
      <div className={cn("res", program)}>
        <p>{name}, {text.yourProgram}</p>
        <h2 tabIndex={-1}>{p.name}</h2>
        <p>{fill(p.blurbs?.[want ?? -1] ?? p.blurb, { areas })}</p>
      </div>
      <h3>{text.nextTitle}</h3>
      <ol className="steps">
        <li>{text.sent}</li>
        <li>{p.start}</li>
      </ol>
      <blockquote className="rev">
        <p>“{review.quote}”</p>
        <footer>{review.name}, Google review</footer>
      </blockquote>
      <Link className="cta" href={`/programs/${slug}`}>Read about {p.name}</Link>
      <Contact />
      {program === "rehab" && <p className="note">{text.disclaimer}</p>}
    </>
  );
}
