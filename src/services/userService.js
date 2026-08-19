import apiClient from './api';

export const userService = {
  getAllUsers: async () => {
    return await apiClient.get('/users');
  },

  getCitizens: async () => {
    return await apiClient.get('/users/citizens');
  },

  getProfile: async () => {
    return await apiClient.get('/users/profile');
  },

  updateProfile: async (profileData) => {
    if (profileData instanceof FormData) {
      return await apiClient.put('/users/profile', profileData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
    }
    return await apiClient.put('/users/profile', profileData);
  },

  changePassword: async (currentPassword, newPassword) => {
    return await apiClient.put('/users/change-password', { currentPassword, newPassword });
  }
};

export default userService;
