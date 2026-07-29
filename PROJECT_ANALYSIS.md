# PROJECT_ANALYSIS.md — SBI LeadGen Intelligence Platform (Version 1)

Analysis-only document. No code was modified to produce this report. All findings are verified against the actual source files and a live run of the application (backend on port 5050, frontend on port 3001 — see "Testing Checklist" at the end; default ports per source are backend `5000` / frontend `3000`, see the port note below).

---

## 1. Project Structure

### 1.1 Top-level layout
```
lead-gen-agent/                      Backend root (Node/Express project)
├── package.json                     Backend manifest ("sbi-leadgen-backend")
├── platform.db                      SQLite database file (binary, auto-created)
├── ingest_pipeline.js                Standalone simulated ingestion script
├── verify.js                        Standalone integration test script
├── README.md                        Backend setup + partial API docs
├── src/                             Backend source
│   ├── server.js                    Express entry point
│   ├── database.js                  DB connection + schema + seed
│   ├── routes/                      discovery.js, proposals.js
│   └── services/                    emailGenerator.js
└── frontend/                        React SPA (separate npm project)
    ├── package.json
    ├── vite.config.js
    ├── index.html
    └── src/                         pages/, components/, hooks/, context/, services/, utils/, constants/, layouts/
```

Two independent npm projects live in one repository (no monorepo tooling — no `workspaces`, no `lerna`/`turbo`/`nx`). Each has its own `package.json`, `node_modules`, and lockfile.

### 1.2 Folder-by-folder detail

**Backend `src/`**
| Path | Contents |
|---|---|
| `src/server.js` | Express app bootstrap, CORS, JSON body parsing, route mounting, error middleware |
| `src/database.js` | `getDb()` singleton connection, `initializeDatabase()` (DDL + seed) |
| `src/routes/discovery.js` | `POST /research`, `GET /recommendations` |
| `src/routes/proposals.js` | `PUT /:id/approve` |
| `src/services/emailGenerator.js` | Scenario detection, product catalog, LLM call + fallback template |

**Frontend `frontend/src/`**
| Path | Contents |
|---|---|
| `pages/` | 6 route-level page components (Dashboard, UrlResearch, SectorResearch, Companies, DataSources, ResearchHistory) |
| `components/` | Shared components: `Navbar`, `Sidebar`, `SearchBar`, `EmptyState`, `SourceCard`, `TimelineCard`, plus 3 unused/orphaned files (see §6) |
| `components/dashboard/` | Feature-specific components: `CompanyCard`, `KpiCard`, `ProposalPanel`, `SectorResearchGrid`, `StatusStrip`, `UrlResearchForm`, plus 4 unused/orphaned files (see §6) |
| `components/ui/` | Design-system primitives: `Badge`, `Button`, `Card`, `ProgressBar`, `Skeleton`, `Toast` |
| `layouts/DashboardLayout.jsx` | Single shell layout owning all shared state/data fetching |
| `context/` | `DashboardContext` (selected company id) |
| `hooks/` | `useDashboardContext`, `useDashboardData`, `useDebounce`, `useResearchWorkflow` |
| `services/api.js` | All backend `fetch()` calls |
| `utils/` | `creditEngine.js` (client-side rule engine), `research.js` (client-side URL/sector simulation), `formatters.js` |
| `constants/dashboard.js` | `BACKEND_URL`, `SECTORS`, `DATA_SOURCES`, `SECTOR_PROFILES`, `KPI_CONFIG` — static config/lookup data |

### 1.3 Non-application directories
- `_node_temp/` — two portable Node.js Windows binaries (`node-v22.11.0-win-x64`, `node-v22.13.0-win-x64`), not source code.
- `.agents/` — present but **empty** (no files). Purpose not documented anywhere.
- `*.log` files at repo root (`backend.log`, `backend.err.log`, `backend.run.log`, `backend.run.err.log`, `frontend.run.log`, `frontend.run.err.log`) — ad-hoc output redirection artifacts from manually starting the servers, not part of the application and not `.gitignore`d at the root (only `frontend/.gitignore` exists; there is no root-level `.gitignore` in this repository — **confirmed not found in the codebase**).

---

## 2. Frontend Architecture

- **Framework**: React 19 with function components and hooks exclusively — no class components found anywhere.
- **Entry chain**: `index.html` → `src/main.jsx` (mounts `QueryClientProvider` → `DashboardProvider` → `RouterApp`) → `src/RouterApp.jsx` (React Router `BrowserRouter`, lazy-loaded routes) → `src/layouts/DashboardLayout.jsx` (single shell + shared state) → `pages/*.jsx` (rendered via `<Outlet>`).
- **`App.jsx`** and **`AppShell.jsx`** both exist at `frontend/src/` and are byte-for-byte identical trivial re-exports of `RouterApp` (`export default RouterApp`). Neither is imported by `main.jsx` (which imports `RouterApp` directly) — both files are dead code left over from an earlier scaffold.
- **Data layer**: `@tanstack/react-query` for all server communication (queries + mutations), no Redux/MobX/Zustand.
- **Local/global UI state**: plain `useState`/`useContext`; `DashboardContext` holds only `selectedCompanyId`.
- **Cross-page data sharing**: React Router's `Outlet` context object built once in `DashboardLayout`, consumed via the custom `useDashboardData()` hook.
- Full detail in **FRONTEND_ANALYSIS.md**.

---

## 3. Backend Architecture

- **Framework**: Express 4, ES Modules (`"type": "module"`).
- **Pattern**: Thin route handlers with inline SQL — there is **no separate controller layer, no service layer for data access, and no repository/DAO pattern**. Business logic (proposal/email generation) is the one exception, isolated in `src/services/emailGenerator.js`.
- **No ORM** — raw parameterized SQL via the `sqlite`/`sqlite3` driver.
- **Middleware stack**: `cors()` (origin allow-list), `express.json()`, and a single global error handler. **No** request logger (e.g. morgan), no rate limiter, no helmet/security-headers middleware, no authentication middleware.
- **Process model**: single Express process, `app.listen(PORT)`, no clustering, no graceful shutdown handler (no `SIGTERM`/`SIGINT` listeners).
- Full detail in **API_REFERENCE.md** and **FEATURE_GAP_ANALYSIS.md**.

---

## 4. Database Structure

SQLite, single file `platform.db`, 4 tables (`sectors`, `companies`, `predictive_needs`, `proposals`), 2 real foreign-key relationships (`predictive_needs.company_id`, `proposals.company_id`, both `ON DELETE CASCADE`), 1 soft/unenforced relationship (`companies.sector` ↔ `sectors.name`, joined by string equality, no `FOREIGN KEY` constraint declared).

Full detail — including seed data, dummy data, and missing entities — is in **DATABASE_ANALYSIS.md**.

---

## 5. Assets

| Asset | Location | Referenced in code? |
|---|---|---|
| `favicon.svg` | `frontend/public/favicon.svg` | ✅ Yes — `frontend/index.html` `<link rel="icon">` |
| `icons.svg` | `frontend/public/icons.svg` | ❌ **Not found in the codebase** — no `<img>`/`<use>`/`fetch` reference anywhere |
| `hero.png` | `frontend/src/assets/hero.png` | ❌ Not referenced anywhere |
| `react.svg` | `frontend/src/assets/react.svg` | ❌ Not referenced anywhere (Vite template leftover) |
| `vite.svg` | `frontend/src/assets/vite.svg` | ❌ Not referenced anywhere (Vite template leftover) |

All UI iconography actually rendered in the app comes from npm icon packages (`@heroicons/react`, `react-icons`), not from these static asset files. The 4 unreferenced files are dead weight in the bundle/repo.

---

## 6. Configuration Files

| File | Purpose |
|---|---|
| `package.json` (root) | Backend manifest; scripts `start` → `node src/server.js`, `dev` → `node --watch src/server.js` |
| `frontend/package.json` | Frontend manifest; scripts `dev`, `build`, `lint` (oxlint), `preview` |
| `frontend/vite.config.js` | Vite config: `@vitejs/plugin-react`, `@tailwindcss/vite`, dev server pinned to port `3000` with `strictPort: true` |
| `frontend/.oxlintrc.json` | Lint rules: `react/rules-of-hooks: error`, `react/only-export-components: warn` |
| `frontend/.gitignore` | Standard Vite ignores (`node_modules`, `dist`, logs, editor folders) |
| `frontend/index.html` | HTML shell, page title, favicon link, module script entry |

**No root-level `.gitignore`**, **no `tsconfig.json`** (project is plain JS/JSX, not TypeScript, despite `@types/react` and `@types/react-dom` being present as dev dependencies — those types are effectively unused without a `tsconfig.json` or `jsconfig.json` enabling type-checking), **no ESLint config** (only `oxlint`), **no `nodemon.json`** (uses native `node --watch` instead), **no Prettier config**.

---

## 7. Environment Variables

**No `.env` or `.env.example` file exists anywhere in the repository.** All environment-variable usage is direct `process.env.X` reads with inline fallbacks:

| Variable | File | Default if unset |
|---|---|---|
| `PORT` | `src/server.js` | `5000` |
| `OPENAI_API_KEY` | `src/services/emailGenerator.js` | none — if unset, LLM call is skipped entirely and the deterministic fallback template is used |
| `OPENAI_BASE_URL` | `src/services/emailGenerator.js` | `https://api.openai.com/v1` |
| `OPENAI_MODEL` | `src/services/emailGenerator.js` | `gpt-4o-mini` |
| `window.BACKEND_URL` (browser global, not a build-time env var) | `frontend/src/constants/dashboard.js` | `http://localhost:5050` in current source (see port note below) |

There is no `import.meta.env.VITE_*` usage anywhere in the frontend — the Vite app does not use Vite's standard environment-variable mechanism at all; `BACKEND_URL` is a hardcoded JS constant with an optional `window` global override.

> **Port note:** The backend's documented/intended default port is `5000` (per `README.md`) and the frontend's is `3000` (per `vite.config.js`, `strictPort: true`). The currently-running instance was started on `5050`/`3001` and `frontend/src/constants/dashboard.js`'s `BACKEND_URL` fallback was temporarily edited to `5050` (with a matching CORS entry added in `src/server.js` for `localhost:3001`) during a prior session, purely because ports `3000`/`5000` were occupied by an unrelated project on this machine. This is a local environment workaround, not a project default — treat `5000`/`3000` as canonical when reasoning about "the app's ports" going forward.

---

## 8. Dashboard Analysis

### Cards
- **KPI cards** (`KpiCard.jsx`, 5 total: Companies, Avg Score, Credit Needs, Pending Research, Approved) — all client-computed from the fetched company list in `DashboardLayout.jsx`; no dedicated backend analytics/stats endpoint exists.
- **Company cards** (`dashboard/CompanyCard.jsx`) — used on both the Dashboard "Recent Companies" list (simplified inline markup) and the full `Companies` page (full card component).
- **Sector cards** (`SectorResearchGrid.jsx`) — one per hardcoded sector in `SECTOR_PROFILES`.
- **Data source cards** (`SourceCard.jsx`) — one per hardcoded entry in `DATA_SOURCES`.

### Tables
**None.** No `<table>` element or data-grid/table library exists anywhere in the frontend. All tabular-feeling data (companies, sources, history, sectors) is rendered as card/list grids, not `<table>`/`<thead>`/`<tbody>` markup.

### Charts
**None.** No charting library (`recharts`, `chart.js`, `d3`, `victory`, etc.) is a dependency, and no `<svg>`-based custom chart exists. "Visual" data representation is limited to `ProgressBar.jsx` (a single animated `<div>` width bar) used for scores/growth trends.

### Navigation
- Primary nav: `Sidebar.jsx`, 6 items (Dashboard, URL Research, Sector Research, Companies, Data Sources, Research History), desktop fixed + animated mobile drawer (`framer-motion`).
- A 7th conceptual destination, **Settings**, is referenced in `Navbar.jsx`'s `labels` map (`'/settings': 'Settings'`) and in the unused `components/dashboard/Sidebar.jsx`'s `MENU_ITEMS`, but **no `/settings` route is registered in `RouterApp.jsx` and no Settings page component exists** — a dead navigation reference (see FEATURE_GAP_ANALYSIS.md).

### Company pages
`pages/Companies.jsx` — search, sector filter, risk filter, sort, min-score slider, paired with `ProposalPanel` for the selected company. Also has an "Individual URL Research" surface (`UrlResearch.jsx`) and a "Sector Research" surface (`SectorResearch.jsx`) that both create/discover companies.

### Proposal pages
No standalone "proposal" route/page exists. Proposals are surfaced inline via `ProposalPanel.jsx` inside the `Companies` page (right-hand panel) and summarized on `Dashboard.jsx` ("Recent Proposals" card). There is no dedicated `/proposals` list view.

### Email pages
No standalone "email" route/page exists. The generated email draft is shown as a `<textarea>` inside `ProposalPanel.jsx` (editable in the DOM, but edits are **not saved** — see FRONTEND_ANALYSIS.md and FEATURE_GAP_ANALYSIS.md for the broken "Edit"/"PDF" buttons).

### Research pages
`pages/UrlResearch.jsx` (single company by URL) and `pages/SectorResearch.jsx` (bulk, by industry sector) — both described fully in FRONTEND_ANALYSIS.md.

---

## 9. Technical Debt (summary — full detail in FEATURE_GAP_ANALYSIS.md)

- Hardcoded ports/URLs (`BACKEND_URL`, CORS origins) instead of environment-driven config.
- Duplicate logic: identical `inferLocation()` sector→city maps in both `utils/creditEngine.js` and `utils/research.js`; duplicate/overlapping product-catalog and scenario logic between the backend (`emailGenerator.js`) and frontend (`research.js`, `creditEngine.js`) that can independently drift out of sync.
- Duplicate/orphaned components: `components/CompanyCard.jsx` vs `components/dashboard/CompanyCard.jsx`; `components/MetricCard.jsx` (pure re-export of `KpiCard`); `components/dashboard/Sidebar.jsx` vs `components/Sidebar.jsx`; unused `components/dashboard/{DataSourcesPanel,LeadQueue,ResearchHistory}.jsx`.
- Legacy unused CSS block (~700 lines) in `index.css` from a pre-Tailwind UI iteration.
- No structured logging (only scattered `console.log`/`console.error`), no request logging middleware.
- No server-side input validation library/schema; minimal ad-hoc checks only.
- No authentication/authorization anywhere.
- No automated test suite (`verify.js` is a manually-run script, not wired to `npm test`/CI).
- Global Express error-handling middleware is effectively dead code for status-code purposes (see API_REFERENCE.md).

---

## 10. Testing Checklist Results

| Check | Result | Evidence |
|---|---|---|
| The project runs successfully | ✅ Pass | Backend and frontend processes confirmed listening (`netstat`) and responsive |
| Frontend loads | ✅ Pass | `curl http://localhost:3001/` → `HTTP 200`, serves the Vite/React HTML shell |
| Backend starts | ✅ Pass | `curl http://localhost:5050/` → `HTTP 200`, returns `{"status":"online",...}` |
| SQLite database connects | ✅ Pass | `GET /api/v1/discovery/recommendations` returns live data (144 companies at time of test) — confirms the DB file opened and was queried successfully |
| Every page can be opened | ✅ Pass | All 6 routes (`/`, `/url-research`, `/sector-research`, `/companies`, `/data-sources`, `/research-history`) return `HTTP 200` from the dev server (client-side routing via React Router; Vite serves `index.html` for all paths, confirmed including an unmatched path which correctly falls back to `/` per the `*` route) |
| Existing APIs are reachable | ✅ Pass | All 3 endpoints exercised directly: `GET /recommendations` (unfiltered + `sector=SaaS` + `minOpportunityScore=80`), `POST /research` (success + validation-error case), `PUT /proposals/:id/approve` (success + 404 + 400 cases) — see API_REFERENCE.md for full request/response evidence |
| Analysis documents are generated | ✅ Pass | `PROJECT_ANALYSIS.md`, `DATABASE_ANALYSIS.md`, `API_REFERENCE.md`, `FRONTEND_ANALYSIS.md`, `FEATURE_GAP_ANALYSIS.md` all created at repo root |

No code, configuration, or data was modified while producing this analysis.
