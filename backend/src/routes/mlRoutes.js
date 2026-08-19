import { Router } from 'express';
import { analyzeImage, getMLHealth } from '../controllers/mlController.js';
import { upload } from '../middleware/uploadMiddleware.js';
import { authenticate } from '../middleware/authMiddleware.js';

const router = Router();

// Health check endpoint (Public)
router.get('/health', getMLHealth);

// AI Image Pre-scan / analysis endpoint (Public or Authenticated)
// Optional auth middleware so non-logged in or logged-in citizens can scan
router.post('/analyze', (req, res, next) => {
  // Optional auth: if token is present, decode it
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authenticate(req, res, () => {
      upload.single('photo')(req, res, (err) => {
        if (err) return next(err);
        analyzeImage(req, res, next);
      });
    });
  }
  upload.single('photo')(req, res, (err) => {
    if (err) return next(err);
    analyzeImage(req, res, next);
  });
});

export default router;
