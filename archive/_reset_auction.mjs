import { run, closePool } from './src/config/database.js';
await run(`UPDATE source_urls SET last_scraped_at = NULL, verification_status = 'Pending' WHERE id = 25`);
console.log('Reset source_url 25 to pending.');
await closePool();
