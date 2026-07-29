import { Router } from 'express';
import * as researchHistoryController from '../controllers/researchHistoryController.js';
import { authenticateToken, authorizeRoles } from '../middleware/auth.js';

const router = Router();

router.use(authenticateToken, authorizeRoles('Admin', 'Relationship Manager'));

// Read-only — no create/update/delete routes are exposed for research history.
router.get('/', researchHistoryController.list);
router.get('/:id', researchHistoryController.getById);

export default router;
