import { Router } from 'express';
import {
  getMyGreenCredits,
  getCitizenGreenCredits,
  recordCreditDecision,
  reverseCreditDecision
} from '../controllers/greenCreditController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';

const router = Router();

// Citizen: Get own Green Credits, Badge Level, Progress, and Transaction Ledger
router.get('/my', authenticate, getMyGreenCredits);
router.get('/my-balance', authenticate, getMyGreenCredits);

// Admin: Get specific citizen's Green Credits & ledger
router.get('/citizen/:id', authenticate, authorize('admin'), getCitizenGreenCredits);

// Admin: Process credit verification decision (APPROVED, REJECTED, FRAUD)
router.post('/decision', authenticate, authorize('admin'), recordCreditDecision);

// Admin: Reverse an incorrectly approved reward (-20)
router.post('/reversal', authenticate, authorize('admin'), reverseCreditDecision);

export default router;
