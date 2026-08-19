import apiClient from './api';

export const workerService = {
  getAllWorkers: async () => {
    return await apiClient.get('/sanitation-workers');
  },

  getAllDrivers: async () => {
    return await apiClient.get('/sanitation-workers');
  },

  getWorkerById: async (id) => {
    const cleanId = (id || '').trim();
    return await apiClient.get(`/sanitation-workers/${encodeURIComponent(cleanId)}`);
  },

  getDriverById: async (id) => {
    const cleanId = (id || '').trim();
    return await apiClient.get(`/sanitation-workers/${encodeURIComponent(cleanId)}`);
  },

  updateWorkerStatus: async (workerId, status) => {
    const cleanId = (workerId || 'my').trim();
    return await apiClient.put(`/sanitation-workers/${encodeURIComponent(cleanId)}/status`, { status });
  },

  updateMyStatus: async (status) => {
    return await apiClient.put('/sanitation-workers/my/status', { status });
  },

  updateDriverStatus: async (workerId, status) => {
    const cleanId = (workerId || 'my').trim();
    return await apiClient.put(`/sanitation-workers/${encodeURIComponent(cleanId)}/status`, { status });
  },

  updateWorkerLocation: async (workerId, latitude, longitude, accuracy) => {
    const cleanId = (workerId || '').trim();
    return await apiClient.put(`/sanitation-workers/${encodeURIComponent(cleanId)}/location`, { latitude, longitude, accuracy });
  },

  updateMyLocation: async (latitude, longitude, accuracy) => {
    return await apiClient.put('/sanitation-workers/my/location', { latitude, longitude, accuracy });
  },

  getMyTasks: async () => {
    return await apiClient.get('/tasks/my');
  }
};

export default workerService;
