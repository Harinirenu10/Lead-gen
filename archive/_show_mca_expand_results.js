import { all, closePool } from './src/config/database.js';

const jobs = await all("SELECT id, source_url_id, status, records_found, started_at, completed_at FROM scraping_jobs WHERE id >= 4 ORDER BY id");
console.log('=== scraping_jobs (M3b runs) ===');
console.log(JSON.stringify(jobs, null, 2));

const urls = await all("SELECT id, url, verification_status, last_scraped_at FROM source_urls WHERE id >= 28 ORDER BY id");
console.log('\n=== source_urls (new state rows) ===');
console.log(JSON.stringify(urls, null, 2));

const perStateCounts = await all(`
  SELECT sj.id AS job_id, su.url, COUNT(sd.id) AS doc_count
  FROM scraping_jobs sj
  JOIN source_urls su ON su.id = sj.source_url_id
  LEFT JOIN scraped_documents sd ON sd.scraping_job_id = sj.id
  WHERE sj.id >= 4
  GROUP BY sj.id, su.url
  ORDER BY sj.id
`);
console.log('\n=== docs per state job ===');
console.log(JSON.stringify(perStateCounts, null, 2));

const totalDocs = await all('SELECT COUNT(*) AS total FROM scraped_documents');
console.log('\n=== total scraped_documents rows overall ===', totalDocs[0].total);

const sample = await all(`
  SELECT id, scraping_job_id, cleaned_text
  FROM scraped_documents
  WHERE scraping_job_id IN (4, 6)
  ORDER BY id
  LIMIT 2
`);
console.log('\n=== sample rows (Tamil Nadu job=4, Delhi job=6) ===');
console.log(JSON.stringify(sample, null, 2));

await closePool();
