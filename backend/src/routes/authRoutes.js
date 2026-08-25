import { Router } from 'express';
import {
  register,
  login,
  getMe,
  logout,
  requestWhatsAppOTP,
  verifyOtpForRegistration,
  registerWithVerifiedPhone,
  loginWithWhatsAppOTP
} from '../controllers/authController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { registerValidationRules, loginValidationRules, validate } from '../middleware/validationMiddleware.js';
import { loginRateLimiter, registerRateLimiter, otpRateLimiter } from '../middleware/rateLimitMiddleware.js';

const router = Router();

// Standard Password Authentication Routes
router.post('/register', registerRateLimiter, registerValidationRules, validate, register);
router.post('/login', loginRateLimiter, loginValidationRules, validate, login);
router.get('/me', authenticate, getMe);
router.post('/logout', logout);

// WhatsApp OTP Authentication & Verification Routes
router.post('/send-whatsapp-otp', otpRateLimiter, requestWhatsAppOTP);
router.post('/verify-register-otp', otpRateLimiter, verifyOtpForRegistration);
router.post('/register-with-otp', registerRateLimiter, registerWithVerifiedPhone);
router.post('/login-with-otp', loginRateLimiter, loginWithWhatsAppOTP);

export default router;

