import { all, get, closePool } from './src/config/database.js';

const source = await get('SELECT id, source_name, base_url FROM sources WHERE id = 10');
console.log('sources id=10:', JSON.stringify(source, null, 2));

const job = await get('SELECT * FROM scraping_jobs WHERE id = 1');
console.log('scraping_jobs row:', JSON.stringify(job, null, 2));

const docs = await all('SELECT id, scraping_job_id, LEFT(raw_html, 120) AS raw_html_preview, LEFT(cleaned_text, 200) AS cleaned_text_preview, metadata_json, created_at FROM scraped_documents WHERE scraping_job_id = 1 LIMIT 3');
console.log('sample scraped_documents rows:', JSON.stringify(docs, null, 2));

await closePool();
