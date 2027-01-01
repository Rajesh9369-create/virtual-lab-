/**
 * Clinical Pharmacy scene: a virtual consultation desk.
 * Fictional, non-identifiable placeholders only. No dose, threshold, reading or
 * patient guidance is shown; every value on screen is a dash or an illustration.
 */
import { useState } from "react";
import type { EnvironmentPalette } from "../../../../data/subjectEnvironments";
import SceneFrame, { type SceneItem } from "../SceneFrame";

const ITEMS: SceneItem[] = [
  { key: "chart", name: "Medication chart", use: "The record of prescribed medicines for the case. A medication review checks each entry against the patient information.", hit: { x: 36, y: 120, w: 240, h: 300 } },
  { key: "patient", name: "Patient information", use: "Fictional case details that frame the review. Every field in this teaching card is a placeholder.", hit: { x: 290, y: 140, w: 200, h: 210 } },
  { key: "display", name: "Clinical display", use: "Shows monitored values for the case. The trace is an illustrative drawing, not a patient reading.", hit: { x: 540, y: 70, w: 380, h: 290 } },
  { key: "blister", name: "Blister pack", use: "A unit-dose pack that keeps each tablet in its own sealed pocket, so the medicine can be identified from its packaging.", hit: { x: 596, y: 360, w: 180, h: 110 } },
  { key: "stethoscope", name: "Stethoscope", use: "A listening instrument, shown here as equipment only. No examination technique is taught in this environment.", hit: { x: 300, y: 350, w: 180, h: 130 } },
];

const ROWS = ["Medicine A", "Medicine B", "Medicine C"];

export default function ClinicalScene({ palette }: { palette: EnvironmentPalette }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [reviewed, setReviewed] = useState(false);

  const art = (
    <>
      <defs>
        <linearGradient id="cl-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#eef3f5" />
        </linearGradient>
        <linearGradient id="cl-desk" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f3f6f7" />
          <stop offset="1" stopColor="#d9e2e6" />
        </linearGradient>
        <linearGradient id="cl-screen" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#24404f" />
          <stop offset="1" stopColor="#152a36" />
        </linearGradient>
      </defs>
      <rect x={-1500} y={-1000} width={4000} height={1440} fill="url(#cl-wall)" />
      {/* soft wall panel: a full-bleed backdrop with a gentle top light, so no edge reads as a crop */}
      <rect x={-1500} y={-1000} width={4000} height={1400} fill="url(#cl-wall)" />
      <rect x={-1500} y={-1000} width={4000} height={1100} fill="rgba(255,255,255,0.35)" />

      {/* consultation desk */}
      <rect x={-1500} y={420} width={4000} height={800} fill="url(#cl-desk)" />
      <line x1={-1500} x2={2500} y1={420} y2={420} stroke="rgba(255,255,255,0.95)" strokeWidth={2} />
      <rect x={20} y={416} width={920} height={12} rx={6} fill="#ffffff" stroke="rgba(60,90,115,0.12)" />

      {/* medication chart on a clipboard */}
      <g className="env-item env-item--1">
        <ellipse cx={170} cy={428} rx={120} ry={6} fill="rgba(29,27,26,0.1)" />
        <rect x={60} y={132} width={220} height={282} rx={12} fill="#ffffff" stroke="rgba(60,90,115,0.25)" strokeWidth={1.2} />
        <rect x={130} y={122} width={80} height={22} rx={6} fill="#8ea6b3" />
        <text x={70} y={160} fontSize={9} fill="#3c5a73" fontFamily="IBM Plex Mono, monospace" letterSpacing="1.4">MEDICATION CHART</text>
        <text x={70} y={174} fontSize={8} fill="#6f6964" fontFamily="IBM Plex Mono, monospace">FICTIONAL CASE</text>
        <line x1={70} x2={270} y1={184} y2={184} stroke="rgba(60,90,115,0.2)" />
        {ROWS.map((r, i) => {
          const y = 206 + i * 52;
          return (
            <g key={r}>
              <rect x={70} y={y - 16} width={200} height={40} rx={6} fill="rgba(77,127,134,0.06)" />
              <text x={80} y={y + 2} fontSize={10} fill="#1d1b1a" fontFamily="Inter, sans-serif">{r}</text>
              <text x={80} y={y + 16} fontSize={8} fill="#6f6964" fontFamily="IBM Plex Mono, monospace">dose —  ·  time —</text>
              <g style={{ opacity: reviewed ? 1 : 0, transition: "opacity 0.5s ease" }}>
                <circle cx={256} cy={y} r={9} fill="#4d7f86" />
                <path d={`M252,${y} l3,3 l6,-6`} stroke="#fff" strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </g>
            </g>
          );
        })}
      </g>

      {/* patient information card */}
      <g className="env-item env-item--2">
        <rect x={300} y={150} width={180} height={190} rx={14} fill="#ffffff" stroke="rgba(60,90,115,0.25)" strokeWidth={1.2} />
        <rect x={300} y={150} width={180} height={34} rx={14} fill="#3c5a73" />
        <text x={316} y={172} fontSize={9} fill="#eef3f5" fontFamily="IBM Plex Mono, monospace" letterSpacing="1.4">PATIENT (FICTIONAL)</text>
        <circle cx={336} cy={216} r={14} fill="#dfe8ec" stroke="rgba(60,90,115,0.2)" />
        <circle cx={336} cy={211} r={5} fill="#8ea6b3" />
        <path d="M324,226 Q336,218 348,226" fill="#8ea6b3" />
        {["Name —", "Reference —", "Allergies —", "Weight —"].map((f, i) => (
          <text key={f} x={362} y={212 + i * 22} fontSize={9} fill="#3c5a73" fontFamily="IBM Plex Mono, monospace">{f}</text>
        ))}
        <rect x={316} y={286} width={148} height={34} rx={6} fill="rgba(77,127,134,0.1)" />
        <text x={326} y={306} fontSize={8} fill="#4d7f86" fontFamily="IBM Plex Mono, monospace" letterSpacing="1">PLACEHOLDER VALUES</text>
      </g>

      {/* clinical display */}
      <g className="env-item env-item--2">
        <rect x={560} y={96} width={340} height={210} rx={16} fill="#1c3442" stroke="#8ea6b3" strokeWidth={2} />
        <rect x={576} y={112} width={308} height={178} rx={8} fill="url(#cl-screen)" />
        <line x1={576} x2={884} y1={200} y2={200} stroke="rgba(142,166,179,0.25)" />
        <line x1={576} x2={884} y1={250} y2={250} stroke="rgba(142,166,179,0.25)" />
        <path
          className={selected === "display" ? "env-trace" : undefined}
          d="M576,236 L620,236 L632,226 L640,244 L648,200 L656,262 L664,236 L708,236 L720,224 L728,242 L736,206 L744,252 L752,236 L884,236"
          fill="none"
          stroke="#7fd3c8"
          strokeWidth={2}
          strokeLinejoin="round"
          pathLength={1}
        />
        <text x={590} y={130} fontSize={8} fill="#7fd3c8" fontFamily="IBM Plex Mono, monospace" letterSpacing="1.2">TRACE · ILLUSTRATIVE</text>
        {["—", "—", "—"].map((v, i) => (
          <text key={i} x={794} y={150 + i * 26} fontSize={11} fill="#e6eef2" fontFamily="IBM Plex Mono, monospace">{v}</text>
        ))}
      </g>

      {/* blister pack */}
      <g className="env-item env-item--3">
        <rect x={600} y={372} width={172} height={60} rx={10} fill="#eaf3f5" stroke="rgba(60,90,115,0.22)" />
        {Array.from({ length: 8 }, (_, i) => {
          const cx = 620 + (i % 4) * 40;
          const cy = 388 + Math.floor(i / 4) * 26;
          return (
            <g key={i}>
              <ellipse cx={cx} cy={cy} rx={15} ry={10} fill="#ffffff" stroke="rgba(60,90,115,0.3)" />
              <ellipse cx={cx} cy={cy} rx={11} ry={7} fill="#c9e2e6" opacity={0.6} />
              <circle cx={cx - 3} cy={cy - 2} r={3} fill="rgba(255,255,255,0.9)" />
            </g>
          );
        })}
      </g>

      {/* stethoscope */}
      <g className="env-item env-item--3">
        <path d="M322,400 C300,380 306,346 336,342 C360,340 372,360 352,376 C340,386 330,384 330,372" fill="none" stroke="#3c5a73" strokeWidth={3} strokeLinecap="round" />
        <path d="M352,376 C372,366 380,346 396,344 C412,342 420,352 420,366 C420,392 404,404 392,404" fill="none" stroke="#3c5a73" strokeWidth={3} strokeLinecap="round" />
        <circle cx={392} cy={414} r={10} fill="#8ea6b3" stroke="#3c5a73" strokeWidth={2} />
        <circle cx={392} cy={414} r={4} fill="#dfe8ec" />
        <circle cx={330} cy={342} r={3.5} fill="#3c5a73" />
        <circle cx={396} cy={344} r={3.5} fill="#3c5a73" />
      </g>
    </>
  );

  const controls = (
    <div className="env-seg" role="group" aria-label="Medication review">
      <button
        type="button"
        aria-pressed={reviewed}
        onClick={() => setReviewed((v) => !v)}
        className={`env-chip ${reviewed ? "is-on" : ""}`}
      >
        {reviewed ? "Review shown" : "Show review check"}
      </button>
    </div>
  );

  return (
    <SceneFrame
      items={ITEMS}
      selected={selected}
      onSelect={setSelected}
      palette={palette}
      ariaLabel="Clinical pharmacy consultation desk with a fictional medication chart, patient information card, clinical display, blister pack and stethoscope."
      art={art}
      controls={controls}
      defaultCaption="Select an item on the desk to see its role in a fictional case review."
      note="Fictional, non-identifiable teaching placeholders. No dose, reading, threshold or patient advice is given."
    />
  );
}
