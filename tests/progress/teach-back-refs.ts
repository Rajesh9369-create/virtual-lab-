// Source ids read from src/data/references.ts, for the Teach Back bank check.
import { REFERENCES } from "../../src/data/references";
export const REFERENCE_IDS_FOR_TESTS: ReadonlySet<string> = new Set(REFERENCES.map((r: { id: string }) => r.id));
