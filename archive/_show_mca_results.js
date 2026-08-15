import { all, closePool } from './src/config/database.js';

const jobs = await all('SELECT * FROM scraping_jobs ORDER BY id DESC LIMIT 3');
console.log('=== scraping_jobs (latest 3) ===');
console.log(JSON.stringify(jobs, null, 2));

const docs = await all('SELECT id, scraping_job_id, LEFT(raw_html, 200) AS raw_html_preview, cleaned_text, metadata_json, created_at FROM scraped_documents ORDER BY id ASC LIMIT 3');
console.log('\n=== scraped_documents (first 3 of this run) ===');
console.log(JSON.stringify(docs, null, 2));

const count = await all('SELECT COUNT(*) as count FROM scraped_documents WHERE scraping_job_id = (SELECT MAX(id) FROM scraping_jobs)');
console.log('\n=== scraped_documents count for latest job ===', count[0].count);

const urlRow = await all('SELECT * FROM source_urls WHERE source_id = 10');
console.log('\n=== source_urls for source_id=10 (after run) ===');
console.log(JSON.stringify(urlRow, null, 2));

await closePool();
