// Installs an in-memory localStorage before any progress module is evaluated.
// Must be the first import of the test bundle.
export const storage = new Map<string, string>();
const localStorage = {
  getItem: (k: string) => (storage.has(k) ? (storage.get(k) as string) : null),
  setItem: (k: string, v: string) => {
    storage.set(k, String(v));
  },
  removeItem: (k: string) => {
    storage.delete(k);
  },
  clear: () => storage.clear(),
  key: (i: number) => Array.from(storage.keys())[i] ?? null,
  get length() {
    return storage.size;
  },
};
(globalThis as unknown as { window: unknown }).window = { localStorage, location: { hash: "" } };
