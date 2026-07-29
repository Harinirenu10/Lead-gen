import path from 'path';
import { fileURLToPath } from 'url';
import { run, all } from '../config/database.js';

const __filename = fileURLToPath(import.meta.url);

// Milestone 3: MCA bulk-data downloader/parser. Pulls a batch of company
// records from the data.gov.in resource registered as source id 10, writes
// one scraping_jobs row per source_url processed, and stores each company
// record individually in scraped_documents. PULL_LIMIT caps each run to a
// manageable sample instead of pulling all ~3.67M rows — full incremental
// offset tracking is a later milestone.

const SOURCE_ID = 10;
const RESOURCE_ID = '4dbe5667-7b6b-41d7-82af-211562424d9a';
const PULL_LIMIT = 50;

function buildApiUrl(apiKey, limit) {
  const params = new URLSearchParams({ 'api-key': apiKey, format: 'json', limit: String(limit), offset: '0' });
  return `https://api.data.gov.in/resource/${RESOURCE_ID}?${params.toString()}`;
}

async function fetchMcaRecords(apiKey, limit) {
  const res = await fetch(buildApiUrl(apiKey, limit));
  if (!res.ok) {
    throw new Error(`MCA API request failed with HTTP ${res.status}`);
  }
  const body = await res.json();
  if (body.status !== 'ok') {
    throw new Error(`MCA API returned an error payload: ${JSON.stringify(body).slice(0, 300)}`);
  }
  return body.records || [];
}

// Field names are verbatim from the live API (confirmed against source id
// 10's registered details), not the resource page's display labels —
// e.g. "CompanyIndian/Foreign Company" needs bracket access, not dot access.
function buildCleanedText(record) {
  return [
    `${record.CompanyName} (${record.CIN})`,
    `Status: ${record.CompanyStatus || 'Unknown'}`,
    `Class: ${record.CompanyClass || 'N/A'} | Category: ${record.CompanyCategory || 'N/A'} / ${record.CompanySubCategory || 'N/A'}`,
    `Registered: ${record.CompanyRegistrationdate_date || 'N/A'} | ROC: ${record.CompanyROCcode || 'N/A'} (${record.CompanyStateCode || 'N/A'})`,
    `Authorized Capital: ${record.AuthorizedCapital || 'N/A'} | Paid-up Capital: ${record.PaidupCapital || 'N/A'}`,
    `Indian/Foreign: ${record['CompanyIndian/Foreign Company'] || 'N/A'} | Listing: ${record.Listingstatus || 'N/A'}`,
    `Industry: ${record.CompanyIndustrialClassification || 'N/A'} (NIC: ${record.nic_code || 'N/A'})`,
    `Address: ${record.Registered_Office_Address || 'N/A'}`,
  ].join('\n');
}

async function processSourceUrl(sourceUrl, apiKey) {
  const jobResult = await run(
    `INSERT INTO scraping_jobs (source_url_id, status, started_at) VALUES (?, 'Running', CURRENT_TIMESTAMP)`,
    [sourceUrl.id]
  );
  const jobId = jobResult.lastID;
  console.log(`[MCA Ingest] Job ${jobId} started for source_url ${sourceUrl.id} (${sourceUrl.url})`);

  try {
    const records = await fetchMcaRecords(apiKey, PULL_LIMIT);
    console.log(`[MCA Ingest] Job ${jobId}: pulled ${records.length} records.`);

    let stored = 0;
    let failed = 0;

    for (const [index, record] of records.entries()) {
      try {
        await run(
          `INSERT INTO scraped_documents (scraping_job_id, raw_html, cleaned_text, metadata_json) VALUES (?, ?, ?, ?)`,
          [jobId, JSON.stringify(record), buildCleanedText(record), JSON.stringify(record)]
        );
        stored++;
      } catch (recordError) {
        failed++;
        console.error(`[MCA Ingest] Job ${jobId}: failed to store record #${index} (CIN=${record?.CIN ?? 'unknown'}):`, recordError.message);
      }
    }

    await run(
      `UPDATE scraping_jobs SET status = 'Completed', completed_at = CURRENT_TIMESTAMP, records_found = ? WHERE id = ?`,
      [records.length, jobId]
    );
    await run(
      `UPDATE source_urls SET last_scraped_at = CURRENT_TIMESTAMP, verification_status = 'Verified' WHERE id = ?`,
      [sourceUrl.id]
    );

    console.log(`[MCA Ingest] Job ${jobId} completed: ${stored} stored, ${failed} failed to store, out of ${records.length} pulled.`);
  } catch (error) {
    await run(
      `UPDATE scraping_jobs SET status = 'Failed', completed_at = CURRENT_TIMESTAMP, error_message = ? WHERE id = ?`,
      [error.message, jobId]
    );
    console.error(`[MCA Ingest] Job ${jobId} failed:`, error.message);
  }
}

/** Processes every source_urls row for the MCA source (id 10) that hasn't been scraped yet (last_scraped_at IS NULL). */
export async function runMcaIngest() {
  const apiKey = process.env.DATA_GOV_IN_API_KEY;
  if (!apiKey) {
    throw new Error('DATA_GOV_IN_API_KEY missing from .env');
  }

  const pendingUrls = await all(
    `SELECT * FROM source_urls WHERE source_id = ? AND last_scraped_at IS NULL`,
    [SOURCE_ID]
  );

  if (pendingUrls.length === 0) {
    console.log(`[MCA Ingest] No pending source_urls for source id ${SOURCE_ID}.`);
    return;
  }

  console.log(`[MCA Ingest] Found ${pendingUrls.length} pending source_url(s) for source id ${SOURCE_ID}.`);

  for (const sourceUrl of pendingUrls) {
    await processSourceUrl(sourceUrl, apiKey);
  }
}

const isMainModule = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMainModule) {
  runMcaIngest()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error('[MCA Ingest] Fatal error:', error);
      process.exit(1);
    });
}
