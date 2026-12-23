/** Shared lead shape and validation for the form and the API route. */
import type { Lang } from "@/content/questionnaire";
import { checkInteractive, fieldError, type InteractiveInput } from "@/lib/interactive";
import { checkAnswers, isLang, type AnswerInput } from "@/lib/questionnaire";

export const GOALS = [
  { value: "rehab", label: "Rehab an injury" },
  { value: "training", label: "Get stronger / 1:1 coaching" },
  { value: "nutrition", label: "Lose fat / nutrition" },
  { value: "fight-camp", label: "Fight camp weight cut" },
  { value: "group", label: "10-week group program" },
  { value: "other", label: "Not sure yet" },
] as const;

export type GoalValue = (typeof GOALS)[number]["value"];

/** The program a goal stands for, as named on the site. Goals without a program keep their form label. */
const PROGRAMS: Partial<Record<GoalValue, string>> = { rehab: "Back to Action", "fight-camp": "Fighter Performance", nutrition: "Strength & Transformation" };
export const programLabel = (goal: string) => PROGRAMS[goal as GoalValue] ?? GOALS.find((g) => g.value === goal)?.label ?? goal;

export type LeadInput = {
  name: string;
  email: string;
  phone?: string;
  goal: GoalValue;
  message?: string;
  offer?: string;
  pageType?: "home" | "contact" | "programs" | "sales" | "landing" | "interactive" | "other";
  /** The advanced form only: the coaching application in src/content/questionnaire.ts, and the language it was filled in. */
  answers?: AnswerInput;
  lang?: Lang;
  /** The interactive landing page only: its questions are in src/content/interactive.ts. */
  interactive?: InteractiveInput;
  attribution?: unknown;
  company?: string; // honeypot, must stay empty
};

export type LeadErrors = Partial<Record<"name" | "email" | "phone" | "goal" | "message", string>> & { answers?: Record<string, string> };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateLead(input: Partial<LeadInput>): LeadErrors {
  const errors: LeadErrors = {};
  const name = (input.name ?? "").trim();
  const email = (input.email ?? "").trim();
  const phone = (input.phone ?? "").trim();
  if (name.length < 2) errors.name = "Enter your name.";
  else if (name.length > 120) errors.name = "Keep your name under 120 characters.";
  if (!EMAIL.test(email)) errors.email = "Enter an email like name@example.com.";
  if (phone && !/^[+()\-.\s\d]{7,25}$/.test(phone)) errors.phone = "Enter a phone number with digits only.";
  if (!GOALS.some((g) => g.value === input.goal)) errors.goal = "Pick what you need help with.";
  if ((input.message ?? "").length > 2000) errors.message = "Keep your message under 2,000 characters.";
  // Basic forms send no answers at all.
  if (input.answers) {
    const answers = checkAnswers(input.answers, isLang(input.lang) ? input.lang : "en").errors;
    if (Object.keys(answers).length) errors.answers = answers;
  }
  if (input.interactive) {
    const answers = checkInteractive(input.interactive).errors;
    if (Object.keys(answers).length) errors.answers = answers;
    if (input.interactive.program !== input.goal) errors.goal = "Pick what you need help with.";
    errors.phone ??= fieldError("phone", phone);
    if (!errors.phone) delete errors.phone;
  }
  return errors;
}
