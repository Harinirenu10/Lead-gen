import { Router } from 'express';
import * as activityLogController from '../controllers/activityLogController.js';
import { authenticateToken, authorizeRoles } from '../middleware/auth.js';

const router = Router();

router.use(authenticateToken, authorizeRoles('Admin', 'Relationship Manager'));

// Read-only — no create/update/delete routes are exposed for activity logs.
router.get('/', activityLogController.list);
router.get('/:id', activityLogController.getById);

export default router;
