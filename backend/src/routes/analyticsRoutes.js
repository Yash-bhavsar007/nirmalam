import express from 'express';
import { getHotspots, getSdgImpact, optimizeRoutes } from '../controllers/analyticsController.js';
import { authenticateOptional } from '../middleware/authMiddleware.js';

const router = express.Router();

// Public / Authenticated analytics endpoints
router.get('/hotspots', getHotspots);
router.get('/sdg-impact', getSdgImpact);
router.post('/optimize-route', authenticateOptional, optimizeRoutes);

export default router;
