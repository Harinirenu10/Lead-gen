import { run, all, closePool } from './src/config/database.js';

const rows = await all(`SELECT id, url FROM source_urls WHERE source_id = 13 ORDER BY id`);
const testRow = rows.find((r) => r.url.includes('/auction-categories/'));
if (!testRow) throw new Error('auction category source_url not found');

for (const row of rows) {
  if (row.id === testRow.id) continue;
  await run(`UPDATE source_urls SET last_scraped_at = CURRENT_TIMESTAMP, verification_status = 'Verified' WHERE id = ?`, [row.id]);
}
console.log(`Prepped: only source_url ${testRow.id} (${testRow.url}) left pending; other ${rows.length - 1} marked temporarily scraped.`);
await closePool();
