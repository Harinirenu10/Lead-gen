# API_REFERENCE_PHASE3.md — Core Data Foundation APIs

Documents the CRUD and read-only endpoints added in this phase: **Companies**, **Sources**, **Source URLs** (full CRUD), and **Research History** / **Activity Logs** (read-only). Every request/response shown was captured from a live run against MySQL, not hand-written.

Base URL: `http://localhost:<PORT>` (default `5000`). All 5 route groups require `Authorization: Bearer <token>` (role `Admin` or `Relationship Manager` — see [AUTH_API_REFERENCE.md](AUTH_API_REFERENCE.md) for how to obtain a token) — there is no unauthenticated access to any endpoint in this phase.

---

## 1. Companies — `/api/companies`

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/companies` | List companies. Optional filters: `?status=Active\|Inactive`, `?sector=<name>` |
| GET | `/api/companies/:id` | Get one company |
| POST | `/api/companies` | Create a company |
| PUT | `/api/companies/:id` | Update a company (full replace of editable fields) |
| DELETE | `/api/companies/:id` | Delete a company |

**Editable fields:** `company_name`, `website`, `sector`, `headquarters`, `company_type`, `company_size`, `description`, `status`.

### `POST /api/companies` — success (live, `201`)
Request:
```json
{ "company_name": "Acme Robotics", "website": "https://acmerobotics.example.com", "sector": "Manufacturing", "headquarters": "Pune, India", "company_type": "Private", "company_size": "51-200", "description": "Industrial robotics manufacturer." }
```
Response:
```json
{ "message": "Company created successfully.", "company": { "id": 1, "company_name": "Acme Robotics", "website": "https://acmerobotics.example.com", "sector": "Manufacturing", "headquarters": "Pune, India", "company_type": "Private", "company_size": "51-200", "description": "Industrial robotics manufacturer.", "status": "Active", "created_at": "2026-07-16T17:42:43.000Z", "updated_at": "2026-07-16T17:42:43.000Z" } }
```

### Validation (all live-tested)
| Case | Status | Response |
|---|---|---|
| Missing `company_name` | 400 | `{"error":"Bad Request","message":"Missing required field(s): company_name."}` |
| Duplicate `company_name` (case-insensitive) | 409 | `{"error":"Conflict","message":"A company named \"Acme Robotics\" already exists."}` |
| Invalid `website` format | 400 | `{"error":"Bad Request","message":"\"website\" must be a valid http(s) URL."}` |
| Invalid `status` value | 400 | `{"error":"Bad Request","message":"\"status\" must be either \"Active\" or \"Inactive\"."}` |
| `GET`/`PUT`/`DELETE` unknown `:id` | 404 | `{"error":"Not Found","message":"Company with ID 999 not found."}` |

`DELETE` returns `200` with the deleted row: `{"message":"Company deleted successfully.","company":{...}}`. Deleting a company does **not** cascade-delete its `source_urls` or `research_history` rows — those are detached (`company_id` set to `NULL`) instead, preserving the historical trail.

---

## 2. Sources — `/api/sources`

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/sources` | List sources. Optional filters: `?enabled=true\|false`, `?category=<name>` |
| GET | `/api/sources/:id` | Get one source |
| POST | `/api/sources` | Create a source |
| PUT | `/api/sources/:id` | Update a source |
| DELETE | `/api/sources/:id` | Delete a source (cascades its `source_urls`) |

**Editable fields:** `source_name`, `base_url`, `category`, `country`, `crawl_frequency`, `enabled`, `health_status`.

### `POST /api/sources` — success (live, `201`)
Request: `{ "source_name": "GeM Portal", "base_url": "https://gem.gov.in", "category": "Tenders", "country": "India", "crawl_frequency": "daily" }`
Response: `{ "message": "Source created successfully.", "source": { "id": 1, "source_name": "GeM Portal", "base_url": "https://gem.gov.in", "category": "Tenders", "country": "India", "crawl_frequency": "daily", "enabled": 1, "health_status": "Unknown", "last_run": null, "created_at": "...", "updated_at": "..." } }`

### Validation (all live-tested)
| Case | Status | Response |
|---|---|---|
| Missing `source_name` + `base_url` | 400 | `{"error":"Bad Request","message":"Missing required field(s): source_name, base_url."}` |
| Duplicate `source_name` | 409 | `{"error":"Conflict","message":"A source named \"GeM Portal\" already exists."}` |
| Duplicate `base_url` (different name) | 409 | `{"error":"Conflict","message":"A source with base URL \"https://gem.gov.in\" already exists."}` |
| Invalid `base_url` (non-http scheme) | 400 | `{"error":"Bad Request","message":"\"base_url\" must be a valid http(s) URL."}` |

---

## 3. Source URLs — `/api/source-urls`

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/source-urls` | List. Optional filters: `?source_id=`, `?company_id=`, `?verification_status=` |
| GET | `/api/source-urls/:id` | Get one |
| POST | `/api/source-urls` | Create |
| PUT | `/api/source-urls/:id` | Update |
| DELETE | `/api/source-urls/:id` | Delete |

**Editable fields:** `source_id`, `company_id` (nullable), `url`, `url_type`, `verification_status`.

### `POST /api/source-urls` — success (live, `201`)
Request: `{ "source_id": 1, "company_id": 1, "url": "https://gem.gov.in/tenders/acme-robotics", "url_type": "tender_page" }`
Response: `{ "message": "Source URL created successfully.", "source_url": { "id": 1, "source_id": 1, "company_id": 1, "url": "https://gem.gov.in/tenders/acme-robotics", "url_type": "tender_page", "verification_status": "Pending", "discovered_at": "...", "last_scraped_at": null, "created_at": "..." } }`

`company_id` is optional — omitting it live-tested successfully and returns `"company_id": null`.

### Validation (all live-tested)
| Case | Status | Response |
|---|---|---|
| `source_id` doesn't reference an existing source | 400 | `{"error":"Bad Request","message":"\"source_id\" 9999 does not reference an existing source."}` |
| `company_id` doesn't reference an existing company | 400 | `{"error":"Bad Request","message":"\"company_id\" 9999 does not reference an existing company."}` |
| Duplicate `url` | 409 | `{"error":"Conflict","message":"The URL \"https://gem.gov.in/tenders/acme-robotics\" has already been registered."}` |
| Invalid `url` format | 400 | `{"error":"Bad Request","message":"\"url\" must be a valid http(s) URL."}` |

---

## 4. Research History — `/api/research-history` (READ ONLY)

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/research-history` | List. Optional filters: `?company_id=`, `?source_url_id=`, `?status=` |
| GET | `/api/research-history/:id` | Get one |

No `POST`/`PUT`/`DELETE` route exists — live-tested `POST /api/research-history` returns Express's default `404 Cannot POST /api/research-history` (no route registered for that method, by design). Currently always returns `{"research_history":[]}` — nothing in this phase writes to this table; it exists as the audit-trail target for the research pipeline a later phase will implement.

---

## 5. Activity Logs — `/api/activity-logs` (READ ONLY)

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/activity-logs` | List. Optional filters: `?module=`, `?action=`, `?user_id=` |
| GET | `/api/activity-logs/:id` | Get one |

No `POST`/`PUT`/`DELETE` route exists — live-tested and confirmed `404` for both, same as Research History.

**Auto-populated** whenever a company or source is created/updated/deleted (never for source URLs — not specified in scope). Live-tested end-to-end: creating, updating, and deleting a company and a source produced exactly these entries, correctly attributed to the acting user from their JWT:

```json
{
  "activity_logs": [
    { "id": 6, "module": "sources", "action": "updated", "description": "Source \"GeM Portal\" (ID 1) was updated.", "user": { "id": 1, "first_name": "System", "last_name": "Administrator", "email": "admin@sbi.com" } },
    { "id": 5, "module": "sources", "action": "created", "description": "Source \"GeM Portal\" (ID 1) was created.", "...": "..." },
    { "id": 3, "module": "companies", "action": "updated", "description": "Company \"Acme Robotics Pvt Ltd\" (ID 1) was updated.", "...": "..." },
    { "id": 4, "module": "companies", "action": "deleted", "description": "Company \"Temp Delete Co\" (ID 2) was deleted.", "...": "..." },
    { "id": 2, "module": "companies", "action": "created", "description": "Company \"Temp Delete Co\" (ID 2) was created.", "...": "..." },
    { "id": 1, "module": "companies", "action": "created", "description": "Company \"Acme Robotics\" (ID 1) was created.", "...": "..." }
  ]
}
```
A second test as a `Relationship Manager` user confirmed correct per-user attribution — a source created by the RM logged `"user": {"email": "rm.test@sbi.com"}`, distinct from the Admin's entries.

Logging is best-effort: a failure to write the log entry is caught and only `console.error`-logged, never fails the underlying company/source request.

---

## 6. Regression — confirmed unaffected

| Check | Result |
|---|---|
| `GET /api/v1/discovery/recommendations` (legacy) | `200`, returns the same 3 demo companies (`LogiTech Solutions`, `SaaSify Inc`, `FinPay Global`) now served from `legacy_companies` |
| `PUT /api/v1/proposals/:id/approve` (legacy) | Unaffected — reads/writes `legacy_companies` via the renamed FK |
| `POST /api/auth/login`, `GET /api/auth/me` (Phase 2) | `200`, unchanged |
| `GET/PUT /api/users/profile`, `PUT /api/users/change-password` (Phase 2) | Unchanged |
| No token on any of the 5 new route groups | `401` on all 5, confirmed individually |
| Frontend (`localhost:3001`) | `200`, loads unaffected — no frontend code was touched this phase |
| Server boot / error logs | Clean — zero `500`s, zero uncaught exceptions across the full test session |

---

## 7. Error response shape

Consistent with every other endpoint in this API (see [AUTH_API_REFERENCE.md](AUTH_API_REFERENCE.md) §5):
```json
{ "error": "<Bad Request | Unauthorized | Forbidden | Not Found | Conflict>", "message": "<human-readable reason>" }
```

| Status | Used for |
|---|---|
| 400 | Missing/invalid field, invalid URL format, dangling foreign key reference |
| 401 | Missing/invalid/expired token |
| 403 | Authenticated but role not permitted |
| 404 | Referenced company/source/source URL/history/log entry not found, or an unregistered route/method (e.g. `POST` on a read-only resource) |
| 409 | Duplicate company name, source name, source base URL, or source URL |
| 500 | Unexpected server/database error |
