import { useState } from "react";
import { displayQuestion, teachBackBankFor } from "../../progress/teachBack";
import { recordTeachBack } from "../../progress/store";
import type { ProgressScope } from "../../progress/scope";
import type { TeachBackQuestion, TeachBackKeyPoint } from "../../data/teachBack";

interface Props {
  scope: ProgressScope;
  experimentId: string;
}

/**
 * Teach Back v1: the student explains a concept in their own words, then compares it
 * with source-linked key points. Self-review only. It does not affect credit, mastery
 * or the viva.
 */
export default function TeachBackPanel({ scope, experimentId }: Props) {
  const bank = teachBackBankFor(experimentId);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [ticked, setTicked] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [turns, setTurns] = useState<{ speaker: "junior" | "student"; text: string; modality: "typed" }[]>([]);
  const [reviews, setReviews] = useState<{ questionId: string; shownKeyPointIds: string[]; tickedKeyPointIds: string[] }[]>([]);

  if (!bank || bank.questions.length === 0) return null;

  const raw: TeachBackQuestion = bank.questions[index];
  const q = displayQuestion(raw);
  const points: TeachBackKeyPoint[] = q.keyPoints;
  const hasNext = index < bank.questions.length - 1;

  const reveal = () => {
    setTurns((t) => [
      ...t,
      { speaker: "junior", text: q.prompt, modality: "typed" },
      { speaker: "student", text: answer.trim() || "(no answer typed)", modality: "typed" },
    ]);
    setRevealed(true);
  };

  const finish = () => {
    const review = {
      questionId: q.id,
      shownKeyPointIds: points.map((p) => p.id),
      tickedKeyPointIds: ticked,
    };
    const nextReviews = [...reviews, review];
    setReviews(nextReviews);
    if (!hasNext) {
      recordTeachBack({ scope, experimentId, turns, reviews: nextReviews });
      setSaved(true);
      return;
    }
    setIndex(index + 1);
    setAnswer("");
    setRevealed(false);
    setTicked([]);
  };

  const toggle = (id: string) =>
    setTicked((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  return (
    <section aria-labelledby="teach-back-heading" className="mt-8 rounded-[24px] border border-clay p-6 sm:p-8">
      <h2 id="teach-back-heading" className="text-sm font-medium text-ink">Teach it back</h2>
      <p className="mt-2 text-xs leading-relaxed text-smoke">
        Self-review. Not graded. It does not change your credit, mastery or viva.
      </p>

      {saved ? (
        <p role="status" className="mt-4 text-sm text-ink">Saved on this device. Nothing was marked.</p>
      ) : (
        <>
          <p className="mt-4 text-sm text-ink">
            <strong>Junior:</strong> {q.prompt}
          </p>
          <label htmlFor="teach-back-answer" className="mt-4 block text-xs text-smoke">
            Your explanation, in your own words
          </label>
          <textarea
            id="teach-back-answer"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            disabled={revealed}
            rows={4}
            className="mt-2 w-full max-w-full rounded-2xl border border-clay bg-white/70 p-3 text-sm text-ink"
          />
          {!revealed ? (
            <button type="button" onClick={reveal} className="mt-4 min-h-[44px] cursor-pointer rounded-full bg-ink px-6 py-3 text-[13px] font-semibold text-bone transition-colors duration-300 hover:bg-ember-deep">
              Compare with source points
            </button>
          ) : (
            <>
              <p className="mt-4 text-sm text-ink">
                Source-linked points. Tick the ones your explanation covered. Ticks are your own
                view and are not checked.
              </p>
              <ul className="mt-3 space-y-2">
                {points.map((p) => (
                  <li key={p.id}>
                    <label className="flex min-h-[44px] items-start gap-3 text-sm text-ink">
                      <input
                        type="checkbox"
                        checked={ticked.includes(p.id)}
                        onChange={() => toggle(p.id)}
                      />
                      <span>{p.text}</span>
                    </label>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-smoke">
                Source: {q.sourceId}
              </p>
              <button type="button" onClick={finish} className="mt-5 min-h-[44px] cursor-pointer rounded-full bg-ink px-6 py-3 text-[13px] font-semibold text-bone transition-colors duration-300 hover:bg-ember-deep">
                {hasNext ? "Next question" : "Save self-review"}
              </button>
            </>
          )}
        </>
      )}
    </section>
  );
}
