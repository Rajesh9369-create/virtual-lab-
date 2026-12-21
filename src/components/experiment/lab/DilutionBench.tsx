/**
 * Dilution bench: stock bottle, pipette, volumetric flask and diluent, drawn
 * as one scaled SVG. Every visible level comes from the engine state
 * (stock remaining, flask fill, aliquot set). The animation hook only changes
 * HOW a state change is shown, in the same way as the titration preparation
 * animations. It records nothing and never sets a quantity.
 *
 * The volumetric flask represents the FINAL SOLUTION VOLUME: 100 % is the
 * calibration mark, and the aliquot share of that volume is shown before
 * make-up. Colourless liquids are drawn colourless.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import "./bench-delivery.css";

export type DilAnim = {
  pipettePos: "rest" | "stock" | "flask";
  /** Pipette liquid while animating (0..1 of its scale). Null shows the set aliquot. */
  pipetteFill: number | null;
  /** Flask level while animating (percent of the final volume). Null uses the engine. */
  flaskVisual: number | null;
  stream: boolean;
  mixing: boolean;
  busy: boolean;
};

const IDLE: DilAnim = {
  pipettePos: "rest",
  pipetteFill: null,
  flaskVisual: null,
  stream: false,
  mixing: false,
  busy: false,
};

/** Pipette scale: a 0–50 mL transfer pipette (the simulation's aliquot range). */
export const PIPETTE_SCALE_ML = 50;

/**
 * Starts the transfer and make-up sequences when the engine confirms them.
 * Timers are cancelled on reset (a flag returning to false) and on unmount.
 */
export function useDilutionAnimation(
  transferred: boolean,
  madeUp: boolean,
  flaskFill: number,
  aliquotFraction: number,
  reduced: boolean,
  onBusy?: (busy: boolean) => void
): DilAnim {
  const [st, setSt] = useState<DilAnim>(IDLE);
  const timers = useRef<number[]>([]);
  const intervals = useRef<number[]>([]);
  const prev = useRef({ transferred, madeUp });
  const busyRef = useRef(false);
  const flaskPrev = useRef(flaskFill);
  const flaskNow = useRef(flaskFill);
  flaskNow.current = flaskFill;
  const aliquotNow = useRef(aliquotFraction);
  aliquotNow.current = aliquotFraction;

  const clearAll = useCallback(() => {
    timers.current.forEach((t) => window.clearTimeout(t));
    intervals.current.forEach((i) => window.clearInterval(i));
    timers.current = [];
    intervals.current = [];
  }, []);

  const setBusy = (b: boolean) => {
    busyRef.current = b;
    onBusy?.(b);
  };
  const at = (ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
  const ramp = (ms: number, steps: number, fn: (f: number) => void) => {
    let i = 0;
    const id = window.setInterval(() => {
      i += 1;
      fn(Math.min(1, i / steps));
      if (i >= steps) window.clearInterval(id);
    }, ms / steps);
    intervals.current.push(id);
  };

  useEffect(() => {
    const was = prev.current;
    prev.current = { transferred, madeUp };
    const reset = (was.transferred && !transferred) || (was.madeUp && !madeUp);
    if (reset) {
      clearAll();
      setSt(IDLE);
      setBusy(false);
      flaskPrev.current = flaskNow.current;
      return;
    }
    if (reduced) {
      flaskPrev.current = flaskNow.current;
      return;
    }

    /* Transfer: aspirate from the stock, carry, deliver into the flask. */
    if (!was.transferred && transferred) {
      setBusy(true);
      const frac = aliquotNow.current;
      const target = flaskNow.current;
      setSt((s) => ({ ...s, busy: true, pipettePos: "stock", pipetteFill: 0, flaskVisual: 0 }));
      at(600, () => ramp(700, 14, (f) => setSt((s) => ({ ...s, pipetteFill: f * frac }))));
      at(1300, () => setSt((s) => ({ ...s, pipettePos: "flask" })));
      at(1900, () =>
        ramp(600, 12, (f) =>
          setSt((s) => ({ ...s, pipetteFill: (1 - f) * frac, flaskVisual: f * target }))
        )
      );
      at(2600, () => {
        setSt((s) => ({ ...s, pipettePos: "rest", pipetteFill: null, flaskVisual: null, busy: false }));
        flaskPrev.current = flaskNow.current;
        setBusy(false);
      });
    }

    /* Make-up: the diluent fills to the mark, then the flask is mixed by inversion. */
    if (!was.madeUp && madeUp) {
      setBusy(true);
      const start = flaskPrev.current;
      setSt((s) => ({ ...s, busy: true, stream: true, flaskVisual: start }));
      ramp(1400, 40, (f) => setSt((s) => ({ ...s, flaskVisual: start + (100 - start) * f })));
      at(1500, () => setSt((s) => ({ ...s, stream: false, mixing: true })));
      at(3300, () => {
        setSt((s) => ({ ...s, mixing: false, flaskVisual: null, busy: false }));
        setBusy(false);
      });
    }

    flaskPrev.current = flaskNow.current;
    // Timers are cancelled on reset or unmount; flags are the only triggers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transferred, madeUp, reduced]);

  useEffect(() => {
    /* Keep the pre-make-up flask level available for the fill ramp. */
    if (!busyRef.current) flaskPrev.current = flaskFill;
  }, [flaskFill]);

  useEffect(() => clearAll, [clearAll]);

  return st;
}

/* ------------------------------------------------------------------ drawing */

const FLASK_PATH =
  "M224,300 L246,300 L246,430 Q262,440 300,560 Q304,600 290,612 L180,612 Q166,600 170,560 Q208,440 224,430 Z";
const FLASK_TOP = 612;
const MARK_Y = 330;
const PIP_TIP = { rest: { x: 440, y: 300, a: 0 }, stock: { x: 95, y: 398, a: 0 }, flask: { x: 240, y: 306, a: 10 } };

export type DilItem = {
  id: string;
  name: string;
  action: string;
  isTarget: boolean;
  done: boolean;
  wrong: boolean;
  enabled: boolean;
};

export type DilutionBenchProps = {
  anim: DilAnim;
  stockPct: number;
  flaskPct: number;
  aliquot: number | null;
  aliquotMax: number;
  targetVolume: number;
  items: Record<"stock" | "pipette" | "flask" | "solvent", DilItem>;
  onPick: (id: string) => void;
  scale: number;
  reduced: boolean;
};

export function DilutionBench({
  anim,
  stockPct,
  flaskPct,
  aliquot,
  aliquotMax,
  targetVolume,
  items,
  onPick,
  scale,
}: DilutionBenchProps) {
  const flaskLevelPct = anim.flaskVisual ?? flaskPct;
  const levelY = FLASK_TOP - (Math.max(0, Math.min(100, flaskLevelPct)) / 100) * (FLASK_TOP - MARK_Y);
  const stockLevelY = 628 - (Math.max(0, Math.min(100, stockPct)) / 100) * (628 - 470);
  const aliquotFrac = aliquot === null ? 0 : Math.max(0, Math.min(1, aliquot / aliquotMax));
  const pipFill = anim.pipetteFill ?? aliquotFrac;
  const pipLen = Math.max(0, Math.min(1, pipFill)) * 118;
  const pip = PIP_TIP[anim.pipettePos];
  const ringFor = (it: DilItem) => (it.isTarget ? "#f5b26b" : it.done ? "#7fd39a" : "transparent");
  const hit = (it: DilItem, label: string, x: number, y: number, w: number, h: number) => (
    <g
      role="button"
      tabIndex={it.enabled ? 0 : -1}
      aria-label={`${it.name}. ${it.action}`}
      aria-disabled={!it.enabled}
      className="dl-hit"
      style={{ cursor: it.enabled ? "pointer" : "not-allowed", touchAction: "manipulation" }}
      onClick={() => onPick(it.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onPick(it.id);
        }
      }}
    >
      <title>{label}</title>
      <rect x={x} y={y} width={w} height={h} rx={14} fill="transparent" />
      <rect
        className="dl-ring"
        x={x + 2}
        y={y + 2}
        width={w - 4}
        height={h - 4}
        rx={12}
        fill="none"
        stroke={it.wrong ? "#e0655a" : ringFor(it)}
        strokeWidth={it.isTarget || it.wrong ? 2 : 1.5}
        strokeDasharray={it.wrong ? "5 4" : undefined}
        opacity={it.isTarget || it.done || it.wrong ? 0.9 : 0}
      />
    </g>
  );

  return (
    <svg
      role="group"
      aria-label="Dilution bench: stock solution, pipette, volumetric flask and diluent"
      viewBox="0 0 470 740"
      width={Math.round(470 * scale)}
      height={Math.round(740 * scale)}
      className="absolute bottom-0 left-1/2 -translate-x-1/2"
      style={{ overflow: "visible" }}
    >
      <defs>
        <linearGradient id="dl-room" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1c2229" />
          <stop offset="1" stopColor="#0c0f13" />
        </linearGradient>
        <linearGradient id="dl-bench" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4a4f57" />
          <stop offset="1" stopColor="#23272d" />
        </linearGradient>
        <linearGradient id="dl-glass" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.32" />
          <stop offset="0.4" stopColor="#ffffff" stopOpacity="0.06" />
          <stop offset="0.85" stopColor="#dbe8f1" stopOpacity="0.26" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.5" />
        </linearGradient>
        <linearGradient id="dl-liquid" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#bfe0ee" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="#e8f6fb" stopOpacity="0.5" />
          <stop offset="1" stopColor="#9ccbe0" stopOpacity="0.6" />
        </linearGradient>
        <linearGradient id="dl-bulb" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#2a2f36" />
          <stop offset="0.4" stopColor="#7d8894" />
          <stop offset="1" stopColor="#1e2227" />
        </linearGradient>
        <radialGradient id="dl-focus" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#f5b26b" stopOpacity="0.35" />
          <stop offset="1" stopColor="#f5b26b" stopOpacity="0" />
        </radialGradient>
        <clipPath id="dl-flask-clip">
          <path d={FLASK_PATH} />
        </clipPath>
      </defs>

      {/* room and bench */}
      <rect x="0" y="0" width="470" height="740" fill="url(#dl-room)" />
      <rect x="-20" y="640" width="510" height="110" fill="url(#dl-bench)" />
      <rect x="-20" y="640" width="510" height="2" fill="#9aa7b3" opacity="0.35" />
      <ellipse cx="95" cy="642" rx="62" ry="6" fill="#000" opacity="0.4" />
      <ellipse cx="235" cy="614" rx="78" ry="6" fill="#000" opacity="0.4" />
      <ellipse cx="415" cy="622" rx="44" ry="5" fill="#000" opacity="0.4" />

      {/* target highlight */}
      {items.flask.isTarget && <ellipse cx="235" cy="450" rx="150" ry="200" fill="url(#dl-focus)" />}
      {items.stock.isTarget && <ellipse cx="95" cy="520" rx="110" ry="150" fill="url(#dl-focus)" />}
      {items.pipette.isTarget && <ellipse cx="440" cy="230" rx="90" ry="150" fill="url(#dl-focus)" />}

      {/* stock bottle */}
      <g>
        <path
          d="M62,470 Q62,455 78,452 L78,420 L112,420 L112,452 Q128,455 128,470 L128,628 Q128,640 116,640 L74,640 Q62,640 62,628 Z"
          fill="#0f1317"
          opacity="0.5"
        />
        <clipPath id="dl-stock-clip">
          <path d="M66,470 Q66,458 80,456 L80,424 L110,424 L110,456 Q124,458 124,470 L124,628 Q124,636 116,636 L74,636 Q66,636 66,628 Z" />
        </clipPath>
        <g clipPath="url(#dl-stock-clip)">
          <rect
            x="66"
            y={stockLevelY}
            width="58"
            height={Math.max(0, 636 - stockLevelY)}
            fill="url(#dl-liquid)"
            style={{ transition: "y 500ms ease, height 500ms ease" }}
          />
          <rect x="66" y={stockLevelY} width="58" height="1.5" fill="#ffffff" opacity="0.7" style={{ transition: "y 500ms ease" }} />
        </g>
        <path d="M62,470 L62,628 Q62,640 74,640 L116,640 Q128,640 128,628 L128,470" fill="none" stroke="#dbe8f1" strokeOpacity="0.55" strokeWidth="1.2" />
        <rect x="78" y="404" width="34" height="16" rx="3" fill="url(#dl-bulb)" />
        <rect x="70" y="496" width="50" height="58" rx="3" fill="#f6f2e8" opacity="0.92" />
        <text x="95" y="516" textAnchor="middle" fontSize="8" fill="#2a2f36" fontFamily="monospace">STOCK</text>
        <text x="95" y="530" textAnchor="middle" fontSize="7" fill="#2a2f36" fontFamily="monospace">1 mol/L</text>
        <text x="95" y="545" textAnchor="middle" fontSize="6" fill="#5b6470" fontFamily="monospace">sim.</text>
        {hit(items.stock, items.stock.name, 40, 380, 110, 262)}
      </g>

      {/* volumetric flask: 100 % = the mark for the FINAL volume */}
      <g
        style={{
          transformBox: "fill-box",
          transformOrigin: "50% 100%",
          animation: anim.mixing ? "dl-mix 900ms ease-in-out 2" : undefined,
        }}
      >
        <path d={FLASK_PATH} fill="url(#dl-glass)" />
        <g clipPath="url(#dl-flask-clip)">
          <rect
            x="160"
            y={levelY}
            width="150"
            height={Math.max(0, FLASK_TOP - levelY + 2)}
            fill="url(#dl-liquid)"
            style={{ transition: anim.flaskVisual === null ? "y 500ms ease, height 500ms ease" : "none" }}
          />
          {flaskLevelPct > 0 && (
            <ellipse
              cx="235"
              cy={levelY}
              rx={levelY < 560 ? 60 : 72}
              ry="2.4"
              fill="#e6f6ff"
              opacity="0.8"
              style={{ transition: anim.flaskVisual === null ? "cy 500ms ease" : "none" }}
            />
          )}
        </g>
        <path d={FLASK_PATH} fill="none" stroke="#dbe8f1" strokeOpacity="0.6" strokeWidth="1.2" />
        {/* calibration mark and neck graduations */}
        <line x1="220" x2="252" y1={MARK_Y} y2={MARK_Y} stroke="#ffd9a8" strokeWidth="1.6" />
        {[312, 320, 340, 350].map((y) => (
          <line key={y} x1="224" x2={y % 20 === 0 ? 234 : 230} y1={y} y2={y} stroke="#e9f1f7" strokeOpacity="0.7" strokeWidth="0.7" />
        ))}
        <text x="256" y={MARK_Y + 3} fontSize="7" fill="#ffd9a8" fontFamily="monospace">MARK {targetVolume} mL</text>
        {hit(items.flask, items.flask.name, 150, 290, 170, 330)}
      </g>

      {/* diluent (distilled water) wash bottle and its stream into the flask */}
      <g>
        <rect x="392" y="500" width="48" height="122" rx="10" fill="#c9d6df" opacity="0.28" />
        <rect x="392" y="500" width="48" height="122" rx="10" fill="none" stroke="#dbe8f1" strokeOpacity="0.55" strokeWidth="1.2" />
        <rect x="396" y="540" width="40" height="80" rx="6" fill="#e8f3f9" opacity="0.4" />
        <rect x="410" y="480" width="12" height="22" rx="3" fill="url(#dl-bulb)" />
        <path d="M416,478 Q416,468 430,462" fill="none" stroke="#dbe8f1" strokeWidth="2" opacity="0.8" />
        <text x="416" y="588" textAnchor="middle" fontSize="6.5" fill="#dbe8f1" fontFamily="monospace">DILUENT</text>
        {anim.stream && (
          <line
            x1="432"
            y1="460"
            x2="250"
            y2="302"
            stroke="#bfe6f5"
            strokeWidth="2"
            strokeLinecap="round"
            className="dl-stream"
          />
        )}
        {hit(items.solvent, items.solvent.name, 380, 455, 72, 170)}
      </g>

      {/* pipette: tip at the origin of its group */}
      <g
        opacity={anim.pipettePos !== "rest" || anim.pipetteFill !== null || aliquot !== null ? 1 : 0}
        style={{
          transform: `translate(${pip.x}px, ${pip.y}px) rotate(${pip.a}deg)`,
          transition: "transform 650ms cubic-bezier(0.4, 0, 0.2, 1), opacity 300ms ease",
        }}
      >
        <rect x="-7" y="-164" width="14" height="34" rx="7" fill="url(#dl-bulb)" />
        <rect x="-5" y="-132" width="10" height="130" rx="2" fill="url(#dl-glass)" stroke="#dbe8f1" strokeOpacity="0.55" strokeWidth="0.8" />
        <rect x="-3.4" y={-pipLen} width="6.8" height={pipLen} fill="#8fc2e2" fillOpacity="0.6" />
        <rect x="-3.4" y={-pipLen} width="6.8" height="1.4" fill="#f4fbff" />
        <path d="M-5,-2 L-1.4,0 L1.4,0 L5,-2" fill="url(#dl-glass)" stroke="#dbe8f1" strokeOpacity="0.5" strokeWidth="0.6" />
        {[-40, -80, -120].map((y) => (
          <line key={y} x1="-5" x2="-2" y1={y} y2={y} stroke="#e9f1f7" strokeOpacity="0.7" strokeWidth="0.6" />
        ))}
      </g>
      {hit(items.pipette, items.pipette.name, 380, 130, 80, 190)}

      {/* labels under the equipment (text only, no invented precision) */}
      <text x="95" y="668" textAnchor="middle" fontSize="8" fill="#c9d1da" fontFamily="monospace">STOCK</text>
      <text x="235" y="668" textAnchor="middle" fontSize="8" fill="#c9d1da" fontFamily="monospace">FLASK · {targetVolume} mL</text>
      <text x="416" y="668" textAnchor="middle" fontSize="8" fill="#c9d1da" fontFamily="monospace">DILUENT</text>

      {/* the set aliquot, shown on the pipette once chosen */}
      {aliquot !== null && (
        <text x="440" y="180" textAnchor="middle" fontSize="8" fill="#ffd9a8" fontFamily="monospace">
          {aliquot.toFixed(1)} mL
        </text>
      )}
    </svg>
  );
}
