import apiClient from './api';

export const mlService = {
  /**
   * Analyze an image file using EcoSync AI ML Pipeline
   * @param {File|Blob|string} imageFile - The image file, blob, or base64 string
   * @param {Object} [metadata={}] - Optional metadata like coordinates, userId, submissionId
   */
  analyzeImage: async (imageFile, metadata = {}) => {
    if (imageFile instanceof File || imageFile instanceof Blob) {
      const formData = new FormData();
      formData.append('photo', imageFile, imageFile.name || 'evidence.jpg');
      if (metadata.latitude) formData.append('latitude', String(metadata.latitude));
      if (metadata.longitude) formData.append('longitude', String(metadata.longitude));
      if (metadata.submissionId) formData.append('submissionId', String(metadata.submissionId));
      if (metadata.userId) formData.append('userId', String(metadata.userId));

      return await apiClient.post('/ml/analyze', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
    }

    if (typeof imageFile === 'string') {
      return await apiClient.post('/ml/analyze', {
        photoUrl: imageFile,
        ...metadata
      });
    }

    throw new Error('Invalid image format provided for AI analysis.');
  },

  /**
   * Get operational health of the ML service and AI models
   */
  getMLHealth: async () => {
    try {
      return await apiClient.get('/ml/health');
    } catch {
      return { isOnline: false, status: 'offline' };
    }
  }
};

export default mlService;
