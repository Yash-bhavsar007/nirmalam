import apiClient from './api';

export const notificationService = {
  // Worker & User notifications
  getMyNotifications: async () => {
    return await apiClient.get('/notifications');
  },

  markAsRead: async (id) => {
    const cleanId = String(id).trim();
    return await apiClient.put(`/notifications/${encodeURIComponent(cleanId)}/read`);
  },

  markAllAsRead: async () => {
    return await apiClient.put('/notifications/read-all');
  },

  // Admin messaging & management
  sendBroadcastNotification: async (payload) => {
    return await apiClient.post('/notifications/broadcast', payload);
  },

  sendDirectNotification: async (payload) => {
    return await apiClient.post('/notifications/direct', payload);
  },

  getAdminHistory: async () => {
    return await apiClient.get('/notifications/admin/history');
  }
};

export default notificationService;
