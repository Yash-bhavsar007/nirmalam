import { hotspotService } from '../services/hotspotService.js';
import { sendSuccess, sendError } from '../utils/response.js';

export const getHotspots = async (req, res, next) => {
  try {
    const { lat, latitude, lng, longitude, radius, radiusKm } = req.query;
    const options = {
      latitude: lat || latitude,
      longitude: lng || longitude,
      radiusKm: radius || radiusKm
    };

    const data = await hotspotService.getHotspots(options);
    const msg = data.status === 'insufficient_live_data'
      ? 'Insufficient live complaint data available for hotspot prediction'
      : 'Real-time dynamic hotspot predictions generated successfully';

    return sendSuccess(res, data, msg);
  } catch (error) {
    next(error);
  }
};

export const getHotspotsGeoJSON = async (req, res, next) => {
  try {
    const { lat, latitude, lng, longitude, radius, radiusKm } = req.query;
    const options = {
      latitude: lat || latitude,
      longitude: lng || longitude,
      radiusKm: radius || radiusKm
    };

    const geojson = await hotspotService.getHotspotsGeoJSON(options);
    return res.status(200).json(geojson);
  } catch (error) {
    next(error);
  }
};

export const getHotspotSummary = async (req, res, next) => {
  try {
    const { lat, latitude, lng, longitude, radius, radiusKm } = req.query;
    const options = {
      latitude: lat || latitude,
      longitude: lng || longitude,
      radiusKm: radius || radiusKm
    };

    const summary = await hotspotService.getHotspotSummary(options);
    const msg = summary.status === 'insufficient_live_data'
      ? 'Insufficient live data for summary'
      : 'Hotspot summary retrieved successfully';

    return sendSuccess(res, summary, msg);
  } catch (error) {
    next(error);
  }
};

export const recordEvent = async (req, res, next) => {
  try {
    const event = req.body;
    if (!event || !event.latitude || !event.longitude) {
      return sendError(res, 'Latitude and longitude are required for event tracking', 400);
    }
    await hotspotService.forwardRealtimeEvent(event);
    return sendSuccess(res, { status: 'queued' }, 'Event forwarded to hotspot predictor');
  } catch (error) {
    next(error);
  }
};

export default {
  getHotspots,
  getHotspotsGeoJSON,
  getHotspotSummary,
  recordEvent
};
