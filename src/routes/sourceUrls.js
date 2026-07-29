import { Router } from 'express';
import * as sourceUrlController from '../controllers/sourceUrlController.js';
import { authenticateToken, authorizeRoles } from '../middleware/auth.js';

const router = Router();

router.use(authenticateToken, authorizeRoles('Admin', 'Relationship Manager'));

router.get('/', sourceUrlController.list);
router.get('/:id', sourceUrlController.getById);
router.post('/', sourceUrlController.create);
router.put('/:id', sourceUrlController.update);
router.delete('/:id', sourceUrlController.remove);

export default router;
