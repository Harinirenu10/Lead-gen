import { Router } from 'express';
import { getDb } from '../config/database.js';

const router = Router();

// PUT /api/v1/proposals/:id/approve
// Toggles proposal status to 'approved' and triggers the final email state hook.
router.put('/:id/approve', async (req, res, next) => {
  try {
    const proposalId = parseInt(req.params.id);

    if (isNaN(proposalId)) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Invalid proposal ID. Must be an integer.'
      });
    }

    const db = await getDb();

    // 1. Check if the proposal exists
    const proposal = await db.get('SELECT * FROM proposals WHERE id = ?', [proposalId]);
    if (!proposal) {
      return res.status(404).json({
        error: 'Not Found',
        message: `Proposal with ID ${proposalId} not found.`
      });
    }

    // 2. Toggle status to 'approved'
    await db.run(
      'UPDATE proposals SET status = ? WHERE id = ?',
      ['approved', proposalId]
    );

    // Get the associated company for the email hook trigger details
    const company = await db.get('SELECT * FROM legacy_companies WHERE id = ?', [proposal.company_id]);

    // 3. Trigger the final email state hook (mocked hook execution log/trigger)
    console.log(`[EMAIL HOOK TRIGGERED] Dispatching approved email draft for proposal ID: ${proposalId} (Company: ${company ? company.name : 'Unknown'})`);
    console.log(`Draft Subject: Business Opportunity Proposal`);
    console.log(`Draft Content Preview:\n${proposal.email_draft}\n`);

    // Retrieve the updated proposal
    const updatedProposal = await db.get('SELECT * FROM proposals WHERE id = ?', [proposalId]);

    return res.json({
      message: 'Proposal successfully approved and email state hook triggered.',
      proposal: updatedProposal,
      email_hook: {
        status: 'triggered',
        triggered_at: new Date().toISOString(),
        recipient: company ? `${company.name} Representative` : 'Unknown Partner',
        success: true
      }
    });
  } catch (error) {
    next(error);
  }
});

export default router;
