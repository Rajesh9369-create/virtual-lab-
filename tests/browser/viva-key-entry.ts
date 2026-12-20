/* Answer key for the browser viva driver. Bundled at run time by viva-mastery.cjs.
 * It reads the application's own question banks, so the driver answers the way a
 * student who knows the material would: by choosing the option the bank marks correct.
 * Nothing here writes to application state or to stored progress. */
import { VIVA_BANKS } from "../../src/data/viva.ts";
import { TITRATION_EXPERIMENT, DILUTION_EXPERIMENT } from "../../src/data/experiments.ts";

const questionsFor = (experimentId: string) =>
  VIVA_BANKS[experimentId].questions.map((q) => ({
    id: q.id,
    type: q.type,
    prompt: q.prompt,
    concept: q.concept,
    options: (q.options ?? []).map((o) => ({ text: o.text, correct: Boolean(o.correct) })),
    sequence: q.sequence ?? null,
  }));

export const KEY = {
  titration: { experimentId: TITRATION_EXPERIMENT.id, questions: questionsFor(TITRATION_EXPERIMENT.id) },
  dilution: { experimentId: DILUTION_EXPERIMENT.id, questions: questionsFor(DILUTION_EXPERIMENT.id) },
};
