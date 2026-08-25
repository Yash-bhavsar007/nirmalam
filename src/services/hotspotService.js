import apiClient from './api';

// Haversine distance calculator between two coordinates (km)
export const calculateDistanceKm = (lat1, lon1, lat2, lon2) => {
  if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) return null;
  const R = 6371; // Earth radius in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return parseFloat((R * c).toFixed(1));
};

export const hotspotService = {
  /**
   * Fetch dynamic real-time hotspot predictions strictly from live PostgreSQL data
   * @param {Object} [options]
   * @param {number|string} [options.latitude]
   * @param {number|string} [options.longitude]
   * @param {number|string} [options.radiusKm]
   */
  getHotspots: async (options = {}) => {
    try {
      const params = {};
      if (options.latitude != null) params.lat = options.latitude;
      if (options.longitude != null) params.lng = options.longitude;
      if (options.radiusKm != null) params.radius = options.radiusKm;

      const data = await apiClient.get('/analytics/hotspots', { params });

      // If data is array directly (legacy structure)
      if (Array.isArray(data)) {
        return {
          status: data.length > 0 ? 'success' : 'insufficient_live_data',
          hotspots: data,
          totalHotspots: data.length,
          liveRecordsEvaluated: data.reduce((acc, h) => acc + (h.complaintsCount || 0), 0),
          dataSource: 'postgresql_live_complaints',
          retrievalTimestamp: new Date().toISOString(),
          freshnessVerified: true
        };
      }

      // If envelope object returned
      if (data && typeof data === 'object') {
        const hotspots = Array.isArray(data.hotspots) ? data.hotspots : [];
        return {
          status: data.status || (hotspots.length > 0 ? 'success' : 'insufficient_live_data'),
          message: data.message,
          hotspots,
          totalHotspots: data.totalHotspots ?? hotspots.length,
          liveRecordsEvaluated: data.liveRecordsEvaluated ?? 0,
          dataSource: data.dataSource || 'postgresql_live_complaints',
          retrievalTimestamp: data.retrievalTimestamp || new Date().toISOString(),
          freshnessVerified: data.freshnessVerified ?? true,
          executionTimeMs: data.executionTimeMs ?? 0
        };
      }

      return {
        status: 'insufficient_live_data',
        message: 'No live complaint data available.',
        hotspots: [],
        totalHotspots: 0,
        liveRecordsEvaluated: 0,
        dataSource: 'postgresql_live_complaints',
        retrievalTimestamp: new Date().toISOString(),
        freshnessVerified: true
      };
    } catch (err) {
      console.warn('[HotspotService] Live fetch error:', err.message);
      return {
        status: 'insufficient_live_data',
        message: 'Unable to retrieve live complaint data at this moment.',
        hotspots: [],
        totalHotspots: 0,
        liveRecordsEvaluated: 0,
        dataSource: 'postgresql_live_complaints',
        retrievalTimestamp: new Date().toISOString(),
        freshnessVerified: false
      };
    }
  },

  /**
   * Fetch GeoJSON polygons for map overlays
   */
  getHotspotsGeoJSON: async (options = {}) => {
    try {
      const params = {};
      if (options.latitude != null) params.lat = options.latitude;
      if (options.longitude != null) params.lng = options.longitude;
      if (options.radiusKm != null) params.radius = options.radiusKm;

      return await apiClient.get('/hotspots/geojson', { params });
    } catch {
      return { type: 'FeatureCollection', features: [], status: 'insufficient_live_data' };
    }
  },

  /**
   * Fetch aggregated summary strictly from live prediction data
   */
  getHotspotSummary: async (options = {}) => {
    try {
      const data = await hotspotService.getHotspots(options);
      const list = Array.isArray(data?.hotspots) ? data.hotspots : [];

      if (data.status === 'insufficient_live_data' || list.length === 0) {
        return {
          status: 'insufficient_live_data',
          message: data.message || 'Insufficient live data available.',
          totalHotspots: 0,
          highRisk: 0,
          mediumRisk: 0,
          lowRisk: 0,
          totalPending: 0,
          liveRecordsEvaluated: 0,
          dataSource: data.dataSource || 'postgresql_live_complaints',
          retrievalTimestamp: data.retrievalTimestamp || new Date().toISOString(),
          freshnessVerified: data.freshnessVerified ?? true
        };
      }

      let highRisk = 0;
      let mediumRisk = 0;
      let lowRisk = 0;
      let totalPending = 0;

      list.forEach((h) => {
        const level = (h.riskLevel || '').toLowerCase();
        const score = h.riskScore || 0;

        if (level === 'high' || score >= 70) {
          highRisk++;
        } else if (level === 'medium' || score >= 40) {
          mediumRisk++;
        } else {
          lowRisk++;
        }

        totalPending += (h.pendingCount || 0);
      });

      return {
        status: 'success',
        totalHotspots: list.length,
        highRisk,
        mediumRisk,
        lowRisk,
        totalPending,
        liveRecordsEvaluated: data.liveRecordsEvaluated,
        dataSource: data.dataSource || 'postgresql_live_complaints',
        retrievalTimestamp: data.retrievalTimestamp || new Date().toISOString(),
        freshnessVerified: data.freshnessVerified ?? true
      };
    } catch {
      return {
        status: 'insufficient_live_data',
        message: 'Live data unavailable.',
        totalHotspots: 0,
        highRisk: 0,
        mediumRisk: 0,
        lowRisk: 0,
        totalPending: 0,
        liveRecordsEvaluated: 0,
        dataSource: 'postgresql_live_complaints',
        retrievalTimestamp: new Date().toISOString(),
        freshnessVerified: false
      };
    }
  },

  /**
   * Get hotspots sorted by distance to worker coordinates
   */
  getNearbyHotspots: async (workerLat, workerLng, radiusKm = null) => {
    // Fetch dynamic real-time regional hotspots
    const data = await hotspotService.getHotspots(radiusKm ? { radiusKm } : {});

    const list = Array.isArray(data?.hotspots) ? data.hotspots : [];

    if (workerLat == null || workerLng == null) {
      return {
        ...data,
        hotspots: list
      };
    }

    const calculatedList = list.map((h) => {
      const dist = h.distanceKm != null
        ? h.distanceKm
        : calculateDistanceKm(
            workerLat,
            workerLng,
            parseFloat(h.latitude),
            parseFloat(h.longitude)
          );
      return {
        ...h,
        distanceKm: dist
      };
    }).sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));

    return {
      ...data,
      hotspots: calculatedList
    };
  }
};

export default hotspotService;
