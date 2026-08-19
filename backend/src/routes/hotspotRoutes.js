import { Router } from 'express';
import {
  getHotspots,
  getHotspotsGeoJSON,
  getHotspotSummary,
  recordEvent
} from '../controllers/hotspotController.js';

const router = Router();

// Public & Citizen accessible hotspot endpoints
router.get('/', getHotspots);
router.get('/geojson', getHotspotsGeoJSON);
router.get('/summary', getHotspotSummary);
router.post('/events', recordEvent);

export default router;
