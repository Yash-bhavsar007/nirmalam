import apiClient from './api';

export const complaintService = {
  getAllComplaints: async (params = {}) => {
    return await apiClient.get('/complaints', { params });
  },

  getComplaintById: async (id) => {
    const cleanId = (id || '').trim();
    return await apiClient.get(`/complaints/${encodeURIComponent(cleanId)}`);
  },

  scanImageWithAI: async (imageFile, metadata = {}) => {
    if (imageFile instanceof File || imageFile instanceof Blob) {
      const formData = new FormData();
      formData.append('photo', imageFile, imageFile.name || 'scan-image.jpg');
      if (metadata.latitude) formData.append('latitude', String(metadata.latitude));
      if (metadata.longitude) formData.append('longitude', String(metadata.longitude));
      return await apiClient.post('/complaints/ai-scan', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
    }
    return await apiClient.post('/complaints/ai-scan', { photoUrl: imageFile, ...metadata });
  },

  getComplaintsByCitizen: async () => {
    return await apiClient.get('/complaints/my');
  },

  getComplaintsByWorker: async () => {
    return await apiClient.get('/tasks/my');
  },

  getComplaintsByDriver: async () => {
    return await apiClient.get('/tasks/my');
  },

  createComplaint: async (complaintData) => {
    const rawImage = complaintData.imageFile || complaintData.photoFile || complaintData.image || complaintData.photo;

    if (rawImage instanceof File || rawImage instanceof Blob) {
      const formData = new FormData();
      formData.append('wasteType', complaintData.wasteType || complaintData.category || '');
      formData.append('category', complaintData.category || complaintData.wasteType || '');
      formData.append('description', complaintData.description || '');
      formData.append('location', complaintData.location || complaintData.address || '');
      formData.append('address', complaintData.address || complaintData.location || '');
      formData.append('latitude', complaintData.latitude !== undefined && complaintData.latitude !== null ? complaintData.latitude : '');
      formData.append('longitude', complaintData.longitude !== undefined && complaintData.longitude !== null ? complaintData.longitude : '');
      formData.append('priority', complaintData.priority || 'Medium');
      formData.append('photo', rawImage, rawImage.name || 'complaint-image.jpg');
      return await apiClient.post('/complaints', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
    }

    const payload = {
      wasteType: complaintData.wasteType || complaintData.category || '',
      category: complaintData.category || complaintData.wasteType || '',
      description: complaintData.description || '',
      location: complaintData.location || complaintData.address || '',
      address: complaintData.address || complaintData.location || '',
      latitude: complaintData.latitude !== undefined && complaintData.latitude !== null ? complaintData.latitude : '',
      longitude: complaintData.longitude !== undefined && complaintData.longitude !== null ? complaintData.longitude : '',
      priority: complaintData.priority || 'Medium',
      photoUrl: typeof rawImage === 'string' ? rawImage : (complaintData.photoUrl || undefined)
    };

    return await apiClient.post('/complaints', payload);
  },

  assignWorker: async (complaintId, workerId) => {
    const cleanId = (complaintId || '').trim();
    return await apiClient.put(`/complaints/${encodeURIComponent(cleanId)}/assign-worker`, {
      workerId
    });
  },

  unassignWorker: async (complaintId) => {
    const cleanId = (complaintId || '').trim();
    return await apiClient.put(`/complaints/${encodeURIComponent(cleanId)}/unassign-worker`);
  },

  batchAssignWorker: async (complaintIds, workerId) => {
    return await apiClient.post('/complaints/batch-assign-worker', {
      complaintIds,
      workerId
    });
  },

  assignDriver: async (complaintId, driverId) => {
    const cleanId = (complaintId || '').trim();
    return await apiClient.put(`/complaints/${encodeURIComponent(cleanId)}/assign-worker`, {
      workerId: driverId,
      driverId
    });
  },

  updateStatus: async (complaintId, newStatus, remarks = '', proof = null, metadata = {}) => {
    const cleanId = (complaintId || '').trim();
    if (proof instanceof File || proof instanceof Blob) {
      const formData = new FormData();
      formData.append('status', newStatus);
      formData.append('remarks', remarks || '');
      formData.append('proof', proof, proof.name || 'proof-image.jpg');
      if (metadata.capturedAt) formData.append('capturedAt', metadata.capturedAt);
      if (metadata.isLiveCapture) formData.append('isLiveCapture', 'true');
      if (metadata.latitude !== undefined && metadata.latitude !== null) formData.append('latitude', String(metadata.latitude));
      if (metadata.longitude !== undefined && metadata.longitude !== null) formData.append('longitude', String(metadata.longitude));
      if (metadata.accuracy !== undefined && metadata.accuracy !== null) formData.append('accuracy', String(metadata.accuracy));
      if (metadata.location) formData.append('location', metadata.location);
      if (metadata.action) formData.append('action', metadata.action);
      return await apiClient.put(`/complaints/${encodeURIComponent(cleanId)}/status`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
    }

    const payload = {
      status: newStatus,
      remarks: remarks || '',
      proofUrl: typeof proof === 'string' ? proof : undefined,
      capturedAt: metadata.capturedAt,
      isLiveCapture: metadata.isLiveCapture,
      latitude: metadata.latitude,
      longitude: metadata.longitude,
      accuracy: metadata.accuracy,
      location: metadata.location,
      action: metadata.action
    };

    return await apiClient.put(`/complaints/${encodeURIComponent(cleanId)}/status`, payload);
  },

  deleteComplaint: async (complaintId) => {
    const cleanId = (complaintId || '').trim();
    return await apiClient.delete(`/complaints/${encodeURIComponent(cleanId)}`);
  },

  getStats: async () => {
    return await apiClient.get('/admin/dashboard');
  }
};

export default complaintService;
