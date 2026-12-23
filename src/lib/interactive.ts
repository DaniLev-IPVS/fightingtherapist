/** The interactive landing page's logic, shared by the page and the server so both ask and check the same things. */
import { areas, fieldErrors, flows, programQuestion, programs, sexQuestion, type Field, type InteractiveStep, type Program, type Sex } from "@/content/interactive";
import type { SavedAnswer } from "@/lib/questionnaire";

export const INTERACTIVE_PATH = "/go/interactive";

/** What the page sends. `picks` holds the number of the option picked, by question id. Areas look like "neck" or "knee:L". */
export type InteractiveInput = { sex: Sex; program: Program; areas: string[]; age: string; picks: Record<string, number> };

export const isProgram = (v: unknown): v is Program => typeof v === "string" && Object.hasOwn(programs, v);

const shown = (step: InteractiveStep, picks: Record<string, number>) => !step.when || step.when.is.includes(picks[step.when.id]);

/** The steps this visitor goes through, given what they answered so far. */
export const stepsFor = (program: Program, picks: Record<string, number>) => flows[program].filter((s) => shown(s, picks));

/* ── Areas ── */

const lower = (id: string) => areas[id].name.toLowerCase();
export const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function areaLabel(key: string) {
  const [id, side] = key.split(":");
  return `${side ? (side === "L" ? "left " : "right ") : ""}${lower(id)}`;
}

/** "your left knee and lower back", or a general phrase when it would get long. */
export function areasPhrase(keys: string[]) {
  if (!keys.length || keys.length > 2) return "the areas you picked";
  const ids = keys.map((k) => k.split(":")[0]);
  return `your ${keys.length === 2 && ids[0] === ids[1] ? `left and right ${lower(ids[0])}` : keys.map(areaLabel).join(" and ")}`;
}

function isArea(key: unknown): key is string {
  if (typeof key !== "string") return false;
  const [id, side, more] = key.split(":");
  if (more !== undefined || !Object.hasOwn(areas, id)) return false;
  return side === undefined || (!areas[id].center && (side === "L" || side === "R"));
}

/** Fills {areas} and {name} in. Without a name, "How old are you, {name}?" becomes "How old are you?". */
export function fill(text: string, { areas: keys, name }: { areas: string[]; name?: string }) {
  return text.replace("{areas}", areasPhrase(keys)).replace(", {name}", name ? `, ${name}` : "");
}

/* ── Checks ── */

export function fieldError(id: Field, value: unknown): string | undefined {
  const v = typeof value === "string" ? value.trim() : "";
  const ok = {
    name: () => v.length >= 2 && v.length <= 120,
    age: () => /^\d{1,3}$/.test(v) && Number(v) >= 8 && Number(v) <= 110,
    email: () => v.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v),
    phone: () => /^[+()\-.\s\d]{7,25}$/.test(v) && v.replace(/\D/g, "").length >= 10,
  }[id]();
  return ok ? undefined : fieldErrors[id];
}

/**
 * Every question this visitor was asked, with its answer, in the order they saw it.
 * Name, email and phone are left to the lead's own fields. Answers to questions they
 * weren't asked are ignored; a missing or made-up answer is an error.
 */
export function checkInteractive(input: unknown): { errors: Record<string, string>; answers: SavedAnswer[] } {
  const given = (input && typeof input === "object" ? input : {}) as Partial<InteractiveInput>;
  const errors: Record<string, string> = {};
  const answers: SavedAnswer[] = [];
  const sex = given.sex === "m" || given.sex === "f" ? given.sex : null;
  if (!sex) errors.sex = "Pick one.";
  if (!isProgram(given.program)) errors.program = "Pick one.";
  if (!sex || !isProgram(given.program)) return { errors, answers };

  const keys = Array.isArray(given.areas) ? [...new Set(given.areas.filter(isArea))] : [];
  const picks: Record<string, number> = given.picks && typeof given.picks === "object" ? given.picks : {};
  answers.push({ id: "sex", question: sexQuestion.question.replace(/^First, a/, "A"), answer: sexQuestion.options[sex] });
  answers.push({ id: "program", question: programQuestion, answer: programs[given.program].name });

  for (const step of stepsFor(given.program, picks)) {
    if (step.kind === "choice") {
      const option = Number.isInteger(picks[step.id]) ? step.options[picks[step.id]] : undefined;
      if (option) answers.push({ id: step.id, question: fill(step.question, { areas: keys }), answer: option });
      else errors[step.id] = "Pick one.";
    } else if (step.kind === "map") {
      if (keys.length) answers.push({ id: step.id, question: step.question, answer: keys.map((k) => capital(areaLabel(k))).join(", ") });
      else errors[step.id] = "Pick at least one spot.";
    } else if (step.kind === "field" && step.id === "age") {
      const error = fieldError("age", given.age);
      if (error) errors.age = error;
      else answers.push({ id: "age", question: fill(step.question, { areas: keys }), answer: given.age!.trim() });
    }
  }
  return { errors, answers };
}
