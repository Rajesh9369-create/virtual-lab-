/**
 * Shared, reusable frame for subject scenes.
 * Each scene supplies its own SVG composition and its own interactions; the
 * frame supplies the stage, invisible enlarged hit areas, focus rings, the
 * touch-first chip row, optional controls and the educational caption.
 */
import type { KeyboardEvent, ReactNode } from "react";
import type { EnvironmentPalette } from "../../../data/subjectEnvironments";
import "./environment.css";

export interface SceneItem {
  key: string;
  name: string;
  use: string;
  /** Hit area in scene units (viewBox 0 0 960 520). Larger than the drawing. */
  hit: { x: number; y: number; w: number; h: number };
}

export interface SceneFrameProps {
  items: SceneItem[];
  selected: string | null;
  onSelect: (key: string | null) => void;
  palette: EnvironmentPalette;
  tone?: "light" | "dark";
  ariaLabel: string;
  /** The SVG drawing (children of the root svg). */
  art: ReactNode;
  /** Optional controls shown above the chips (e.g. concentration levels). */
  controls?: ReactNode;
  /** Optional action shown under the caption for the selected item. */
  actionFor?: (key: string) => ReactNode;
  /** Caption shown when nothing is selected. */
  defaultCaption: string;
  /** Fixed note that always appears in the caption block. */
  note: string;
  /** Optional statement shown under the note (e.g. a per-scene limitation). */
  extraNote?: string;
}

export function Hotspot({
  item,
  selected,
  onPick,
}: {
  item: SceneItem;
  selected: boolean;
  onPick: (key: string) => void;
}) {
  const onKey = (e: KeyboardEvent<SVGGElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onPick(item.key);
    }
  };
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={item.name}
      aria-pressed={selected}
      className={`env-hot ${selected ? "is-on" : ""}`}
      onClick={() => onPick(item.key)}
      onKeyDown={onKey}
    >
      <rect x={item.hit.x} y={item.hit.y} width={item.hit.w} height={item.hit.h} rx={18} fill="transparent" />
      <rect
        className="env-ring"
        x={item.hit.x + 3}
        y={item.hit.y + 3}
        width={item.hit.w - 6}
        height={item.hit.h - 6}
        rx={15}
        fill="rgba(242,106,33,0.05)"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeDasharray="6 5"
      />
    </g>
  );
}

export default function SceneFrame({
  items,
  selected,
  onSelect,
  palette,
  tone = "light",
  ariaLabel,
  art,
  controls,
  actionFor,
  defaultCaption,
  note,
  extraNote,
}: SceneFrameProps) {
  const item = items.find((i) => i.key === selected) ?? null;
  const pick = (key: string) => onSelect(selected === key ? null : key);
  const dark = tone === "dark";

  return (
    <div className={`env-scene ${dark ? "env-scene--dark" : ""}`}>
      <div className="env-stage" style={{ background: palette.surface }}>
        <svg
          viewBox="0 0 960 520"
          preserveAspectRatio="xMidYMid meet"
          className="env-svg"
          role="img"
          aria-label={ariaLabel}
          style={{ color: palette.interaction }}
        >
          {art}
          {items.map((i) => (
            <Hotspot key={i.key} item={i} selected={selected === i.key} onPick={pick} />
          ))}
        </svg>
      </div>

      {controls && <div className="env-controls">{controls}</div>}

      <div className="env-chips" role="group" aria-label="Equipment in this laboratory">
        {items.map((i) => (
          <button
            key={i.key}
            type="button"
            aria-pressed={selected === i.key}
            onClick={() => pick(i.key)}
            className={`env-chip ${selected === i.key ? "is-on" : ""}`}
          >
            {i.name}
          </button>
        ))}
      </div>

      <div className="env-caption" aria-live="polite">
        {item ? (
          <>
            <p className="env-caption-name" style={{ color: palette.scientific }}>
              {item.name}
            </p>
            <p className="env-caption-use">{item.use}</p>
            {actionFor && actionFor(item.key)}
          </>
        ) : (
          <p className="env-caption-use">{defaultCaption}</p>
        )}
        <p className="env-caption-note">{note}</p>
        {extraNote && <p className="env-caption-note">{extraNote}</p>}
      </div>
    </div>
  );
}
