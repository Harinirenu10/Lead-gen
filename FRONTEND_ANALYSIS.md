# FRONTEND_ANALYSIS.md — SBI LeadGen Intelligence Platform (Version 1)

React 19 + Vite 8 + Tailwind CSS 4 single-page application. All 6 routes were live-verified to load (`HTTP 200`) during this analysis. This document catalogs every page, component, state mechanism, and API integration, and explicitly flags dummy and broken UI.

---

## 1. Pages

All page components live in `frontend/src/pages/` and are lazily loaded (`React.lazy`) by `RouterApp.jsx`, each wrapped in `<Suspense fallback={<CardSkeleton />}>`.

| Page | File | Route | Summary |
|---|---|---|---|
| Dashboard | `Dashboard.jsx` | `/` | KPI cards, recent companies, recent activity, credit signals for the selected company, recent proposals |
| URL Research | `UrlResearch.jsx` | `/url-research` | Single-URL research form + result preview |
| Sector Research | `SectorResearch.jsx` | `/sector-research` | Sector picker, sector summary stats, market signals, generated leads, per-sector analyze grid |
| Companies | `Companies.jsx` | `/companies` | Full company list with search/filter/sort + `ProposalPanel` for the selected company |
| Data Sources | `DataSources.jsx` | `/data-sources` | Static grid of "connected" external intelligence sources |
| Research History | `ResearchHistory.jsx` | `/research-history` | Time-ranged timeline of in-session research actions |

**No `/settings` page exists**, despite being referenced as a nav label and route-title mapping (`Navbar.jsx`'s `labels['/settings']`) — see §7.

---

## 2. Components

### 2.1 Actively used, top-level (`frontend/src/components/`)
| Component | Used by |
|---|---|
| `Navbar.jsx` | `DashboardLayout.jsx` |
| `Sidebar.jsx` | `DashboardLayout.jsx` |
| `SearchBar.jsx` | `Companies.jsx` |
| `EmptyState.jsx` | `Dashboard`, `UrlResearch`, `Companies`, `ResearchHistory`, `ProposalPanel` |
| `SourceCard.jsx` | `DataSources.jsx` |
| `TimelineCard.jsx` | `ResearchHistory.jsx` |

### 2.2 Actively used, feature-specific (`frontend/src/components/dashboard/`)
| Component | Used by |
|---|---|
| `CompanyCard.jsx` | `Dashboard.jsx` (inline variant) and `Companies.jsx` (full card) |
| `KpiCard.jsx` | `Dashboard.jsx` |
| `ProposalPanel.jsx` | `Companies.jsx` |
| `SectorResearchGrid.jsx` | `SectorResearch.jsx` |
| `StatusStrip.jsx` | `DashboardLayout.jsx` |
| `UrlResearchForm.jsx` | `Navbar.jsx` |

### 2.3 Design-system primitives (`frontend/src/components/ui/`)
`Badge.jsx`, `Button.jsx`, `Card.jsx`, `ProgressBar.jsx`, `Skeleton.jsx` (exports `Skeleton` + `CardSkeleton`), `Toast.jsx` — all actively used throughout the app.

### 2.4 Orphaned / unused components (confirmed via project-wide import search — zero references found)
| File | Why it's dead code |
|---|---|
| `components/App.jsx` | Trivial re-export of `RouterApp`; `main.jsx` imports `RouterApp` directly instead |
| `components/AppShell.jsx` | Identical trivial re-export of `RouterApp`; also unused |
| `components/CompanyCard.jsx` | Superseded by `components/dashboard/CompanyCard.jsx`, which is what's actually imported everywhere |
| `components/MetricCard.jsx` | `export { default } from './dashboard/KpiCard'` — a pure re-export that nothing imports |
| `components/SkeletonLoader.jsx` | Separate skeleton implementation; the app actually uses `ui/Skeleton.jsx`'s `CardSkeleton` everywhere |
| `components/dashboard/DataSourcesPanel.jsx` | Duplicate of the data-sources grid logic now in `pages/DataSources.jsx` directly |
| `components/dashboard/LeadQueue.jsx` | Duplicate of company-list logic now inlined in `pages/Companies.jsx` |
| `components/dashboard/ResearchHistory.jsx` | Duplicate of the history-card logic now in `components/TimelineCard.jsx` |
| `components/dashboard/Sidebar.jsx` | Duplicate of `components/Sidebar.jsx` (the one actually rendered); also contains a corrupted/mojibake emoji character (`ðŸ¦`) in its bank-icon placeholder — evidence of an unresolved encoding bug in dead code |

These 9 files (plus the 4 unreferenced asset files noted in PROJECT_ANALYSIS.md §5) represent pure repository bloat with no runtime effect.

---

## 3. Layout

Single shell pattern — `DashboardLayout.jsx` (`frontend/src/layouts/`) is the **only** layout in the app, rendered by the single top-level `<Route element={<DashboardLayout />}>` in `RouterApp.jsx`, wrapping all 6 pages via `<Outlet>`.

Structure: fixed/animated `Sidebar` (desktop) + slide-in `Sidebar` (mobile drawer, `framer-motion`) → `Navbar` (page title, quick URL-research form, date, notification/profile buttons) → `StatusStrip` (conditional banner for live research/fetch status) → `<main>` scroll region rendering the active page → global `Toast` (approval success/error).

There is no per-page custom layout — every page renders inside the same fixed chrome.

---

## 4. Navigation

- Implemented with `react-router-dom` `BrowserRouter` + `NavLink` (active-state styling).
- 6 working nav items in `Sidebar.jsx`: Dashboard, URL Research, Sector Research, Companies, Data Sources, Research History.
- Unmatched paths (`*`) redirect to `/` via `<Navigate to="/" replace />` — verified live (`curl /nonexistent-route` → `200`, and React Router redirects client-side).
- **Dead navigation reference**: `Navbar.jsx`'s `labels` object includes `'/settings': 'Settings'`, and the unused `components/dashboard/Sidebar.jsx` also lists a `settings` menu item — but no `/settings` route exists in `RouterApp.jsx` and no `Settings.jsx` page file exists anywhere. If a user ever reached `/settings` (e.g., a stale bookmark or manually-typed URL), the catch-all route would silently redirect them to `/` rather than showing a settings page or a 404.
- Mobile navigation uses a full-screen backdrop + slide-in drawer (`AnimatePresence`-less but `motion.aside` animated `x` transform), closed via backdrop click or an explicit close button.

---

## 5. State Management

| Layer | Mechanism | Location |
|---|---|---|
| Server state (companies list) | `@tanstack/react-query` `useQuery`, key `['recommendations', sector, minScore]`, `staleTime: 20_000` | `DashboardLayout.jsx` |
| Server state (research submission) | `@tanstack/react-query` `useMutation` | `useResearchWorkflow.js` |
| Server state (proposal approval) | `@tanstack/react-query` `useMutation` | `DashboardLayout.jsx` |
| Global UI state (selected company) | React Context (`DashboardContext`) | `context/DashboardContext.jsx` + `hooks/useDashboardContext.js` |
| Cross-page shared state (filters, companies, metrics, mutations) | React Router `Outlet` context object | Built in `DashboardLayout.jsx`, read via `hooks/useDashboardData.js` |
| Local component state | `useState` | Search text, sort order, form inputs, per-page `useState` calls throughout |
| Debouncing | Custom `useDebounce` hook (250ms) | Applied to `sector`, `minScore` (dashboard-wide) and `search` (Companies page) |

No Redux, Zustand, MobX, Recoil, or Jotai is used or installed. No `localStorage`/`sessionStorage`/`IndexedDB` persistence exists anywhere — confirmed no `localStorage`/`sessionStorage` calls in the codebase — meaning **all client state (selected company, filters, research history) is lost on every page refresh**.

---

## 6. Services / API Integration

All backend communication is centralized in [frontend/src/services/api.js](frontend/src/services/api.js) — 4 exported functions, all using native `fetch`:

| Function | Backend call | Used by |
|---|---|---|
| `fetchRecommendations({ sector, minOpportunityScore, signal })` | `GET /api/v1/discovery/recommendations` | `DashboardLayout.jsx` (`useQuery`) |
| `createResearch(payload, signal)` | `POST /api/v1/discovery/research` | `useResearchWorkflow.js` (`useMutation`) |
| `approveProposal(proposalId)` | `PUT /api/v1/proposals/:id/approve` | `DashboardLayout.jsx` (`useMutation`) |
| `verifyWebsite(rawUrl, signal)` | **Direct client-side `fetch` to the target URL itself** (`HEAD` request), not to the backend | `useResearchWorkflow.js` (`analyzeUrl`) |

`parseJson()` is a shared helper that throws a normalized `Error` for any non-OK response, giving React Query's `onError` a consistent shape — **except** for the unmapped-route case (API_REFERENCE.md §5), where the backend returns HTML instead of JSON, which would cause `response.json()` to reject with a JSON-parse `SyntaxError` rather than the friendly `parseJson()` message (this specific failure mode was not observed in normal usage since the frontend never calls an unmapped route, but it is a latent inconsistency).

`verifyWebsite()` requires HTTPS (throws `'HTTPS required'` for `http://` URLs), uses `AbortSignal.timeout(8000)` combined with the caller's abort signal via `AbortSignal.any()`, and reports `redirected`/`finalUrl`/`latencyMs` — all computed entirely in the browser with no backend involvement.

All research/enrichment "intelligence" — industry inference, opportunity scoring, credit product recommendations — that *appears* AI-driven in `UrlResearch.jsx` and `SectorResearch.jsx` is actually computed **entirely client-side** by `frontend/src/utils/research.js` and `frontend/src/utils/creditEngine.js` using hardcoded keyword/regex rules and lookup tables (see FEATURE_GAP_ANALYSIS.md for the "🎭 Dummy" classification).

---

## 7. Dummy UI

UI elements that render and look interactive but perform no real backend/business action, or only simulate one:

| Element | File | Behavior |
|---|---|---|
| Notification bell button | `Navbar.jsx` (`aria-label="Notifications"`) | No `onClick` handler at all — purely decorative, shows a static unread-dot |
| Profile button | `Navbar.jsx` (`aria-label="Profile"`) | No `onClick` handler at all — static "SBI RM" label, no menu/dropdown, no actual user profile data exists anywhere in the app |
| Data Sources page | `pages/DataSources.jsx` + `constants/dashboard.js` `DATA_SOURCES` | Entirely static/hardcoded connection status, "last updated" labels (`"2h ago"`, `"Today"`, `"Live"`) — never change, never reflect a real connection check |
| "Systems Online" indicator | `Sidebar.jsx` (bottom of sidebar) | A hardcoded green dot + "APIs connected" text; not wired to any real health check of the backend |
| Sector Research market signals | `SectorResearch.jsx` (`summary.signals`) | Labels like "Recent Funding," "Government Schemes," "Recent Tenders" are populated from a static rotating array (`buildSectorResearch()` in `utils/research.js`), not real external data |
| URL/Sector "AI research" results | `UrlResearch.jsx`, `SectorResearch.jsx` | Industry, opportunity score, and product recommendations are deterministic keyword-matching against the URL/sector string (see `utils/research.js`), not a real AI/ML inference or external lookup, despite the UI language ("AI-powered banking insights") implying otherwise |
| Email approval "hook" | `ProposalPanel.jsx` → backend `PUT /approve` | The Toast confirms an "email hook triggered," but the backend only performs a `console.log` — no email is actually sent to anyone |

---

## 8. Broken UI

UI elements that render but **do not function as their label/icon implies** — clicking them produces no effect at all (missing handler), as opposed to the "dummy" category above where something *does* happen, just simulated:

| Element | File | Issue |
|---|---|---|
| **"Research Again" button** | `pages/Companies.jsx` line 91 | `<Button type="button" variant="secondary">Research Again</Button>` — no `onClick` prop at all. Clicking it does nothing. |
| **"Edit" button** (proposal) | `components/dashboard/ProposalPanel.jsx` | No `onClick` handler. The adjacent email-draft `<textarea>` uses `defaultValue` (uncontrolled) with no `onChange` state hook and no save action anywhere — a user can type into the box, but **nothing they type is ever persisted or submitted**; it's a purely cosmetic editable-looking field. |
| **"PDF" (download) button** | `components/dashboard/ProposalPanel.jsx` | No `onClick` handler. No PDF-generation library (`jspdf`, `pdfmake`, etc.) is a dependency anywhere in `frontend/package.json`. The button cannot possibly produce a PDF in the current codebase. |
| **`/settings` navigation** | `Navbar.jsx` labels map, unused `dashboard/Sidebar.jsx` | Referenced as a nav destination but the route doesn't exist — see §4. Not reachable through any visible UI element in the actually-rendered `Sidebar.jsx`, but a latent inconsistency if a future nav item is added pointing at it. |

Verified by reading every `<Button>`/`<button>` usage across the whole `frontend/src` tree (10+ files) and cross-checking each against a defined `onClick`/`onSubmit` handler — the four above are the only interactive-looking controls found with no wired behavior. All other buttons (Research/Analyze forms, Approve, filters, sidebar nav, toast close, sort/search/select inputs) are fully wired to either local state or a React Query mutation.

---

## 9. Summary

The frontend is a clean, modern React 19 + Tailwind SPA with no structural framework problems (routing, layout, and data-fetching patterns are all conventional and consistent). Its issues are entirely at the content/completion level: ~30% of the component files in the tree are unused duplicates left over from earlier iterations, several "AI-powered" surfaces are actually static rule tables or dead ends (Edit/PDF/Research Again buttons, notification/profile buttons, Data Sources connection status), and no client state survives a page refresh because nothing is persisted to storage. None of this prevents the app from running or its wired features (research submission, filtering, proposal approval) from working correctly end-to-end, as verified live during this analysis.
