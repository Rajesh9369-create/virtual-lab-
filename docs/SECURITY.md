# PHARMA LAB — Security Requirements Register

Status of this application's security controls. It records what the repository
implements, what was tested and how, and what still needs provider configuration,
architecture work, or separate approval.

It does **not** claim the application is completely secure. It contains no secrets,
credentials, project identifiers or configuration values.

Last reviewed: 2026-12-27 (branch `arena/37bc2660-virtual-lab`, Prompt 28).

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
| 2 | Cross-site scripting prevention | IMPLEMENTED AND TESTED | No `innerHTML`, `dangerouslySetInnerHTML` or `srcDoc` in `src/`. External reference links pass through `safeExternalUrl` (https only), tested in `tests/security/safe-url.test.ts`. The CSP blocks an injected inline script (browser check, §5). Residual: style-src keeps `'unsafe-inline'` (§7). |
| 3 | CSRF protection | NOT CURRENTLY APPLICABLE | Sessions use bearer tokens sent in the `Authorization` header by supabase-js, not cookies. The browser does not attach them automatically, so cross-site requests cannot use them. The app has no server endpoints and no cookie session. Revisit if HttpOnly cookies are adopted (§3). |
| 4 | File upload safety | NOT CURRENTLY APPLICABLE | No upload, storage bucket or `type="file"` input exists. Future requirements in §8.1. |
| 5 | Object-level authorization (faculty privacy) | IMPLEMENTED AND TESTED | Migration 0004 replaces the faculty-wide grant. Students access their own records. Faculty access only students with an explicit row in `faculty_assignments`. Administrators keep administrative access. Faculty lose all write and delete access to student records, and audit-log access. Enforced by PostgreSQL row-level security. Migration 0005 also removes faculty read of `content_versions` (administrators only). Static checks: `tests/security/faculty-policy.test.mjs`, `tests/security/answer-key.test.mjs`. Earlier local PostgreSQL run of section 6 (23 checks) was recorded before 0005 and is not repeated for 0005. Not yet run against hosted Supabase (§4). |
| 6 | Rate limiting | PROVIDER CONFIGURATION REQUIRED | Use the provider's own rate limits for sign-in, sign-up and password recovery (§4). The application implements no rate limiting of its own. Client-side throttling is not a security control. Application-level limits need a server-side component (§8.6). |
| 7 | JWT and secret management | PROVIDER CONFIGURATION REQUIRED | Only the public project URL and anon key reach the browser (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`). A scan of tracked files for common secret patterns found none. The service-role key and database credentials must stay in provider or CI secret stores (§4). |
| 8 | Password security | PROVIDER CONFIGURATION REQUIRED | Passwords go only to Supabase Auth, which hashes them. The app stores no password and performs no browser-side hashing. The minimum-length rule is a provider setting and must be confirmed there (§4). |
| 9 | Multifactor authentication | PENDING (launch requirement) | **Mandatory before launch** for administrator and faculty accounts. **Optional** for students. Supabase supports TOTP MFA. Enrolment screens and enforcement are not implemented and need separate approval (§8.3). |
| 10 | CORS | PROVIDER CONFIGURATION REQUIRED | The repository has no custom server endpoints, so no application CORS policy exists. Supabase API origins and the Auth Site URL and redirect URLs must be restricted in the provider (§4). |
| 11 | Session security | IMPLEMENTED AND TESTED | Tokens live in `sessionStorage` (`src/backend/sessionAuthStorage.ts`), not `localStorage`, and are removed when the browser session ends. Legacy Supabase tokens in `localStorage` are purged on load. Tested in `tests/security/session-storage.test.ts` and `supabase-requests.test.ts`. **Limitation:** `sessionStorage` is still readable by script on this origin. It is not equivalent to HttpOnly cookies (§3). |
| 12 | Server-side permissions and RLS | IMPLEMENTED AND TESTED | Migration 0003 removes the self-promotion path, restricts profile columns, makes role changes an administrator-only function that writes an audit record, and makes `credit_balances` respect the caller's RLS. Migration 0004 adds faculty privacy (row 5). Tested by the SQL suite (51 checks, §5). |
| 13 | Webhook signatures | NOT CURRENTLY APPLICABLE | No webhook endpoint exists. Requirement in §8.2. |
| 14 | Server-side request safety | NOT CURRENTLY APPLICABLE | No server-side code makes outbound requests. The only browser-side requests go to Supabase. Reference links open only on user action. |
| 15 | Source maps | IMPLEMENTED AND TESTED | `build.sourcemap: false` is set explicitly. The build test confirms there are no `.map` files and no `sourceMappingURL` comments. Source maps stay available in `npm run dev`. |
| 16 | Development credentials | IMPLEMENTED AND TESTED | Backend selection is in `src/backend/mode.ts`. Production with no valid configuration selects the **unavailable** adapter, which refuses sign-in with a clear message. The in-memory development adapter is used only under the dev server, or in a production build explicitly built with `VITE_DEMO_MODE=true`. Tested in `tests/security/backend-mode.test.ts` and in the browser (§5). |
| 17 | Sensitive data and logging | IMPLEMENTED BUT UNVERIFIED | No `console.*` calls in `src/`. The progress store (`pvl.student-progress.v1`) holds learning events only, with no identity or credentials. Provider error messages are shown to the user and should not contain secrets. Not verified against production logs, which do not yet exist. |
| 18 | Dependency hygiene | IMPLEMENTED AND TESTED (advisories at the time of check; ongoing monitoring required) | Vite 7.3.2 → 7.3.8, esbuild 0.27.7 → 0.28.2, semver 6.3.1 → 6.3.2, source-map-js 1.2.1 → 1.3.0. `npm audit` on a clean install from the updated lockfile reports **0 vulnerabilities** (full tree) and **0** in production dependencies. Newer major versions exist and were not adopted (§6, §7). |
| 19 | Future Teach Back privacy | PENDING | Requirements recorded in §8.4. Nothing implemented: no microphone access, audio processing or transcript storage. |
| 20 | Security headers | IMPLEMENTED BUT UNVERIFIED | Build: a CSP meta tag with SHA-256 hashes of the inlined script, `referrer` policy, and no `unsafe-eval` (`vite.config.ts`; tested in §5, and the CSP still blocks injected scripts after the Vite update). Hosting: `vercel.json` adds `X-Content-Type-Options`, `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `Referrer-Policy` and `Permissions-Policy`. These are not yet applied on the hosting platform. Verify after deployment (§4.3). |

---

## 3. Session architecture

**Current (implemented):** a static single-page app talks directly to Supabase Auth
with the public anon key. Access and refresh tokens are kept in `sessionStorage`.

**What this protects against:** tokens are not written to `localStorage`, so they do
not survive a browser restart. Stale tokens from earlier builds are removed.

**What it does not protect against:** any script running on the origin can still read
`sessionStorage`. The defence is the CSP (no `unsafe-eval`, no unhashed inline script,
no external script) and avoiding `innerHTML`. Neither is a substitute for HttpOnly
cookies.

**Future architecture: HttpOnly cookie-based authentication (not implemented).**
It needs a trusted server-side component (for example, a serverless function or
backend-for-frontend) that:

1. Exchanges credentials with Supabase Auth and sets the session in cookies with
   `HttpOnly`, `Secure` and `SameSite=Lax` (or `Strict`).
2. Proxies or validates requests, so the browser never holds the access token.
3. Adds CSRF protection for state-changing requests. This becomes applicable only
   once cookies are used: an origin check plus a double-submit token.
4. Keeps the Supabase service-role key only in that server's secret store.
5. Sets the cookie lifetime and refresh rotation deliberately, and documents the
   logout path that invalidates the server-side session.

This needs a separate architecture decision and approval. Do not describe the current
`sessionStorage` approach as equivalent to HttpOnly cookies.

---

## 4. External configuration required (not in this repository)

These controls cannot be enforced by application code. Each must be set in the
relevant provider and recorded by the operator. Do not paste values into this file.

### 4.1 Supabase project: authentication

- **Site URL and redirect URLs:** only the production origin(s).
- **Email confirmation:** decide and set. The app handles both states.
- **Password policy:** minimum length of at least 8 characters, matching the sign-up form.
- **Rate limits (requirement 6):** enable and review the provider's limits for sign-in,
  sign-up and password recovery. Record the chosen values in the operator's runbook,
  not here.
- **JWT expiry and refresh-token settings:** review against the sessionStorage model (§3).
- **Anonymous sign-ins:** keep disabled unless intentionally needed.
- **Email enumeration and bot protection:** enable any available option.
- **MFA:** enable TOTP for the project, and enforce it for administrator and faculty
  accounts before launch (§8.3).

### 4.2 Supabase project: API and database

- **API CORS / allowed origins:** restrict to the production origin.
- **Migrations:** apply `0001`, `0002`, `0003`, `0004`, `0005` in that order, as a database owner.
  Migration 0005 (`0005_viva_answer_key_and_content_scope.sql`) is not yet run on any Supabase project:
  it revokes table-level reads of `viva_questions` from `anon` and `authenticated` and grants the
  other columns (not `correct_answer`); adds `viva_answer_key(p_experiment_id)` for faculty and
  administrators (`is_faculty()`); and limits `content_versions` reads to administrators. Its
  behaviour depends on Supabase's default grants, which were not checked on a live project.
  The service role is not affected by these revokes and must be used for server-side scoring.
  Migration 0003 creates a trigger on `auth.users` and needs owner privileges.
  Migration 0004 is additive and does not change student data.
- **Faculty assignments (migration 0004):** the `faculty_assignments` table starts
  empty. The application does not create assignments. An administrator records an
  assignment only after a documented institutional decision, through the SQL editor or
  a future admin interface. Record who approved each assignment, and remove assignments
  when a faculty member leaves the course. Do not add assignments for convenience.
- **First administrator:** created by a database owner in the SQL editor.
  `set_profile_role()` cannot bootstrap the first administrator, by design.
- **RLS check (read-only):** before launch, confirm that row-level security is enabled
  on every table in the `public` schema that holds student data.
- **Dashboard access:** restrict to named staff, and enable MFA on those accounts (§8.3).
- **Service-role key:** keep out of all repositories, build variables and browsers.

### 4.3 Hosting (Vercel)

- **Header verification:** after each production deployment, check the response headers
  against `vercel.json`:

  ```bash
  curl -sI https://<production-domain>/ | grep -iE "x-content-type-options|x-frame-options|content-security-policy|referrer-policy|permissions-policy|strict-transport-security"
  ```

  Expected from `vercel.json`: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
  `Content-Security-Policy: frame-ancestors 'none'`, `Referrer-Policy: strict-origin-when-cross-origin`,
  and `Permissions-Policy` with camera, microphone, geolocation, payment and USB denied.
  `vercel.json` does **not** set `Strict-Transport-Security`. Confirm HSTS separately in
  the platform or domain settings (§4.3, HSTS below).
  Record the date and result. Do not paste the full response into this file.
- **Content-Security-Policy:** the document CSP is set at build time. Confirm that the
  deployed page carries it (`<meta http-equiv="Content-Security-Policy"` in the HTML).
- **HSTS:** not set by `vercel.json`. Confirm it on the production domain in the
  platform or domain settings, and record how it was set.
- **Build variables:** production needs only `VITE_SUPABASE_URL` and
  `VITE_SUPABASE_ANON_KEY`. **Do not set `VITE_DEMO_MODE`** on a deployment that handles
  real accounts.

### 4.4 Local development

- Keep the Vite dev server off untrusted networks.

---

## 5. Verification performed

All tests used synthetic data only. No production system was contacted. No live
database was modified.

Environment: a clean `npm ci` from the updated lockfile, in an isolated copy of the
working tree. Local PostgreSQL 17.12 with a Supabase-compatible stub for database tests.
Headless Chromium for browser tests.

| Check | Result |
|---|---|
| `npm ci` from the updated lockfile | Passed |
| `npx tsc --noEmit` | Passed |
| `npm run build` (production, no backend variables) | Passed |
| `tests/security/build-output.test.mjs` on the fresh build | 12/12 |
| `tests/security/backend-mode.test.ts` | 12/12 |
| `tests/security/safe-url.test.ts` | 6/6 |
| `tests/security/session-storage.test.ts` | 7/7 |
| `tests/security/supabase-requests.test.ts` (real supabase-js, intercepted HTTP) | 13/13 |
| `tests/security/faculty-policy.test.mjs` (static, migration 0004) | 8/8 |
| `supabase/tests/rls_regression.sql` on a clean install (0001→0004 from scratch) — recorded in an earlier session, not re-run in Prompt 28 | 51/51 (earlier) |
| `tests/security/answer-key.test.mjs` (static SQL text, migration 0005; not run on a live database) | 14/14 |
| `tests/security/adapter-columns.test.mjs` (static: every explicit select column in `supabaseAdapter.ts` exists in the migrations) | 13/13 |
| Same suite after upgrading a seeded database (0001→0003, seeded, then 0004) | 51/51 |
| Upgrade preservation: checksums of profiles, attempts, credits, audit logs, experiments, before and after 0004 | Identical |
| 0004 applied twice (idempotency) | No error |
| Mutation test: access rule changed to re-admit all faculty (the old behaviour), on a scratch copy | Fails at F2 (unrelated student profile readable) |
| Probe on the pre-0004 database: faculty account reads an unrelated student's profile, attempts and credits | All visible (confirms the defect that 0004 fixes) |
| Dependency audit, clean install: `npm audit` (full tree) | 0 vulnerabilities |
| Dependency audit, clean install: `npm audit --omit=dev` | 0 vulnerabilities |
| Browser: 10 public routes, 3 builds (unavailable, demo, synthetic backend) | No page errors; no CSP violations |
| Browser: injected inline script, 3 builds | Blocked by the CSP |
| Browser: 17 checks (sign-in states, legacy token purge) | 17/17 |
| Visual comparison, 7 routes at 1440×900 (desktop emulation, not phone testing), SHA-256 of screenshots, against the pre-change build | Demo build identical on all routes. Unavailable build identical on six routes. `#/signin` differs as intended (the "Backend not configured" notice). |

Commands (run from the repository root, in this order):

```bash
npm ci
npx tsc --noEmit
npm run build
node tests/security/build-output.test.mjs dist/index.html
npx --yes tsx@4 tests/security/backend-mode.test.ts
npx --yes tsx@4 tests/security/safe-url.test.ts
npx --yes tsx@4 tests/security/session-storage.test.ts
npx --yes tsx@4 tests/security/supabase-requests.test.ts
node tests/security/faculty-policy.test.mjs
npm audit --omit=dev
npm audit
# Disposable local database only. Never a production or shared database.
psql -v ON_ERROR_STOP=1 -f supabase/migrations/0001_initial_schema.sql "$DISPOSABLE_DB_URL"
psql -v ON_ERROR_STOP=1 -f supabase/migrations/0002_rls_policies.sql "$DISPOSABLE_DB_URL"
psql -v ON_ERROR_STOP=1 -f supabase/migrations/0003_account_permissions.sql "$DISPOSABLE_DB_URL"
psql -v ON_ERROR_STOP=1 -f supabase/migrations/0004_faculty_assignment_privacy.sql "$DISPOSABLE_DB_URL"
psql -v ON_ERROR_STOP=1 -f supabase/tests/rls_regression.sql "$DISPOSABLE_DB_URL"
```

The SQL commands above show `psql`. In this pass the migrations and suite were run
through a PostgreSQL client with the same statements, one file at a time, with
`ON_ERROR_STOP` semantics (each file failed as a whole when it errored). Either method
is acceptable on a disposable database.

The SQL suite needs a Supabase-compatible environment (the `auth` schema, `auth.uid()`
and the `anon` and `authenticated` roles). A local Supabase stack or equivalent provides
them. A plain PostgreSQL server does not.

---

## 6. Recommendations requiring approval

1. **MFA enforcement (requirement 9):** build enrolment and enforcement for
   administrators and faculty before launch (§8.3). Optional for students.
2. **Assignment administration:** the faculty-student relationship currently has no
   interface. Building one is a separate decision, and it needs an institutional
   process for who may approve assignments.
3. **Audit-log visibility for faculty:** removed in migration 0004 (default deny). If
   faculty need it for their assigned students, decide the scope explicitly. The audit
   log has no assignment link to check against, so any change needs its own rule.
4. **Cookie-session architecture (§3):** decide before any production launch that
   handles sensitive records.
5. **Major toolchain upgrades:** `npm outdated` reports newer major versions, including
   Vite 8, TypeScript 7 and `@vitejs/plugin-react` 6. None are adopted. Each needs its own
   review and compatibility test, and is outside this maintenance change.
6. **Hosted verification:** run the SQL suite and the header checks against the hosted
   environment, with the operator's approval, before launch.

---

## 7. Known residual risks

- **Styles:** the CSP allows `'unsafe-inline'` for styles. React style attributes and
  the single-file build need it. Scripts are restricted by hash.
- **sessionStorage:** readable by script on the origin (§3).
- **Learning progress on the device:** the progress store (`pvl.student-progress.v2`; the older `v1` key is left unchanged)
  holds learning events in browser `localStorage`. It has no user identifiers, but it
  stays on a shared device after sign-out. Consider clearing it on sign-out in a later
  change.
- **Hosting headers:** `vercel.json` has not yet been verified on the deployed site, and
  it does not set HSTS (§4.3).
- **Migration environment:** the SQL was tested on local PostgreSQL 17 with a
  Supabase-compatible stub. The `auth` schema, `auth.uid()` and the trigger on
  `auth.users` were not tested on hosted Supabase.
- **Dependency advisories:** `npm audit` reported zero at the time of check. New
  advisories appear over time. Re-run the audit before each release.
- **Viva answer flags in the browser build:** the viva banks in `src/data/viva.ts` and
  `src/data/beerLambert.ts` carry correct-option flags, and these ship in the static build
  (finding F-22). Migration 0005 limits database reads, but it cannot hide flags that are
  already in the page. Viva and mastery results are self-check evidence only.
- **Content history:** `content_versions` snapshots can hold a viva question's answer key.
  Migration 0005 limits reads to administrators (earlier, faculty could read them).
- **Browser coverage:** the browser checks ran in headless Chromium at a desktop
  viewport. They are not device tests.
- **Client-side admin gate:** the admin page checks the role in the browser for
  presentation only. Data access is enforced by RLS.
- **Source of truth for assignments:** the faculty-student relationship depends on
  administrator data entry. Errors there grant or deny access. Review assignments
  periodically.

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

### 8.3 Multifactor authentication (launch requirement for administrators and faculty)
- **Mandatory before launch:** administrator and faculty accounts must enrol in TOTP MFA.
- **Optional:** students may enrol.
- Enforce at the `aal2` level for administrator and faculty actions, in RLS or a
  server-side check. Do not rely on the UI alone.
- Provide recovery that does not bypass MFA for privileged roles.
- Enrolment screens are not implemented in this repository and need separate approval.

### 8.4 Teach Back (voice-based learning-by-teaching): privacy requirements
- **Microphone consent:** explicit, opt-in, and revocable. Request microphone access only
  after a user gesture, and explain in plain language what is recorded and why.
- **Per-session consent:** recorded for each session, not a single blanket setting.
- **Permissions Policy:** keep `microphone=()` until the feature is approved. Then change
  it to `microphone=(self)` only, with no other origins.
- **Visible state:** a clear recording indicator, and a stop control always available.
- **Processing:** state where audio is processed. Keep it minimal. Do not send audio
  anywhere that was not approved.
- **Retention:** store audio only with consent. Define the retention period. Default to
  no audio retention.
- **Transcripts:** owner-only row-level security. Deletable by the student, with cascade
  to derived data. Faculty access only under the assignment rule in §2 row 5, and only if
  the student consents.
- **Logs and errors:** no transcript or audio content in logs, errors or analytics.
- **AI credentials:** any AI provider key lives only in a server-side secret store,
  never in a `VITE_` variable or the browser. Route calls through a server component.
- **Provider terms:** confirm data-processing terms with the AI provider before use.
- **Accessibility:** provide a text-only alternative that does not require a microphone.

### 8.5 Outbound server requests (if server code is added)
- Allow-list destinations. Refuse private and link-local addresses. Set timeouts.

### 8.6 Application-level rate limiting (if a server component is added)
- Prefer provider-supported limits first (§4.1).
- Where application limits are needed, enforce them server-side, keyed on the
  authenticated identity or a trusted client address. Client-side throttling is not a
  control.

---

## 9. Changes made in this pass

Commits:
- `8af153a` — `security: harden backend access, session handling and browser protections`
  (approved local commit of the earlier security work, on top of `6b4224c`).

Uncommitted, for review:
- `package.json`, `package-lock.json`: Vite 7.3.2 → 7.3.8 (exact pin kept). Lockfile
  updates to esbuild 0.28.2, semver 6.3.2 and source-map-js 1.3.0. 30 lockfile entries
  changed, all for these packages and their platform binaries.
- `supabase/migrations/0004_faculty_assignment_privacy.sql`: faculty-student assignment
  table, the access rule `can_access_student()`, scoped read policies, owner-only write
  policies, and removal of faculty audit-log access. Additive and idempotent.
- `supabase/tests/rls_regression.sql`: section 6 (faculty privacy, 23 checks). The header
  now lists migrations 0001–0004.
- `tests/security/faculty-policy.test.mjs`: static checks on migration 0004 (8 checks).
- `docs/SECURITY.md`: this register.
