// Verification pull only — confirms NewsAPI.org returns real, relevant
// "expansion signal" results for real companies. No ingestion/writing
// logic here; same pattern as the MCA verification pull (test the source
// before building the pipeline).
//
// NOTE: The Phase 3 `companies` table is currently empty (0 rows) — it's
// only populated via the app/API, not seeded. `legacy_companies` has demo
// data but the names (LogiTech Solutions, SaaSify Inc, FinPay Global) are
// fictional, so NewsAPI can't return real news for them. Per user
// decision, this pull instead uses 2-3 well-known real Indian companies
// as stand-ins to prove out the query mechanics and relevance.

import dotenv from 'dotenv';
dotenv.config();

const NEWS_API_KEY = process.env.NEWS_API_KEY;
const EXPANSION_QUERY_CLAUSE = '(expansion OR "new office" OR "new plant" OR acquires OR "raises funding")';

const TEST_COMPANIES = ['Tata Motors', 'Infosys', 'Reliance Industries'];

function buildUrl(companyName) {
  const q = `"${companyName}" AND ${EXPANSION_QUERY_CLAUSE}`;
  const params = new URLSearchParams({
    q,
    language: 'en',
    sortBy: 'publishedAt',
    apiKey: NEWS_API_KEY,
  });
  return `https://newsapi.org/v2/everything?${params.toString()}`;
}

async function runVerification() {
  if (!NEWS_API_KEY) {
    throw new Error('NEWS_API_KEY missing from .env');
  }

  console.log('--- NEWSAPI EXPANSION SIGNAL VERIFICATION PULL ---');
  console.log('(companies table is empty — using real stand-in companies, see note in file header)\n');

  for (const companyName of TEST_COMPANIES) {
    const url = buildUrl(companyName);
    console.log(`\n------------------------------------------------------------`);
    console.log(`Company: ${companyName}`);
    console.log(`Request: ${url.replace(NEWS_API_KEY, '***')}`);

    const res = await fetch(url);
    const rateLimitHeaders = {
      'x-ratelimit-requests-limit': res.headers.get('x-ratelimit-requests-limit'),
      'x-ratelimit-requests-remaining': res.headers.get('x-ratelimit-requests-remaining'),
    };
    const body = await res.json();

    console.log(`HTTP status: ${res.status}`);
    console.log(`Rate limit headers:`, rateLimitHeaders);

    if (body.status !== 'ok') {
      console.log(`API error response:`, body);
      continue;
    }

    console.log(`totalResults: ${body.totalResults}`);
    console.log(`Articles returned this page: ${body.articles.length}`);

    body.articles.slice(0, 5).forEach((article, i) => {
      console.log(`\n  [${i + 1}] ${article.title}`);
      console.log(`      source: ${article.source?.name}`);
      console.log(`      publishedAt: ${article.publishedAt}`);
      console.log(`      url: ${article.url}`);
      console.log(`      description: ${(article.description || '').slice(0, 160)}`);
    });
  }

  console.log('\n--- VERIFICATION PULL COMPLETE ---');
}

runVerification().catch((error) => {
  console.error('\nVerification pull failed:', error.message);
  process.exitCode = 1;
});
