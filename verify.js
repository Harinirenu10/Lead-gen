import { getDb } from './src/config/database.js';
import { initializeDatabase } from './src/db/init.js';
import express from 'express';
import cors from 'cors';
import discoveryRoutes from './src/routes/discovery.js';
import proposalsRoutes from './src/routes/proposals.js';

async function runTests() {
  console.log('--- STARTING BACKEND INTEGRATION VERIFICATION ---');

  // 1. Clear existing rows so the seed re-runs cleanly (FK-safe order)
  console.log('Clearing existing database rows for a clean verification...');
  const db = await getDb();
  await db.run('SET FOREIGN_KEY_CHECKS = 0');
  await db.run('TRUNCATE TABLE proposals');
  await db.run('TRUNCATE TABLE predictive_needs');
  await db.run('TRUNCATE TABLE companies');
  await db.run('TRUNCATE TABLE sectors');
  await db.run('SET FOREIGN_KEY_CHECKS = 1');

  // 2. Initialize Database & Verify schema and seed data
  console.log('Initializing database...');
  await initializeDatabase();

  console.log('Checking tables presence...');
  const tables = await db.all(
    'SELECT table_name AS name FROM information_schema.tables WHERE table_schema = DATABASE()'
  );
  console.log('Tables found:', tables.map(t => t.name));

  const requiredTables = ['sectors', 'companies', 'predictive_needs', 'proposals'];
  for (const table of requiredTables) {
    if (!tables.some(t => t.name === table)) {
      throw new Error(`Missing table: ${table}`);
    }
  }
  console.log('✓ All database tables successfully initialized.');

  // Verify seeds
  const companyCount = await db.get('SELECT COUNT(*) as count FROM companies');
  console.log(`Initial seeded companies: ${companyCount.count}`);
  if (companyCount.count !== 3) {
    throw new Error('Database seeding verify failed! Expected 3 companies.');
  }
  console.log('✓ Database seeding verified successfully.');

  // 3. Spin up local test Express server
  console.log('Booting test server...');
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use('/api/v1/discovery', discoveryRoutes);
  app.use('/api/v1/proposals', proposalsRoutes);

  const PORT = 5555;
  const server = app.listen(PORT, () => {
    console.log(`Test server listening on port ${PORT}`);
  });

  const baseUrl = `http://localhost:${PORT}`;

  try {
    // 4. Test GET /api/v1/discovery/recommendations (unfiltered)
    console.log('\nTesting GET /api/v1/discovery/recommendations (unfiltered)...');
    const recsRes = await fetch(`${baseUrl}/api/v1/discovery/recommendations`);
    const recs = await recsRes.json();
    console.log(`Status: ${recsRes.status}`);
    console.log(`Recommendations count: ${recs.length}`);
    if (recsRes.status !== 200 || !Array.isArray(recs)) {
      throw new Error('GET recommendations unfiltered failed');
    }
    // Verify structure
    const sample = recs[0];
    console.log('Sample Company Recommendation Record:', JSON.stringify(sample, null, 2));
    if (!sample.risk_state || !sample.predictive_needs || !sample.proposals) {
      throw new Error('GET recommendations is missing joined objects (risk_state, predictive_needs, proposals)');
    }
    console.log('✓ GET recommendations (unfiltered) structure verified.');

    // 5. Test GET /api/v1/discovery/recommendations (filtered by sector)
    console.log('\nTesting GET /api/v1/discovery/recommendations?sector=SaaS...');
    const saasRes = await fetch(`${baseUrl}/api/v1/discovery/recommendations?sector=SaaS`);
    const saasRecs = await saasRes.json();
    console.log(`Status: ${saasRes.status}`);
    console.log(`SaaS Recommendations count: ${saasRecs.length}`);
    if (saasRecs.some(r => r.sector !== 'SaaS')) {
      throw new Error('GET recommendations sector filter failed');
    }
    console.log('✓ GET recommendations sector filter verified.');

    // 6. Test GET /api/v1/discovery/recommendations (filtered by minOpportunityScore)
    console.log('\nTesting GET /api/v1/discovery/recommendations?minOpportunityScore=80...');
    const oppRes = await fetch(`${baseUrl}/api/v1/discovery/recommendations?minOpportunityScore=80`);
    const oppRecs = await oppRes.json();
    console.log(`Status: ${oppRes.status}`);
    console.log(`Count (Opp >= 80): ${oppRecs.length}`);
    if (oppRecs.some(r => r.opportunity_score < 80)) {
      throw new Error('GET recommendations minOpportunityScore filter failed');
    }
    console.log('✓ GET recommendations minOpportunityScore filter verified.');

    // 7. Test POST /api/v1/discovery/research
    console.log('\nTesting POST /api/v1/discovery/research (Create research placeholder)...');
    const newResearch = {
      name: 'BioTech Innovations',
      sector: 'Healthcare',
      data_source_url: 'https://biotechinn.com',
      tags: 'biotech,health,series-a',
      opportunity_score: 82,
      risk_score: 40
    };
    const researchRes = await fetch(`${baseUrl}/api/v1/discovery/research`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newResearch)
    });
    const researchResult = await researchRes.json();
    console.log(`Status: ${researchRes.status}`);
    console.log('Research insertion result:', JSON.stringify(researchResult, null, 2));
    if (researchRes.status !== 201 || !researchResult.company || researchResult.company.name !== 'BioTech Innovations') {
      throw new Error('POST discovery research failed');
    }
    const createdCompanyId = researchResult.company.id;
    console.log('✓ POST discovery research successfully verified.');

    // 8. Test PUT /api/v1/proposals/:id/approve
    console.log('\nTesting PUT /api/v1/proposals/:id/approve...');
    // We created proposals during seed. Let's approve proposal 1.
    const approveRes = await fetch(`${baseUrl}/api/v1/proposals/1/approve`, {
      method: 'PUT'
    });
    const approveResult = await approveRes.json();
    console.log(`Status: ${approveRes.status}`);
    console.log('Approve result:', JSON.stringify(approveResult, null, 2));
    if (approveRes.status !== 200 || approveResult.proposal.status !== 'approved' || approveResult.email_hook.status !== 'triggered') {
      throw new Error('PUT approve proposal failed');
    }
    console.log('✓ PUT approve proposal successfully verified.');

    console.log('\n--- ALL VERIFICATION TESTS PASSED SUCCESSFULLY! ---');
  } catch (error) {
    console.error('\n❌ Verification Failed:', error.message);
    process.exitCode = 1;
  } finally {
    // Close database connection
    await db.close();
    // Stop server
    server.close();
    console.log('Verification server stopped.');
  }
}

runTests();
