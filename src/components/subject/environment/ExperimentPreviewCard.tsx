/**
 * Experiment card for a subject environment. The tag is derived from the
 * experiment's own status, so an unfinished item is never shown as available.
 */
import type { Experiment } from "../../../engine/types";
import { experimentPath } from "../../../data/experiments";
import { ProgressScopeContext, withScope } from "../../../progress/scope";
import { useContext } from "react";
import { presentationFor } from "../../../data/subjectEnvironments";
import { Burette, ConicalFlask, Shadow, VolumetricFlask } from "./apparatus";
import LabEntryLink from "./LabEntry";

type Tag = { label: string; tone: "available" | "demo" | "dev" | "planned" };

export function tagFor(experiment: Experiment): Tag {
  if (presentationFor(experiment.id)?.tag === "demonstration") {
    return { label: "Demonstration", tone: "demo" };
  }
  switch (experiment.status) {
    case "AVAILABLE":
    case "VERIFIED":
      return { label: "Available", tone: "available" };
    case "IN_DEVELOPMENT":
      return { label: "In development", tone: "dev" };
    default:
      return { label: "Planned", tone: "planned" };
  }
}

const TONE_CLASS: Record<Tag["tone"], string> = {
  available: "border-transparent bg-ember text-bone",
  demo: "border-[#2f7f80]/40 bg-white/70 text-[#2f7f80]",
  dev: "border-smoke/30 bg-white/60 text-smoke",
  planned: "border-dashed border-smoke/40 bg-transparent text-smoke/80",
};

/** Mini drawings: the same apparatus as the scene, cropped for a card. */
function Preview({ experimentId, surface }: { experimentId: string; surface: string }) {
  const idp = `prev-${experimentId}`;
  if (experimentId === "exp-acid-base-titration") {
    return (
      <svg viewBox="0 0 320 240" className="h-full w-full" aria-hidden="true">
        <rect x={-100} y={-100} width={520} height={300} fill={surface} />
        <rect x={-100} y={180} width={520} height={200} fill="#e6ded7" />
        <line x1={-100} x2={420} y1={180} y2={180} stroke="rgba(255,255,255,0.9)" strokeWidth={1.2} />
        <Shadow cx={160} cy={233} rx={60} />
        <Burette cx={160} top={12} bottom={100} />
        <ConicalFlask cx={160} base={232} idp={`${idp}-cf`} />
      </svg>
    );
  }
  if (experimentId === "exp-framework-preview") {
    return (
      <svg viewBox="0 0 320 240" className="h-full w-full" aria-hidden="true">
        <rect x={-100} y={-100} width={520} height={300} fill={surface} />
        <rect x={-100} y={180} width={520} height={200} fill="#e6ded7" />
        <line x1={-100} x2={420} y1={180} y2={180} stroke="rgba(255,255,255,0.9)" strokeWidth={1.2} />
        <Shadow cx={160} cy={204} rx={44} />
        <g transform="translate(160 120) scale(0.5) translate(-620 -430)">
          <VolumetricFlask cx={620} idp={`${idp}-vf`} />
        </g>
      </svg>
    );
  }
  if (experimentId === "exp-solution-preparation-dilution") {
    return (
      <svg viewBox="0 0 320 240" className="h-full w-full" aria-hidden="true">
        <rect x={-100} y={-100} width={520} height={300} fill={surface} />
        <rect x={-100} y={180} width={520} height={200} fill="#dfeee7" />
        <Shadow cx={160} cy={206} rx={50} />
        <g transform="translate(160 118) scale(0.52) translate(-620 -430)">
          <VolumetricFlask cx={620} idp={`${idp}-vf`} />
        </g>
      </svg>
    );
  }
  if (experimentId === "sim-dose-response") {
    const pts = Array.from({ length: 40 }, (_, i) => {
      const x = -2.5 + (5 * i) / 39;
      const y = 1 / (1 + Math.pow(10, (0 - x) * 1.2));
      return `${i === 0 ? "M" : "L"}${(30 + ((x + 2.5) / 5) * 260).toFixed(1)},${(200 - y * 160).toFixed(1)}`;
    }).join(" ");
    return (
      <svg viewBox="0 0 320 240" className="h-full w-full" aria-hidden="true">
        <rect x={-100} y={-100} width={520} height={440} fill={surface} />
        <line x1={30} x2={290} y1={200} y2={200} stroke="rgba(185,173,255,0.5)" />
        <line x1={30} x2={30} y1={40} y2={200} stroke="rgba(185,173,255,0.5)" />
        <path d={pts} fill="none" stroke="#b9adff" strokeWidth={3} strokeLinecap="round" />
        <circle cx={160} cy={120} r={6} fill="#f26a21" stroke="#fff" strokeWidth={1.5} />
      </svg>
    );
  }
  if (experimentId === "sim-clinical-medication-review") {
    return (
      <svg viewBox="0 0 320 240" className="h-full w-full" aria-hidden="true">
        <rect x={-100} y={-100} width={520} height={440} fill={surface} />
        <rect x={60} y={40} width={200} height={170} rx={14} fill="#ffffff" stroke="rgba(60,90,115,0.3)" />
        <rect x={60} y={40} width={200} height={34} rx={14} fill="#3c5a73" />
        {[0, 1, 2].map((i) => (
          <g key={i}>
            <rect x={78} y={92 + i * 36} width={164} height={24} rx={6} fill="rgba(77,127,134,0.1)" />
            <circle cx={230} cy={104 + i * 36} r={6} fill="#4d7f86" />
          </g>
        ))}
      </svg>
    );
  }
  return null;
}

export default function ExperimentPreviewCard({
  experiment,
  surface,
  scientific,
}: {
  experiment: Experiment;
  surface: string;
  scientific: string;
}) {
  const scope = useContext(ProgressScopeContext) ?? "general-lab";
  const tag = tagFor(experiment);
  const category = experiment.category === "SIMULATION" ? "Simulation" : "Practical";
  const linkable = tag.tone !== "planned";
  const body = (
    <>
      <span className="relative block aspect-[16/9] overflow-hidden rounded-[18px] border border-clay/80" style={{ background: surface }}>
        <Preview experimentId={experiment.id} surface={surface} />
      </span>
      <span className="flex flex-1 flex-col p-4 sm:p-5">
        <span className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.18em] ${TONE_CLASS[tag.tone]}`}>
            {tag.tone === "available" && <span className="h-1 w-1 rounded-full bg-bone" aria-hidden="true" />}
            {tag.label}
          </span>
          <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-smoke/80">{category}</span>
        </span>
        <span className="mt-3 block text-base font-semibold leading-snug tracking-[-0.01em] text-ink">
          {experiment.title}
        </span>
        <span className="mt-1.5 block text-xs leading-relaxed text-smoke">{experiment.objective}</span>
        {linkable ? (
          <span className="mt-4 flex items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.2em]" style={{ color: scientific }}>
            Enter the laboratory <span aria-hidden="true">→</span>
          </span>
        ) : (
          <span className="mt-4 font-mono text-[9.5px] uppercase tracking-[0.2em] text-smoke/70">Not yet available</span>
        )}
      </span>
    </>
  );
  const shell =
    "group flex h-full flex-col overflow-hidden rounded-[22px] border border-clay bg-white/70 transition-all duration-300";
  if (!linkable) {
    return <div className={`${shell} opacity-80`}>{body}</div>;
  }
  return (
    <LabEntryLink
      href={`#${withScope(experimentPath(experiment), scope)}`}
      label={experiment.title}
      className={`${shell} hover:-translate-y-1 hover:border-ink/25 hover:shadow-[0_24px_40px_-28px_rgba(29,27,26,0.45)]`}
    >
      {body}
    </LabEntryLink>
  );
}
