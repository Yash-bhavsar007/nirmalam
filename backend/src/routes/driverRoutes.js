import { Router } from 'express';
import {
  getAllDrivers,
  getDriverById,
  updateDriverStatus,
  updateDriverLocation,
  updateMyLocation,
  getDriverTasks,
  getMyTasks
} from '../controllers/driverController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';

const router = Router();

router.get('/', authenticate, getAllDrivers);
router.get('/my/tasks', authenticate, authorize('sanitation_worker', 'driver'), getMyTasks);
router.put('/my/location', authenticate, authorize('sanitation_worker', 'driver'), updateMyLocation);
router.patch('/my/location', authenticate, authorize('sanitation_worker', 'driver'), updateMyLocation);
router.put('/my/status', authenticate, authorize('sanitation_worker', 'driver'), updateDriverStatus);
router.patch('/my/status', authenticate, authorize('sanitation_worker', 'driver'), updateDriverStatus);
router.get('/:id', authenticate, getDriverById);
router.get('/:id/tasks', authenticate, getDriverTasks);
router.put('/:id/status', authenticate, updateDriverStatus);
router.patch('/:id/status', authenticate, updateDriverStatus);
router.put('/:id/location', authenticate, updateDriverLocation);
router.patch('/:id/location', authenticate, updateDriverLocation);

export default router;
