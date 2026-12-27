/**
 * TEACH BACK — question bank (v1, text only).
 * --------------------------------------------
 * Every prompt and key point names a source id from src/data/references.ts and a
 * status. Only SOURCE_SUPPORTED key points are shown to students. VERIFICATION_REQUIRED
 * points are kept here for review and are never displayed.
 *
 * Sources used (all already in src/data/references.ts and docs/references/):
 *  - ref-libretexts-beer-lambert: LibreTexts 13.2 Beer's Law, read in full.
 *  - ref-libretexts-harvey-regression: LibreTexts 5.4 Linear Regression, partly read (chunks 0–1 of 6). Only the line form ŷ = b₀ + b₁x is treated as supported.
 *  - ref-libretexts-dilution: LibreTexts 11.4 Solution Dilution, educational support.
 *
 * Invent nothing. A point that the opened source does not state is VERIFICATION_REQUIRED.
 */

export type TeachBackSourceStatus = "SOURCE_SUPPORTED" | "VERIFICATION_REQUIRED";

export interface TeachBackKeyPoint {
  id: string;
  text: string;
  sourceId: string;
  status: TeachBackSourceStatus;
}

export interface TeachBackQuestion {
  id: string;
  /** The virtual junior's question. */
  prompt: string;
  sourceId: string;
  status: TeachBackSourceStatus;
  keyPoints: TeachBackKeyPoint[];
  /** Optional follow-up question id, asked after this one. */
  followUpId?: string;
}

export interface TeachBackBank {
  experimentId: string;
  questions: TeachBackQuestion[];
}

const BL = "ref-libretexts-beer-lambert";
const HR = "ref-libretexts-harvey-regression";
const DL = "ref-libretexts-dilution";

export const TEACH_BACK_BANKS: Record<string, TeachBackBank> = {
  "exp-beer-lambert-calibration": {
    experimentId: "exp-beer-lambert-calibration",
    questions: [
      {
        id: "tb-bl-law",
        prompt: "Can you explain what the Beer–Lambert law says, in your own words?",
        sourceId: BL,
        status: "SOURCE_SUPPORTED",
        followUpId: "tb-bl-line",
        keyPoints: [
          { id: "tb-bl-law-1", text: "Absorbance is proportional to concentration, written A = εbC for a solution at low concentration.", sourceId: BL, status: "SOURCE_SUPPORTED" },
          { id: "tb-bl-law-2", text: "Plotted against concentration, absorbance gives a straight line through the origin in the working range.", sourceId: BL, status: "SOURCE_SUPPORTED" },
          { id: "tb-bl-law-3", text: "The straight line stops holding at higher concentration, where particle interactions and stray radiation cause departures.", sourceId: BL, status: "SOURCE_SUPPORTED" },
          { id: "tb-bl-law-4", text: "Stray radiation gives a negative deviation (measured absorbance lower than the true value) at higher concentration.", sourceId: BL, status: "VERIFICATION_REQUIRED" },
          { id: "tb-bl-law-5", text: "Particle interaction causes a positive deviation at higher concentration.", sourceId: BL, status: "VERIFICATION_REQUIRED" },
        ],
      },
      {
        id: "tb-bl-line",
        prompt: "How would you use a calibration line to find the concentration of an unknown?",
        sourceId: HR,
        status: "SOURCE_SUPPORTED",
        keyPoints: [
          { id: "tb-bl-line-1", text: "Fit a least-squares straight line, y = b₀ + b₁x, to the standards.", sourceId: HR, status: "SOURCE_SUPPORTED" },
          { id: "tb-bl-line-2", text: "The slope b₁ and intercept b₀ are calculated from the standards with the least-squares equations.", sourceId: HR, status: "VERIFICATION_REQUIRED" },
          { id: "tb-bl-line-3", text: "The standard deviation about the regression (s_r) describes scatter of the points about the line.", sourceId: HR, status: "VERIFICATION_REQUIRED" },
          { id: "tb-bl-line-4", text: "Convert the unknown's absorbance back to a concentration by solving the line for x.", sourceId: HR, status: "VERIFICATION_REQUIRED" },
        ],
      },
    ],
  },
  "exp-solution-preparation-dilution": {
    experimentId: "exp-solution-preparation-dilution",
    questions: [
      {
        id: "tb-dl-conserve",
        prompt: "When a solution is diluted, what stays the same, and what changes?",
        sourceId: DL,
        status: "SOURCE_SUPPORTED",
        followUpId: "tb-dl-assume",
        keyPoints: [
          { id: "tb-dl-conserve-1", text: "The moles of solute are conserved on dilution.", sourceId: DL, status: "SOURCE_SUPPORTED" },
          { id: "tb-dl-conserve-2", text: "Adding solvent increases the volume, so the concentration falls.", sourceId: DL, status: "SOURCE_SUPPORTED" },
          { id: "tb-dl-conserve-3", text: "The volume needed from the stock follows from M1V1 = M2V2.", sourceId: DL, status: "SOURCE_SUPPORTED" },
          { id: "tb-dl-conserve-4", text: "The final volume must be measured in a volumetric flask to a stated tolerance.", sourceId: DL, status: "VERIFICATION_REQUIRED" },
        ],
      },
      {
        id: "tb-dl-assume",
        prompt: "What does the relation M1V1 = M2V2 assume about the solute?",
        sourceId: DL,
        status: "SOURCE_SUPPORTED",
        keyPoints: [
          { id: "tb-dl-assume-1", text: "It assumes no solute is added or lost during dilution.", sourceId: DL, status: "SOURCE_SUPPORTED" },
        ],
      },
    ],
  },
};

/** Only source-supported key points are ever shown. */
export function shownKeyPoints(question: TeachBackQuestion): TeachBackKeyPoint[] {
  return question.keyPoints.filter((k) => k.status === "SOURCE_SUPPORTED");
}
