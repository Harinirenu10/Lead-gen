import { all, get, closePool } from './src/config/database.js';

const job = await get(`SELECT * FROM scraping_jobs WHERE id = 9`);
console.log('Final job row:', JSON.stringify(job, null, 2));

const totalDocs = await get(`SELECT COUNT(*) AS count FROM scraped_documents WHERE scraping_job_id = 9`);
console.log('Total scraped_documents for job 9:', totalDocs.count);

const distinctTitles = await get(
  `SELECT COUNT(DISTINCT metadata_json->>'$.title') AS count FROM scraped_documents WHERE scraping_job_id = 9`
);
console.log('Distinct titles among them:', distinctTitles.count);

const distinctTenderIds = await get(
  `SELECT COUNT(DISTINCT metadata_json->>'$.tenderId') AS count FROM scraped_documents WHERE scraping_job_id = 9`
);
console.log('Distinct tenderId among them:', distinctTenderIds.count);

const dupeTitles = await all(
  `SELECT metadata_json->>'$.title' AS title, COUNT(*) AS c
   FROM scraped_documents WHERE scraping_job_id = 9
   GROUP BY title HAVING c > 1 ORDER BY c DESC LIMIT 5`
);
console.log('Titles appearing more than once:', JSON.stringify(dupeTitles, null, 2));

const samples = await all(
  `SELECT id, cleaned_text, metadata_json FROM scraped_documents WHERE scraping_job_id = 9 ORDER BY id LIMIT 3`
);
console.log('Sample records (first 3):', JSON.stringify(samples, null, 2));

const samplesLater = await all(
  `SELECT id, metadata_json->>'$.title' AS title, metadata_json->>'$.contractDate' AS contractDate
   FROM scraped_documents WHERE scraping_job_id = 9 ORDER BY id DESC LIMIT 5`
);
console.log('Last 5 inserted (titles + dates):', JSON.stringify(samplesLater, null, 2));

await closePool();
