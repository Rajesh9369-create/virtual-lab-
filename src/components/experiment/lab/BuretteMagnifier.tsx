/**
 * Magnified burette reading view. Derived from the same reading the simulation
 * uses (view.buretteReading); it does not change any measurement or award credit.
 * Scale marks are an educational approximation (0.10 mL major, 0.05 mL minor),
 * not an instrument specification.
 */
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

type Props = {
  reading: number;
  capacity: number;
  onClose: () => void;
};

const WINDOW_ML = 2; // visible scale span around the meniscus
const PX_PER_ML = 150;
const VIEW_H = 340;

export default function BuretteMagnifier({ reading, capacity, onClose }: Props) {
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const low = Math.max(0, reading - WINDOW_ML / 2);
  const high = Math.min(capacity, reading + WINDOW_ML / 2);
  const marks: { mL: number; major: boolean }[] = [];
  for (let v = Math.ceil(low * 20) / 20; v <= high + 1e-9; v += 0.05) {
    const rounded = Math.round(v * 100) / 100;
    marks.push({ mL: rounded, major: Math.abs(rounded * 10 - Math.round(rounded * 10)) < 1e-6 });
  }
  // Downward-increasing scale: higher volume sits lower on the screen.
  const yFor = (mL: number) => VIEW_H / 2 + (mL - reading) * PX_PER_ML;

  const dialog = (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-[rgba(18,16,15,0.55)] p-3 backdrop-blur-[2px] sm:items-center"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="burette-mag-title"
        className="w-full max-w-[420px] rounded-3xl bg-[#faf7f3] p-5 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.6)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#8a7f78]">Magnified burette reading</p>
            <h2 id="burette-mag-title" className="mt-1 text-[17px] font-semibold text-[#1d1b1a]">
              Meniscus at {reading.toFixed(2)} mL
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-full border border-[#ddd1c8] px-4 text-[13px] font-semibold text-[#1d1b1a]"
          >
            Close
          </button>
        </div>

        <div className="mt-4 grid grid-cols-[1fr_auto] gap-4">
          <svg
            viewBox={`0 0 260 ${VIEW_H}`}
            role="img"
            aria-label={`Magnified scale. Meniscus at ${reading.toFixed(2)} millilitres.`}
            className="h-[340px] w-full rounded-2xl bg-[#ffffff]"
          >
            <defs>
              <linearGradient id="bm-glass" x1="0" x2="1">
                <stop offset="0" stopColor="#e9f2f6" />
                <stop offset="0.5" stopColor="#ffffff" />
                <stop offset="1" stopColor="#dfe9ee" />
              </linearGradient>
            </defs>
            {/* glass tube */}
            <rect x={80} y={0} width={90} height={VIEW_H} fill="url(#bm-glass)" stroke="rgba(60,90,115,0.35)" />
            {/* titrant fills the tube below the meniscus; the space above is empty (scale reads downward) */}
            <rect x={81} y={VIEW_H / 2} width={88} height={VIEW_H / 2} fill="rgba(120,176,214,0.28)" />
            {/* meniscus: slightly curved line at the reading */}
            <path d={`M81,${VIEW_H / 2} Q120,${VIEW_H / 2 + 7} 169,${VIEW_H / 2}`} stroke="#2f6f96" strokeWidth={2} fill="none" />
            {marks.map((m) => (
              <g key={m.mL}>
                <line x1={170} x2={m.major ? 196 : 186} y1={yFor(m.mL)} y2={yFor(m.mL)} stroke="#4a4541" strokeWidth={m.major ? 1.4 : 0.8} />
                {m.major && (
                  <text x={202} y={yFor(m.mL) + 4} fontSize={12} fill="#1d1b1a" fontFamily="IBM Plex Mono, monospace">
                    {m.mL.toFixed(1)}
                  </text>
                )}
              </g>
            ))}
            {/* eye-level guide */}
            <line x1={0} x2={260} y1={VIEW_H / 2} y2={VIEW_H / 2} stroke="#f26a21" strokeWidth={1} strokeDasharray="4 4" />
          </svg>

          <div className="w-[120px] text-[12px] leading-relaxed text-[#4a4541]">
            <p className="font-semibold text-[#1d1b1a]">Read at eye level</p>
            <p className="mt-1">Align the dashed line with the bottom of the meniscus.</p>
            <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-[#8a7f78]">Range</p>
            <p className="font-mono text-[12px]">{low.toFixed(2)}–{high.toFixed(2)} mL</p>
            <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-[#8a7f78]">Capacity</p>
            <p className="font-mono text-[12px]">{capacity.toFixed(0)} mL</p>
          </div>
        </div>

        <p className="mt-4 text-[11.5px] leading-relaxed text-[#6f6964]">
          Educational approximation of the scale: marks are not an instrument specification and this view does not award reading accuracy. Record your own reading in the observation step.
        </p>
      </div>
    </div>
  );

  return createPortal(dialog, document.body);
}
