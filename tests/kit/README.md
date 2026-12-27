# Test kit

- `npm run verify`: tsc, build, and every suite, one PASS/FAIL line each. Exits non-zero on any failure. No browser needed.
- `npm run verify:browser`: previews `dist` (served copy hash must match), then checks document overflow at 390/768/1440 on homepage, Lab, Beer–Lambert, titration, dilution, B.Pharm and Pharm.D nav.
- `kit.mjs`: shared helpers (launch via `PUPPETEER_CORE` and `CHROMIUM_PKG`, click, reload, store, engine values via esbuild, overflow and touch scans, directory hashing, preview sync).
- `static-server.mjs`: serves a built directory on 0.0.0.0 with `no-store`, for preview sync.
- `verify.mjs` / `verify-browser.mjs`: entry points for the two npm scripts.
- TypeScript security tests are bundled with esbuild and run with node; no `tsx` dependency.
- `teach-back.mjs`: Teach Back v1 at 390 px. Dilution result shows the self-review, saves one record, and credit, practical evidence and viva history are unchanged. Needs the same PUPPETEER_CORE / CHROMIUM_PKG / LD_LIBRARY_PATH as the other browser checks. Run by hand, not in `verify:browser`.
- `smoke-five-labs.mjs` (`npm run verify:smoke`): five labs at 390 px (Titration, Dilution, PK, Dose-response, Beer-Lambert), each reached from the homepage by real links (Pharm.D subject route and Lab library), first control enabled, no page or unexpected console errors, one interaction recorded in the right programme only, overflow at 390. PK and Dose-response also run to the Result stage. The full run is navigational: it presses Continue, Record response and stage tabs, and does not enter Calculate values. Needs the same browser environment variables as the other browser checks. Run by hand, not in `verify:browser`.
- `claims-guard.test.mjs` (in `npm run verify`): scans student-facing src and index.html for over-claims (regulator approval, official verification, full coverage, accreditation bodies, certified, guaranteed, AI-powered, testimonials, usage counts). Hits must be removed or listed in `tests/claims/allowlist.json` with a one-line reason. Currently 0 hits, 0 allowlisted.

## interpret-wording.mjs (`verify:smoke`, after the five-lab smoke test)

PK and Dose-response at 390 px, Pharm.D route. Skips Calculate and checks that Interpret has no "calculated" wording. Then enters a value on Calculate and checks that the "calculated result" sentence appears. Reads text only; never blocks navigation. Prompt 31 (E-1). Needs `npm run build` first (the kit serves `dist/` through `previewSync`).

## SQL suite (`npm run verify:sql`, in `verify`)

Not a browser scenario: `tests/sql/run-sql-tests.mjs` runs the stub auth schema, migrations 0001–0006 and `supabase/tests/rls_regression.sql` on an in-memory PGlite database, and reports each assertion. Prompt 31 Part B. See `supabase/tests/README.md`.

`homepage-cards.mjs` (Prompt 32, Part B, chained in `npm run verify:smoke`): the nine homepage discipline cards at 390 px. Each card, by mouse click and by keyboard Enter, reaches its library route (filtered to the discipline when it has an AVAILABLE public lab, otherwise the unfiltered library). Back returns to the homepage. Checks console and page errors (ignoring the known Google Fonts block), the Tab order, the 44 px link size, the focus ring and overflow at 390. `--snapshot <file>` writes computed styles and rects for before-and-after comparison, with no assertions.
