import type { SavedAnswer } from "@/lib/questionnaire";

/** Every question the lead was asked and their answer: the coaching application or the interactive landing page. */
export function LeadAnswers({ answers }: { answers: SavedAnswer[] }) {
  return (
    <dl className="flex flex-col gap-4">
      {answers.map((a) => (
        <div key={a.id} className="flex flex-col gap-0.5">
          <dt className="text-[14px] leading-snug text-steel">{a.question}</dt>
          <dd className="whitespace-pre-wrap break-words text-[16px] font-semibold leading-snug text-charcoal">{a.answer}</dd>
        </div>
      ))}
    </dl>
  );
}
