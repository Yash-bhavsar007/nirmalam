import { Router } from 'express';
import {
  getAllUsers,
  getCitizens,
  getProfile,
  updateProfile,
  changePassword
} from '../controllers/userController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';
import { upload } from '../middleware/uploadMiddleware.js';

const router = Router();

router.get('/', authenticate, authorize('admin'), getAllUsers);
router.get('/citizens', authenticate, authorize('admin'), getCitizens);
router.get('/profile', authenticate, getProfile);
router.put('/profile', authenticate, upload.single('avatar'), updateProfile);
router.put('/change-password', authenticate, changePassword);

export default router;
