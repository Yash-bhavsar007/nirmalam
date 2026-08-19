import { Router } from 'express';
import {
  getMyNotifications,
  markAsRead,
  markAllAsRead,
  sendBroadcastNotification,
  sendDirectNotification,
  getAdminNotificationHistory
} from '../controllers/notificationController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';

const router = Router();

// Admin Endpoints
router.post('/broadcast', authenticate, authorize('admin'), sendBroadcastNotification);
router.post('/direct', authenticate, authorize('admin'), sendDirectNotification);
router.get('/admin/history', authenticate, authorize('admin'), getAdminNotificationHistory);

// User / Worker Endpoints
router.get('/', authenticate, getMyNotifications);
router.put('/:id/read', authenticate, markAsRead);
router.patch('/:id/read', authenticate, markAsRead);
router.put('/read-all', authenticate, markAllAsRead);
router.patch('/read-all', authenticate, markAllAsRead);

export default router;
