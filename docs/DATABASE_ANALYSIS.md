# DATABASE_ANALYSIS.md — SBI LeadGen Intelligence Platform (Version 1)

Database engine: **SQLite 3**, single file [platform.db](platform.db), accessed via the `sqlite` + `sqlite3` npm packages. Schema and seeding logic live entirely in [src/database.js](src/database.js). There is no migration framework (no Knex/Prisma/Sequelize/db-migrate) — schema is created idempotently with `CREATE TABLE IF NOT EXISTS` on every server boot.

Live inspection of the actual `platform.db` file (via direct SQLite query, read-only) confirms the schema below matches `database.js` exactly, and the file currently contains **144 rows in `companies`** (grown from the 3 seed rows through prior research activity in this environment).

---

## 1. Tables

### 1.1 `sectors`
```sql
CREATE TABLE IF NOT EXISTS sectors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE NOT NULL,
  industry_growth TEXT,
  risk_level TEXT,
  risk_reason TEXT
);
```
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT | |
| `name` | TEXT | UNIQUE, NOT NULL | e.g. `"SaaS"`, `"Fintech"`, `"Logistics"`, `"Agriculture"` |
| `industry_growth` | TEXT | nullable | Free text, e.g. `"18% YoY"` — **not a numeric type**, cannot be sorted/aggregated in SQL |
| `risk_level` | TEXT | nullable | Free text, e.g. `"Low"`/`"Medium"`/`"High"` — **not an enum/CHECK constraint**, any string is accepted |
| `risk_reason` | TEXT | nullable | Free text explanation |

### 1.2 `companies`
```sql
CREATE TABLE IF NOT EXISTS companies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  sector TEXT,
  focus_area TEXT,
  data_source_url TEXT,
  tags TEXT,
  opportunity_score INTEGER,
  risk_score INTEGER,
  execution_status TEXT CHECK(execution_status IN ('pending', 'completed')) NOT NULL
);
```
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT | |
| `name` | TEXT | NOT NULL | |
| `sector` | TEXT | nullable, **no FK** | Free text; only *conventionally* matches `sectors.name` |
| `focus_area` | TEXT | nullable | e.g. `"Warehouse Automation"`, or the literal placeholder `"Pending Analysis"` |
| `data_source_url` | TEXT | nullable | Present only for URL-researched companies |
| `tags` | TEXT | nullable | **Comma-separated string**, not a normalized tags table — parsed client-side via `.split(',')` |
| `opportunity_score` | INTEGER | nullable | Intended range 0–100; **no `CHECK` constraint enforces this range** — any integer is accepted |
| `risk_score` | INTEGER | nullable | Same — intended 0–100, **not enforced** |
| `execution_status` | TEXT | NOT NULL, `CHECK IN ('pending','completed')` | The only enforced enum in the schema |

### 1.3 `predictive_needs`
```sql
CREATE TABLE IF NOT EXISTS predictive_needs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER,
  service_name TEXT,
  trigger_signal TEXT,
  FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
);
```
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT | |
| `company_id` | INTEGER | FK → `companies.id`, `ON DELETE CASCADE`, **nullable** (no `NOT NULL`) | A row with `company_id = NULL` is technically permitted by the schema even though the application never creates one |
| `service_name` | TEXT | nullable | e.g. `"Working Capital Loan"`, `"Trade Finance"` — free text, not a foreign key to any lookup/enum table |
| `trigger_signal` | TEXT | nullable | Free-text narrative signal |

### 1.4 `proposals`
```sql
CREATE TABLE IF NOT EXISTS proposals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  company_id INTEGER,
  proposal_summary TEXT,
  email_draft TEXT,
  status TEXT DEFAULT 'pending_approval',
  FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
);
```
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT | |
| `company_id` | INTEGER | FK → `companies.id`, `ON DELETE CASCADE`, nullable | |
| `proposal_summary` | TEXT | nullable | Short one-paragraph summary |
| `email_draft` | TEXT | nullable | Full outreach email body |
| `status` | TEXT | DEFAULT `'pending_approval'`, **no `CHECK` constraint** | Application code only ever sets `'pending_approval'` or `'approved'`, but the schema does not prevent any other string being written |

### 1.5 Internal SQLite table
`sqlite_sequence` — auto-managed by SQLite itself to track `AUTOINCREMENT` counters; not application-defined.

---

## 2. Relationships

```
sectors                     companies                    predictive_needs
┌──────────────┐            ┌──────────────────┐         ┌────────────────────┐
│ id (PK)      │   (soft,   │ id (PK)           │◄───────┤ company_id (FK)     │
│ name (UNIQUE)│◄···joined··│ sector (free text)│  1:N    │ service_name        │
│ industry_...  │  by name, │ ...               │         │ trigger_signal      │
│ risk_level    │  no FK)   │ execution_status  │         └────────────────────┘
│ risk_reason   │            └────────┬──────────┘         ON DELETE CASCADE
└──────────────┘                     │ 1:N
                                       ▼
                              ┌────────────────────┐
                              │ proposals           │
                              │ company_id (FK)      │
                              │ proposal_summary     │
                              │ email_draft          │
                              │ status               │
                              └────────────────────┘
                              ON DELETE CASCADE
```

- **`companies` → `predictive_needs`**: real, enforced 1-to-many foreign key, cascading delete. In practice the app currently creates **exactly one** `predictive_needs` row per company at creation time (both in `POST /research` and in `ingest_pipeline.js`, the latter can create 1–2 depending on scenario) — the schema supports many but the app never queries/creates more than that per company today.
- **`companies` → `proposals`**: real, enforced 1-to-many foreign key, cascading delete. In practice the app currently creates **exactly one** proposal per company at creation time; the UI (`ProposalPanel.jsx`) is written generically to map over `company.proposals` (plural), implying multi-proposal support was intended but is not exercised by any code path that creates a second proposal for an existing company.
- **`companies` ↔ `sectors`**: **not a real foreign key.** `GET /api/v1/discovery/recommendations` joins them with `LEFT JOIN sectors s ON c.sector = s.name` (case-insensitive on the filter, case-sensitive on the join itself). Consequences:
  - A company can have a `sector` value that doesn't exist in `sectors` at all (e.g., any company created via `POST /research` with a custom `sector` string that was never seeded) — its `risk_state` in API responses silently falls back to defaults (`level: 'Low'`, `reason: 'No significant sector risks identified.'`, `industry_growth: 'Steady'`) rather than erroring.
  - Renaming a sector in `sectors.name` silently orphans every company whose `sector` string no longer matches.
- **Foreign key enforcement**: `PRAGMA foreign_keys = ON;` is executed once in `initializeDatabase()`, so cascading deletes *do* work for `predictive_needs`/`proposals` — but nothing in the current codebase ever deletes a company (no `DELETE` route exists — see §5, "Missing Entities/Operations"), so this cascade behavior is currently unexercised by the application itself.

---

## 3. Seed Data

Seeded automatically by `initializeDatabase()` **only if `sectors` is empty** (a one-time bootstrap check, not a re-seed-on-every-boot):

**3 sectors:**
| name | industry_growth | risk_level | risk_reason |
|---|---|---|---|
| SaaS | 18% YoY | Low | High recurring revenue stability and digital adoption |
| Fintech | 22% YoY | Medium | Increasing regulatory scrutiny and cybersecurity concerns |
| Logistics | 12% YoY | High | Fuel price volatility and supply chain disruption vulnerabilities |

**3 companies:**
| name | sector | focus_area | opportunity_score | risk_score | execution_status |
|---|---|---|---|---|---|
| LogiTech Solutions | Logistics | Warehouse Automation | 85 | 60 | completed |
| SaaSify Inc | SaaS | Enterprise CRM | 92 | 25 | completed |
| FinPay Global | Fintech | Cross-border Payments | 78 | 45 | pending |

**3 predictive_needs** (1 per seed company) and **3 proposals** (1 per seed company, `status = 'pending_approval'`) — see `src/database.js` for exact text content (proposal summaries/email drafts are hand-written, static strings, not generated via `emailGenerator.js` at seed time).

`ingest_pipeline.js` additionally seeds/upserts an **Agriculture** sector row (`14% YoY` growth, `Medium` risk) and 3 more companies (Narmada Organic Growers Cooperative, Sahyadri Cold Storage Farms, Vedic Bio-Fertilizers Ltd) when run manually — this is a separate, optional script, not run automatically by the server.

---

## 4. Dummy Data

- **All seed data above is fabricated demo content** — fictional company names (LogiTech Solutions, SaaSify Inc, etc.), fictional URLs (`https://saasify.io`, etc.), and hand-written email copy. None of it represents real companies or real SBI products/terms.
- **`ingest_pipeline.js`'s "scraped" Agriculture data is hardcoded in the script itself** (`simulatedAgricultureData` array) — despite console output that reads like a live pipeline (`"Parsing target link: https://www.data.gov.in/sector?page=1"`, `"Discovered N records..."`), **no actual HTTP request or scraping occurs**; the 3 records and their `source_link` URLs are static literals in the file.
- **Opportunity/risk scores for URL and sector research are formulaic, not analytical**: e.g., in `ingest_pipeline.js`, `opportunityScore = baselineScore + (signal.length % 15) + (focus_area.includes('Cold') ? 10 : 5)` — a score derived from the *string length* of a hardcoded sentence, not any real business signal.
- **`DATA_SOURCES`** (frontend constant, 10 entries: MCA, GeM, RBI, Google News, LinkedIn, Crunchbase, Startup India, NSE/BSE, IBEF, CPPP) — entirely static metadata (name, status, "last updated" labels like `"2h ago"`) with no backing table in the database and no live connection of any kind.

---

## 5. Missing Entities / Operations

The following are things a lead-gen/CRM-style schema would typically need but that **do not exist in this codebase**:

| Missing | Notes |
|---|---|
| `users` / `roles` table | No authentication or multi-user concept at all (confirmed absence — see FEATURE_GAP_ANALYSIS.md) |
| `DELETE` endpoints/queries for any table | No route exists to delete a company, proposal, or predictive need. The `ON DELETE CASCADE` FKs are defined but never triggered by application code |
| `UPDATE` endpoint for `companies` | A company's score/tags/focus_area can only be set at creation time; no edit route exists |
| `PUT`/`PATCH` for `predictive_needs` | No way to modify or add additional predictive needs after company creation |
| Audit/history table (e.g., `research_log`, `activity_log`) | "Research History" shown in the UI is **entirely client-side, in-memory React state** (`useResearchWorkflow.js`), capped at 8 entries, and is lost on every page refresh — nothing is persisted to `platform.db` |
| `email_log` / `sent_emails` table | Proposal "approval" only logs to the server console (`console.log` in `src/routes/proposals.js`); no record of the "sent" email is persisted anywhere |
| Sector ↔ Company real foreign key | See §2 — currently a soft/string join only |
| Indexes | No `CREATE INDEX` statements anywhere — `companies.sector`, `predictive_needs.company_id`, and `proposals.company_id` are all queried/filtered without a supporting index (fine at current scale of ~144 rows, would degrade at production scale) |
| Timestamps (`created_at`/`updated_at`) | **No table has any date/time column.** There is no way to know when a company, need, or proposal was created or last modified from the database alone |
| Numeric range constraints | `opportunity_score`/`risk_score` have no `CHECK (value BETWEEN 0 AND 100)` constraint despite the entire application assuming a 0–100 range |
| `status` enum constraint on `proposals` | No `CHECK` constraint restricts `status` to `'pending_approval'`/`'approved'` |

---

## 6. Summary

The schema is intentionally minimal and adequate for a single-tenant demo: 4 tables, 2 real foreign keys, no auth-related tables, no timestamps, and several unenforced "soft" conventions (score ranges, status enums, sector matching) that the application layer relies on but the database does not guarantee. It has no migration tooling, so any schema change requires either editing `initializeDatabase()`'s `CREATE TABLE IF NOT EXISTS` statements (which will **not** retroactively alter an already-created `platform.db`) or manually deleting the database file (as `verify.js` does) to force a clean re-create.
