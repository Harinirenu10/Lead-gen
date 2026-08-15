# DATABASE_SCHEMA.md — Phase 3: Core Data Foundation

Documents the 7 new tables added in this phase, plus the `companies` naming resolution required to add them. Full DDL lives in [src/db/schema.sql](src/db/schema.sql), applied automatically (idempotently) on every server boot via [src/db/init.js](src/db/init.js).

---

## 1. The `companies` naming collision

The pre-existing schema already had a `companies` table (V1 demo data: `id, name, sector, focus_area, data_source_url, tags, opportunity_score, risk_score, execution_status`), used by the legacy `/api/v1/discovery` and `/api/v1/proposals` routes. This phase's spec requires a **new** `companies` table with a different shape (`company_name, website, headquarters, company_type, company_size, ...`).

**Resolution (per your instruction):** the old table was renamed to **`legacy_companies`**, freeing up `companies` for the new schema. This was done as a live `RENAME TABLE`, which MySQL/InnoDB handles by automatically repointing the foreign keys in `predictive_needs` and `proposals` to the new table name — no data was lost, and the legacy API's behavior is byte-for-byte unchanged (verified live — see API_REFERENCE_PHASE3.md §6).

For a fresh install (no existing `companies` table at all), `schema.sql` creates `legacy_companies` directly under its final name — the rename only fires on upgrade, via `migrateLegacyCompaniesTable()` in `src/db/init.js`, guarded by an `information_schema` check so it's safe to run on every boot.

---

## 2. New tables

### 2.1 `companies`
The production company registry this phase's foundation is for.

| Column | Type | Constraints |
|---|---|---|
| `id` | INT | PK, AUTO_INCREMENT |
| `company_name` | VARCHAR(255) | NOT NULL, **UNIQUE** |
| `website` | VARCHAR(500) | nullable, validated as an http(s) URL if provided |
| `sector` | VARCHAR(255) | nullable |
| `headquarters` | VARCHAR(255) | nullable |
| `company_type` | VARCHAR(100) | nullable |
| `company_size` | VARCHAR(50) | nullable |
| `description` | TEXT | nullable |
| `status` | VARCHAR(20) | NOT NULL, DEFAULT `'Active'`, `CHECK (status IN ('Active','Inactive'))` |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP |
| `updated_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP |

### 2.2 `sources`
| Column | Type | Constraints |
|---|---|---|
| `id` | INT | PK, AUTO_INCREMENT |
| `source_name` | VARCHAR(255) | NOT NULL, **UNIQUE** |
| `base_url` | VARCHAR(500) | NOT NULL, **UNIQUE**, validated as an http(s) URL |
| `category` | VARCHAR(100) | nullable |
| `country` | VARCHAR(100) | nullable |
| `crawl_frequency` | VARCHAR(50) | nullable (free text, e.g. `"daily"` — no enum enforced; scheduling isn't implemented yet) |
| `enabled` | BOOLEAN | NOT NULL, DEFAULT `TRUE` |
| `health_status` | VARCHAR(50) | DEFAULT `'Unknown'` (free text — no monitoring pipeline exists yet to define a fixed value set) |
| `last_run` | TIMESTAMP | nullable |
| `created_at` / `updated_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP [ON UPDATE ...] |

### 2.3 `source_urls`
| Column | Type | Constraints |
|---|---|---|
| `id` | INT | PK, AUTO_INCREMENT |
| `source_id` | INT | NOT NULL, FK → `sources(id)` **ON DELETE CASCADE** |
| `company_id` | INT | nullable, FK → `companies(id)` **ON DELETE SET NULL** |
| `url` | VARCHAR(500) | NOT NULL, **UNIQUE**, validated as an http(s) URL |
| `url_type` | VARCHAR(50) | nullable (free text label, e.g. `"tender_page"`) |
| `verification_status` | VARCHAR(50) | NOT NULL, DEFAULT `'Pending'` |
| `discovered_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP |
| `last_scraped_at` | TIMESTAMP | nullable |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP |

### 2.4 `scraping_jobs` *(schema only — no scraping logic implemented this phase)*
| Column | Type | Constraints |
|---|---|---|
| `id` | INT | PK, AUTO_INCREMENT |
| `source_url_id` | INT | NOT NULL, FK → `source_urls(id)` **ON DELETE CASCADE** |
| `status` | VARCHAR(30) | NOT NULL, DEFAULT `'Pending'` |
| `started_at` / `completed_at` | TIMESTAMP | nullable |
| `records_found` | INT | DEFAULT `0` |
| `error_message` | TEXT | nullable |

### 2.5 `scraped_documents` *(schema only)*
| Column | Type | Constraints |
|---|---|---|
| `id` | INT | PK, AUTO_INCREMENT |
| `scraping_job_id` | INT | NOT NULL, FK → `scraping_jobs(id)` **ON DELETE CASCADE** |
| `raw_html` | LONGTEXT | nullable |
| `cleaned_text` | LONGTEXT | nullable |
| `metadata_json` | JSON | nullable |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP |

### 2.6 `research_history` *(read-only via API — nothing writes to it yet)*
| Column | Type | Constraints |
|---|---|---|
| `id` | INT | PK, AUTO_INCREMENT |
| `company_id` | INT | nullable, FK → `companies(id)` **ON DELETE SET NULL** |
| `source_url_id` | INT | nullable, FK → `source_urls(id)` **ON DELETE SET NULL** |
| `action` | VARCHAR(100) | nullable |
| `status` | VARCHAR(50) | nullable |
| `remarks` | TEXT | nullable |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP |

### 2.7 `activity_logs` *(read-only via API — written internally by companies/sources CRUD)*
| Column | Type | Constraints |
|---|---|---|
| `id` | INT | PK, AUTO_INCREMENT |
| `user_id` | INT | nullable, FK → `users(id)` **ON DELETE SET NULL** — ties into the Phase 2 auth system |
| `module` | VARCHAR(100) | e.g. `"companies"`, `"sources"` |
| `action` | VARCHAR(100) | e.g. `"created"`, `"updated"`, `"deleted"` |
| `description` | TEXT | human-readable summary |
| `created_at` | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP |

---

## 3. Entity-relationship diagram

```
users (Phase 2) ──────────────────────────────< activity_logs
                                                  (ON DELETE SET NULL)

sources ──< source_urls >── companies ──< research_history
  │ CASCADE      │ SET NULL      │ SET NULL         │ SET NULL
  │              └────────────────────────────────< research_history
  │
  └──< source_urls ──< scraping_jobs ──< scraped_documents
         (via source_id)  CASCADE          CASCADE

legacy_companies ──< predictive_needs   (unchanged from Phase 1, FK auto-repointed by the rename)
legacy_companies ──< proposals          (unchanged from Phase 1, FK auto-repointed by the rename)

roles ──< users                          (unchanged from Phase 2)
```

**Delete-behavior rationale:**
- `sources → source_urls`: **CASCADE** — a source URL has no independent meaning without its source.
- `source_urls → scraping_jobs → scraped_documents`: **CASCADE** — a job/document is meaningless without the URL/job that produced it.
- `companies → source_urls`, `companies → research_history`, `source_urls → research_history`: **SET NULL** — these represent historical/audit trails that should survive even if the company or URL they once referenced is later deleted.
- `users → activity_logs`: **SET NULL** — an audit log entry should survive the deletion of the user who performed the action.

---

## 4. Verified live (MySQL 8.0.39)

- All 7 new tables + the `legacy_companies` rename confirmed via `SHOW CREATE TABLE` against the running `sbi_leadgen` database.
- All foreign keys confirmed present and correctly targeted (including `predictive_needs`/`proposals` automatically repointed to `legacy_companies` by `RENAME TABLE`, with zero manual intervention).
- `CHECK (status IN ('Active','Inactive'))` on `companies` confirmed enforced (native MySQL 8.0.16+ support, same pattern as `users.status` from Phase 2).
- `UNIQUE` constraints on `companies.company_name`, `sources.source_name`, `sources.base_url`, and `source_urls.url` confirmed enforced (both via application-level pre-checks returning friendly `409` responses, and as a database-level safety net against race conditions).
