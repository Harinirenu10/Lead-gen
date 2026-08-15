import { all, closePool } from './src/config/database.js';

const rows = await all(
  `SELECT id, raw_html, cleaned_text, metadata_json
   FROM scraped_documents
   WHERE scraping_job_id = 9
     AND (metadata_json->>'$.title' LIKE '%Rare Earth Permanent Magnet%'
          OR metadata_json->>'$.title' LIKE '%NH 135C%')`
);

for (const row of rows) {
  console.log('=== id', row.id, '===');
  console.log('metadata_json:', JSON.stringify(row.metadata_json, null, 2));
  console.log('cleaned_text:', row.cleaned_text);
  console.log('raw_html length:', row.raw_html.length);
  console.log('--- raw_html (first 400 chars, the listing row) ---');
  console.log(row.raw_html.slice(0, 400));
  // find the detail-page marker and print a chunk around where Location/Category/Amount would be
  const marker = row.raw_html.indexOf('<!-- detail page -->');
  console.log('--- detail page HTML starts at index', marker, '---');
  const detailHtml = row.raw_html.slice(marker);
  console.log('detail html length:', detailHtml.length);
  console.log(detailHtml.slice(0, 3000));
  console.log('\n\n');
}

await closePool();
