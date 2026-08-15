import { run, get, closePool } from './src/config/database.js';
await run(`UPDATE sources SET enabled = FALSE WHERE id = 13`);
const row = await get('SELECT id, source_name, enabled FROM sources WHERE id = 13');
console.log('TenderBook source now:', JSON.stringify(row));
await closePool();
