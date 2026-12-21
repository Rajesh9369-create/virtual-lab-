/**
 * PROGRAMMES — dual-programme registry and learner preference
 * ------------------------------------------------------------
 * PHARMA LAB serves B.Pharm and Pharm.D students with equal weight.
 * This file holds only the programme identity and the learner's remembered
 * choice. It never holds academic records (see `bpharm.ts` and
 * `curriculum.ts`) and never changes authenticated progress.
 */
import { useCallback, useEffect, useState } from "react";

export type ProgrammeId = "bpharm" | "pharmd";

export interface ProgrammeMeta {
  id: ProgrammeId;
  /** Short code shown on the switch. */
  code: string;
  /** Full degree name. */
  name: string;
  /** One neutral line. Makes no claim beyond the programme's structure. */
  line: string;
  /** Route that opens this programme's curriculum. */
  home: string;
}

/** Both programmes carry equal prominence: same shape, same copy weight. */
export const PROGRAMMES: ProgrammeMeta[] = [
  {
    id: "bpharm",
    code: "B.Pharm",
    name: "Bachelor of Pharmacy",
    line: "Eight semesters across four years.",
    home: "#/bpharm",
  },
  {
    id: "pharmd",
    code: "Pharm.D",
    name: "Doctor of Pharmacy",
    line: "Six years, including internship and residency.",
    home: "#/curriculum",
  },
];

export const PROGRAMME_STORAGE_KEY = "pharma-lab.programme-preference";
const EVENT = "pharma-lab:programme-preference";

export function programmeMeta(id: ProgrammeId): ProgrammeMeta {
  return PROGRAMMES.find((p) => p.id === id) ?? PROGRAMMES[0];
}

/** Read the remembered preference. Unknown or missing values yield null. */
export function readProgrammePreference(): ProgrammeId | null {
  try {
    const raw = window.localStorage.getItem(PROGRAMME_STORAGE_KEY);
    return raw === "bpharm" || raw === "pharmd" ? raw : null;
  } catch {
    return null;
  }
}

/** Remember the learner's choice on this device. Academic records are untouched. */
export function writeProgrammePreference(id: ProgrammeId): void {
  try {
    window.localStorage.setItem(PROGRAMME_STORAGE_KEY, id);
  } catch {
    /* Storage unavailable (private mode): the choice still applies for this visit. */
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Subscribe to the remembered programme; stays in step across components. */
export function useProgrammePreference(): [
  ProgrammeId | null,
  (id: ProgrammeId) => void,
] {
  const [value, setValue] = useState<ProgrammeId | null>(() =>
    typeof window === "undefined" ? null : readProgrammePreference()
  );

  useEffect(() => {
    const sync = () => setValue(readProgrammePreference());
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const choose = useCallback((id: ProgrammeId) => {
    writeProgrammePreference(id);
  }, []);

  return [value, choose];
}
