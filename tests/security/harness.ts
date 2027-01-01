// Minimal test harness. No dependencies. Prints PASS/FAIL and sets the exit code.
type Case = { name: string; fn: () => void | Promise<void> };
const cases: Case[] = [];
export function test(name: string, fn: () => void | Promise<void>): void {
  cases.push({ name, fn });
}
export async function runAll(): Promise<void> {
  let failed = 0;
  for (const c of cases) {
    try {
      await c.fn();
      console.log(`PASS  ${c.name}`);
    } catch (e) {
      failed += 1;
      console.log(`FAIL  ${c.name}  [${(e as Error).message}]`);
    }
  }
  console.log(`\n${cases.length - failed}/${cases.length} passed`);
  process.exitCode = failed ? 1 : 0;
}
