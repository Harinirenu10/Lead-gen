import { all, closePool } from './src/config/database.js';

const job = await all(`SELECT * FROM scraping_jobs WHERE id = 2`);
console.log('scraping_jobs:', JSON.stringify(job, null, 2));

const docs = await all(
  `SELECT id, scraping_job_id, LEFT(raw_html, 150) AS raw_html_preview, cleaned_text, metadata_json
   FROM scraped_documents WHERE scraping_job_id = 2 LIMIT 3`
);
console.log('sample scraped_documents:', JSON.stringify(docs, null, 2));

const sourceUrl = await all(`SELECT * FROM source_urls WHERE id = 25`);
console.log('source_url row:', JSON.stringify(sourceUrl, null, 2));

const totalCount = await all(`SELECT COUNT(*) AS count FROM scraped_documents WHERE scraping_job_id = 2`);
console.log('total docs for job 2:', totalCount[0].count);

await closePool();
