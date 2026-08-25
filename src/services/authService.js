import apiClient from './api';

export const TOKEN_KEY = 'smart_waste_token';
export const USER_KEY = 'smart_waste_user';

export const authService = {
  login: async (email, password) => {
    // Purge any preexisting or stale auth session tokens first
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);

    const data = await apiClient.post('/auth/login', { email, password });
    if (data && data.token && data.user) {
      localStorage.setItem(TOKEN_KEY, data.token);
      localStorage.setItem(USER_KEY, JSON.stringify(data.user));
      return data.user;
    }
    throw new Error('Invalid authentication response from server');
  },

  register: async (userData) => {
    const data = await apiClient.post('/auth/register', userData);
    return data;
  },

  getMe: async () => {
    const user = await apiClient.get('/auth/me');
    if (user) {
      localStorage.setItem(USER_KEY, JSON.stringify(user));
    }
    return user;
  },

  getCurrentUser: () => {
    const userStr = localStorage.getItem(USER_KEY);
    return userStr ? JSON.parse(userStr) : null;
  },

  getToken: () => {
    return localStorage.getItem(TOKEN_KEY);
  },

  logout: async () => {
    try {
      await apiClient.post('/auth/logout');
    } catch {
      // Ignore network errors during logout
    } finally {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    }
    return true;
  },

  updateProfile: async (userId, updateData) => {
    let payload = updateData;
    let config = {};

    // Check if avatar is a File object for multipart upload
    if (updateData.avatarFile instanceof File) {
      const formData = new FormData();
      formData.append('name', updateData.name || '');
      formData.append('phone', updateData.phone || '');
      formData.append('address', updateData.address || '');
      formData.append('city', updateData.city || '');
      formData.append('avatar', updateData.avatarFile);
      payload = formData;
      config = {
        headers: { 'Content-Type': 'multipart/form-data' }
      };
    }

    const updatedUser = await apiClient.put('/users/profile', payload, config);
    if (updatedUser) {
      localStorage.setItem(USER_KEY, JSON.stringify(updatedUser));
    }
    return updatedUser;
  },

  changePassword: async (userId, currentPassword, newPassword) => {
    return await apiClient.put('/users/change-password', {
      currentPassword,
      newPassword
    });
  },

  // WhatsApp OTP Authentication Methods
  sendWhatsAppOTP: async (phone, purpose = 'login', portalRole = 'citizen', email = '') => {
    return await apiClient.post('/auth/send-whatsapp-otp', { phone, email, purpose, portalRole });
  },

  verifyRegisterOTP: async (phone, otp, role = 'citizen') => {
    return await apiClient.post('/auth/verify-register-otp', { phone, otp, role });
  },

  registerWithVerifiedPhone: async (payload) => {
    const data = await apiClient.post('/auth/register-with-otp', payload);
    if (data && data.token && data.user) {
      localStorage.setItem(TOKEN_KEY, data.token);
      localStorage.setItem(USER_KEY, JSON.stringify(data.user));
      return data.user;
    }
    return data;
  },

  loginWithWhatsAppOTP: async (phone, otp, portalRole = 'citizen') => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);

    const data = await apiClient.post('/auth/login-with-otp', { phone, otp, portalRole });
    if (data && data.token && data.user) {
      localStorage.setItem(TOKEN_KEY, data.token);
      localStorage.setItem(USER_KEY, JSON.stringify(data.user));
      return data.user;
    }
    throw new Error('Invalid authentication response from server');
  }
};

export default authService;
