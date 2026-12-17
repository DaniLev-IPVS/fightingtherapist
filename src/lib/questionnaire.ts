import { errorText, steps, type Lang, type Question, type Step } from "@/content/questionnaire";

/** What the form sends, by question id: text, the number of the option picked, or a ticked box. */
export type AnswerValue = string | number | boolean;
export type AnswerInput = Record<string, AnswerValue | undefined>;
/** What the database keeps: the question and answer in the language they were read in. */
export type SavedAnswer = { id: string; question: string; answer: string };

export const isLang = (v: unknown): v is Lang => v === "en" || v === "fr";
const LIMIT: Partial<Record<Question["type"], number>> = { short: 200, long: 2000 };
const HANDLE = /^[\w.]{1,30}$/;
export const cleanHandle = (v: unknown) => (typeof v === "string" ? v.trim().replace(/^@/, "") : "");

/** The slides to show: the shared ones plus those of the program picked. */
export const stepsFor = (answers: AnswerInput): Step[] => steps.filter((s) => s.program === undefined || s.program === answers.program);

/** One answer, checked. Returns its readable text ("" when skipped) or an error. */
export function checkAnswer(q: Question, value: unknown, lang: Lang): { text: string; error?: string } {
  const missing = (error: string) => ({ text: "", error: q.required ? error : undefined });
  switch (q.type) {
    case "choice": {
      const option = typeof value === "number" ? q.options?.[value] : undefined;
      return option ? { text: option[lang] } : missing(errorText.choice[lang]);
    }
    case "scale":
      return Number.isInteger(value) && (value as number) >= 1 && (value as number) <= 10 ? { text: `${value} / 10` } : missing(errorText.choice[lang]);
    case "check":
      return value === true ? { text: lang === "fr" ? "Oui" : "Yes" } : missing(errorText.check[lang]);
    case "number": {
      const text = typeof value === "string" ? value.trim() : "";
      if (!text) return missing(errorText.age[lang]);
      const ok = /^\d{1,3}$/.test(text) && Number(text) >= 10 && Number(text) <= 110;
      return ok ? { text } : { text: "", error: errorText.age[lang] };
    }
    default: {
      const text = typeof value === "string" ? value.trim() : "";
      if (!text) return missing(errorText.required[lang]);
      if (text.length > (LIMIT[q.type] ?? 200)) return { text: "", error: errorText.long[lang] };
      if (q.id === "instagram" && !HANDLE.test(cleanHandle(text))) return { text: "", error: errorText.instagram[lang] };
      return { text };
    }
  }
}

/** The whole application. Only looks at questions this visitor was asked; anything else sent along is ignored. */
export function checkAnswers(input: unknown, lang: Lang) {
  const given = (input && typeof input === "object" ? input : {}) as AnswerInput;
  const errors: Record<string, string> = {};
  const answers: SavedAnswer[] = [];
  for (const q of stepsFor(given).flatMap((s) => s.questions)) {
    const { text, error } = checkAnswer(q, given[q.id], lang);
    if (error) errors[q.id] = error;
    else if (text) answers.push({ id: q.id, question: q.label[lang], answer: text });
  }
  return { errors, answers };
}
