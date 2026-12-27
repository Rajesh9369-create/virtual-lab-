/**
 * Subject entry hero for a built environment. Replaces the static subject
 * figure only. The scene is chosen by key from the environment registry.
 */
import type { ComponentType } from "react";
import type { Experiment } from "../../../engine/types";
import { experimentPath } from "../../../data/experiments";
import { ProgressScopeContext, withScope } from "../../../progress/scope";
import { useContext } from "react";
import type { EnvironmentPalette, SceneKey, SubjectEnvironment } from "../../../data/subjectEnvironments";
import AnalysisScene from "./scenes/AnalysisScene";
import PharmacologyScene from "./scenes/PharmacologyScene";
import PharmaceuticsScene from "./scenes/PharmaceuticsScene";
import MicrobiologyScene from "./scenes/MicrobiologyScene";
import ClinicalScene from "./scenes/ClinicalScene";
import LabEntryLink from "./LabEntry";
import { tagFor } from "./ExperimentPreviewCard";

interface SceneProps {
  palette: EnvironmentPalette;
  practical?: { href: string; title: string };
}

/** Registry of built scene components. Add a key here when a scene is built. */
const SCENES: Record<SceneKey, ComponentType<SceneProps>> = {
  analysis: AnalysisScene,
  pharmacology: PharmacologyScene,
  pharmaceutics: PharmaceuticsScene,
  microbiology: MicrobiologyScene,
  clinical: ClinicalScene,
};

export default function SubjectEnvironmentHero({
  env,
  linked,
}: {
  env: SubjectEnvironment;
  /** Experiments registered against this subject (confirmed data only). */
  linked: Experiment[];
}) {
  const scope = useContext(ProgressScopeContext) ?? "general-lab";
  const primary = linked.find((e) => tagFor(e).tone === "available") ?? null;
  const palette = env.palette;
  const dark = env.tone === "dark";
  const Scene = env.scene ? SCENES[env.scene] : null;
  if (!Scene) return null;

  const muted = dark ? "#c9c2e8" : "#6f6964";
  const ink = dark ? "#f4f0ec" : "#1d1b1a";

  return (
    <section
      aria-label={`${env.eyebrow} environment`}
      className="relative mt-6 rounded-[28px] p-3 sm:p-4 lg:p-5"
      style={{
        background: dark
          ? "linear-gradient(180deg, #221e40 0%, #171430 100%)"
          : `linear-gradient(180deg, ${palette.surface} 0%, #efe9e4 100%)`,
        color: ink,
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-1 sm:px-2">
        <p className="flex items-center gap-2.5 font-mono text-[10px] uppercase tracking-[0.24em]" style={{ color: palette.scientific }}>
          <span className="h-px w-6" style={{ background: palette.scientific }} aria-hidden="true" />
          {env.eyebrow}
        </p>
        <p className="hidden max-w-xs text-xs leading-relaxed sm:block sm:text-right" style={{ color: muted }}>
          {env.entryLine}
        </p>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3 px-1 sm:px-2">
        {primary ? (
          <LabEntryLink
            href={`#${withScope(experimentPath(primary), scope)}`}
            label={primary.title}
            className="inline-flex min-h-[44px] items-center gap-2.5 rounded-full px-5 py-2.5 text-[13px] font-semibold text-bone shadow-[0_14px_28px_-16px_rgba(242,106,33,0.8)] transition-transform duration-300 hover:-translate-y-0.5 active:scale-[0.99]"
            style={{ background: palette.interaction }}
          >
            Enter the laboratory: {primary.title} <span aria-hidden="true">→</span>
          </LabEntryLink>
        ) : (
          <p className="text-xs leading-relaxed" style={{ color: muted }}>
            No experiment is connected to this subject yet. Explore the equipment below.
          </p>
        )}
        <a href="#practicals" className="inline-flex min-h-[44px] items-center px-2 font-mono text-[10px] uppercase tracking-[0.2em] transition-colors duration-300 hover:text-ink" style={{ color: muted }}>
          View practicals ↓
        </a>
      </div>

      <div className="mt-4">
        <Scene palette={palette} practical={primary ? { href: `#${withScope(experimentPath(primary), scope)}`, title: primary.title } : undefined} />
      </div>
    </section>
  );
}
