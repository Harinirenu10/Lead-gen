import { all, closePool } from './src/config/database.js';

const pendingDocs = await all(
  `SELECT sd.id, sd.metadata_json
   FROM scraped_documents sd
   JOIN scraping_jobs sj ON sj.id = sd.scraping_job_id
   JOIN source_urls su ON su.id = sj.source_url_id
   LEFT JOIN lead_profiles lp ON lp.scraped_document_id = sd.id
   WHERE su.source_id = 10 AND sd.metadata_json IS NOT NULL AND lp.id IS NULL`
);
console.log('pending count:', pendingDocs.length);
console.log('sample row 0 metadata_json type:', typeof pendingDocs[0].metadata_json, JSON.stringify(pendingDocs[0]).slice(0, 200));

const tableCheck = await all(
  `SELECT COUNT(*) AS count FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'lead_profiles'`
);
console.log('lead_profiles table exists:', tableCheck[0].count === 1);

await closePool();
