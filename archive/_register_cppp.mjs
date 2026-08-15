import { run, get, closePool } from './src/config/database.js';

const DESCRIPTION = [
  'Government eProcurement portal (eprocure.gov.in, National Informatics Centre) — captcha-free tender listing + detail-page scrape. No ToS conflict: public government data, no login required, robots.txt has no disallow rules for this app.',
  'PIVOTED FROM THE ORIGINAL PLAN: this was originally scoped as "CPPP Tenders by Classification" (page=FrontEndTendersByClassification), but that page — and every other browsable listing except one (Active Tenders, Tenders by Organisation, Tenders by Location, and even the custom "Closing by Date" date-range search) — requires solving a CAPTCHA before returning results. Automated CAPTCHA-solving was intentionally not built (circumventing an anti-bot control, not just a ToS clause). The only captcha-free browsable listing is the "Tenders by Closing Date" page\'s three FIXED tabs (Closing Today / within 7 days / within 14 days); this job uses the broadest one (within 14 days).',
  'Two-step scrape: (1) the listing tab gives title, reference no., tender ID, bid submission closing date, and tender opening (bid opening) date; (2) each row\'s $DirectLink detail page (also captcha-free) is opened to get work description, location, Tender Category (Works/Goods/Services — used as the "category" field, since the classification page itself is unreachable), and Tender Value in Rs (may legitimately be "NA" if undisclosed).',
  'CONSEQUENCE OF THE PIVOT: captcha-free coverage is capped at 14 days forward from today, not the originally-requested 30-day ("last 1 month") window — CPPP closing/opening dates are forward-looking (still-open tenders), unlike TenderBook\'s backward-looking contract-award dates. The 30-day filter is still implemented in code for correctness, but is a no-op today given the 14-day ceiling; revisit if a captcha-free wider-range path is ever found.',
  'The "15-minute refresh cadence" mentioned in the milestone brief could not be independently verified — searched the homepage and the listing page for an explicit refresh notice and found none. Documenting as unverified/user-provided context, not confirmed fact.',
  'Distinct from the existing "CPPP Homepage Ticker" source (id 11), which scrapes a different page (the eprocure.gov.in/eprocure/app homepage latest-tenders ticker) via different logic.',
].join(' ');

const existing = await get('SELECT id FROM sources WHERE source_name = ?', ['CPPP Tenders by Closing Date']);
let sourceId;
if (existing) {
  sourceId = existing.id;
  console.log(`Source already exists (id=${sourceId}) — skipping sources insert.`);
} else {
  const result = await run(
    `INSERT INTO sources (source_name, base_url, category, country, crawl_frequency, enabled, health_status, priority, description, last_run)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ['CPPP Tenders by Closing Date', 'https://eprocure.gov.in/eprocure/app?page=FrontEndListTendersbyDate', 'Tender', 'India', 'Daily', true, 'Healthy', 4, DESCRIPTION, null]
  );
  sourceId = result.lastID;
  console.log(`Inserted source "CPPP Tenders by Closing Date" as id=${sourceId}.`);
}

const url = 'https://eprocure.gov.in/eprocure/app?page=FrontEndListTendersbyDate&service=page';
const alreadyUrl = await get('SELECT id FROM source_urls WHERE url = ?', [url]);
if (alreadyUrl) {
  console.log(`source_urls row already exists (id=${alreadyUrl.id}) — skipping.`);
} else {
  const result = await run(
    `INSERT INTO source_urls (source_id, url, url_type, verification_status) VALUES (?, ?, ?, ?)`,
    [sourceId, url, 'HTML Listing (Closing within 14 days tab)', 'Pending']
  );
  console.log(`Inserted source_urls row id=${result.lastID} for source_id=${sourceId}.`);
}

await closePool();
