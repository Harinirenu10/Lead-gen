import { all, closePool } from './src/config/database.js';

const sourceUrls = await all('SELECT * FROM source_urls WHERE source_id = 10');
console.log('source_urls for source_id=10:', JSON.stringify(sourceUrls, null, 2));

const jobs = await all(
  `SELECT sj.* FROM scraping_jobs sj
   JOIN source_urls su ON su.id = sj.source_url_id
   WHERE su.source_id = 10`
);
console.log('scraping_jobs for MCA:', JSON.stringify(jobs, null, 2));

const docCount = await all(
  `SELECT COUNT(*) AS count FROM scraped_documents sd
   JOIN scraping_jobs sj ON sj.id = sd.scraping_job_id
   JOIN source_urls su ON su.id = sj.source_url_id
   WHERE su.source_id = 10`
);
console.log('scraped_documents count for MCA:', JSON.stringify(docCount, null, 2));

await closePool();
