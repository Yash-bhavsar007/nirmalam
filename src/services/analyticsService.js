import apiClient from './api';

export const analyticsService = {
  getHotspots: async () => {
    return await apiClient.get('/analytics/hotspots');
  },

  getSdgImpact: async () => {
    return await apiClient.get('/analytics/sdg-impact');
  },

  optimizeRoute: async (complaintIds = [], startLocation = null, truckCapacity = 1000) => {
    return await apiClient.post('/analytics/optimize-route', {
      complaintIds,
      startLocation,
      workerLocation: startLocation,
      truckCapacity
    });
  }
};

export default analyticsService;
