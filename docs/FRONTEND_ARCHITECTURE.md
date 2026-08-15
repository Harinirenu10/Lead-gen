# Frontend Technical Architecture — LeadGen Intelligence Platform

Implementation architecture only. Builds on the completed Product Vision, Workflow, Navigation, Dashboard Specification, Screen Specifications, Design System, Backend API Design, and TypeScript Interfaces documents. This document does not restate their content — it defines the folder layout, component hierarchy, state ownership, API/routing/auth mechanics, and phased build order the frontend team implements against, and it grounds every decision in the repository as it exists today rather than an idealized rewrite.

**How to read the "existing vs. new" markers used throughout:** ✅ exists and works · ⚠ exists but incomplete/stubbed · 🆕 does not exist yet, to be created · ❌ exists but is dead code, to be deleted rather than extended.

---

## 0. Where the repository actually stands right now

Two eras of this codebase are running side by side, and the new LeadGen screens are being built on top of the newer one:

1. **Legacy demo era** — `/api/v1/discovery/*`, `/api/v1/proposals/*`, no authentication, backed by the `legacy_companies` table (renamed from the original `companies` table when Phase 3 needed that name back). Frontend pages: `Dashboard`, `UrlResearch`, `SectorResearch`, `Companies`, `DataSources`, `ResearchHistory`. All 6 are fully wired and live.
2. **Authenticated platform era** — JWT auth (`/api/auth`, `/api/users`), two roles (`Admin`, `Relationship Manager`), and Phase 3/4 CRUD APIs (`/api/companies`, `/api/sources`, `/api/source-urls`, `/api/research-history` [read-only], `/api/activity-logs` [read-only]), plus a standalone `/api/lead-analysis` endpoint. Frontend page: `SourceRegistry` (the one screen built against this era so far — and the only screen with a real `<table>`, server-side pagination, and server-side sort/filter).

The **7 new LeadGen screens** this document adds (Tender Leads/Lead Dashboard, Lead Details, AI Executive Analysis, Human Review, Lead Pipeline, Analytics, Settings) belong to era 2. Their backing database tables already exist — `tenders`, `scraping_jobs`, `scraped_documents`, `lead_profiles` (with a `review_status` human-in-the-loop gate) — but **no REST endpoint exposes any of them yet**. `POST /api/lead-analysis` is stateless: it scores whatever tender record is in the request body, it does not list, fetch-by-id, or persist review decisions. Every new screen's data layer is therefore designed here to be *ready to connect* once its backend route lands, following the exact request/response conventions the working endpoints already established (§4), rather than inventing what those future endpoints return.

Two structural problems already exist in the running code and are addressed by this architecture rather than carried forward:
- **Auth is implemented twice.** `AuthProvider`/`AuthContext` is wired into [main.jsx](frontend/src/main.jsx) and hydrates a session via `GET /api/auth/me`, but nothing consumes it for route-gating. Separately, [SourceRegistry.jsx](frontend/src/pages/SourceRegistry.jsx) rolls its own `authed` local state and an inline `LoginGate` component, entirely decoupled from `AuthContext`. There is still no `/login` route anywhere in [RouterApp.jsx](frontend/src/RouterApp.jsx).
- **Every API service file hand-rolls the same `fetch`/`parseJson`/`authHeaders` boilerplate** ([api.js](frontend/src/services/api.js), [authApi.js](frontend/src/services/authApi.js), [sourceRegistryApi.js](frontend/src/services/sourceRegistryApi.js), [leadAnalysisApi.js](frontend/src/services/leadAnalysisApi.js) each define their own near-identical copy). Only `SourceRegistry.jsx` reacts to a `401` (its own local `handleAuthError`); every other screen's mutations would silently show a generic error toast on session expiry.

---

## 1. Frontend Folder Architecture

The prompt's canonical bucket list (`app`, `layouts`, `pages`, `routes`, `components`, `hooks`, `services`, `api`, `contexts`, `types`, `constants`, `utils`, `assets`) is reconciled against what's actually in [frontend/src/](frontend/src/) rather than layered on top of it:

- **`app`** — not introduced as a new folder. `main.jsx` + `RouterApp.jsx` already serve as the app shell at `src/` root; adding an `app/` wrapper around a shell that already boots correctly would be churn with no behavioral benefit. `App.jsx`/`AppShell.jsx` (confirmed byte-for-byte-identical dead re-exports of `RouterApp`, imported nowhere) are deleted in Phase 1 instead.
- **`contexts`** — kept as the existing singular `context/`. Renaming a working folder to match a word choice isn't worth the diff noise.
- **`api`** — genuinely new. Today, "the API layer" is 4 separate files in `services/` that each duplicate transport logic. `api/` becomes the single shared transport module; `services/` keeps its current job as the domain-call layer, now built on top of `api/` instead of hand-rolling `fetch` (§4).
- **`types`** — genuinely new; no `types/` directory and no `tsconfig.json` exist yet, even though `typescript` and `@types/react`/`@types/react-dom` are already devDependencies and `LeadDashboard.tsx` already exists as an empty `.tsx` file. This is a real prerequisite, not an optional nicety — see Phase 1.

```
frontend/
├── public/
│   ├── favicon.svg                        ✅
│   └── icons.svg                          ⚠ unreferenced anywhere — delete or wire up, don't leave dangling
│
└── src/
    ├── main.jsx                           ✅ QueryClientProvider → AuthProvider → DashboardProvider → RouterApp
    ├── RouterApp.jsx                      ✅ route table (BrowserRouter, React.lazy + Suspense)
    ├── index.css                          ✅ Tailwind import + a ~700-line legacy CSS block (see Design System doc for retirement plan)
    │
    ├── routes/
    │   └── leadRoutes.js                  ✅ LEAD_ROUTES / SIDEBAR_LEAD_ROUTES — path/label/icon registry, no component refs
    │
    ├── layouts/
    │   ├── DashboardLayout.jsx            ✅ shell for every authenticated screen: Sidebar + Navbar + StatusStrip + Outlet + Toast
    │   └── AuthLayout.jsx                 🆕 minimal centered shell for /login — no sidebar/navbar/Outlet context
    │
    ├── pages/                             one file per route — full mapping table below
    │   ├── Dashboard.jsx                  ✅
    │   ├── UrlResearch.jsx                ✅
    │   ├── SectorResearch.jsx             ✅
    │   ├── Companies.jsx                  ✅
    │   ├── DataSources.jsx                ✅
    │   ├── ResearchHistory.jsx            ✅
    │   ├── SourceRegistry.jsx             ✅ — retire its inline LoginGate once Login.jsx/ProtectedRoute exist (§5, §6)
    │   ├── Login.jsx                      🆕 the one real gap in the auth chain
    │   ├── LeadDashboard.tsx              ⚠ exists, empty — "Tender Leads" screen, first .tsx page in the project
    │   ├── LeadDetails.tsx                🆕 /leads/:tenderId
    │   ├── AIExecutiveAnalysis.tsx        🆕 /leads/:tenderId/ai-analysis
    │   ├── HumanReview.tsx                🆕
    │   ├── LeadPipeline.tsx               🆕
    │   ├── Analytics.tsx                  🆕
    │   └── Settings.tsx                   🆕
    │
    ├── components/
    │   ├── ui/                            ✅ Badge, Button, Card, Modal, ProgressBar, Skeleton, Toast — design-system primitives
    │   ├── dashboard/                     ✅ CompanyCard, KpiCard, ProposalPanel, SectorResearchGrid, StatusStrip, UrlResearchForm
    │   │                                  ❌ DataSourcesPanel.jsx, LeadQueue.jsx, ResearchHistory.jsx, Sidebar.jsx — orphaned, delete
    │   ├── leads/                         🆕 feature components for the 7 new screens (dir referenced in comments today, doesn't exist)
    │   │   ├── LeadTable/                 🆕 backs Tender Leads — model this on SourceRegistry.jsx's table, not a rebuild from scratch
    │   │   ├── LeadFilterBar/             🆕
    │   │   ├── LeadDetailPanels/          🆕
    │   │   ├── ReviewQueue/               🆕 reads/writes lead_profiles.review_status
    │   │   ├── PipelineBoard/             🆕
    │   │   └── AnalyticsCharts/           🆕 depends on a charting library decision — none installed yet
    │   ├── auth/                          🆕 LoginForm (used by both Login.jsx and — once retired — nothing else)
    │   ├── Navbar.jsx, Sidebar.jsx,
    │   │   SearchBar.jsx, EmptyState.jsx,
    │   │   SourceCard.jsx, TimelineCard.jsx   ✅
    │   └── CompanyCard.jsx, MetricCard.jsx,
    │       SkeletonLoader.jsx                ❌ orphaned duplicates — delete, don't extend
    │
    ├── hooks/
    │   ├── useDashboardContext.js          ✅
    │   ├── useDashboardData.js             ✅ thin wrapper over useOutletContext()
    │   ├── useDebounce.js                  ✅ 250ms, reused by every new filtered list
    │   ├── useResearchWorkflow.js          ✅
    │   ├── useAuth.js                      ✅ reads AuthContext
    │   ├── useAuthGuard.js                 🆕 used by ProtectedRoute (§5)
    │   ├── useLeadFilters.js               🆕 shared filter/sort/pagination state — Tender Leads, Human Review, Pipeline all need the same shape
    │   └── useLeadAnalysis.js              🆕 React Query wrapper over leadAnalysisApi (query + mutation)
    │
    ├── api/                                🆕 shared transport layer — see §4
    │   ├── apiClient.js                    fetch wrapper: base URL, headers, timeout, 401 handling, response normalization
    │   └── endpoints.js                    path constants, one group per backend route module
    │
    ├── services/                           domain calls — existing files migrate onto api/apiClient.js incrementally, exports unchanged
    │   ├── api.js                          ✅ legacy discovery/proposals calls
    │   ├── authApi.js                      ✅ login/logout/me/token storage — canonical source of truth for the session
    │   ├── sourceRegistryApi.js            ✅ re-exports auth helpers + sources CRUD
    │   ├── leadAnalysisApi.js              ✅ POST /api/lead-analysis, /ai
    │   ├── companiesApi.js                 🆕 /api/companies already has full CRUD server-side — no client exists yet
    │   ├── tendersApi.js                   🆕 stub — no /api/tenders route exists server-side yet
    │   └── analyticsApi.js                 🆕 stub — no analytics endpoint exists server-side yet
    │
    ├── context/                            (kept singular — see reconciliation note above)
    │   ├── DashboardContext.jsx,
    │   │   dashboardContextValue.js        ✅ selectedCompanyId only
    │   └── AuthContext.jsx,
    │       authContextValue.js             ✅ wired into main.jsx; nothing consumes it for gating yet — that's §5/§6
    │
    ├── types/                              🆕 no tsconfig.json exists yet either — this is a Phase 1 prerequisite, not just a folder
    │   ├── tender.ts                       mirrors the `tenders` table (tender_id, title, category, location, amount, contract_date, source, url, ...)
    │   ├── leadProfile.ts                  mirrors `lead_profiles` (lead_score, summary, review_status)
    │   ├── source.ts, company.ts, user.ts  mirror `sources`/`source_urls`, `companies`, `users`/`roles`
    │   └── api.ts                          shared ApiError / paginated-response envelope shapes (§4)
    │       — exact field names/business rules come from the TypeScript Interfaces document already produced, not redefined here
    │
    ├── constants/
    │   └── dashboard.js                    ✅ BACKEND_URL, SECTORS, DATA_SOURCES, SECTOR_PROFILES, KPI_CONFIG
    │
    ├── utils/
    │   ├── creditEngine.js, research.js,
    │   │   formatters.js                   ✅
    │
    └── assets/
        ├── hero.png, react.svg, vite.svg   ❌ confirmed unreferenced anywhere — delete, don't relocate
```

### Screen → file → route map

| Screen | Page file | Route | Layout |
|---|---|---|---|
| Dashboard | `pages/Dashboard.jsx` | `/` | `DashboardLayout` |
| URL Research | `pages/UrlResearch.jsx` | `/url-research` | `DashboardLayout` |
| Sector Research | `pages/SectorResearch.jsx` | `/sector-research` | `DashboardLayout` |
| Companies | `pages/Companies.jsx` | `/companies` | `DashboardLayout` |
| Data Sources | `pages/DataSources.jsx` | `/data-sources` | `DashboardLayout` |
| Research History | `pages/ResearchHistory.jsx` | `/research-history` | `DashboardLayout` |
| Source Registry | `pages/SourceRegistry.jsx` | `/source-registry` | `DashboardLayout` |
| **Login** 🆕 | `pages/Login.jsx` | `/login` | `AuthLayout` |
| **Tender Leads** (Lead Dashboard) | `pages/LeadDashboard.tsx` | `/lead-dashboard` | `DashboardLayout` |
| **Lead Details** | `pages/LeadDetails.tsx` | `/leads/:tenderId` | `DashboardLayout` |
| **AI Executive Analysis** | `pages/AIExecutiveAnalysis.tsx` | `/leads/:tenderId/ai-analysis` | `DashboardLayout` |
| **Human Review** | `pages/HumanReview.tsx` | `/human-review` | `DashboardLayout` |
| **Lead Pipeline** | `pages/LeadPipeline.tsx` | `/lead-pipeline` | `DashboardLayout` |
| **Analytics** | `pages/Analytics.tsx` | `/analytics` | `DashboardLayout` |
| **Settings** | `pages/Settings.tsx` | `/settings` | `DashboardLayout` |

("Tender Leads" is the roadmap's name for the same screen `leadRoutes.js` already registers as `lead-dashboard` / "Lead Dashboard" — one screen, referred to consistently below as **Tender Leads**.)

---

## 2. Component Hierarchy

Full trees for the 7 existing pages are as literally implemented today (verified against each file, not inferred). Trees for the 7 new pages go two to three levels deep — enough to fix ownership of data-fetching, filtering, and drill-down navigation — and stop short of field-level content, which belongs to the Screen Specifications document, not this one.

### Dashboard (`/`)
```
Dashboard
 ├── Card (hero band)
 ├── KpiCard × 5                     (from KPI_CONFIG)
 ├── Card "Recent Companies"
 │    ├── Badge, ProgressBar × N
 │    └── EmptyState (if companies.length === 0)
 ├── Card "Recent Activity"
 │    └── EmptyState (if research.history.length === 0)
 ├── Card "Credit Signals"
 │    ├── Badge × N
 │    └── EmptyState (if none)
 └── Card "Recent Proposals"
      ├── Badge × N
      └── EmptyState (if none)
```

### URL Research (`/url-research`)
```
UrlResearch
 ├── Card "Analyze one company"
 │    ├── form (url input + Button)
 │    └── validation status block
 └── Card "Research Result"
      ├── Badge, ProgressBar, Info × 4   (when a result exists)
      └── EmptyState                      (when none)
```

### Sector Research (`/sector-research`)
```
SectorResearch
 ├── Card (sector picker + Analyze button)
 ├── Card "Sector Summary"    (ProgressBar)
 ├── Card "Companies Found"
 ├── Card "Opportunity Distribution"   (ProgressBar × N)
 ├── Card "Market Signals"             (6 static labels)
 ├── Card "Generated Leads"            (Badge × N)
 └── SectorResearchGrid
```

### Companies (`/companies`)
```
Companies
 ├── filter bar (SearchBar, sector <select>, risk <select>, sort <select>, score <input type=range>)
 ├── company list
 │    ├── CompanyCard × N
 │    │    └── Button × 3  ("View Details", "Generate Proposal", "Research Again" — last one has no onClick, §7 flags this)
 │    ├── CardSkeleton × 4       (loading)
 │    └── EmptyState             (no matches)
 └── ProposalPanel                (selected company's proposal, approve action)
```

### Data Sources (`/data-sources`)
```
DataSources
 ├── header band (Badge showing monitored count)
 └── SourceCard × N              (static DATA_SOURCES config, one card per source)
```

### Research History (`/research-history`)
```
ResearchHistory
 ├── range toggle (Today / Last 7 Days / Last Month / All)
 └── TimelineCard × N
      └── EmptyState              (no items in range)
```

### Source Registry (`/source-registry`)
```
SourceRegistry
 ├── LoginGate                    ⚠ page-local auth gate — retired once ProtectedRoute exists (§5)
 ├── filter bar (SearchBar, category <select>, enabled <select>, sort <select>)
 ├── table
 │    ├── header row (9 columns)
 │    ├── data rows × N            (inline-editable priority/health/enabled cells, run/edit/delete actions)
 │    ├── loading row               (colspan message, not a skeleton — §7 flags this as an inconsistency vs. every other page)
 │    └── EmptyState row
 ├── pagination footer (Previous / Next, "N sources · Page X of Y")
 ├── SourceFormModal               (Modal — create/edit)
 ├── DeleteConfirmModal            (Modal — confirm delete)
 └── Toast
```

### Login (`/login`) 🆕
```
Login
 └── LoginForm
      ├── email input, password input
      ├── inline validation error
      └── submit → useAuth().login()
```

### Tender Leads / Lead Dashboard (`/lead-dashboard`) 🆕
```
LeadDashboard
 ├── LeadFilterBar               (category, location, source, score range — mirrors SourceRegistry's filter row)
 ├── LeadTable
 │    ├── header row (sortable columns)
 │    ├── data rows × N            → row click navigates to /leads/:tenderId
 │    ├── TableSkeleton            (loading)
 │    └── EmptyState               (no leads match filters)
 └── Pagination footer
```

### Lead Details (`/leads/:tenderId`) 🆕
```
LeadDetails
 ├── back-to-list breadcrumb (→ /lead-dashboard or /lead-pipeline, whichever referred here — §5)
 ├── header block (tender identity — exact fields per Screen Specifications)
 ├── tabs/sections (LeadDetailPanels)
 │    ├── overview panel
 │    ├── company panel                 (joined companies/source_urls data, where available)
 │    └── activity/history panel        (research_history rows for this tender, if any)
 └── action bar → link to /leads/:tenderId/ai-analysis
```

### AI Executive Analysis (`/leads/:tenderId/ai-analysis`) 🆕
```
AIExecutiveAnalysis
 ├── back-to-details breadcrumb (→ /leads/:tenderId)
 ├── deterministic result block        (score, recommendations — from POST /api/lead-analysis)
 ├── AI narrative block                (executive summary, risk analysis, talking points — from POST /api/lead-analysis/ai)
 │    └── loading/error state distinct from the block above — the two calls are independent and can fail independently
 └── action bar (send to Human Review, if that's the next workflow step)
```

### Human Review (`/human-review`) 🆕
```
HumanReview
 ├── LeadFilterBar                (scoped to review_status = 'Pending', plus whatever other statuses Screen Specs define)
 ├── ReviewQueue
 │    ├── queue item × N            (lead_profiles row + link into Lead Details)
 │    ├── approve/reject action per item
 │    ├── TableSkeleton / list-skeleton
 │    └── EmptyState                (queue empty)
 └── Pagination or infinite-scroll footer (§8)
```

### Lead Pipeline (`/lead-pipeline`) 🆕
```
LeadPipeline
 ├── PipelineBoard
 │    ├── stage column × N           (stage set per Screen Specifications — not invented here)
 │    │    └── lead card × N          → click navigates to /leads/:tenderId
 │    ├── column-level loading skeleton
 │    └── EmptyState per empty column
 └── (optional) filter bar, shared with Tender Leads via useLeadFilters
```

### Analytics (`/analytics`) 🆕
```
Analytics
 ├── date-range / segment filter
 ├── ChartCard × N                   (AnalyticsCharts — chart library decision pending, §8)
 │    ├── loading skeleton (shape-matched, not a spinner)
 │    └── EmptyState (no data in range)
 └── export/refresh action bar
```

### Settings (`/settings`) 🆕
```
Settings
 ├── profile section                 (first_name/last_name/phone/profile_image — PUT /api/users/profile already exists)
 ├── password section                (PUT /api/users/change-password already exists)
 └── (Admin-only) user & role administration section    — no backend route exists for this yet, see §5
```

---

## 3. State Management

`@tanstack/react-query` (global default: `retry: 1`, `refetchOnWindowFocus: false`, set once in `main.jsx`) is confirmed as the right tool and stays the standard for every screen below — no Redux/Zustand is introduced. Two React Contexts remain the only global client state: `AuthContext` (session) and `DashboardContext` (`selectedCompanyId`, legacy-era only). Everything else is either server state (React Query) or local `useState`, exactly as today.

| Page | Loading | Empty | Success | Error | Pagination | Filters | Sorting | Selected row | Refresh |
|---|---|---|---|---|---|---|---|---|---|
| Dashboard | `CardSkeleton` via Suspense | `EmptyState` per section (4 independent checks) | derived from `DashboardLayout`'s `recommendationsQuery` | surfaced only through the shared `Toast` (approval mutation) | none — client slices first 3–4 | none (reads shared sector/score filters) | none | via `DashboardContext.selectedCompanyId` | `staleTime: 20_000` on the shared query |
| URL Research | inline "Analyzing" button state | `EmptyState` (no result yet) | local `preview` state or last matching company | inline status text (`research.status`) | n/a | n/a | n/a | n/a | on-demand only (user submits) |
| Sector Research | button-level `research.isResearching` | n/a (always renders static profile) | local `summary` (client-computed) + shared `companies` | inline via `research.status` | n/a | sector `<select>` (local) | n/a | n/a | on-demand |
| Companies | `CardSkeleton × 4` while `recommendationsQuery.isLoading` | `EmptyState` with "Reset Filters" | filtered/sorted `companies` (`useMemo`) | shared `Toast` (approval mutation only — list-fetch errors aren't surfaced today, a gap) | none — full list rendered | search (debounced 250ms, local) + sector/score (shared, debounced) + risk (local) | local `sort` state (`score-desc`/`score-asc`/`name`) | `DashboardContext.selectedCompanyId` | `staleTime: 20_000` (shared query) |
| Data Sources | n/a — static config, no fetch | n/a | static `DATA_SOURCES` | n/a | n/a | n/a | n/a | n/a | n/a (nothing to refresh — flagged as 🎭 dummy data upstream) |
| Research History | n/a — client-only | `EmptyState` | filtered `research.history` (session-only, capped at 8, lost on refresh) | n/a | n/a | range toggle (local) | n/a | n/a | n/a |
| Source Registry | literal `<tr>` loading message (not a skeleton — inconsistent with every other page, §7) | `EmptyState` inside a `<tr>` | `sourcesQuery.data.sources` | per-mutation via `Toast` + `handleAuthError` (401 → force re-auth) | **server-side**, `page`/`limit=10`, response `pagination.total_pages` | search (debounced 300ms) + category + enabled (all server-side params) | server-side `sort_by`/`order` | n/a (edit/delete act on a row directly) | `placeholderData: keepPreviousData`, manual `invalidateQueries(['sources'])` after every mutation |
| **Login** 🆕 | button-level submitting state | n/a | redirect on success | inline form error (mirrors `LoginGate`'s existing pattern) | n/a | n/a | n/a | n/a | n/a |
| **Tender Leads** 🆕 | `TableSkeleton` | `EmptyState` | paginated tender list | `Toast` + 401 handling via shared `apiClient` (§4), not page-local | server-side, same shape as Source Registry | category/location/source/score (server-side, `useLeadFilters`) | server-side `sort_by`/`order` | click → route to Lead Details (no in-page selection panel) | React Query default; add a manual refresh action once scraping-job status is surfced |
| **Lead Details** 🆕 | `CardSkeleton`/section skeletons | `EmptyState` if `:tenderId` doesn't resolve | tender + joined company/history data | full-page error state (404 vs 500 distinct, §7) | n/a | n/a | n/a | n/a (this *is* the selected row, via URL param) | on navigation only |
| **AI Executive Analysis** 🆕 | two independent loading states (deterministic result vs. AI narrative) | n/a | `leadAnalysis` + `aiAnalysis` from the two `POST` calls | independent error per call — a slow/failed Ollama call must not block the deterministic result already in hand | n/a | n/a | n/a | n/a | on-demand (re-run analysis action) |
| **Human Review** 🆕 | list/queue skeleton | `EmptyState` ("queue clear") | `lead_profiles` filtered to review-pending | `Toast` on approve/reject failure | infinite-scroll or paged, per queue length (§8) | `review_status` + `useLeadFilters` | server-side | queue item expands/links to Lead Details | invalidate query on every approve/reject mutation |
| **Lead Pipeline** 🆕 | per-column skeleton | per-column `EmptyState` | leads grouped by stage | `Toast` on stage-move failure | n/a (board, not a list) | shared `useLeadFilters` | n/a (position is the sort) | drag/click → Lead Details | invalidate on stage-move mutation |
| **Analytics** 🆕 | shape-matched chart skeletons | `EmptyState` per chart | aggregate query result(s) | per-chart error boundary (one failed metric shouldn't blank the page) | n/a | date-range/segment (local, mirrored into query key) | n/a | n/a | React Query `staleTime` tuned once real data volume is known |
| **Settings** 🆕 | inline per-section loading | n/a | `GET /api/users/profile` (exists) | inline form error (mirrors existing `PUT /users/change-password` 400 messages) | n/a | n/a | n/a | n/a | refetch after successful save |

**Which pages cache and which always fetch fresh:**
- **Cache (React Query, `staleTime` > 0):** Dashboard/Companies (`staleTime: 20_000`, shared query), and every new list screen built on `useLeadFilters` should adopt the same `staleTime` — these are read-heavy, multi-user screens where a 20-second staleness window is invisible in practice and saves redundant fetches on every tab/filter change.
- **Always fresh (`staleTime: 0` / fetch-on-mount, no cache reuse):** Lead Details and AI Executive Analysis — both hang off a specific `:tenderId` a Relationship Manager is actively deciding on; showing a stale AI narrative on a page whose entire purpose is "trust this analysis" is the wrong trade-off. Source Registry's mutations already `invalidateQueries` aggressively for the same reason (an Admin editing a source needs to see their own write reflected immediately) — Human Review and Lead Pipeline's review/stage-change mutations should follow the identical invalidate-on-write pattern.
- **Session-only, never persisted (unchanged):** Research History remains in-memory, capped at 8 entries, lost on refresh — this document doesn't change that; it's a Backend API Design question (whether `research_history` gets a write path) not a frontend one.

---

## 4. API Layer

**Today:** [api.js](frontend/src/services/api.js), [authApi.js](frontend/src/services/authApi.js), [sourceRegistryApi.js](frontend/src/services/sourceRegistryApi.js), and [leadAnalysisApi.js](frontend/src/services/leadAnalysisApi.js) each independently define a `parseJson()` (throw a normalized `Error` with `.message`/`.status` on non-OK) and, in three of the four, an `authHeaders()` that reads the token via `getToken()`. There is no shared retry policy, no shared timeout, and — outside `SourceRegistry.jsx`'s own `handleAuthError` — no cross-cutting reaction to a `401`. `BACKEND_URL` is a hardcoded constant (`window.BACKEND_URL || 'http://localhost:5050'`), not a Vite env var.

**Target:** one shared `apiClient` in `src/api/apiClient.js` that every `services/*Api.js` file calls into, replacing their private `fetch` boilerplate while keeping every existing exported function name and return shape unchanged (nothing that imports `fetchSources`, `login`, `fetchLeadAnalysis`, etc. needs to change).

**apiClient responsibilities**
- **Base URL resolution.** Move to `import.meta.env.VITE_API_BASE_URL`, the standard Vite mechanism (currently unused anywhere in this frontend), while still honoring a `window.BACKEND_URL` override so the existing escape hatch documented in the project's config keeps working during migration.
- **Authentication.** Reads the token via the existing `getToken()`/`TOKEN_KEY` (`sbi_source_registry_token`) from `authApi.js` — `authApi.js` remains the one module that knows how a session is stored, `apiClient` just calls it. Every request gets `Authorization: Bearer <token>` attached automatically when a token exists; callers never build this header by hand again.
- **Interceptors.** A request interceptor injects `Content-Type`/`Accept`/`Authorization`. A response interceptor is where the one meaningful cross-cutting behavior lives: **on any `401`, clear the token and emit a single app-wide "session expired" event** (a tiny `EventTarget` or a callback registered by `AuthContext` — not a hard `window.location` redirect, so React Router stays in control of navigation) that `AuthContext` listens for and turns into `logout()` + redirect to `/login?returnTo=<current path>`. This finally gives every screen — not just `SourceRegistry.jsx` — the 401 handling only one page has today.
- **Error handling / response normalization.** On success, resolve to the parsed JSON body (never the raw `Response`). On failure, always throw one shared error type carrying `.status` (HTTP code) and `.message` (server's `message` field) — a direct mirror of the backend's already-consistent `{ error, message }` shape (§ every API reference doc agrees on this shape: 400/401/403/404/409/500). Because the shape is already uniform server-side, the client-side normalization is mechanical, not a design decision.
- **Retry.** `apiClient` itself does **not** retry — retry policy belongs to React Query (`useQuery`'s `retry` option), which already runs globally at `retry: 1`. The one exception: `apiClient` should never let React Query retry a `401`/`403`/`409`/validation `400` (those aren't transient), matching the `retry: (failureCount, error) => error?.status !== 401 && failureCount < 1` guard `SourceRegistry.jsx` already wrote by hand — that guard is promoted into a shared default so every new list query gets it automatically instead of every screen re-deriving it.
- **Token refresh.** There is **no refresh-token endpoint in the backend today** — `POST /api/auth/login` issues one JWT (`JWT_EXPIRES_IN=1d`) and there is nothing to exchange it for a new one. "Refresh" in this frontend architecture therefore means: detect expiry via the `401` path above, and send the user back through `/login` with their intended destination preserved — not a silent background refresh, because there is nothing on the server side to refresh against yet. If a refresh-token endpoint is added later (a Backend API Design change, out of scope here), it plugs into the same response-interceptor seam without touching any calling code.

---

## 5. Routing

| Route | Access | Notes |
|---|---|---|
| `/login` | Public | 🆕 — does not exist today |
| `/` (Dashboard) | Protected (Admin, Relationship Manager) | legacy era, unauthenticated today — see migration note below |
| `/url-research` | Protected | legacy era |
| `/sector-research` | Protected | legacy era |
| `/companies` | Protected | legacy era |
| `/data-sources` | Protected | legacy era |
| `/research-history` | Protected | legacy era |
| `/source-registry` | Protected (Admin, Relationship Manager) | already backend-enforced; frontend gate is currently its own page-local `LoginGate`, to be replaced |
| `/lead-dashboard` (Tender Leads) | Protected | 🆕 |
| `/leads/:tenderId` | Protected | 🆕 hidden from sidebar by design (`leadRoutes.js` already marks it `hidden: true`) — reached only by drilling in from Tender Leads or Lead Pipeline |
| `/leads/:tenderId/ai-analysis` | Protected | 🆕 same, `hidden: true` |
| `/human-review` | Protected | 🆕 |
| `/lead-pipeline` | Protected | 🆕 |
| `/analytics` | Protected | 🆕 |
| `/settings` | Protected — **Admin-only** for the user/role-administration section specifically | 🆕, see caveat below |
| `*` | — | redirects to `/`, unchanged |

**Public vs. Protected.** Only `/login` is public. Every other route requires a valid session — including the 6 legacy-era routes, which currently render with zero auth check. Gating them is a deliberate scope decision here, not an oversight: the backend's own auth rollout already treats "no auth" as the thing being migrated away from (Phase 2/3/4 additions are all authenticated-by-default), so the frontend should stop being the one place still open.

**Admin-only vs. Relationship Manager routes.** This is the one place this document has to be explicit about a real gap: **the backend currently enforces `authorizeRoles('Admin', 'Relationship Manager')` identically on every protected route — there is not one endpoint reserved for `Admin` alone.** So "Admin-only" cannot yet mean "the API will reject an RM" anywhere; it can only mean a frontend-level UI restriction (hide/disable) applied ahead of backend enforcement. The one place that restriction is defensible without inventing new business rules is `/settings`'s user/role-administration section, because user/role CRUD has no exposed endpoint at all today (`PUT /api/users/profile` is explicitly self-service-only, per its own "email cannot be changed" rule) — so that section is naturally gated to `Admin` in the UI, with the understanding that real enforcement has to land server-side before it means anything security-wise.

**Route Guards.** A single `ProtectedRoute` wrapper component (consuming `useAuth()`) replaces both gaps at once: the currently-nonexistent gate on the 6 legacy routes, and `SourceRegistry.jsx`'s bespoke local `LoginGate`. Behavior: render nothing (or a full-page loading state) while `isLoading`; redirect to `/login?returnTo=<path>` when `!isAuthenticated`; render an in-page "Forbidden" state (not a redirect — the user is legitimately logged in, just not permitted) when a route declares a role requirement the current `role.role_name` doesn't satisfy.

**Lazy Loading.** Unchanged pattern — every page stays a `React.lazy()` import wrapped in `<Suspense fallback={<CardSkeleton />}>`, exactly as `RouterApp.jsx` already does for all 7 existing routes. The 7 new routes follow the identical two-line pattern already documented inline in `RouterApp.jsx`'s own comments.

**Breadcrumb strategy.** `Navbar.jsx`'s current `labels` object is a flat `path → title` map and — by its own inline comment — **cannot resolve a `:tenderId` param route to a real title** (`/leads/42` has no entry). Replace it with a small route-metadata registry (extending the existing `leadRoutes.js` pattern rather than inventing a new mechanism) where each entry can optionally provide a `breadcrumb(params, data?)` resolver instead of a static string; `/leads/:tenderId` resolves to the tender's own title once fetched, `/leads/:tenderId/ai-analysis` resolves to `<tender title> › AI Analysis`. Static routes keep a plain string, unchanged from today.

---

## 6. Authentication Flow

Grounded exactly in [src/middleware/auth.js](src/middleware/auth.js) and [AUTH_API_REFERENCE.md](AUTH_API_REFERENCE.md) — nothing here assumes backend behavior that isn't already implemented.

- **Login.** `POST /api/auth/login` with `{ email, password }`. Success returns `{ message, token, user, role }`; `authApi.js`'s `login()` already persists the token to `localStorage` under `sbi_source_registry_token` and returns the payload — `AuthContext.login()` already calls this and sets `user`/`role` state. The only missing piece is a real `/login` route/page to call it from (today only `SourceRegistry.jsx`'s inline form does).
- **JWT.** Signed server-side with `JWT_SECRET`, default expiry `1d`, payload `{ id, email, role, roleId, firstName, lastName }`. The frontend never decodes the token itself — it treats it as opaque and relies on `GET /api/auth/me` to learn the current user/role (exactly what `AuthContext`'s `hydrate()` already does on mount).
- **Refresh.** **Does not exist server-side.** No refresh token, no refresh endpoint, no rotation. The frontend's only lever is reacting to expiry (below) — see §4 for why this is a deliberate, not deferred, design point.
- **Logout.** `POST /api/auth/logout` is a stateless acknowledgement (no server-side token blacklist — the schema has no session table). `authApi.js`'s `logout()` already clears the local token first and best-effort notifies the server, never throwing even if the network call fails. Unchanged.
- **Session expiry.** `authenticateToken` distinguishes an expired token (`TokenExpiredError` → message `"Session expired. Please log in again."`) from any other invalid token (`"Invalid authentication token."`), but both are `401`. The frontend does not need to distinguish these two cases either — both should land on the same `apiClient` 401-interceptor path (§4): clear the token, redirect to `/login?returnTo=...`. Surfacing the more specific backend message as the toast/banner text on the login page is a nice-to-have, not a different code path.
- **Unauthorized (401) handling.** Owned centrally by `apiClient`'s response interceptor (§4), not per-page. This is the single biggest behavioral change this document introduces versus today's per-file handling.
- **Forbidden (403) handling.** `authorizeRoles` returns `403` with a message naming the required role(s) (`"This action requires one of the following roles: Admin, Relationship Manager."`). Unlike a 401, a 403 must **not** log the user out — they're correctly authenticated, just not permitted. `apiClient` passes 403s through as a normal thrown error for the calling page/query to render as an in-page "Forbidden" state (§7), distinct from the 401 → logout path.

---

## 7. Error Handling

| Page | Loading | Empty | Network Error | Unauthorized (401) | Forbidden (403) | Server Error (5xx) | Retry | Skeleton |
|---|---|---|---|---|---|---|---|---|
| Dashboard | ✅ `CardSkeleton` (Suspense) | ✅ `EmptyState` × 4 | ⚠ not surfaced on the list query itself today (only mutation errors reach `Toast`) — add a query-level error state | 🆕 via `apiClient` → redirect | 🆕 n/a (no role-gated content here) | 🆕 add a page-level error card | React Query default (`retry: 1`) | ✅ |
| URL Research | ✅ inline | ✅ `EmptyState` | ✅ inline status text distinguishes timeout vs. unreachable vs. invalid | 🆕 | n/a | 🆕 | manual (resubmit) | n/a (form page) |
| Sector Research | ✅ button state | n/a | ⚠ not distinctly surfaced | 🆕 | n/a | 🆕 | manual | n/a |
| Companies | ✅ `CardSkeleton × 4` | ✅ `EmptyState` | ⚠ list-fetch errors not surfaced (gap noted in §3) | 🆕 | n/a | 🆕 | React Query default | ✅ |
| Data Sources | n/a (static) | n/a | n/a | 🆕 | n/a | n/a | n/a | n/a |
| Research History | n/a (client-only) | ✅ `EmptyState` | n/a | 🆕 | n/a | n/a | n/a | n/a |
| Source Registry | ⚠ literal `<tr>` text, not a skeleton | ✅ `EmptyState` | ✅ generic `Toast` | ✅ already handled (`handleAuthError`) — becomes the model, now centralized | 🆕 (currently indistinguishable from any other error) | ⚠ falls into the generic `Toast` path | ✅ `retry` guard already excludes 401 | ⚠ swap the `<tr>` message for a real `TableSkeleton` (§8) |
| **New screens (Tender Leads, Lead Details, AI Analysis, Human Review, Pipeline, Analytics, Settings)** | 🆕 `TableSkeleton` / section skeletons throughout | 🆕 `EmptyState`, screen-appropriate copy | 🆕 surfaced via `apiClient`'s normalized error + a per-page `Toast` or inline banner | 🆕 centralized via `apiClient` (§4/§6) | 🆕 in-page "You don't have permission to view this" state, not a redirect | 🆕 a dedicated "Something went wrong" card with a Retry button, distinct from Empty | 🆕 explicit Retry button wherever a query `isError`, not just automatic React Query retries | 🆕 every list/board/chart gets a shape-matched skeleton, none get a bare spinner |

**Cross-cutting gap:** no React error boundary exists anywhere in the app today (confirmed — no `componentDidCatch`/`ErrorBoundary`/`react-error-boundary` usage). An uncaught render exception in any single page currently takes down that whole subtree with no fallback. Add one `ErrorBoundary` at the route level (wrapping the `<Outlet>` in `DashboardLayout`, alongside the existing `Suspense`) so a bug in one new screen can't blank the entire authenticated shell — this is Phase 1 work, not deferred to whichever phase happens to touch the affected page.

---

## 8. Performance

- **Pagination.** `SourceRegistry.jsx` already proves the pattern end-to-end (server `page`/`limit`, `pagination.total_pages` in the response, `keepPreviousData` so the table doesn't flash empty between pages). Tender Leads adopts this exact shape unchanged. Analytics doesn't paginate (aggregates, not rows).
- **Infinite scroll.** Recommended specifically for **Human Review** — a review queue is worked top-to-bottom in one sitting, where "load more as you scroll" fits the workflow better than clicking through numbered pages; keep numbered pagination for Tender Leads, where a Relationship Manager is more likely to jump around by filter/sort than consume the whole list linearly.
- **Memoization.** Already the norm (every existing component is wrapped in `memo()`; `DashboardLayout` already uses `useMemo`/`useCallback` deliberately for the `Outlet` context object so it doesn't reference-change on every render). Keep it — the new `leads/` components follow the same convention, with the one addition that `LeadFilterBar`'s filter object must be memoized before it enters a React Query key (an unmemoized object literal in a query key defeats caching entirely, a mistake worth guarding against explicitly since it's easy to introduce).
- **Virtual tables.** Not adopted yet, and shouldn't be until Tender Leads' actual row volume is known. `react-window`/`react-virtual` add real complexity (variable-row-height handling, keyboard-nav quirks); the existing `SourceRegistry` table gets by fine at page-size 10 with plain pagination. Revisit only if a screen needs to render hundreds of rows without pagination (e.g., a "select all matching" bulk-action requirement).
- **Lazy loading.** Unchanged — `React.lazy()` per route is already the standard and Vite's default code-splitting handles the rest automatically; the 7 new routes get the identical treatment.
- **Bundle splitting.** Already route-based via `React.lazy`. Watch two things going forward: (1) three icon libraries (`@heroicons/react`, `react-icons`, `lucide-react`) are all installed simultaneously — every new component should import from one of them consistently rather than adding a fourth or mixing further within a single new file; (2) `framer-motion` is already a top-of-bundle dependency — fine to keep using for the sidebar/modal/toast motion that's already there, but don't reach for it inside `PipelineBoard`'s drag interactions without checking the bundle-size trade-off against a lighter drag library first.
- **Chart loading.** No charting library is installed yet — Analytics is the first screen that needs one. Whatever's chosen, lazy-load the chart components specifically (a second, inner `React.lazy` beneath the already-lazy `Analytics.jsx` page), since chart libraries are typically the single heaviest dependency in a bundle and Analytics is the one screen where that weight is fully justified but shouldn't be paid by every other route.

---

## 9. Development Roadmap

**Phase 1 — Authentication, Layout, Navigation, Shared Components**
- Add `tsconfig.json` (or `jsconfig.json` as an interim step) so `LeadDashboard.tsx` and every subsequent `.ts`/`.tsx` file actually type-check — right now `typescript`/`@types/react` sit unused as devDependencies.
- Build `src/api/apiClient.js` (§4); migrate `authApi.js`, `api.js`, `sourceRegistryApi.js`, `leadAnalysisApi.js` onto it without changing their exports.
- Build `Login.jsx` + `AuthLayout.jsx` + `ProtectedRoute` + `useAuthGuard.js`; wire `ProtectedRoute` around every existing route in `RouterApp.jsx`; retire `SourceRegistry.jsx`'s inline `LoginGate`.
- Add the route-level `ErrorBoundary` noted in §7.
- Delete confirmed dead code: `App.jsx`, `AppShell.jsx`, `components/CompanyCard.jsx`, `components/MetricCard.jsx`, `components/SkeletonLoader.jsx`, `components/dashboard/{DataSourcesPanel,LeadQueue,ResearchHistory,Sidebar}.jsx`, unreferenced `assets/*`.

**Phase 2 — Dashboard**
- Re-point the existing `Dashboard.jsx`/`DashboardLayout.jsx` onto the now-protected route stack from Phase 1; no rebuild — it already works, this phase is about integration, not re-creation.

**Phase 3 — Tender Leads**
- Backend dependency: a `GET /api/tenders` (list, filter, paginate) route needs to exist before this phase can go further than a static/mock data pass.
- Build `tendersApi.js`, `useLeadFilters.js`, `LeadTable/`, `LeadFilterBar/`, and `LeadDashboard.tsx` itself, modeled directly on `SourceRegistry.jsx`'s proven table/filter/pagination pattern.

**Phase 4 — Lead Details, AI Analysis**
- `LeadDetails.tsx` against `GET /api/tenders/:id` (backend dependency, doesn't exist yet).
- `AIExecutiveAnalysis.tsx` against the already-working `POST /api/lead-analysis` and `/api/lead-analysis/ai` — this phase has the least backend dependency risk of the three new-screen phases.

**Phase 5 — Human Review**
- Backend dependency: a write path for `lead_profiles.review_status` (approve/reject) doesn't exist yet — today the column only has a `'Pending'` default with no mutation route.
- Frontend: `ReviewQueue/`, infinite-scroll list (§8), invalidate-on-review mutation pattern.

**Phase 6 — Pipeline**
- Backend dependency: a stage/status concept for grouping leads into a board — not yet modeled in any table read so far; confirm against Backend API Design before building `PipelineBoard/`'s column set.

**Phase 7 — Analytics**
- Chart library selection (none installed today — see §8).
- Backend dependency: an aggregation endpoint; until then, build `AnalyticsCharts/` against `companies`/`sources`/`activity_logs` data already available via existing endpoints, clearly marked as provisional.

**Phase 8 — Settings, Notifications**
- Profile + change-password sections: both backend routes already exist (`PUT /api/users/profile`, `PUT /api/users/change-password`) — this is close to a pure frontend build.
- User/role administration (Admin-only, §5): blocked on a backend route that doesn't exist yet — sequence this sub-section last within the phase.
- Notifications: the navbar bell button exists today with zero handler and zero data model (confirmed dead UI) — treat as new, not "wire up the existing button," since there is nothing underneath it to wire to yet.

**Phase 9 — Testing, Optimization, Deployment**
- Wire `verify.js`-style integration checks (currently a manually-run script) into an actual `npm test`/CI step — no automated suite is wired in today for either frontend or backend.
- Revisit virtual-table need (§8) against real Tender Leads data volume once Phase 3 has shipped.
- Externalize `BACKEND_URL`/CORS origins via env vars (both are still hardcoded constants today) as part of any real deployment step — no `.env`/`.env.example` exists in the repository yet.