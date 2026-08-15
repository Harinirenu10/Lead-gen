import { all, closePool } from './src/config/database.js';
const sources = await all('SELECT id, source_name FROM sources ORDER BY id');
console.log('sources:', JSON.stringify(sources, null, 2));
const urls = await all('SELECT id, source_id, url, url_type, verification_status FROM source_urls ORDER BY id');
console.log('source_urls:', JSON.stringify(urls, null, 2));
await closePool();
