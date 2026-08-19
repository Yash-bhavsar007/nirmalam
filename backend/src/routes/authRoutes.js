import { Router } from 'express';
import { register, login, getMe, logout } from '../controllers/authController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { registerValidationRules, loginValidationRules, validate } from '../middleware/validationMiddleware.js';

const router = Router();

router.post('/register', registerValidationRules, validate, register);
router.post('/login', loginValidationRules, validate, login);
router.get('/me', authenticate, getMe);
router.post('/logout', logout);

export default router;
