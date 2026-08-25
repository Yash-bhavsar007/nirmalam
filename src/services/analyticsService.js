import apiClient from './api';

export const analyticsService = {
  getHotspots: async () => {
    return await apiClient.get('/analytics/hotspots');
  },

  getSdgImpact: async () => {
    return await apiClient.get('/analytics/sdg-impact');
  },

  optimizeRoute: async (arg1 = [], arg2 = null, truckCapacity = 1000) => {
    let complaintIds = [];
    let startLocation = null;

    if (Array.isArray(arg1)) {
      complaintIds = arg1;
      startLocation = arg2;
    } else if (arg1 && typeof arg1 === 'object') {
      startLocation = arg1;
      complaintIds = Array.isArray(arg2) ? arg2 : [];
    }

    return await apiClient.post('/analytics/optimize-route', {
      complaintIds,
      startLocation,
      workerLocation: startLocation,
      truckCapacity
    });
  },

  getOptimizedRoute: async (arg1 = null, arg2 = [], truckCapacity = 1000) => {
    return await analyticsService.optimizeRoute(arg1, arg2, truckCapacity);
  }
};

export default analyticsService;
