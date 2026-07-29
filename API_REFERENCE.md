# API_REFERENCE.md — SBI LeadGen Intelligence Platform (Version 1)

Base URL: `http://localhost:<PORT>` (`PORT` env var, default `5000` — see port note in PROJECT_ANALYSIS.md). All application endpoints are namespaced under `/api/v1`. All bodies/responses are JSON except the generic Express 404 page (see §5).

Every endpoint below was **live-tested** against the running instance during this analysis (success paths and error paths); actual observed responses are quoted, not inferred from source alone.

---

## 1. `GET /`

| | |
|---|---|
| **Method** | GET |
| **Route** | `/` |
| **Purpose** | Health/status check for the backend service |
| **File** | [src/server.js](src/server.js) |
| **Auth required** | No (no auth exists in this app) |
| **Request** | No parameters, no body |

**Response — `200 OK`** (observed):
```json
{ "status": "online", "service": "SBI LeadGen Intelligence Platform API", "version": "1.0.0" }
```

---

## 2. `POST /api/v1/discovery/research`

| | |
|---|---|
| **Method** | POST |
| **Route** | `/api/v1/discovery/research` |
| **Purpose** | Create a new company "research placeholder": inserts a `companies` row, auto-infers and inserts one `predictive_needs` row, and auto-generates and inserts one `proposals` row (summary + email draft) |
| **File** | [src/routes/discovery.js](src/routes/discovery.js) |
| **Auth required** | No |

### Request
**Headers:** `Content-Type: application/json`
**Body:**
| Field | Type | Required | Default if omitted |
|---|---|---|---|
| `name` | string | No | `"Research Placeholder (<sector or data_source_url>)"` |
| `sector` | string | **One of `sector`/`data_source_url` required** | `"Unassigned"` |
| `data_source_url` | string | **One of `sector`/`data_source_url` required** | `""` |
| `tags` | string (comma-separated) | No | `"research,placeholder"` |
| `opportunity_score` | number | No | `50` |
| `risk_score` | number | No | `30` |

Example body:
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

### Responses (observed)

**`201 Created`** — success:
```json
{
  "message": "Research placeholder successfully initiated.",
  "company": {
    "id": 144,
    "name": "Verify Run Co",
    "sector": "SaaS",
    "focus_area": "Pending Analysis",
    "data_source_url": "https://verifyrun.example.com",
    "tags": "smoketest",
    "opportunity_score": 77,
    "risk_score": 20,
    "execution_status": "pending",
    "predictive_needs": [
      { "id": 146, "company_id": 144, "service_name": "Working Capital Loan", "trigger_signal": "Verify Run Co shows business growth signals in SaaS" }
    ],
    "proposals": [
      { "id": 144, "company_id": 144, "proposal_summary": "...", "email_draft": "...", "status": "pending_approval" }
    ]
  }
}
```
Note: `company.tags` in the `POST` response is a **raw comma-separated string**, unlike `GET /recommendations` which returns `tags` as an **array** — a response-shape inconsistency (see FEATURE_GAP_ANALYSIS.md).

**`400 Bad Request`** — neither `sector` nor `data_source_url` provided (observed):
```json
{ "error": "Bad Request", "message": "Either \"sector\" or \"data_source_url\" must be provided in the payload." }
```

**`500 Internal Server Error`** (not observed in testing, but reachable per code path) — any thrown/DB error is caught and forwarded to the global error handler, which responds:
```json
{ "error": "<Error name>", "message": "<error message>" }
```

### Business logic notes
- `inferPrimaryService(sector, tags)` and `buildTriggerSignal(...)` use regex/keyword matching against `sector`/`tags`/`data_source_url` text to pick one of 5 product categories (`Bank Guarantee`, `Trade Finance`, `Equipment Finance`, `Term Loan`, or the default `Working Capital Loan`).
- The proposal is generated synchronously via `emailGenerator.js`'s `generateProposalEmail()` — if `OPENAI_API_KEY` is set, this makes an outbound HTTP call to an LLM provider before responding, meaning **response latency for this endpoint is variable and dependent on an external network call** when LLM mode is active. In the tested environment (no API key configured), this resolves instantly to a fallback template.

---

## 3. `GET /api/v1/discovery/recommendations`

| | |
|---|---|
| **Method** | GET |
| **Route** | `/api/v1/discovery/recommendations` |
| **Purpose** | Primary data-feed endpoint: returns all companies, left-joined with sector risk metadata, plus each company's predictive needs and proposals. Also opportunistically **regenerates stale proposal drafts** as a side effect of a GET request |
| **File** | [src/routes/discovery.js](src/routes/discovery.js) |
| **Auth required** | No |

### Request — Query parameters (all optional)
| Param | Effect | Observed behavior |
|---|---|---|
| `sector` | Case-insensitive exact match on `companies.sector` | `?sector=SaaS` → tested, returned only SaaS companies |
| `opportunityScore` | Exact match on `opportunity_score` | Takes precedence over `minOpportunityScore` if both present |
| `minOpportunityScore` | `opportunity_score >= value` | `?minOpportunityScore=80` → tested, returned 84 of 144 companies, all with score ≥ 80 |

No `page`/`limit`/`offset` parameters exist — the endpoint always returns the **entire** matching result set.

### Response — `200 OK` (observed, abbreviated)
```json
[
  {
    "id": 1,
    "name": "LogiTech Solutions",
    "sector": "Logistics",
    "focus_area": "Warehouse Automation",
    "data_source_url": "https://logitechsolutions.com",
    "tags": ["automation", "logistics", "b2b"],
    "opportunity_score": 85,
    "risk_score": 60,
    "execution_status": "completed",
    "risk_state": { "level": "High", "reason": "Fuel price volatility and supply chain disruption vulnerabilities", "industry_growth": "12% YoY" },
    "predictive_needs": [{ "id": 1, "service_name": "Working Capital Loan", "trigger_signal": "..." }],
    "proposals": [{ "id": 1, "proposal_summary": "...", "email_draft": "...", "status": "pending_approval" }]
  }
]
```
An empty result set (no companies match the filters) returns `200 OK` with `[]` — never a `404`.

### Business logic notes
- `risk_state` falls back to `{ level: 'Low', reason: 'No significant sector risks identified.', industry_growth: 'Steady' }` when the company's `sector` string has no matching row in `sectors` (see DATABASE_ANALYSIS.md §2).
- **Side effect on GET**: for every proposal in the result set, `shouldRegenerateDraft(email_draft)` checks whether the draft is empty or contains the literal string `"We have initiated research on your company"`. If so, the draft/summary is regenerated (potentially calling the LLM) and an `UPDATE proposals ...` is executed **as part of handling this GET request**. This means a read-only-looking endpoint can perform writes and, when LLM mode is active, incur external API latency/cost on every call — a notable REST semantics violation (GET should be side-effect-free/idempotent from the caller's perspective).
- Uses `WHERE company_id IN (?,?,...)` with a dynamically built placeholder list (one `?` per company id) for the `predictive_needs` and `proposals` sub-queries — correctly parameterized (no SQL injection), but performs up to 3 full round-trip queries plus N potential `UPDATE`s per request rather than a single joined query.

---

## 4. `PUT /api/v1/proposals/:id/approve`

| | |
|---|---|
| **Method** | PUT |
| **Route** | `/api/v1/proposals/:id/approve` |
| **Purpose** | Marks a proposal as `approved` and triggers a **mocked** email-outreach hook (console log only — no real email is sent) |
| **File** | [src/routes/proposals.js](src/routes/proposals.js) |
| **Auth required** | No |

### Request
**Path parameter:** `:id` — must parse as an integer via `parseInt()`.
**Body:** none required.

### Responses (observed)

**`200 OK`** — success:
```json
{
  "message": "Proposal successfully approved and email state hook triggered.",
  "proposal": { "id": 144, "company_id": 144, "proposal_summary": "...", "email_draft": "...", "status": "approved" },
  "email_hook": {
    "status": "triggered",
    "triggered_at": "2026-07-16T12:56:38.615Z",
    "recipient": "Verify Run Co Representative",
    "success": true
  }
}
```

**`400 Bad Request`** — non-numeric `:id` (observed, e.g. `PUT /api/v1/proposals/abc/approve`):
```json
{ "error": "Bad Request", "message": "Invalid proposal ID. Must be an integer." }
```

**`404 Not Found`** — proposal id doesn't exist (observed, e.g. `PUT /api/v1/proposals/999999/approve`):
```json
{ "error": "Not Found", "message": "Proposal with ID 999999 not found." }
```

### Business logic notes
- **No idempotency/state guard**: re-approving an already-`approved` proposal is not blocked by the backend — it will re-run the update (no-op change) and re-trigger the console "email hook" log again, incrementing nothing and erroring nothing. Only the *frontend* prevents this (the "Approve" button is disabled once `status === 'approved'`) — calling the API directly bypasses that guard entirely.
- The "email hook" is **entirely simulated**: `console.log(...)` statements only; no SMTP, no email provider SDK, no outbound network call of any kind.

---

## 5. Unmapped routes — 404 behavior

**`GET /api/v1/unknown`** (or any unregistered path) (observed):
```
HTTP 404
<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>Error</title></head>
<body><pre>Cannot GET /api/v1/unknown</pre></body>
</html>
```
This is **Express's built-in default 404 handler**, not a custom one — the app registers no catch-all route and no JSON 404 middleware. This means unmatched API paths return an **HTML** error page instead of the JSON error shape (`{ error, message }`) used by every other error response in this API — an inconsistency a frontend client must specifically guard against (e.g., if `fetch(...).json()` is called on this response it will throw a JSON-parse error, not receive a clean `{ message }`).

---

## 6. Summary Table

| Method | Route | Purpose | Success Status | Error Statuses |
|---|---|---|---|---|
| GET | `/` | Health check | 200 | — |
| POST | `/api/v1/discovery/research` | Create company + need + proposal | 201 | 400 (missing sector/url), 500 (unhandled) |
| GET | `/api/v1/discovery/recommendations` | List companies (filterable), joined + auto-refreshed proposals | 200 | 500 (unhandled) |
| PUT | `/api/v1/proposals/:id/approve` | Approve proposal + mock email hook | 200 | 400 (non-numeric id), 404 (not found), 500 (unhandled) |
| * | any unmapped path | — | — | 404 (Express default HTML page, not JSON) |

Total application-defined endpoints: **3** (plus the root health check). No `DELETE`, `PATCH`, or bulk-operation endpoints exist anywhere in the API.
