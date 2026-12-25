import ExperimentShell from "../components/experiment/ExperimentShell";
import { findDevelopmentExperiment, findExperiment } from "../data/experiments";
import { ProgressScopeContext, type ProgressScope } from "../progress/scope";

/** /lab/experiment/[experimentId] — rendered entirely by the reusable engine. */
export default function Experiment({
  slug,
  scope,
}: {
  slug: string;
  /** Launch context. Missing or unknown launch context is general practice. */
  scope: ProgressScope;
}) {
  /* Internal demonstrations are reachable only in development builds. */
  const experiment =
    findExperiment(slug) ??
    (import.meta.env.DEV ? findDevelopmentExperiment(slug) : undefined);

  if (!experiment) {
    return (
      <section
        className="container flex min-h-[60vh] flex-col items-center justify-center py-24 text-center"
        aria-labelledby="exp-missing"
      >
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.32em] text-smoke">
          Experiment not found
        </p>
        <h1
          id="exp-missing"
          className="mt-6 text-4xl font-semibold leading-[1.05] tracking-[-0.03em] text-ink sm:text-5xl"
        >
          This experiment doesn't exist
          <span className="text-ember">.</span>
        </h1>
        <a
          href="#/lab"
          className="mt-10 inline-flex items-center gap-2.5 rounded-full bg-ink px-8 py-4 text-sm font-semibold text-bone transition-colors duration-300 hover:bg-ember-deep"
        >
          Back to the Lab
        </a>
      </section>
    );
  }

  /* Keyed by id so switching experiments rebuilds fresh simulation state. */
  return (
    <ProgressScopeContext.Provider value={scope}>
      <ExperimentShell key={experiment.id} experiment={experiment} scope={scope} />
    </ProgressScopeContext.Provider>
  );
}
