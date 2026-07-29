# SBI LeadGen Intelligence Platform - Backend API

Modular Express.js backend powered by MySQL (`sbi_leadgen` database) to support discovery research, recommendations, and proposal workflows.

## Prerequisites
We have configured a portable Node.js instance inside `_node_temp` in case Node is not installed globally on your machine. You can use either your system's global node/npm or the portable instance.

A running MySQL Server (8.0.16+ recommended, for native `CHECK` constraint support) is also required. See "Database Setup" below.

---

## 1. Install Dependencies
If you have a global Node.js installation, run:
```bash
npm install
```

If you are using the portable node instance, run:
```powershell
$env:PATH = "c:\Users\Manimoli.Tamilselvan\Desktop\Lead gen agent\_node_temp\node-v22.11.0-win-x64;" + $env:PATH
npm install
```

---

## 2. Database Setup
1. Copy `.env.example` to `.env` and fill in your local MySQL credentials:
   ```bash
   cp .env.example .env
   ```
2. Create the database, tables, and seed dummy data in one step:
   ```bash
   npm run db:init
   ```
   This connects to MySQL using the values in `.env`, creates the `sbi_leadgen` database if it doesn't exist, applies `src/db/schema.sql`, and seeds the demo dataset if the tables are empty. It also runs automatically every time the server starts (`npm run dev` / `npm start`), so this step is optional but useful for a first-time check.

---

## 3. Run the Server
Starts the Express server on port `5000` with automatic reloading enabled:

**Global Node:**
```bash
npm run dev
```

**Portable Node:**
```powershell
$env:PATH = "c:\Users\Manimoli.Tamilselvan\Desktop\Lead gen agent\_node_temp\node-v22.11.0-win-x64;" + $env:PATH
npm run dev
```

---

## 4. Run Integration Tests
Runs the test suite inside `verify.js` which verifies database seeding, routing, joins, and endpoint triggers:

**Global Node:**
```bash
node verify.js
```

**Portable Node:**
```powershell
$env:PATH = "c:\Users\Manimoli.Tamilselvan\Desktop\Lead gen agent\_node_temp\node-v22.11.0-win-x64;" + $env:PATH
node verify.js
```

---

## 5. API Documentation

### CORS
CORS is configured to allow requests from the React frontend running on `http://localhost:3000`.

### 1. `POST /api/v1/discovery/research`
Initiates a new company record placeholder.
- **Headers:** `Content-Type: application/json`
- **Body:**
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

### 2. `GET /api/v1/discovery/recommendations`
Retrieves all companies joined with their sector's risk states, predictive needs, and proposals.
- **Filters:**
  - `sector` (e.g. `?sector=SaaS`)
  - `minOpportunityScore` (e.g. `?minOpportunityScore=80`)
  - `opportunityScore` (e.g. `?opportunityScore=85`)

### 3. `PUT /api/v1/proposals/:id/approve`
Approves a proposal and triggers the email outreach hook.
- **Path Param:** `:id` - The numeric proposal ID to approve.
