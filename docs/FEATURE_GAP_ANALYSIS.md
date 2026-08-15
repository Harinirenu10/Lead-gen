# FEATURE_GAP_ANALYSIS.md — SBI LeadGen Intelligence Platform (Version 1)

Legend: ✅ Working · ⚠ Partially Working · ❌ Broken · 🎭 Dummy (simulated/fake, not real) · 🚫 Missing (doesn't exist at all)

---

## 1. Feature Status Matrix

| Feature | Status | Evidence |
|---|---|---|
| Backend server boot | ✅ Working | Live-verified: `GET /` → `200`, status JSON returned |
| SQLite connection & schema init | ✅ Working | Live-verified: 144 companies queryable; schema matches `database.js` exactly |
| Frontend dev server / SPA shell | ✅ Working | Live-verified: all 6 routes return `200`, React app mounts |
| URL research — HTTPS verification | ✅ Working | `verifyWebsite()` performs a real `HEAD` request to the target URL with timeout/abort handling |
| URL research — company creation | ✅ Working | Live-verified end-to-end: `POST /research` creates company + need + proposal |
| URL research — industry/name inference | 🎭 Dummy | Deterministic hostname parsing + keyword regex (`utils/research.js`), not real company data lookup |
| URL research — opportunity score | 🎭 Dummy | Static lookup table by inferred industry (`scoreByIndustry`), not computed from any real signal |
| Sector research — bulk lead generation | ✅ Working (mechanically) / 🎭 Dummy (data) | API calls succeed and persist 3 companies per sector, but the "leads" are synthetic names like `"SaaS Growth Partners"` (`buildGeneratedLeads()`), not discovered companies |
| Company list — fetch/filter/sort | ✅ Working | Live-verified `GET /recommendations` with `sector` and `minOpportunityScore` filters |
| Company list — search (client-side) | ✅ Working | `Companies.jsx` local filter over name/sector/credit-need/location |
| Credit-need signal engine | 🎭 Dummy | Rule-based keyword matcher (`utils/creditEngine.js`), not ML/AI; presented in the UI as an intelligent recommendation |
| Proposal summary + email draft generation | ⚠ Partially Working | Deterministic template fallback always works; **real LLM generation is conditional and untested in this environment** — requires `OPENAI_API_KEY`, which is not set (no `.env` exists), so the app has only ever exercised the fallback path |
| Auto-refresh of stale proposal drafts on GET | ⚠ Partially Working | Functions as coded, but conflates a read endpoint with write side effects — see API_REFERENCE.md §3 |
| Proposal approval | ✅ Working (state change) / 🎭 Dummy (email) | `status` correctly flips to `approved` and persists; the "email hook" is `console.log` only, no real email is sent |
| Proposal approval — re-approval guard | ⚠ Partially Working | Frontend disables the button after approval; **backend has no guard** — calling the API directly allows redundant re-approval calls |
| Email draft editing | ❌ Broken | `<textarea>` in `ProposalPanel.jsx` is uncontrolled (`defaultValue` only) with no save handler — user edits are never persisted anywhere |
| "Edit" button (proposal) | ❌ Broken | No `onClick` handler exists |
| "PDF" / download proposal | 🚫 Missing | No `onClick` handler and no PDF-generation dependency exists in `package.json` at all |
| "Research Again" button | ❌ Broken | No `onClick` handler exists |
| Notification bell | 🚫 Missing | No `onClick`, no notification data model/backend anywhere |
| User profile menu | 🚫 Missing | No `onClick`, no user/account model exists anywhere in frontend or backend |
| Data source connections | 🎭 Dummy | Fully static hardcoded metadata (`DATA_SOURCES` constant); no live external API integration exists |
| Research history timeline | ⚠ Partially Working | Renders correctly and reflects real actions taken in the session, but is **in-memory only** (React state, capped at 8 entries) — lost on every page refresh, never persisted to the database |
| Settings page | 🚫 Missing | Referenced in nav label mapping but no route/page exists (see FRONTEND_ANALYSIS.md §4, §7) |
| Authentication / login | 🚫 Missing | No login form, no session, no JWT, no user table anywhere |
| Authorization / role-based access | 🚫 Missing | No roles/permissions concept exists at all |
| Admin panel / admin workflow | 🚫 Missing | No admin-specific route, page, or elevated-permission action exists anywhere |
| Multi-proposal per company | 🚫 Missing (schema allows, app doesn't use) | Schema and UI (`company.proposals.map(...)`) support an array, but no code path ever creates a second proposal for an existing company |
| Charts / data visualization | 🚫 Missing | No charting library dependency; only a linear `ProgressBar` div exists |
| Data tables | 🚫 Missing | No `<table>` element or grid library anywhere; all tabular data rendered as card lists |
| Pagination | 🚫 Missing | `GET /recommendations` always returns the full result set (144+ rows observed) |
| Company/proposal/need deletion | 🚫 Missing | No `DELETE` route exists anywhere in the API |
| Company/proposal editing (post-creation) | 🚫 Missing | No `PUT`/`PATCH` route exists for `companies` or `predictive_needs` |
| Automated test suite | ⚠ Partially Working | `verify.js` exists and passes when run manually, but is not wired to `npm test` or any CI — "testing" only happens if a developer remembers to run it |
| Structured/persistent logging | 🚫 Missing | Only scattered `console.log`/`console.error`; no log file, no log level, no request logger |
| Environment-based configuration | 🚫 Missing | No `.env` file exists; config is hardcoded constants with `process.env` fallbacks only for 4 backend variables |

---

## 2. Technical Debt

### 2.1 Hardcoded values
- `frontend/src/constants/dashboard.js`: `BACKEND_URL` fallback is a hardcoded string (`http://localhost:5050` in current source — see port note in PROJECT_ANALYSIS.md), not sourced from a build-time env var (`import.meta.env` is never used anywhere in the frontend).
- `src/server.js`: CORS origin allow-list is a hardcoded array literal (currently `localhost:3000`, `127.0.0.1:3000`, plus `3001` variants added for a local port workaround).
- `frontend/vite.config.js`: dev server port `3000` hardcoded with `strictPort: true` (fails hard instead of auto-selecting a free port).
- `src/server.js`: `PORT` has a hardcoded fallback of `5000` inline rather than a config module.
- `src/services/emailGenerator.js`: entire `PRODUCT_CATALOG` (6 scenarios × 3 products each) and all achievement/financial-need narrative strings are hardcoded template literals — any product-name change requires a code edit and redeploy.
- `frontend/src/constants/dashboard.js`: `SECTOR_PROFILES` (growth scores, risk, focus, signal keywords) and `DATA_SOURCES` (connection status, "last updated" labels) are static hardcoded objects standing in for what would be real, dynamic data in a production system.
- `frontend/src/utils/research.js` / `creditEngine.js`: sector→city (`Bengaluru`, `Mumbai`, `Pune`, `Hyderabad`, `Nashik`) and sector→opportunity-score lookup tables are hardcoded and duplicated (see §2.2).
- Seed data in `src/database.js` (3 sectors, 3 companies, hand-written proposal/email text) is hardcoded directly in DDL/seed SQL rather than a separate seed file or fixture.

### 2.2 Duplicate code
- **`inferLocation()`** — near-identical sector→city mapping implemented independently in both `frontend/src/utils/creditEngine.js` (takes a `company` object) and `frontend/src/utils/research.js` (takes an `industry` string). Confirmed via direct comparison: both contain the exact same 5 sector→city pairs (`SaaS: 'Bengaluru'`, `Fintech: 'Mumbai'`, `Logistics: 'Pune'`, `Healthcare: 'Hyderabad'`, `Agriculture: 'Nashik'`). A change to one will silently desync from the other.
- **Product/scenario mapping logic** is implemented three separate times with three different rule sets that can produce different answers for the same company: `src/routes/discovery.js` (`inferPrimaryService`/`buildTriggerSignal`, server-side, used at company-creation time), `src/services/emailGenerator.js` (`detectScenario`/`PRODUCT_CATALOG`, server-side, used for email drafting), and `frontend/src/utils/creditEngine.js` (`SIGNAL_RULES`, client-side, used for the "credit recommendations" badges shown in the UI). There is no shared source of truth — the product badge a user sees on a company card can disagree with the product named in that same company's proposal summary.
- **Duplicate/orphaned component files**: `components/CompanyCard.jsx` vs `components/dashboard/CompanyCard.jsx`; `components/App.jsx` vs `components/AppShell.jsx` (identical); `components/MetricCard.jsx` (re-export of `KpiCard`); `components/dashboard/Sidebar.jsx` vs `components/Sidebar.jsx` — see FRONTEND_ANALYSIS.md §2.4 for the full list of 9 orphaned files.
- **Duplicate sector-focus text mapping**: `sectorFocus()` in `src/services/emailGenerator.js` and the industry-keyed maps in `frontend/src/utils/research.js` (`inferProducts`, `inferServices`) independently define overlapping "what this sector does" descriptions with no shared constant.

### 2.3 Poor architecture
- **No controller/service layer on the backend** — route handler functions in `src/routes/*.js` directly contain SQL query strings, business-rule inference (`inferPrimaryService`), and response shaping all in one function body. Only email/proposal generation is factored out.
- **GET endpoint with write side effects** — `GET /api/v1/discovery/recommendations` performs `UPDATE` statements when it detects a stale draft (see API_REFERENCE.md §3), violating REST's expectation that GET requests are safe/idempotent from a caller's perspective (a cache, prefetch, or retry of this GET could trigger unexpected writes and, when LLM mode is enabled, unexpected external API calls).
- **Response shape inconsistency** — `POST /research`'s response returns `company.tags` as a raw string, while `GET /recommendations` returns `tags` as a parsed array for the same underlying column, forcing frontend code to handle two different shapes of the same field depending on which endpoint supplied the data.
- **No shared "business rules" module** between frontend and backend — as detailed in §2.2, the same conceptual decision (which SBI product fits which signal) is implemented independently in 3 places with no single source of truth, guaranteeing drift over time.
- **Two parallel Express app instances possible** — `verify.js` boots its own second Express app (on port `5555`) reusing the same route modules, rather than importing/testing the app exported from `src/server.js` — `src/server.js` does not actually export its `app` instance, so no test file *could* import it even if one wanted to.
- **No environment/config abstraction layer** — every file that needs a configurable value reads `process.env.X` (or a hardcoded constant) directly at the point of use, rather than through a single validated config module.

### 2.4 Missing validations
- **Backend**: no schema-validation library (Joi/Zod/Yup/express-validator) anywhere. `POST /research` only checks that *one of two* fields is present; it never validates `opportunity_score`/`risk_score` are within 0–100, never validates `data_source_url` is a well-formed URL, never validates string field lengths, and accepts arbitrary free-text `tags`/`name`/`sector` with no sanitization.
- **Database**: no `CHECK` constraints on `opportunity_score`, `risk_score`, or `proposals.status` (see DATABASE_ANALYSIS.md §1) — the only enforced enum in the entire schema is `companies.execution_status`.
- **Frontend**: `UrlResearch.jsx` relies on the native HTML `type="url"`/`required` attributes only; no client-side format validation beyond what `verifyWebsite()`'s HTTPS-only check provides. No validation exists at all for the Sector Research flow (sector is always a valid `<select>` value, so this is lower-risk, but there is also no guard against double-submitting while a request is in flight beyond the `disabled` prop, which is itself only cosmetic if a request is triggered another way).

### 2.5 Missing security
- **No authentication** of any kind — every endpoint is fully open to any caller who can reach the server.
- **No authorization/RBAC** — there is no concept of "who is allowed to approve a proposal" or "who created this company."
- **No rate limiting** — `POST /research` and `PUT /approve` can be called an unbounded number of times per second by any client, and (when LLM mode is active) each `POST /research`/stale-draft-refresh call can trigger an unbounded number of billed external LLM API calls.
- **No security headers middleware** (e.g. `helmet`) — no `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, etc. are set on any response.
- **No CSRF protection** — not applicable in the strictest sense (no cookie-based session exists to hijack), but also means there is no defense-in-depth layer if session-based auth were added later without revisiting this.
- **No request-body size limit configuration** — `express.json()` is used with its default options; no explicit `limit` is set, relying entirely on Express's built-in default rather than an intentional choice.
- **No secrets management** — `OPENAI_API_KEY` is read from `process.env` only (reasonable), but there is no `.env.example` documenting what variables a deployer needs to set, and no `.env` is gitignored at the root because no root `.gitignore` exists at all.
- **CORS allow-list is currently broader than the documented default** — includes both port `3000` and `3001` origins as a result of a local workaround (see PROJECT_ANALYSIS.md port note), illustrating how easily this hardcoded list can drift from intent without a config-driven approach.

### 2.6 Missing logging
- **No structured logging library** (winston, pino, bunyan) — every log statement is a raw `console.log`/`console.error` call with no log level, timestamp format standardization, or structured (JSON) output.
- **No HTTP request logging middleware** (e.g., morgan) — there is no record of what requests hit the server, from where, at what time, or with what response status/latency, beyond what a developer manually added inside specific route handlers (e.g., the proposal-approval "email hook" log).
- **No log persistence** — all logs go to stdout/stderr only; the `*.log` files present at the repo root are artifacts of how this specific session happened to redirect process output when starting the servers manually, not an application logging feature.
- **No correlation/request IDs** — impossible to trace a single request's log lines through the (admittedly thin) logging that does exist.

### 2.7 Missing error handling
- **Global error middleware is effectively dead for status codes** — `src/server.js`'s final `app.use((err, req, res, next) => ...)` computes `res.status(err.status || 500)`, but no error thrown anywhere in this codebase ever sets `.status` on the `Error` object, so this middleware always responds `500` in practice; the deliberate `400`/`404` responses seen in testing are written directly and separately inside each route handler, bypassing this middleware entirely. This means the middleware only ever fires for genuinely unexpected/unhandled exceptions, and always reports them as a generic `500` regardless of the real cause.
- **No React error boundary** anywhere in the frontend — confirmed no `componentDidCatch`/`ErrorBoundary`/`react-error-boundary` usage exists. An uncaught render-time exception in any component would crash that subtree with no graceful fallback UI, only whatever the browser/React dev overlay shows.
- **Unmapped-route error shape inconsistency** — a 404 for an unknown API path returns an HTML page instead of the JSON `{ error, message }` shape used everywhere else (see API_REFERENCE.md §5), which any JSON-only API consumer would need special-case handling for.
- **Silent LLM failure swallowing** — `generateWithLlm()` in `src/services/emailGenerator.js` catches *all* fetch/network errors and simply returns an empty string, falling back to the template email with **no logging of why the LLM call failed** (bad API key, network timeout, rate limit, malformed response, etc. are all indistinguishable from "LLM not configured" in the logs).
- **No process-level crash handlers** — no `process.on('uncaughtException', ...)` or `process.on('unhandledRejection', ...)` exists in `src/server.js`; an unhandled promise rejection elsewhere in the process could crash the server ungracefully with only Node's default stack-trace output.

---

## 3. Summary

Out of the application's core, wired features (server boot, DB connectivity, page routing, research submission, company listing/filtering, and proposal approval), all are **✅ Working** when exercised end-to-end. The gaps are concentrated in three areas: (1) features that *look* AI/data-driven but are actually static rule tables or hardcoded metadata (🎭 Dummy — data sources, credit signal scoring, sector research signals), (2) a handful of UI controls with no wiring at all (❌ Broken — Edit, PDF, Research Again), and (3) entire capability categories that simply don't exist yet (🚫 Missing — auth, admin, tables/charts, pagination, deletion/editing routes, persistent history, structured logging, environment-based config). None of these gaps are fatal to running the app today, but all of them are directly relevant to planning any Version 2 migration or feature build-out, since several (duplicate business-rule logic, the GET-with-side-effects endpoint, the dead error middleware) represent behavior that a naive refactor could easily break if not understood first.
