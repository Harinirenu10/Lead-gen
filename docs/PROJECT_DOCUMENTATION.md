# SBI LeadGen Intelligence Platform — Project Documentation

## 1. Project Overview

The **SBI LeadGen Intelligence Platform** is a full-stack web application that simulates an AI-assisted lead generation and relationship-management tool for SBI (State Bank of India) corporate/commercial banking relationship managers (RMs). It lets an RM:

- Research a company by URL or by industry sector.
- Get an "opportunity score," "risk score," and predicted banking product needs (credit signals) for each discovered company.
- Auto-generate a personalized proposal (summary + email draft) for each company.
- Review and approve proposals, which triggers a (mocked) email outreach hook.
- Track connected external "data sources" (registries, tenders, news, etc. — represented as static/simulated metadata) and a history of research activity.

The backend persists companies, sectors, predictive banking needs, and proposals in a local SQLite database (`platform.db`). The frontend is a single-page React dashboard that talks to the backend over a REST API.

There is no user login/authentication system — the app is a single-tenant internal tool with one implicit "RM" role.

---

## 2. Tech Stack

### Backend (root project — `sbi-leadgen-backend`)
| Layer | Technology |
|---|---|
| Runtime | Node.js (ES Modules, `"type": "module"` in [package.json](package.json)) |
| Web framework | Express.js `^4.19.2` |
| Database | SQLite via `sqlite` `^5.1.1` + `sqlite3` `^5.1.7` |
| CORS | `cors` `^2.8.5` |
| Dev tooling | `node --watch` (built-in Node watch mode, no nodemon) |

### Frontend (`frontend/`)
| Layer | Technology |
|---|---|
| Framework | React `^19.2.7` (function components, hooks) |
| Build tool | Vite `^8.1.1` (with `@vitejs/plugin-react`) |
| Styling | Tailwind CSS `^4.3.2` (via `@tailwindcss/vite` plugin) |
| Routing | `react-router-dom` `^7.18.1` |
| Data fetching / caching | `@tanstack/react-query` `^5.101.2` |
| Animation | `framer-motion` `^12.42.2` |
| Icons | `@heroicons/react`, `react-icons`, `lucide-react` |
| Linting | `oxlint` `^1.71.0` |

### Optional external integration
- OpenAI-compatible Chat Completions API (`OPENAI_API_KEY`, `OPENAI_BASE_URL`, `OPENAI_MODEL` env vars) used to draft proposal emails, with a deterministic local fallback if not configured. See [src/services/emailGenerator.js](src/services/emailGenerator.js).

---

## 3. Folder Structure

```
lead-gen-agent/                      (backend root)
├── package.json                     Backend npm package (Express/SQLite server)
├── platform.db                      SQLite database file (auto-created/seeded)
├── ingest_pipeline.js                Standalone "multi-agent" data ingestion script (Agriculture sector demo)
├── verify.js                        Standalone integration test/verification script for the API
├── README.md                        Backend setup & API docs
├── src/
│   ├── server.js                    Express app entry point (port 5000 by default)
│   ├── database.js                  SQLite connection, schema creation, seed data
│   ├── routes/
│   │   ├── discovery.js             /api/v1/discovery/* routes (research, recommendations)
│   │   └── proposals.js             /api/v1/proposals/* routes (approve)
│   └── services/
│       └── emailGenerator.js        Proposal summary + email draft generation logic
└── frontend/                        (React SPA)
    ├── package.json                 Frontend npm package (React/Vite)
    ├── vite.config.js               Vite config (port 3000, strictPort)
    ├── index.html                   HTML entry point
    ├── .oxlintrc.json               Oxlint configuration
    ├── public/                      Static assets (favicon.svg, icons.svg)
    └── src/
        ├── main.jsx                 React root bootstrap (QueryClientProvider, DashboardProvider)
        ├── App.jsx / AppShell.jsx   Thin re-exports of RouterApp
        ├── RouterApp.jsx            Route definitions (react-router-dom)
        ├── index.css                Global CSS (Tailwind import + legacy custom classes)
        ├── layouts/
        │   └── DashboardLayout.jsx  Main shell: sidebar, navbar, data fetching, outlet context
        ├── pages/
        │   ├── Dashboard.jsx        Overview/home page
        │   ├── UrlResearch.jsx      Single-company URL research page
        │   ├── SectorResearch.jsx   Sector-wide research page
        │   ├── Companies.jsx        Company list/filter/proposal review page
        │   ├── DataSources.jsx      Data source connection status page
        │   └── ResearchHistory.jsx  Research activity timeline page
        ├── components/
        │   ├── Navbar.jsx, Sidebar.jsx, SearchBar.jsx, EmptyState.jsx,
        │   │   SourceCard.jsx, TimelineCard.jsx, CompanyCard.jsx*, MetricCard.jsx*, SkeletonLoader.jsx*
        │   ├── dashboard/
        │   │   ├── CompanyCard.jsx, KpiCard.jsx, ProposalPanel.jsx,
        │   │   │   SectorResearchGrid.jsx, StatusStrip.jsx, UrlResearchForm.jsx
        │   │   └── DataSourcesPanel.jsx*, LeadQueue.jsx*, ResearchHistory.jsx*, Sidebar.jsx*
        │   └── ui/
        │       ├── Badge.jsx, Button.jsx, Card.jsx, ProgressBar.jsx, Skeleton.jsx, Toast.jsx
        ├── context/
        │   ├── DashboardContext.jsx      DashboardProvider (selected company state)
        │   └── dashboardContextValue.js  createContext instance
        ├── hooks/
        │   ├── useDashboardContext.js    Access DashboardContext
        │   ├── useDashboardData.js       Access route Outlet context (from DashboardLayout)
        │   ├── useDebounce.js            Generic debounce hook
        │   └── useResearchWorkflow.js    URL/sector research workflow orchestration
        ├── services/
        │   └── api.js                    fetch wrappers for backend REST API
        ├── utils/
        │   ├── creditEngine.js           Client-side rule engine mapping signals → credit products
        │   ├── research.js               Client-side URL/sector "AI research" simulation
        │   └── formatters.js             Date formatting, class-name join, risk tone, score clamp
        └── constants/
            └── dashboard.js               BACKEND_URL, SECTORS, DATA_SOURCES, SECTOR_PROFILES, KPI_CONFIG

_node_temp/                          Portable Node.js binaries (not part of app source)
.agents/                             Empty directory — Not found in the codebase (no content)
```
\* Files marked with an asterisk are **not imported anywhere** in the current codebase (verified via cross-file import search). They are orphaned/duplicate components — see [Known Limitations](#17-known-limitations).

---

## 4. Frontend Architecture

The frontend is a single-page application bootstrapped by [frontend/src/main.jsx](frontend/src/main.jsx), which wraps the app in:

1. `QueryClientProvider` (`@tanstack/react-query`) — handles server-state caching for API calls (`retry: 1`, `refetchOnWindowFocus: false`).
2. `DashboardProvider` ([frontend/src/context/DashboardContext.jsx](frontend/src/context/DashboardContext.jsx)) — holds `selectedCompanyId` global UI state.
3. `RouterApp` ([frontend/src/RouterApp.jsx](frontend/src/RouterApp.jsx)) — `BrowserRouter` with lazily-loaded (`React.lazy`) route pages, each wrapped in `Suspense` with a `CardSkeleton` fallback.

### Layout & data flow
- All routes render inside `DashboardLayout` ([frontend/src/layouts/DashboardLayout.jsx](frontend/src/layouts/DashboardLayout.jsx)), which is the **single source of truth** for:
  - Fetching companies via `useQuery(['recommendations', sector, minScore])` → `fetchRecommendations()` from [frontend/src/services/api.js](frontend/src/services/api.js).
  - Enriching each company with client-side credit signal logic (`enrichCompany` from [frontend/src/utils/creditEngine.js](frontend/src/utils/creditEngine.js)).
  - Managing sidebar collapse/mobile state, filters (`sector`, `minScore`), the currently selected company, and dashboard KPI metrics.
  - Running the proposal-approval mutation (`useMutation` → `approveProposal`).
  - Exposing all of the above to child route pages via React Router's `<Outlet context={...}>`.
- Page components retrieve this shared state with the `useDashboardData()` hook ([frontend/src/hooks/useDashboardData.js](frontend/src/hooks/useDashboardData.js)), which is a thin wrapper around `useOutletContext()`.

### Pages ([frontend/src/pages/](frontend/src/pages/))
| Page | Route | Purpose |
|---|---|---|
| `Dashboard.jsx` | `/` | KPI summary, recent companies, recent activity, credit signals, recent proposals |
| `UrlResearch.jsx` | `/url-research` | Form to research a single company by URL; shows AI-style analysis result |
| `SectorResearch.jsx` | `/sector-research` | Select a sector, view sector profile/summary, trigger bulk sector analysis |
| `Companies.jsx` | `/companies` | Searchable/filterable/sortable company list + proposal review panel |
| `DataSources.jsx` | `/data-sources` | Displays the static list of connected external data sources |
| `ResearchHistory.jsx` | `/research-history` | Time-filtered timeline of research actions performed in the session |

Any unmatched route (`*`) redirects to `/`.

### State management
- **Server state**: `@tanstack/react-query` (`useQuery` for recommendations, `useMutation` for research submission and proposal approval).
- **Global UI state**: React Context (`DashboardContext`) for `selectedCompanyId`.
- **Cross-page shared state**: React Router's Outlet context (filters, companies, metrics, mutations), *not* Redux/Zustand.
- **Local component state**: `useState` per page/component (search text, sort order, form inputs).

### Styling
Tailwind CSS utility classes are used directly in JSX throughout components. [frontend/src/index.css](frontend/src/index.css) imports Tailwind and also contains a large set of legacy custom CSS classes (`.lead-card`, `.radar-card`, `.proposal-panel`, etc.) that correspond to an earlier, non-Tailwind version of the UI. These classes are **not referenced by any current `.jsx` file** — the current UI has migrated to purely Tailwind utility classes on `ui/` primitives (`Badge`, `Button`, `Card`, `ProgressBar`, `Skeleton`, `Toast`).

---

## 5. Backend Architecture

Entry point: [src/server.js](src/server.js).

```
Express app
 ├── cors middleware (origin allow-list: localhost:3000 / 127.0.0.1:3000)
 ├── express.json() body parser
 ├── /api/v1/discovery  → src/routes/discovery.js
 ├── /api/v1/proposals  → src/routes/proposals.js
 ├── GET /             → health/status JSON
 └── global error-handling middleware (last-registered)
```

- On boot, `startServer()` calls `initializeDatabase()` ([src/database.js](src/database.js)) which opens/creates `platform.db`, creates tables if missing, and seeds demo data if the `sectors` table is empty.
- The server listens on `process.env.PORT || 5000`.
- Route handlers are thin: they use `getDb()` to obtain a shared singleton SQLite connection ([src/database.js](src/database.js) `getDb()`), run parameterized SQL queries directly (no ORM), and forward errors to `next(error)` for the global error handler.
- Business logic for generating proposal content lives in [src/services/emailGenerator.js](src/services/emailGenerator.js), decoupled from the route layer.

### Standalone scripts (not part of the running server)
- [verify.js](verify.js): a self-contained integration test. It deletes `platform.db`, reinitializes/reseeds it, spins up a **second**, temporary Express instance on port `5555` (mounting the same route modules), and exercises all three API endpoints end-to-end, asserting on responses. Run via `node verify.js`.
- [ingest_pipeline.js](ingest_pipeline.js): a demo/simulation script that role-plays a "multi-agent" ingestion pipeline (Scraping Agent → Sector & Risk Agent → Lead Qualification Agent → Predictive Banking Agent → Database Writer) against **hardcoded, simulated** Agriculture-sector data (not a live scraper). It writes directly to `platform.db` using a SQL transaction (`BEGIN`/`COMMIT`/`ROLLBACK`). Run via `node ingest_pipeline.js`.

---

## 6. Database Schema and Relationships

Database: SQLite, file [platform.db](platform.db), initialized/managed by [src/database.js](src/database.js). Foreign keys are enabled via `PRAGMA foreign_keys = ON;`.

### Tables

**`sectors`**
| Column | Type | Notes |
|---|---|---|
| `id` | INTEGER PK AUTOINCREMENT | |
| `name` | TEXT UNIQUE NOT NULL | e.g. `SaaS`, `Fintech`, `Logistics`, `Agriculture` |
| `industry_growth` | TEXT | e.g. `"18% YoY"` |
| `risk_level` | TEXT | e.g. `Low` / `Medium` / `High` |
| `risk_reason` | TEXT | Free-text explanation |

**`companies`**
| Column | Type | Notes |
|---|---|---|
| `id` | INTEGER PK AUTOINCREMENT | |
| `name` | TEXT NOT NULL | |
| `sector` | TEXT | Free-text; joined to `sectors.name` (no FK constraint enforced) |
| `focus_area` | TEXT | e.g. `"Warehouse Automation"`, `"Pending Analysis"` |
| `data_source_url` | TEXT | Source URL if researched via URL |
| `tags` | TEXT | Comma-separated string |
| `opportunity_score` | INTEGER | 0–100 |
| `risk_score` | INTEGER | 0–100 |
| `execution_status` | TEXT CHECK IN (`pending`,`completed`) NOT NULL | |

**`predictive_needs`**
| Column | Type | Notes |
|---|---|---|
| `id` | INTEGER PK AUTOINCREMENT | |
| `company_id` | INTEGER | FK → `companies.id`, `ON DELETE CASCADE` |
| `service_name` | TEXT | e.g. `"Working Capital Loan"` |
| `trigger_signal` | TEXT | Free-text explanation of the detected signal |

**`proposals`**
| Column | Type | Notes |
|---|---|---|
| `id` | INTEGER PK AUTOINCREMENT | |
| `company_id` | INTEGER | FK → `companies.id`, `ON DELETE CASCADE` |
| `proposal_summary` | TEXT | Short AI-style summary |
| `email_draft` | TEXT | Full email body |
| `status` | TEXT DEFAULT `'pending_approval'` | Becomes `'approved'` after approval |

### Relationships
```
sectors (1) ──── (loosely joined by name, no FK) ──── (N) companies
companies (1) ───────────────< (N) predictive_needs   (ON DELETE CASCADE)
companies (1) ───────────────< (N) proposals           (ON DELETE CASCADE)
```
The `sectors` ↔ `companies` relationship is a **soft join** on `companies.sector = sectors.name` (case-insensitively, via `LOWER()` in queries) — there is no declared foreign key between them, so a company's `sector` value need not exist in `sectors`.

### Seed data
On first run (empty `sectors` table), [src/database.js](src/database.js) seeds:
- 3 sectors: SaaS, Fintech, Logistics.
- 3 companies: LogiTech Solutions, SaaSify Inc, FinPay Global.
- 1 predictive need per company.
- 1 proposal per company (status `pending_approval`).

At the time of this analysis, the live `platform.db` contained **144 companies** (grown beyond the 3 seed rows through prior research/testing activity).

---

## 7. All APIs (with purpose)

Base URL: `http://localhost:<PORT>` (default `5000`). All responses are JSON.

### `GET /`
Health/status check.
**Response:** `{ status: 'online', service: 'SBI LeadGen Intelligence Platform API', version: '1.0.0' }`

### `POST /api/v1/discovery/research`
File: [src/routes/discovery.js](src/routes/discovery.js)
**Purpose:** Create a new company "research placeholder," auto-generate its primary predictive banking need, and auto-generate an initial proposal (summary + email draft).
**Body (JSON):**
```json
{
  "name": "BioTech Innovations",
  "sector": "Healthcare",
  "data_source_url": "https://biotechinn.com",
  "tags": "biotech,health",
  "opportunity_score": 82,
  "risk_score": 40
}
```
- Requires at least one of `sector` or `data_source_url`; otherwise `400 Bad Request`.
- Defaults: `name` → `"Research Placeholder (<sector or url>)"`, `sector` → `"Unassigned"`, `opportunity_score` → `50`, `risk_score` → `30`, `execution_status` → `"pending"`.
- Infers a primary service/product (`inferPrimaryService()`) and a trigger signal message (`buildTriggerSignal()`) from keyword pattern matching against sector/tags/URL.
- Generates the proposal via [src/services/emailGenerator.js](src/services/emailGenerator.js).
**Response:** `201 Created` with the new company row plus its `predictive_needs` and `proposals`.

### `GET /api/v1/discovery/recommendations`
File: [src/routes/discovery.js](src/routes/discovery.js)
**Purpose:** Retrieve all companies joined with their sector's risk profile, predictive needs, and proposals — the main data feed for the dashboard.
**Query parameters:**
| Param | Effect |
|---|---|
| `sector` | Case-insensitive exact match on `companies.sector` |
| `opportunityScore` | Exact match on `opportunity_score` |
| `minOpportunityScore` | `opportunity_score >= value` (ignored if `opportunityScore` is also set) |

- For each returned proposal, if `shouldRegenerateDraft()` detects a stale/generic draft (empty, or containing the literal phrase `"We have initiated research on your company"`), the email draft and summary are **regenerated on the fly** and persisted back to the database before the response is sent.
**Response:** `200 OK`, an array of company objects shaped as:
```json
{
  "id": 2, "name": "SaaSify Inc", "sector": "SaaS", "focus_area": "Enterprise CRM",
  "data_source_url": "https://saasify.io", "tags": ["crm", "saas", "enterprise"],
  "opportunity_score": 92, "risk_score": 25, "execution_status": "completed",
  "risk_state": { "level": "Low", "reason": "...", "industry_growth": "18% YoY" },
  "predictive_needs": [{ "id": 2, "service_name": "...", "trigger_signal": "..." }],
  "proposals": [{ "id": 2, "proposal_summary": "...", "email_draft": "...", "status": "pending_approval" }]
}
```

### `PUT /api/v1/proposals/:id/approve`
File: [src/routes/proposals.js](src/routes/proposals.js)
**Purpose:** Approve a pending proposal and trigger the (mocked) outreach email hook.
- `:id` must be a numeric proposal ID (else `400 Bad Request`).
- Returns `404 Not Found` if the proposal doesn't exist.
- Sets `proposals.status = 'approved'`.
- Logs a mocked "email hook" dispatch to the console (no real email is sent).
**Response:** `200 OK`
```json
{
  "message": "Proposal successfully approved and email state hook triggered.",
  "proposal": { "...": "updated proposal row" },
  "email_hook": { "status": "triggered", "triggered_at": "ISO-8601", "recipient": "<Company> Representative", "success": true }
}
```

---

## 8. Complete User Workflow

The application has a single implicit user role: an **SBI Relationship Manager (RM)**. There is no login/authentication — anyone with access to the frontend URL uses the app as this RM.

1. **Land on Dashboard** (`/`) — RM sees KPI cards (total companies, average score, credit needs, pending research, approved proposals), a preview of recent companies, recent research activity, credit signals for the currently selected company, and recent proposals.
2. **Research a company by URL** (`/url-research`):
   - RM enters a company website URL (must be HTTPS; the frontend performs a live `HEAD` request via `verifyWebsite()` in [frontend/src/services/api.js](frontend/src/services/api.js) to confirm reachability before proceeding).
   - The frontend infers a company name/industry from the hostname (`extractCompanyFromUrl()` in [frontend/src/utils/research.js](frontend/src/utils/research.js)) and computes a simulated opportunity score and suggested products (`analyzeUrlCompany()`).
   - This is submitted to the backend via `POST /api/v1/discovery/research`, which persists the company, a predictive need, and an auto-generated proposal.
   - The result card and a history entry are shown.
3. **Research an entire sector** (`/sector-research`):
   - RM picks a sector from a dropdown; the page shows a static sector profile (growth score, focus, market signals) from [frontend/src/constants/dashboard.js](frontend/src/constants/dashboard.js).
   - Clicking "Analyze Sector" (or via the per-sector grid) generates 3 simulated "leads" for that sector (`buildSectorResearch()` in [frontend/src/utils/research.js](frontend/src/utils/research.js)) and submits each as a `POST /api/v1/discovery/research` call in parallel.
   - Dashboard data is invalidated/refetched afterward.
4. **Browse & filter companies** (`/companies`):
   - RM searches by name/sector/credit need/location, filters by sector, risk level, and minimum opportunity score, and sorts by score or name.
   - Selecting a company shows its **Proposal Panel** with the AI-generated summary, confidence/risk of the top recommended credit product, and an editable email draft preview.
5. **Approve a proposal**:
   - RM clicks "Approve" in the Proposal Panel → `PUT /api/v1/proposals/:id/approve` → status flips to `approved`, a toast notification confirms the "email hook" was triggered, and the recommendations query is refetched.
6. **View data sources** (`/data-sources`): RM reviews the (static/simulated) list of connected external intelligence sources (MCA, GeM, RBI, Google News, LinkedIn, Crunchbase, Startup India, NSE/BSE, IBEF, CPPP) and their mocked connection/health status.
7. **Review research history** (`/research-history`): RM views a client-side-only (in-memory, non-persisted) timeline of research actions performed in the current browser session, filterable by Today / Last 7 Days / Last Month / All.

---

## 9. Complete Admin Workflow

**Not found in the codebase.** There is no admin role, admin panel, user-management screen, or elevated-permission workflow anywhere in the frontend or backend. The single RM-style workflow described above is the entirety of the application's user experience. The closest equivalent to "administration" is running the standalone Node scripts directly from a terminal:
- `node verify.js` — resets the database and runs an integration test suite (developer/operator action, not an in-app workflow).
- `node ingest_pipeline.js` — runs a simulated data ingestion pipeline for the Agriculture sector (developer/operator action, not an in-app workflow).

---

## 10. Feature-Wise Explanation

| Feature | Where implemented | Description |
|---|---|---|
| URL-based company research | [frontend/src/pages/UrlResearch.jsx](frontend/src/pages/UrlResearch.jsx), [frontend/src/utils/research.js](frontend/src/utils/research.js), [frontend/src/hooks/useResearchWorkflow.js](frontend/src/hooks/useResearchWorkflow.js) | Verifies a live HTTPS URL, infers industry/name from hostname, computes a simulated opportunity score and credit product suggestions, then persists via the backend |
| Sector-wide research | [frontend/src/pages/SectorResearch.jsx](frontend/src/pages/SectorResearch.jsx), [frontend/src/components/dashboard/SectorResearchGrid.jsx](frontend/src/components/dashboard/SectorResearchGrid.jsx) | Generates 3 simulated leads per sector and bulk-submits them to the backend |
| Company discovery feed | `GET /api/v1/discovery/recommendations`, [frontend/src/pages/Companies.jsx](frontend/src/pages/Companies.jsx) | Search/filter/sort UI over all persisted companies |
| Credit-need signal engine (client) | [frontend/src/utils/creditEngine.js](frontend/src/utils/creditEngine.js) | Keyword-pattern rule engine (`SIGNAL_RULES`) that maps company text (name/sector/tags/predictive needs) to up to 3 ranked SBI credit products with confidence/risk |
| Predictive banking needs (server) | [src/routes/discovery.js](src/routes/discovery.js) `inferPrimaryService()` / `buildTriggerSignal()` | Server-side keyword matching that assigns one primary banking product + narrative trigger signal per company at creation time |
| AI proposal/email generation | [src/services/emailGenerator.js](src/services/emailGenerator.js) | Builds a scenario (tender/expansion/funding/export/equipment/growth) from company signals, tries an OpenAI-compatible LLM call if `OPENAI_API_KEY` is set, and falls back to a deterministic templated email otherwise |
| Auto-refresh of stale proposals | [src/routes/discovery.js](src/routes/discovery.js) (`shouldRegenerateDraft`) | Detects and regenerates proposal drafts containing generic placeholder language on every `GET /recommendations` call |
| Proposal approval & "email hook" | `PUT /api/v1/proposals/:id/approve`, [frontend/src/components/dashboard/ProposalPanel.jsx](frontend/src/components/dashboard/ProposalPanel.jsx) | Flips proposal status to `approved` and logs a mocked email dispatch (no real email is sent) |
| Dashboard KPIs | [frontend/src/layouts/DashboardLayout.jsx](frontend/src/layouts/DashboardLayout.jsx) (`metrics`), [frontend/src/components/dashboard/KpiCard.jsx](frontend/src/components/dashboard/KpiCard.jsx) | Client-computed aggregate metrics: total companies, approved count, average opportunity score, total credit needs, pending count |
| Data source status panel | [frontend/src/pages/DataSources.jsx](frontend/src/pages/DataSources.jsx), [frontend/src/constants/dashboard.js](frontend/src/constants/dashboard.js) `DATA_SOURCES` | Static/simulated list of external intelligence sources and mocked connection health — not live integrations |
| Research history timeline | [frontend/src/pages/ResearchHistory.jsx](frontend/src/pages/ResearchHistory.jsx), [frontend/src/hooks/useResearchWorkflow.js](frontend/src/hooks/useResearchWorkflow.js) (`history` state) | In-memory (non-persisted) log of the last 8 research actions in the current session, lost on page reload |
| Responsive sidebar/navbar shell | [frontend/src/layouts/DashboardLayout.jsx](frontend/src/layouts/DashboardLayout.jsx), [frontend/src/components/Sidebar.jsx](frontend/src/components/Sidebar.jsx), [frontend/src/components/Navbar.jsx](frontend/src/components/Navbar.jsx) | Collapsible desktop sidebar, mobile drawer sidebar, quick URL-research form in the navbar |
| Simulated agentic ingestion pipeline | [ingest_pipeline.js](ingest_pipeline.js) | Standalone script demonstrating a 4-stage "multi-agent" pattern (scrape → sector/risk → qualify → predictive banking) against hardcoded Agriculture data, run outside the web app |

---

## 11. Important React Components

| Component | File | Role |
|---|---|---|
| `DashboardLayout` | [frontend/src/layouts/DashboardLayout.jsx](frontend/src/layouts/DashboardLayout.jsx) | App shell; owns all shared data-fetching/state and exposes it to child routes via Outlet context |
| `RouterApp` | [frontend/src/RouterApp.jsx](frontend/src/RouterApp.jsx) | Declares all routes and lazy-loads page components |
| `Sidebar` | [frontend/src/components/Sidebar.jsx](frontend/src/components/Sidebar.jsx) | Primary navigation (desktop fixed + animated mobile drawer via `framer-motion`) |
| `Navbar` | [frontend/src/components/Navbar.jsx](frontend/src/components/Navbar.jsx) | Top bar: page title, quick URL research form, date, notification/profile placeholders |
| `CompanyCard` (dashboard variant) | [frontend/src/components/dashboard/CompanyCard.jsx](frontend/src/components/dashboard/CompanyCard.jsx) | Card summarizing one company (score, risk, credit recommendations, source link); the actively-used card component |
| `ProposalPanel` | [frontend/src/components/dashboard/ProposalPanel.jsx](frontend/src/components/dashboard/ProposalPanel.jsx) | Displays/edits the selected company's proposal(s), triggers approval |
| `KpiCard` | [frontend/src/components/dashboard/KpiCard.jsx](frontend/src/components/dashboard/KpiCard.jsx) | Single dashboard metric tile |
| `SectorResearchGrid` | [frontend/src/components/dashboard/SectorResearchGrid.jsx](frontend/src/components/dashboard/SectorResearchGrid.jsx) | Grid of per-sector cards with an "Analyze Sector" action |
| `UrlResearchForm` | [frontend/src/components/dashboard/UrlResearchForm.jsx](frontend/src/components/dashboard/UrlResearchForm.jsx) | Compact URL research input embedded in the Navbar |
| `StatusStrip` | [frontend/src/components/dashboard/StatusStrip.jsx](frontend/src/components/dashboard/StatusStrip.jsx) | Animated banner showing live research/fetch status text |
| `Toast` | [frontend/src/components/ui/Toast.jsx](frontend/src/components/ui/Toast.jsx) | Bottom-right success/error notification (used for approval feedback) |
| `EmptyState` | [frontend/src/components/EmptyState.jsx](frontend/src/components/EmptyState.jsx) | Reusable empty/zero-data illustration with call-to-action |
| `Card`, `Badge`, `Button`, `ProgressBar`, `Skeleton` | [frontend/src/components/ui/](frontend/src/components/ui/) | Shared low-level UI primitives used throughout the app |

---

## 12. Important Backend Modules

| Module | File | Role |
|---|---|---|
| Server bootstrap | [src/server.js](src/server.js) | Configures Express, CORS, JSON parsing, route mounting, error handling; starts the HTTP listener |
| Database layer | [src/database.js](src/database.js) | Singleton SQLite connection (`getDb()`), schema creation and seed data (`initializeDatabase()`) |
| Discovery routes | [src/routes/discovery.js](src/routes/discovery.js) | `POST /research` and `GET /recommendations`; includes keyword-based `inferPrimaryService()` / `buildTriggerSignal()` heuristics |
| Proposals routes | [src/routes/proposals.js](src/routes/proposals.js) | `PUT /:id/approve`; mocked email hook logging |
| Email generator service | [src/services/emailGenerator.js](src/services/emailGenerator.js) | Scenario detection (`detectScenario`), product catalog (`PRODUCT_CATALOG`), optional LLM call (`generateWithLlm`), deterministic fallback (`buildFallbackEmail`) |

---

## 13. External Libraries Used

### Backend ([package.json](package.json))
- `express` — HTTP server/router.
- `cors` — Cross-origin resource sharing middleware.
- `sqlite`, `sqlite3` — Promise-based SQLite driver.

### Frontend ([frontend/package.json](frontend/package.json))
- `react`, `react-dom` — UI library.
- `react-router-dom` — Client-side routing.
- `@tanstack/react-query` — Server-state fetching/caching/mutations.
- `framer-motion` — Animations (sidebar transitions, toasts, status strip).
- `tailwindcss` + `@tailwindcss/vite` — Utility-first CSS.
- `@heroicons/react`, `react-icons`, `lucide-react` — Icon sets.
- Dev dependencies: `vite`, `@vitejs/plugin-react`, `oxlint`, `@types/react`, `@types/react-dom`.

### Optional runtime integration
- OpenAI-compatible Chat Completions HTTP API (called via native `fetch`, no SDK dependency) — see [src/services/emailGenerator.js](src/services/emailGenerator.js).

---

## 14. Configuration Files

| File | Purpose |
|---|---|
| [package.json](package.json) | Backend package manifest; scripts: `start` (`node src/server.js`), `dev` (`node --watch src/server.js`) |
| [frontend/package.json](frontend/package.json) | Frontend package manifest; scripts: `dev`, `build`, `lint` (`oxlint`), `preview` |
| [frontend/vite.config.js](frontend/vite.config.js) | Vite config: React plugin, Tailwind plugin, dev server fixed to port `3000` with `strictPort: true` |
| [frontend/.oxlintrc.json](frontend/.oxlintrc.json) | Oxlint rules: `react/rules-of-hooks` (error), `react/only-export-components` (warn) |
| [frontend/.gitignore](frontend/.gitignore) | Standard Vite/Node ignore rules (`node_modules`, `dist`, logs, editor folders) |
| [frontend/index.html](frontend/index.html) | HTML shell; loads `/src/main.jsx` as a module, sets page title `"SBI LeadGen Intelligence Platform"` |

No `.env` / `.env.example` file exists in the repository. The only externally-configurable values are read directly from `process.env` at runtime:
- Backend: `PORT` (defaults to `5000`).
- Email generator: `OPENAI_API_KEY`, `OPENAI_BASE_URL` (defaults to `https://api.openai.com/v1`), `OPENAI_MODEL` (defaults to `gpt-4o-mini`).
- Frontend: `window.BACKEND_URL` (defaults to `http://localhost:5050` in the current source — see note below) can override the API base URL if set as a global before the app loads; there is no `.env`/`import.meta.env` usage for this in the frontend.

> **Note:** [frontend/src/constants/dashboard.js](frontend/src/constants/dashboard.js) currently hardcodes the `BACKEND_URL` fallback to `http://localhost:5050`, and [src/server.js](src/server.js) CORS allow-list includes `http://localhost:3001` in addition to the documented `http://localhost:3000`. These reflect a local port-conflict workaround made during a prior development session (ports 3000/5000 were occupied by an unrelated project on the same machine) and are not indicative of the project's default/intended ports, which remain **backend 5000 / frontend 3000** per [README.md](README.md).

---

## 15. Security and Validation

- **Authentication/Authorization:** Not found in the codebase. There is no login system, session management, JWT, API key gating, or role-based access control anywhere in the frontend or backend.
- **Input validation (backend):**
  - `POST /api/v1/discovery/research` requires at least one of `sector` or `data_source_url` (`400` otherwise); numeric fields are coerced with `parseInt()`. No schema validation library (e.g., Joi/Zod) is used; no length/format/XSS sanitization is applied to free-text fields (`name`, `tags`, etc.) before storage.
  - `PUT /api/v1/proposals/:id/approve` validates that `:id` parses to a number (`400` otherwise) and that the proposal exists (`404` otherwise).
  - `GET /api/v1/discovery/recommendations` filters (`sector`, `opportunityScore`, `minOpportunityScore`) are used in parameterized SQL (`?` placeholders), which mitigates SQL injection.
- **Input validation (frontend):**
  - `verifyWebsite()` ([frontend/src/services/api.js](frontend/src/services/api.js)) enforces HTTPS-only URLs and an 8-second timeout before submitting URL research.
  - HTML `type="url"` / `required` attributes provide basic browser-level form validation.
- **CORS:** Backend restricts allowed origins to an explicit allow-list (`http://localhost:3000`, `http://127.0.0.1:3000`, plus `3001` variants — see note in §14) rather than a wildcard, and restricts methods/headers.
- **SQL injection protection:** All database queries use parameterized statements (`db.run(sql, [params])` / `db.all(sql, [params])`) — no string concatenation of user input into SQL is present.
- **Secrets handling:** The optional `OPENAI_API_KEY` is read only from `process.env` (or an explicit function argument), never hardcoded or logged.
- **Foreign key integrity:** Enforced at the SQLite level via `PRAGMA foreign_keys = ON;`, with `ON DELETE CASCADE` on `predictive_needs.company_id` and `proposals.company_id`.

---

## 16. Error Handling

### Backend
- Each route handler wraps its logic in `try/catch` and forwards errors to Express's `next(error)`.
- A single global error-handling middleware in [src/server.js](src/server.js) catches all forwarded errors and responds with:
  ```json
  { "error": "<err.name or 'InternalServerError'>", "message": "<err.message>" }
  ```
  using `err.status || 500` as the HTTP status code (note: thrown errors in this codebase don't set `.status`, so this path effectively always returns `500` in practice; explicit `400`/`404` responses are written directly in the route handlers instead, bypassing this middleware).
- Database initialization failure (`startServer()` catch block) logs the error and calls `process.exit(1)`, preventing the server from starting in a broken state.
- [verify.js](verify.js) prints `❌ Verification Failed: <message>` and sets `process.exitCode = 1` on any assertion failure, and always closes the DB/server connections in a `finally` block.
- [ingest_pipeline.js](ingest_pipeline.js) wraps each company insert in an explicit `BEGIN TRANSACTION` / `COMMIT` / `ROLLBACK` block so a failure on one company doesn't leave partial rows, and exits the whole process (`process.exit(1)`) on a fatal top-level error.

### Frontend
- [frontend/src/services/api.js](frontend/src/services/api.js) `parseJson()` throws a `new Error(data.message || 'Request failed with HTTP <status>')` for any non-`ok` fetch response, giving React Query's `onError` handlers a consistent error shape.
- `useMutation` (`approvalMutation`, research `mutation`) `onError` callbacks in [frontend/src/layouts/DashboardLayout.jsx](frontend/src/layouts/DashboardLayout.jsx) and [frontend/src/hooks/useResearchWorkflow.js](frontend/src/hooks/useResearchWorkflow.js) surface failures as a `Toast` notification or inline status text rather than crashing the UI.
- `verifyWebsite()` distinguishes timeout errors (`AbortSignal.timeout`) from generic unreachable/blocked errors and surfaces a specific message.
- No React error boundary component is present — an uncaught render-time exception would still crash the affected subtree. **Not found in the codebase.**

---

## 17. Deployment Steps

No CI/CD configuration, Dockerfile, or hosting-specific deployment scripts exist in the repository. **Not found in the codebase.** Based on [README.md](README.md) and [frontend/README.md](frontend/README.md), the documented process is local/manual:

### Backend
```bash
npm install
npm run dev     # node --watch src/server.js, listens on PORT env var or 5000
# or for production-style run without file watching:
npm start        # node src/server.js
```

### Frontend
```bash
cd frontend
npm install
npm run dev       # Vite dev server on port 3000 (strictPort)
npm run build      # Production build to frontend/dist/
npm run preview    # Serve the production build locally
```

### Notes
- The backend and frontend are two independently-run Node processes; there is no combined/monorepo start script, reverse proxy, or process manager configuration.
- CORS is hardcoded to specific frontend origins in [src/server.js](src/server.js), so deploying the frontend to a different host/port requires updating that allow-list.
- The frontend's `BACKEND_URL` ([frontend/src/constants/dashboard.js](frontend/src/constants/dashboard.js)) is a hardcoded fallback constant, not sourced from a build-time environment variable — deploying to a different backend host requires either editing this file or setting `window.BACKEND_URL` before the app boots.
- `platform.db` is a local file-based SQLite database with no migration tooling; schema changes require manual `ALTER TABLE` or deleting/recreating the file (as [verify.js](verify.js) does).

---

## 18. Known Limitations

- **No authentication/authorization** — the app is fully open to anyone who can reach it; no user accounts, roles, or permissions exist.
- **No real external data integrations** — all "data sources" (MCA, GeM, RBI, LinkedIn, Crunchbase, etc.) shown in the UI are static, hardcoded metadata in [frontend/src/constants/dashboard.js](frontend/src/constants/dashboard.js); no live scraping or API integration occurs at runtime. [ingest_pipeline.js](ingest_pipeline.js) similarly uses hardcoded simulated data, not a live `data.gov.in` scrape, despite its console output implying otherwise.
- **No real email sending** — proposal "approval" only logs a message to the server console; no SMTP/email-provider integration exists.
- **Client-side "AI research" is rule-based, not ML/AI-backed** — [frontend/src/utils/research.js](frontend/src/utils/research.js) and [frontend/src/utils/creditEngine.js](frontend/src/utils/creditEngine.js) use deterministic keyword/regex matching and lookup tables, not a trained model or LLM call. Server-side proposal email generation *can* call an LLM (OpenAI-compatible) if `OPENAI_API_KEY` is configured, but otherwise falls back to templated text.
- **Research history is not persisted** — [frontend/src/hooks/useResearchWorkflow.js](frontend/src/hooks/useResearchWorkflow.js) keeps only the last 8 entries in React state; a page refresh clears the entire timeline.
- **No input sanitization against XSS/stored-injection for free-text fields** on the backend (`name`, `tags`, `focus_area`, etc. are stored and later rendered as-is by React, which does escape output by default, mitigating actual XSS risk in the current UI, but no server-side sanitization exists as defense in depth).
- **Dead/duplicate frontend code** — several components are defined but never imported anywhere in the app: [frontend/src/components/CompanyCard.jsx](frontend/src/components/CompanyCard.jsx) (superseded by [frontend/src/components/dashboard/CompanyCard.jsx](frontend/src/components/dashboard/CompanyCard.jsx)), [frontend/src/components/MetricCard.jsx](frontend/src/components/MetricCard.jsx) (a re-export of `KpiCard`), [frontend/src/components/SkeletonLoader.jsx](frontend/src/components/SkeletonLoader.jsx), and the entire [frontend/src/components/dashboard/DataSourcesPanel.jsx](frontend/src/components/dashboard/DataSourcesPanel.jsx), [frontend/src/components/dashboard/LeadQueue.jsx](frontend/src/components/dashboard/LeadQueue.jsx), [frontend/src/components/dashboard/ResearchHistory.jsx](frontend/src/components/dashboard/ResearchHistory.jsx), and [frontend/src/components/dashboard/Sidebar.jsx](frontend/src/components/dashboard/Sidebar.jsx) files.
- **Legacy unused CSS** — [frontend/src/index.css](frontend/src/index.css) contains a large block of hand-written classes (`.lead-card`, `.radar-card`, `.proposal-panel`, etc.) from an earlier, pre-Tailwind version of the UI that no current component references.
- **No automated test suite in the conventional sense** — [verify.js](verify.js) is a manually-run integration script, not wired into `npm test` or any CI pipeline; there are no unit tests for either the frontend or backend.
- **Global error-handling middleware is effectively dead code for status codes** — as noted in §16, thrown errors never carry a `.status` property in this codebase, so the generic `err.status || 500` handler always falls through to `500`; deliberate `400`/`404` responses bypass it entirely by being written directly in route handlers.
- **Hardcoded local dev ports in source** — see the note in §14 about `BACKEND_URL` and CORS origins reflecting a specific local development session's port workaround rather than clean defaults.
- **No pagination** on `GET /api/v1/discovery/recommendations` — the endpoint returns *all* matching companies (144+ at time of writing) in a single response with no `limit`/`offset`/cursor support.

---

## 19. Future Improvements

Not found in the codebase — there is no roadmap, TODO list, or issue tracker file present in the repository. The following are inferred opportunities based on the limitations above (not stated by the project itself):
- Add authentication/authorization and multi-user role support.
- Replace static `DATA_SOURCES` metadata with real API integrations.
- Wire real email delivery (e.g., SMTP or a transactional email provider) into the proposal approval flow.
- Persist research history server-side instead of in-memory React state.
- Add server-side input validation/sanitization (e.g., a schema validation library).
- Introduce automated unit/integration tests wired into `npm test` and CI.
- Remove or consolidate the orphaned duplicate components and legacy CSS identified in §18.
- Add pagination/filtering limits to `GET /api/v1/discovery/recommendations`.
- Externalize configuration (backend URL, CORS origins, ports) via environment variables and a `.env` file rather than hardcoded constants.

---

## 20. Overall Project Summary

The SBI LeadGen Intelligence Platform is a demo/prototype-grade full-stack application (Express + SQLite backend, React + Vite + Tailwind frontend) that simulates an AI-powered corporate banking lead-generation workflow. A relationship manager can research companies by URL or by industry sector, view auto-computed opportunity/risk scores and predicted credit product needs, review AI-drafted (or template-based fallback) outreach proposals, and approve them to trigger a mocked email hook. All core CRUD/business logic — company research, recommendation retrieval with joined sector/need/proposal data, and proposal approval — is implemented through three REST endpoints backed by a simple four-table SQLite schema with cascading deletes. The system deliberately has no authentication, no live external data integrations, and no real email delivery; these are simulated or hardcoded, making the project well-suited as a functional UI/UX and workflow prototype rather than a production banking system. Two standalone Node scripts ([verify.js](verify.js), [ingest_pipeline.js](ingest_pipeline.js)) support manual integration testing and a scripted demonstration of a "multi-agent" data ingestion concept, respectively, but are not part of the running application.
