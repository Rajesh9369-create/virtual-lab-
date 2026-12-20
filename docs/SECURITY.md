# PHARMA LAB — Security Requirements Register

Status of this application's security controls. This document describes what the
repository implements, what was tested and how, and what still needs provider
configuration, architecture work, or separate approval.

It does **not** claim the application is completely secure. It contains no secrets,
credentials, project identifiers or configuration values.

Last reviewed: 2026-12-20 (branch `arena/37bc2660-virtual-lab`).

---

## 1. Status legend

| Status | Meaning |
|---|---|
| IMPLEMENTED AND TESTED | Code is in the repository and an automated or scripted test exercised it. |
| IMPLEMENTED BUT UNVERIFIED | Code is in place, but the behaviour was not exercised in the target environment. |
| PROVIDER CONFIGURATION REQUIRED | The control lives in Supabase or the hosting provider and must be set there. |
| ADDITIONAL ARCHITECTURE REQUIRED | The control needs a trusted server-side component that does not exist yet. |
| NOT CURRENTLY APPLICABLE | The feature the control protects does not exist in this repository. |
| PENDING | Work remains and needs separate approval or a later phase. |

---

## 2. Requirement register

| # | Requirement | Status | Evidence / notes |
|---|---|---|---|
| 1 | SQL injection prevention | IMPLEMENTED AND TESTED | The client uses only supabase-js builders and `rpc` with named parameters. No SQL is built from strings in the app. Admin content-status updates use an allow-list (`CONTENT_TABLES`), tested in `tests/security/supabase-requests.test.ts`. |
| 2 | Cross-site scripting prevention | IMPLEMENTED AND TESTED | No `innerHTML`, `dangerouslySetInnerHTML` or `srcDoc` in `src/`. External reference links pass through `safeExternalUrl` (https only), tested in `tests/security/safe-url.test.ts`. A CSP blocks an injected inline script (browser check, see §5). Residual: style-src keeps `'unsafe-inline'` (see §7). |
| 3 | CSRF protection | NOT CURRENTLY APPLICABLE | Sessions use bearer tokens sent in the `Authorization` header by supabase-js, not cookies. The browser does not attach them automatically, so cross-site requests cannot use them. The app has no server endpoints and no cookie-based session. Revisit if HttpOnly cookies are adopted (§4). |
| 4 | File upload safety | NOT CURRENTLY APPLICABLE | No upload, storage bucket, or `type="file"` input exists. Future requirement in §8. |
| 5 | Object-level authorization | IMPLEMENTED AND TESTED | Row Level Security on all student tables, enforced by PostgreSQL. `supabase/tests/rls_regression.sql` runs 28 checks (students cannot read or write other students' records, credits, or profiles). Passed on local PostgreSQL 17 with a Supabase-compatible stub. Not yet run against hosted Supabase. |
| 6 | Rate limiting | PROVIDER CONFIGURATION REQUIRED | Use Supabase Auth's built-in rate limits for sign-in, sign-up and recovery. No client-side throttling is used as a security control. See §4. |
| 7 | JWT and secret management | PROVIDER CONFIGURATION REQUIRED | Only the public project URL and anon key reach the browser (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`). A tracked-file scan for common secret patterns found nothing. Service-role keys and database passwords must stay in provider or CI secret stores (§4). |
| 8 | Password security | PROVIDER CONFIGURATION REQUIRED | Passwords are sent only to Supabase Auth, which hashes them. The app stores no password and performs no browser-side hashing. The minimum-length rule is a provider setting and must be confirmed there (§4). |
| 9 | Multifactor authentication | PENDING | Supabase supports TOTP MFA. Enabling it needs provider configuration and new user interfaces, so it needs separate approval. Priority: administrators and faculty (§6). |
| 10 | CORS | PROVIDER CONFIGURATION REQUIRED | The repository has no custom server endpoints, so no application CORS policy exists. Supabase API origins and the Auth Site URL and redirect URLs must be restricted in the provider (§4). |
| 11 | Session security | IMPLEMENTED AND TESTED | Tokens live in `sessionStorage` (`src/backend/sessionAuthStorage.ts`), not `localStorage`, and are removed when the browser session ends. Legacy Supabase tokens in `localStorage` are purged on load. Tested in `tests/security/session-storage.test.ts` and `supabase-requests.test.ts`. **Limitation:** `sessionStorage` is still readable by script on this origin. It is not equivalent to HttpOnly cookies (§3). |
| 12 | Server-side permissions and RLS | IMPLEMENTED AND TESTED | Migration 0003 removes the self-promotion path (`profiles_no_role_escalation` never blocked anything), restricts profile columns to `display_name`, `pharmd_year` and `avatar_url`, makes role changes an administrator-only function that writes an audit record, and makes `credit_balances` respect the caller's RLS. Tested by the SQL suite and by the regression run in §5. |
| 13 | Webhook signatures | NOT CURRENTLY APPLICABLE | No webhook endpoint exists. Requirement in §8. |
| 14 | Server-side request safety | NOT CURRENTLY APPLICABLE | No server-side code makes outbound requests. The only browser-side requests go to Supabase, and reference links open only on user action. |
| 15 | Source maps | IMPLEMENTED AND TESTED | `build.sourcemap: false` is set explicitly. The build test confirms there are no `.map` files and no `sourceMappingURL` comments. Source maps stay available in `npm run dev`. |
| 16 | Development credentials | IMPLEMENTED AND TESTED | Backend selection is in `src/backend/mode.ts`. Production with no valid configuration selects the **unavailable** adapter, which refuses sign-in with a clear message. The in-memory dev adapter is used only under the dev server, or in a production build explicitly built with `VITE_DEMO_MODE=true`. Tested in `tests/security/backend-mode.test.ts` and in the browser (§5). Public educational pages still render. |
| 17 | Sensitive data and logging | IMPLEMENTED BUT UNVERIFIED | No `console.*` calls in `src/`. Passwords and tokens are not written to the progress store (`pvl.student-progress.v1` holds learning events only, no identity). Provider error messages are shown to the user; they should not contain secrets. Not verified against production logs, which do not yet exist. |
| 18 | Dependency hygiene | PENDING | Production dependencies: **0 known advisories** (`npm audit --omit=dev`). Development tooling: **4 advisories** (1 critical, 1 high, 1 moderate, 1 low). All are in the Vite dev server, the esbuild dev server, or the Windows-only `launch-editor`. The production bundle does not include them. A Vite patch release (7.3.8) is available but would change the lockfile, which this task required to be preserved. Requires approval (§6). |
| 19 | Future Teach Back privacy | PENDING | Requirements recorded in §8. Nothing implemented: no microphone access, audio processing, or transcript storage. |
| 20 | Security headers | IMPLEMENTED BUT UNVERIFIED | Build: a CSP meta tag with SHA-256 hashes of the inlined script, `referrer` policy, and no `unsafe-eval` (`vite.config.ts`, tested in §5). Hosting: `vercel.json` adds `X-Content-Type-Options`, `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `Referrer-Policy` and `Permissions-Policy`. The header file is valid JSON but has not been applied on Vercel. Verify after deployment (§4). |

---

## 3. Session architecture

**Current (implemented):** a static single-page app talks directly to Supabase Auth
with the public anon key. Access and refresh tokens are kept in `sessionStorage`.

**What this protects against:** tokens are not written to `localStorage`, so they do
not survive a browser restart. Stale tokens from earlier builds are removed.

**What it does not protect against:** any script running on the origin can still read
`sessionStorage`. The defence against that is the CSP (no `unsafe-eval`, no
unhashed inline script, no external script) and avoiding `innerHTML`. Neither is a
substitute for HttpOnly cookies.

**Required for HttpOnly cookie sessions (not implemented):** a trusted server-side
component (for example, a serverless function or backend-for-frontend) that:

1. Exchanges credentials with Supabase Auth and sets the session in cookies with
   `HttpOnly`, `Secure` and `SameSite=Lax` (or `Strict`).
2. Proxies or validates requests, so the browser never holds the access token.
3. Adds CSRF protection for state-changing requests, which becomes applicable
   only once cookies are used (for example, an origin check plus a double-submit
   token).
4. Stores the Supabase service-role key only in that server's secret store.

This needs a separate architecture decision and approval. Do not describe the current
`sessionStorage` approach as equivalent to HttpOnly cookies.

---

## 4. External configuration required (not in this repository)

These controls cannot be enforced by application code. Each must be set in the
relevant provider and recorded by the operator. Do not paste values into this file.

**Supabase project: authentication**
- Auth **Site URL** and **redirect URLs**: only the production origin(s).
- **Email confirmation**: decide and set. The app handles both states (§2, row 12
  and `supabaseAdapter.ts`).
- **Password policy**: minimum length of at least 8 characters, matching the sign-up form.
- **Rate limits** for sign-in, sign-up and password recovery (requirement 6).
- **JWT expiry and refresh-token settings**: review against the sessionStorage model.
- **Anonymous sign-ins**: keep disabled unless intentionally needed.
- **Email enumeration and bot protection**: enable any available option.

**Supabase project: API and database**
- API CORS / allowed origins: restrict to the production origin.
- Run migrations **0001, 0002, 0003 in order**. Migration 0003 creates a trigger on
  `auth.users`, which requires owner-level privileges.
- Create the first administrator by a database owner (the SQL editor as the owner).
  `set_profile_role()` cannot bootstrap the first admin, by design.
- Restrict dashboard access to named staff, and enable MFA on those accounts.
- Keep the service-role key out of all repositories, build variables and browsers.

**Hosting (Vercel)**
- Confirm the headers in `vercel.json` with `curl -I` against the deployed URL.
- Confirm HSTS on the production domain (custom domains need explicit setup).
- Production build variables: only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
  **Do not set `VITE_DEMO_MODE`** on a deployment that handles real accounts.

**Local development**
- Keep the Vite dev server off untrusted networks (see requirement 18).

---

## 5. Verification performed

All tests were run on synthetic data only. No production system was contacted.

| Check | Result |
|---|---|
| `npx tsc --noEmit` | Passed |
| `npm run build` (no backend variables, production) | Passed; CSP hash verified |
| `tests/security/build-output.test.mjs` on that build | 12/12 passed |
| `tests/security/backend-mode.test.ts` | 12/12 passed |
| `tests/security/safe-url.test.ts` | 6/6 passed |
| `tests/security/session-storage.test.ts` | 7/7 passed |
| `tests/security/supabase-requests.test.ts` (real supabase-js, intercepted HTTP) | 13/13 passed |
| Same request test against the pre-change code (negative control, original 11 checks) | 9 of 11 failed, confirming it detects the old behaviour |
| `supabase/tests/rls_regression.sql` on local PostgreSQL 17 after 0001→0003 | 28/28 passed |
| Same SQL suite on a database without 0003 | Stops at S5 (self-promotion succeeded before the fix) |
| Browser: public routes in the unconfigured production, demo and synthetic-backend builds | No page errors, no CSP violations |
| Browser: injected inline script | Blocked by CSP |
| Browser: production with no configuration | Sign-in refused with an explicit message; no session created |
| Browser: explicit demo build | Demo sign-in works (17/17 browser checks in total) |
| Browser: legacy localStorage token | Purged on load |
| Visual comparison, 7 routes at 1440×900 (desktop emulation, not phone testing), SHA-256 of screenshots | Demo build matches the baseline on all routes. Unconfigured build matches on all routes except `#/signin`, which shows the expected "Backend not configured" label. Hashes only; image files are not yet delivered |

Commands:

```bash
npx tsc --noEmit
npm run build
node tests/security/build-output.test.mjs dist/index.html
npx --yes tsx@4 tests/security/backend-mode.test.ts
npx --yes tsx@4 tests/security/safe-url.test.ts
npx --yes tsx@4 tests/security/session-storage.test.ts
npx --yes tsx@4 tests/security/supabase-requests.test.ts
# Disposable local database only. Never a production or shared database.
psql -v ON_ERROR_STOP=1 -f supabase/tests/rls_regression.sql "$DISPOSABLE_DB_URL"
```

---

## 6. Recommendations requiring approval

1. **Upgrade the Vite development toolchain** to the patched 7.3.x release and refresh
   the lockfile, in a separate change, after review (requirement 18).
2. **Enable MFA** for administrators and faculty, with an enrolment interface
   (requirement 9).
3. **Decide the cookie-session architecture** (§3) before any production launch that
   handles sensitive records.
4. **Faculty visibility:** `profiles_select_own` (migration 0002) lets faculty read every
   profile row, including `role`. This is confirmed in the policy text. It may be intended. Confirm it is wanted before launch.
5. **Administrator role interface:** none exists yet. Role changes use
   `set_profile_role()`, callable from SQL or RPC only.

---

## 7. Known residual risks

- **Styles:** the CSP allows `'unsafe-inline'` for styles. React style attributes and
  the single-file build need it. Scripts are restricted by hash.
- **sessionStorage:** readable by script on the origin (§3).
- **Hosting headers:** `vercel.json` has not yet been applied on Vercel.
- **Migration environment:** the migrations were tested on local PostgreSQL 17 with a
  Supabase-compatible stub. The `auth` schema, `auth.uid()` and the trigger on
  `auth.users` were not tested on hosted Supabase.
- **Browser coverage:** the browser checks ran in headless Chromium with mobile
  emulation on a desktop viewport. They are not device tests.
- **Client-side admin gate:** the admin page checks the role in the browser for
  presentation only. Data access is enforced by RLS.

---

## 8. Future requirements

### 8.1 File uploads (none exist; required before adding any)
- Allow-list file types by content signature, not by file extension or client MIME type.
- Enforce a maximum size on the server or in the storage policy.
- Store in a private bucket. Access only through row-level policies or short-lived signed URLs.
- Never accept SVG or HTML unless sanitised server-side.
- Generate server-side file names. Never use client paths.
- Strip metadata from images where it could reveal personal data.

### 8.2 Webhooks (none exist; required before adding any)
- Verify the provider's signature over the raw request body before parsing.
- Check timestamps against a replay window and make handlers idempotent.
- Keep the signing secret server-side only.

### 8.3 Multifactor authentication
- Use Supabase TOTP MFA. Require the `aal2` level for administrator and faculty actions,
  enforced in RLS or a server-side check, not only in the UI.

### 8.4 Teach Back (voice-based learning-by-teaching): privacy requirements
- **Consent:** explicit, opt-in, revocable, shown in plain language, and recorded per
  session. Microphone access requested only after a user gesture.
- **Permissions Policy:** `microphone=()` stays in place until the feature is approved.
  Then change it to `microphone=(self)` only, with no other origins.
- **Visible state:** a clear recording indicator, and a stop control always available.
- **Processing:** state where audio is processed. Keep it minimal, and do not send
  audio anywhere that was not approved.
- **Retention:** store audio only with consent. Define the retention period. Default
  to no audio retention.
- **Transcripts:** owner-only RLS. Deletable by the student, with cascade to derived data.
- **AI credentials:** any AI provider key lives only in a server-side secret store,
  never in a `VITE_` variable or the browser. Route calls through a server component.
- **Logs and errors:** no transcript or audio content in logs, errors or analytics.
- **Provider terms:** confirm data-processing terms with the AI provider before use.
- **Accessibility:** provide a text-only alternative that does not require a microphone.

### 8.5 Outbound server requests (if server code is added)
- Allow-list destinations. Refuse private and link-local addresses. Set timeouts.

---

## 9. Changes made in this pass

- `src/backend/mode.ts`, `unavailableAdapter.ts`, `index.ts`: explicit backend modes, fail-closed production.
- `src/backend/sessionAuthStorage.ts`, `supabaseAdapter.ts`: sessionStorage tokens, legacy purge, content-status allow-list.
- `src/utils/safeUrl.ts`, `EvidencePanel.tsx`, `Resources.tsx`: https-only reference links.
- `vite.config.ts`: CSP with script hashes, referrer meta, `sourcemap: false`, build-time failure on external scripts.
- `vercel.json`: header-only protections.
- `src/pages/SignIn.tsx`, `Admin.tsx`, `AuthContext.tsx`: label for the unavailable state only.
- `supabase/migrations/0003_account_permissions.sql` (committed earlier as `6b4224c`).
- `tests/security/*`, `supabase/tests/rls_regression.sql`: reusable regression tests.
- `.env.example`: commented `VITE_DEMO_MODE` line, with no value.
