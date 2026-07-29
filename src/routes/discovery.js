import { Router } from 'express';
import { getDb } from '../config/database.js';
import {
  buildProposalSummary,
  generateProposalEmail,
  shouldRegenerateDraft
} from '../services/emailGenerator.js';

const router = Router();

// POST /api/v1/discovery/research
// Accepts a target payload (sector or manual URL) to initiate a record placeholder.
router.post('/research', async (req, res, next) => {
  try {
    const { name, sector, data_source_url, tags, opportunity_score, risk_score } = req.body;

    if (!sector && !data_source_url) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Either "sector" or "data_source_url" must be provided in the payload.'
      });
    }

    const db = await getDb();

    const companyName = name || `Research Placeholder (${sector || data_source_url})`;
    const companySector = sector || 'Unassigned';
    const sourceUrl = data_source_url || '';
    const companyTags = tags || 'research,placeholder';
    const oppScore = opportunity_score !== undefined ? parseInt(opportunity_score) : 50;
    const rskScore = risk_score !== undefined ? parseInt(risk_score) : 30;
    const executionStatus = 'pending';

    const companyResult = await db.run(
      `INSERT INTO legacy_companies (name, sector, focus_area, data_source_url, tags, opportunity_score, risk_score, execution_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [companyName, companySector, 'Pending Analysis', sourceUrl, companyTags, oppScore, rskScore, executionStatus]
    );
    const newCompanyId = companyResult.lastID;

    const defaultServiceName = inferPrimaryService(companySector, companyTags);
    const defaultTrigger = buildTriggerSignal(companyName, companySector, companyTags, sourceUrl);
    await db.run(
      `INSERT INTO predictive_needs (company_id, service_name, trigger_signal)
       VALUES (?, ?, ?)`,
      [newCompanyId, defaultServiceName, defaultTrigger]
    );

    const companyForDraft = {
      id: newCompanyId,
      name: companyName,
      sector: companySector,
      focus_area: 'Pending Analysis',
      data_source_url: sourceUrl,
      tags: companyTags,
      opportunity_score: oppScore,
      risk_score: rskScore,
      execution_status: executionStatus
    };
    const needForDraft = {
      service_name: defaultServiceName,
      trigger_signal: defaultTrigger
    };
    const defaultSummary = buildProposalSummary(companyForDraft, needForDraft);
    const defaultDraft = await generateProposalEmail(companyForDraft, needForDraft);
    await db.run(
      `INSERT INTO proposals (company_id, proposal_summary, email_draft, status)
       VALUES (?, ?, ?, ?)`,
      [newCompanyId, defaultSummary, defaultDraft, 'pending_approval']
    );

    const company = await db.get('SELECT * FROM legacy_companies WHERE id = ?', [newCompanyId]);
    const predictiveNeeds = await db.all('SELECT * FROM predictive_needs WHERE company_id = ?', [newCompanyId]);
    const proposals = await db.all('SELECT * FROM proposals WHERE company_id = ?', [newCompanyId]);

    return res.status(201).json({
      message: 'Research placeholder successfully initiated.',
      company: {
        ...company,
        predictive_needs: predictiveNeeds,
        proposals
      }
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/v1/discovery/recommendations
// Returns all companies filtered by sector or opportunity score, pulling joined predictive banking needs and risk states.
router.get('/recommendations', async (req, res, next) => {
  try {
    const { sector, minOpportunityScore, opportunityScore } = req.query;
    const db = await getDb();

    let sql = `
      SELECT
        c.id, c.name, c.sector, c.focus_area, c.data_source_url, c.tags, c.opportunity_score, c.risk_score, c.execution_status,
        s.industry_growth AS sector_industry_growth, s.risk_level AS sector_risk_level, s.risk_reason AS sector_risk_reason
      FROM legacy_companies c
      LEFT JOIN sectors s ON c.sector = s.name
      WHERE 1=1
    `;
    const params = [];

    if (sector) {
      sql += ' AND LOWER(c.sector) = LOWER(?)';
      params.push(sector);
    }

    if (opportunityScore) {
      sql += ' AND c.opportunity_score = ?';
      params.push(parseInt(opportunityScore));
    } else if (minOpportunityScore) {
      sql += ' AND c.opportunity_score >= ?';
      params.push(parseInt(minOpportunityScore));
    }

    const companies = await db.all(sql, params);

    if (companies.length === 0) {
      return res.json([]);
    }

    const companyIds = companies.map(c => c.id);
    const placeholders = companyIds.map(() => '?').join(',');

    const needs = await db.all(
      `SELECT id, company_id, service_name, trigger_signal
       FROM predictive_needs
       WHERE company_id IN (${placeholders})`,
      companyIds
    );

    const proposals = await db.all(
      `SELECT id, company_id, proposal_summary, email_draft, status
       FROM proposals
       WHERE company_id IN (${placeholders})`,
      companyIds
    );

    for (const proposal of proposals) {
      if (!shouldRegenerateDraft(proposal.email_draft)) continue;

      const company = companies.find(c => c.id === proposal.company_id);
      const primaryNeed = needs.find(n => n.company_id === proposal.company_id) || {};
      const refreshedDraft = await generateProposalEmail(company, primaryNeed);
      const refreshedSummary = buildProposalSummary(company, primaryNeed);

      proposal.email_draft = refreshedDraft;
      proposal.proposal_summary = refreshedSummary;

      await db.run(
        `UPDATE proposals
         SET proposal_summary = ?, email_draft = ?
         WHERE id = ?`,
        [refreshedSummary, refreshedDraft, proposal.id]
      );
    }

    const results = companies.map(company => {
      const tagsList = company.tags ? company.tags.split(',').map(t => t.trim()) : [];

      return {
        id: company.id,
        name: company.name,
        sector: company.sector,
        focus_area: company.focus_area,
        data_source_url: company.data_source_url,
        tags: tagsList,
        opportunity_score: company.opportunity_score,
        risk_score: company.risk_score,
        execution_status: company.execution_status,
        risk_state: {
          level: company.sector_risk_level || 'Low',
          reason: company.sector_risk_reason || 'No significant sector risks identified.',
          industry_growth: company.sector_industry_growth || 'Steady'
        },
        predictive_needs: needs.filter(n => n.company_id === company.id).map(n => ({
          id: n.id,
          service_name: n.service_name,
          trigger_signal: n.trigger_signal
        })),
        proposals: proposals.filter(p => p.company_id === company.id).map(p => ({
          id: p.id,
          proposal_summary: p.proposal_summary,
          email_draft: p.email_draft,
          status: p.status
        }))
      };
    });

    return res.json(results);
  } catch (error) {
    next(error);
  }
});

function inferPrimaryService(sector = '', tags = '') {
  const text = `${sector} ${tags}`.toLowerCase();
  if (/(tender|procurement|government|contract)/.test(text)) return 'Bank Guarantee';
  if (/(export|import|cross-border|fintech)/.test(text)) return 'Trade Finance';
  if (/(equipment|fleet|warehouse|healthcare|logistics)/.test(text)) return 'Equipment Finance';
  if (/(expansion|project|capex)/.test(text)) return 'Term Loan';
  return 'Working Capital Loan';
}

function buildTriggerSignal(companyName, sector, tags = '', sourceUrl = '') {
  const text = `${sector} ${tags} ${sourceUrl}`.toLowerCase();
  if (/(tender|procurement|government|gem|cppp)/.test(text)) {
    return `${companyName} shows a recent tender or procurement-linked growth signal`;
  }
  if (/(export|import|cross-border|global)/.test(text)) {
    return `${companyName} shows cross-border transaction and trade growth signals`;
  }
  if (/(equipment|fleet|warehouse|healthcare|logistics)/.test(text)) {
    return `${companyName} shows capacity expansion or asset investment signals`;
  }
  if (/(funding|investment|venture)/.test(text)) {
    return `${companyName} shows fresh funding and growth deployment signals`;
  }
  return `${companyName} shows business growth signals in ${sector || 'its sector'}`;
}

export default router;
