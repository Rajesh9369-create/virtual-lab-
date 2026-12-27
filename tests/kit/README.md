# Test kit

- `npm run verify`: tsc, build, and every suite, one PASS/FAIL line each. Exits non-zero on any failure. No browser needed.
- `npm run verify:browser`: previews `dist` (served copy hash must match), then checks document overflow at 390/768/1440 on homepage, Lab, Beer–Lambert, titration, dilution, B.Pharm and Pharm.D nav.
- `kit.mjs`: shared helpers (launch via `PUPPETEER_CORE` and `CHROMIUM_PKG`, click, reload, store, engine values via esbuild, overflow and touch scans, directory hashing, preview sync).
- `static-server.mjs`: serves a built directory on 0.0.0.0 with `no-store`, for preview sync.
- `verify.mjs` / `verify-browser.mjs`: entry points for the two npm scripts.
- TypeScript security tests are bundled with esbuild and run with node; no `tsx` dependency.
