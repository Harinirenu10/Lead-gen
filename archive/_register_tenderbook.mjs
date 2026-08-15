import { run, get, all, closePool } from './src/config/database.js';

const CATEGORIES = [
  'apparel-and-personal-care',
  'machinery-and-tools',
  'chemical-oil-and-gas',
  'vehicles-and-accessories',
  'safety-and-security-equipment',
  'electrical',
  'distribution-and-conditioning',
  'power-generation-and-transmission',
  'electronic-products-and-appliances',
  'it-and-telecommunications',
  'construction',
  'services',
  'drugs-and-pharmaceutical',
  'foods-and-drinks',
  'mineral-textile-rubber-and-leather',
  'agricultural-product-and-services',
  'sports-and-recreational-equipment',
  'arts-crafts-and-gift-articles',
  'paper-and-printing-services',
  'furniture',
  'scientific-instrument',
  'auction',
  'laboratory-equipment-and-supplies',
  'miscellaneous-tenders-results', // irregular slug, confirmed live: includes "-results" before "-categories"
];

const DESCRIPTION = [
  'Third-party tender-results aggregator (tenderbook.in, operated by Mbook Technology Pvt Ltd), scraped via Playwright across the Tender Results section, one source_urls row per category (24 categories).',
  'Quirks: (1) Popup: an optional mobile-number sign-in popup may appear on first page load or after pagination; the scraper closes it defensively (generic dialog/overlay detection) if present, but it could not be reproduced during live testing across desktop and mobile viewports, so this handling is unverified against a real occurrence.',
  '(2) Pagination: cards are sorted "Contract Date - Descending" (confirmed live by sampling deep pages: date decreases monotonically), so the scraper stops paginating a category once a card\'s contract date falls outside the trailing 1-month window; a single category can span 500+ pages within that window, so a full run across all categories is a large number of requests.',
  '(3) ToS NOTE: tenderbook.in Terms of Service Section 17.3(iii) and Section 3.5 explicitly prohibit automated scraping/bulk extraction without the company\'s prior written consent. This source was registered and scraped with the requesting user\'s explicit, informed sign-off despite that restriction; re-evaluate before scaling or productionizing.',
].join(' ');

const existing = await get('SELECT id FROM sources WHERE source_name = ?', ['TenderBook']);
let sourceId;
if (existing) {
  sourceId = existing.id;
  console.log(`Source "TenderBook" already exists (id=${sourceId}) — skipping sources insert.`);
} else {
  const result = await run(
    `INSERT INTO sources (source_name, base_url, category, country, crawl_frequency, enabled, health_status, priority, description, last_run)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ['TenderBook', 'https://www.tenderbook.in', 'Tender', 'India', 'Daily', true, 'Healthy', 4, DESCRIPTION, null]
  );
  sourceId = result.lastID;
  console.log(`Inserted source "TenderBook" as id=${sourceId}.`);
}

let inserted = 0;
let skipped = 0;
for (const slug of CATEGORIES) {
  const url = `https://www.tenderbook.in/tender-results/all-tenders/${slug}-categories/active`;
  const already = await get('SELECT id FROM source_urls WHERE url = ?', [url]);
  if (already) {
    skipped++;
    continue;
  }
  await run(
    `INSERT INTO source_urls (source_id, url, url_type, verification_status) VALUES (?, ?, ?, ?)`,
    [sourceId, url, 'HTML Category Listing', 'Pending']
  );
  inserted++;
}
console.log(`source_urls: inserted ${inserted}, skipped ${skipped} (already present).`);

const rows = await all('SELECT id, source_id, url, verification_status FROM source_urls WHERE source_id = ? ORDER BY id', [sourceId]);
console.log(`Total source_urls rows for TenderBook (source_id=${sourceId}): ${rows.length}`);

await closePool();
