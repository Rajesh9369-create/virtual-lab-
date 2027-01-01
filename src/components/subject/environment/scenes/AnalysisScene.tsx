/**
 * Pharmaceutical Analysis laboratory scene (flagship).
 * Original SVG equipment composed on a warm-white bench.
 */
import { useState } from "react";
import type { EnvironmentPalette } from "../../../../data/subjectEnvironments";
import SceneFrame, { type SceneItem } from "../SceneFrame";
import {
  Balance,
  Burette,
  ChromatogramMotif,
  ChromatographyColumn,
  ConicalFlask,
  Pipette,
  Shadow,
  Stand,
  VolumetricFlask,
} from "../apparatus";

const ANALYSIS_ITEMS: SceneItem[] = [
  { key: "burette", name: "Burette", use: "A graduated glass tube with a stopcock. It delivers measured, variable volumes of titrant.", hit: { x: 360, y: 36, w: 112, h: 350 } },
  { key: "conical", name: "Conical flask", use: "Holds the sample during a titration and is swirled to mix. It is not used to measure an exact volume.", hit: { x: 330, y: 384, w: 172, h: 112 } },
  { key: "volumetric", name: "Volumetric flask", use: "Calibrated to contain one exact volume up to its mark. Used to prepare standard solutions.", hit: { x: 520, y: 226, w: 200, h: 280 } },
  { key: "pipette", name: "Volumetric pipette", use: "Delivers one fixed, calibrated volume. The single mark shows the level to fill to.", hit: { x: 180, y: 150, w: 118, h: 330 } },
  { key: "balance", name: "Analytical balance", use: "Weighs samples in a draught-protected case. The display is blank here: no reading is simulated.", hit: { x: 40, y: 290, w: 170, h: 210 } },
  { key: "column", name: "Chromatography column", use: "Separates the components of a mixture as they travel through the packing. A detector records the peaks.", hit: { x: 730, y: 124, w: 120, h: 380 } },
];

export default function AnalysisScene({
  palette,
  practical,
}: {
  palette: EnvironmentPalette;
  /** A confirmed, available practical that uses the burette. */
  practical?: { href: string; title: string };
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [dropKey, setDropKey] = useState(0);

  const select = (key: string | null) => {
    setSelected(key);
    if (key === "burette") setDropKey((k) => k + 1);
  };

  const art = (
    <>
      <defs>
        <linearGradient id="env-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fbf9f6" />
          <stop offset="1" stopColor={palette.surface} />
        </linearGradient>
        <linearGradient id="env-bench" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#efe9e4" />
          <stop offset="1" stopColor={palette.bench} />
        </linearGradient>
        <radialGradient id="env-light" cx="0.7" cy="0.1" r="0.7">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.85" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Wall and bench: extended beyond the frame so letterboxing stays seamless. */}
          <defs>
            <linearGradient id="env-wall" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fbf9f6" />
              <stop offset="1" stopColor={palette.surface} />
            </linearGradient>
            <linearGradient id="env-bench" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#efe9e4" />
              <stop offset="1" stopColor={palette.bench} />
            </linearGradient>
            <radialGradient id="env-light" cx="0.7" cy="0.1" r="0.7">
              <stop offset="0" stopColor="#ffffff" stopOpacity="0.85" />
              <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect x={-1500} y={-1000} width={4000} height={1420} fill="url(#env-wall)" />
          <rect x={-1500} y={0} width={4000} height={1420} fill="url(#env-light)" />
          <rect x={-1500} y={420} width={4000} height={800} fill="url(#env-bench)" />
          <line x1={-1500} x2={2500} y1={420} y2={420} stroke="rgba(255,255,255,0.9)" strokeWidth={1.5} />
          {/* bench measurement rule */}
          <g opacity={0.22}>
            {Array.from({ length: 96 }, (_, i) => (
              <line key={i} x1={i * 10} x2={i * 10} y1={500} y2={i % 5 === 0 ? 508 : 504} stroke="#6f6964" strokeWidth={0.8} />
            ))}
          </g>

      <ChromatogramMotif x={600} y={110} />

          <Shadow cx={370} cy={494} rx={80} />
          <Shadow cx={416} cy={492} rx={74} />
          <Shadow cx={620} cy={492} rx={62} />
          <Shadow cx={240} cy={494} rx={44} />
          <Shadow cx={130} cy={490} rx={84} />
          <Shadow cx={789} cy={498} rx={44} />

          <g className="env-item env-item--1">
            <Stand x={370} top={60} bottom={490} />
            <rect x={380} y={146} width={26} height={8} rx={3} fill="#bdb4ad" />
            <rect x={402} y={138} width={8} height={24} rx={3} fill="#bdb4ad" />
          </g>

          <g className="env-item env-item--2">
            <ConicalFlask cx={416} idp="env-cf" />
          </g>
          <g className="env-item env-item--2">
            <Burette cx={416} drop={selected === "burette"} dropKey={dropKey} />
          </g>

          <g className="env-item env-item--3">
            <VolumetricFlask cx={620} idp="env-vf" />
          </g>

          <g className="env-item env-item--3">
            <rect x={214} y={458} width={52} height={32} rx={6} fill="#e9e4df" stroke="rgba(29,27,26,0.22)" strokeWidth={0.9} />
            <Pipette cx={240} />
          </g>

          <g className="env-item env-item--4">
            <Balance cx={130} />
          </g>

          <g className="env-item env-item--4">
            <ChromatographyColumn cx={789} />
          </g>

    </>
  );

  return (
    <SceneFrame
      items={ANALYSIS_ITEMS}
      selected={selected}
      onSelect={select}
      palette={palette}
      ariaLabel="Pharmaceutical analysis laboratory bench with a burette on a stand over a conical flask, a volumetric flask, a volumetric pipette, an analytical balance and a chromatography column."
      art={art}
      defaultCaption="Select any piece of equipment to see what it is used for."
      note="Equipment is drawn schematically for teaching. It is not to scale and is not an instrument specification."
      actionFor={(key) =>
        key === "burette" && practical ? (
          <a href={practical.href} className="env-caption-link">
            Open {practical.title} →
          </a>
        ) : null
      }
    />
  );
}
