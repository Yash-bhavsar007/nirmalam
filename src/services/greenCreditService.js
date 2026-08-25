import apiClient from './api';

export const greenCreditService = {
  /**
   * Get current authenticated citizen's Green Credits balance, badge tier, progress, and transaction ledger
   */
  getMyGreenCredits: async () => {
    return await apiClient.get('/green-credits/my');
  },

  /**
   * Get specific citizen's Green Credit history (Admin only)
   */
  getCitizenGreenCredits: async (citizenId) => {
    return await apiClient.get(`/green-credits/citizen/${encodeURIComponent(citizenId)}`);
  },

  /**
   * Record Admin Decision (APPROVED, REJECTED, FRAUD)
   * @param {Object} payload
   * @param {string|number} payload.complaintId
   * @param {'APPROVED'|'REJECTED'|'FRAUD'} payload.decision
   * @param {string} [payload.reason]
   * @param {string} [payload.notes]
   */
  recordDecision: async ({ complaintId, decision, reason, notes }) => {
    return await apiClient.post('/green-credits/decision', {
      complaintId,
      decision,
      reason,
      notes
    });
  },

  /**
   * Reverse an incorrectly approved reward (-20)
   * @param {Object} payload
   * @param {string|number} payload.complaintId
   * @param {string} payload.reason
   */
  reverseDecision: async ({ complaintId, reason }) => {
    return await apiClient.post('/green-credits/reversal', {
      complaintId,
      reason
    });
  }
};

export default greenCreditService;
