import SectionHeader from "./SectionHeader";
import RouteLink from "./RouteLink";
import { PUBLIC_LIBRARY } from "../data/experiments";
import { PRESENTATION } from "../data/presentation";
import Reveal from "./Reveal";
import { GRID_STYLE } from "./HeroVisual";

const CAPABILITIES = [
  { verb: "Prepare", line: "Set up apparatus, reagents and conditions." },
  { verb: "Perform", line: "Run the procedure, step by step." },
  { verb: "Observe", line: "Watch reactions and changes unfold." },
  { verb: "Calculate", line: "Work through the mathematics of the result." },
  { verb: "Interpret", line: "Read the data and draw conclusions." },
  { verb: "Receive feedback", line: "Guided correction at every step." },
  { verb: "Demonstrate", line: "Show and defend your understanding." },
];

/* Counts come from the registry, never from fixed copy. */
const LIVE = PUBLIC_LIBRARY.filter((e) => e.status === "AVAILABLE");
const LIVE_PRACTICALS = LIVE.filter(
  (e) => e.experiment && PRESENTATION[e.experiment.id]?.kind === "interactive-practical"
).length;
const LIVE_OTHER = LIVE.length - LIVE_PRACTICALS;
const LIVE_COUNT = LIVE.length;
const LIVE_TEXT = `${LIVE_PRACTICALS} working bench practical${LIVE_PRACTICALS === 1 ? "" : "s"} and ${LIVE_OTHER} educational simulation${LIVE_OTHER === 1 ? "" : "s"} or clinical learning ${LIVE_OTHER === 1 ? "activity" : "activities"} ${LIVE_OTHER === 1 ? "is" : "are"} available now`;

export default function LabPreview() {
  return (
    <section
      aria-labelledby="lab-preview-heading"
      className="border-t border-clay/70 bg-sand/40"
    >
      <div className="container py-20 lg:py-28">
        <SectionHeader
          id="lab-preview-heading"
          index="05"
          eyebrow="Virtual Lab Preview"
          title="Inside the virtual lab."
          copy="Working bench practicals and educational simulations are available today. More practicals are added as their sources are verified."
        />

        <div className="mt-16 grid items-stretch gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
          {/* Capability list */}
          <Reveal>
            <ol
              className="border-t border-clay/70"
              aria-label="What students will be able to do"
            >
              {CAPABILITIES.map((cap, i) => (
                <li
                  key={cap.verb}
                  className="grid gap-1 border-b border-clay/70 py-4 sm:grid-cols-[150px_1fr] sm:gap-6 sm:py-5"
                >
                  <span className="flex items-baseline gap-4 sm:block">
                    <span className="font-mono text-[10px] tracking-[0.22em] text-smoke/70 sm:mb-1.5 sm:block">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="text-base font-semibold text-ink sm:text-lg">
                      {cap.verb}
                    </span>
                  </span>
                  <span className="pt-0.5 text-sm leading-relaxed text-smoke sm:pt-1">
                    {cap.line}
                  </span>
                </li>
              ))}
            </ol>
          </Reveal>

          {/* Status panel */}
          <Reveal delay={120}>
            <div className="relative flex h-full flex-col overflow-hidden rounded-[28px] border border-clay bg-gradient-to-b from-white to-sand shadow-[0_24px_60px_-36px_rgba(29,27,26,0.35)]">
              <div
                className="absolute inset-0"
                style={GRID_STYLE}
                aria-hidden="true"
              />
              <span
                aria-hidden="true"
                className="absolute left-5 top-5 h-3.5 w-3.5 border-l border-t border-ink/25"
              />
              <span
                aria-hidden="true"
                className="absolute right-5 top-5 h-3.5 w-3.5 border-r border-t border-ink/25"
              />
              <span
                aria-hidden="true"
                className="absolute bottom-5 left-5 h-3.5 w-3.5 border-b border-l border-ink/25"
              />
              <span
                aria-hidden="true"
                className="absolute bottom-5 right-5 h-3.5 w-3.5 border-b border-r border-ink/25"
              />

              <div className="relative flex h-full flex-col p-8 lg:p-10">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2.5">
                    <span
                      className="relative flex h-1.5 w-1.5"
                      aria-hidden="true"
                    >
                      <span className="absolute inline-flex h-full w-full animate-pulse-soft rounded-full bg-ember" />
                      <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-ember" />
                    </span>
                    <span className="font-mono text-[10px] tracking-[0.26em] text-smoke">
                      MODULE STATUS
                    </span>
                  </span>
                  <span className="font-mono text-[10px] tracking-[0.26em] text-smoke/70">
                    PREVIEW
                  </span>
                </div>

                <div className="mt-10 flex flex-1 items-center">
                  <div>
                    <h3 className="text-2xl font-semibold leading-snug tracking-[-0.02em] text-ink [text-wrap:balance]">
                      The lab bench, in your browser
                      <span className="text-ember">.</span>
                    </h3>
                    <p className="mt-4 text-sm leading-relaxed text-smoke">
                      {LIVE_TEXT}. Further practicals are added once their
                      sources are verified.
                    </p>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[9px] tracking-[0.22em] text-smoke">
                      AVAILABLE NOW
                    </span>
                    <span className="font-mono text-[9px] tracking-[0.22em] text-smoke/70">
                      {String(LIVE_COUNT).padStart(2, "0")} ENTRIES
                    </span>
                  </div>
                  <div className="mt-8">
                    <RouteLink to="/lab" variant="outline" size="sm">
                      Enter the Lab
                    </RouteLink>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
