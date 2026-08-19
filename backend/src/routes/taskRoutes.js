import { Router } from 'express';
import { getMyTasks } from '../controllers/driverController.js';
import { updateComplaintStatus } from '../controllers/complaintController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';
import { upload } from '../middleware/uploadMiddleware.js';

const router = Router();

router.get('/my', authenticate, authorize('sanitation_worker', 'driver'), getMyTasks);
router.get('/', authenticate, authorize('sanitation_worker', 'driver'), getMyTasks);
router.put('/:id/status', authenticate, authorize('sanitation_worker', 'driver', 'admin'), upload.single('proof'), updateComplaintStatus);
router.patch('/:id/status', authenticate, authorize('sanitation_worker', 'driver', 'admin'), upload.single('proof'), updateComplaintStatus);

export default router;
