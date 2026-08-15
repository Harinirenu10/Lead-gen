import { run, all, closePool } from './src/config/database.js';

const rows = await all(`SELECT id, url FROM source_urls WHERE source_id = 13 AND id != 25`);
for (const row of rows) {
  await run(`UPDATE source_urls SET last_scraped_at = NULL, verification_status = 'Pending' WHERE id = ?`, [row.id]);
}
console.log(`Restored ${rows.length} category source_urls rows to genuinely pending (last_scraped_at=NULL). Category 25 (auction) kept as-is — it was actually scraped.`);
await closePool();
