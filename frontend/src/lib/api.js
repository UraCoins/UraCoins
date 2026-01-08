import axios from 'axios';

const API_BASE = `${process.env.REACT_APP_BACKEND_URL}/api`;

const getAuthHeaders = () => {
  const token = localStorage.getItem('aldia_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export const api = {
  // Raffles
  getActiveRaffle: async () => {
    const response = await axios.get(`${API_BASE}/raffles/active`);
    return response.data;
  },

  getRaffleHistory: async () => {
    const response = await axios.get(`${API_BASE}/raffles/history`);
    return response.data;
  },

  getRaffle: async (raffleId) => {
    const response = await axios.get(`${API_BASE}/raffles/${raffleId}`);
    return response.data;
  },

  // Packages
  getPackages: async () => {
    const response = await axios.get(`${API_BASE}/packages`);
    return response.data;
  },

  // Tickets
  buyTickets: async (raffleId, packageTickets) => {
    const response = await axios.post(
      `${API_BASE}/tickets/buy`,
      { raffle_id: raffleId, package_tickets: packageTickets },
      { headers: getAuthHeaders() }
    );
    return response.data;
  },

  getMyTickets: async (raffleId = null) => {
    const params = raffleId ? `?raffle_id=${raffleId}` : '';
    const response = await axios.get(`${API_BASE}/tickets/my-tickets${params}`, {
      headers: getAuthHeaders()
    });
    return response.data;
  },

  getMyPurchases: async () => {
    const response = await axios.get(`${API_BASE}/tickets/my-purchases`, {
      headers: getAuthHeaders()
    });
    return response.data;
  },

  // Ranking
  getRanking: async (raffleId) => {
    const response = await axios.get(`${API_BASE}/ranking/${raffleId}`);
    return response.data;
  },

  // Claims
  submitClaim: async (claimData) => {
    const response = await axios.post(`${API_BASE}/claims/submit`, claimData, {
      headers: getAuthHeaders()
    });
    return response.data;
  },

  verifyClaimCode: async (claimId, code) => {
    const response = await axios.post(
      `${API_BASE}/claims/${claimId}/verify`,
      { code },
      { headers: getAuthHeaders() }
    );
    return response.data;
  },

  uploadClaimDocument: async (claimId) => {
    const response = await axios.post(
      `${API_BASE}/claims/${claimId}/upload-document`,
      {},
      { headers: getAuthHeaders() }
    );
    return response.data;
  },

  uploadClaimVideo: async (claimId) => {
    const response = await axios.post(
      `${API_BASE}/claims/${claimId}/upload-video`,
      {},
      { headers: getAuthHeaders() }
    );
    return response.data;
  },

  getMyClaims: async () => {
    const response = await axios.get(`${API_BASE}/claims/my-claims`, {
      headers: getAuthHeaders()
    });
    return response.data;
  },

  // Referrals
  getMyReferralInfo: async () => {
    const response = await axios.get(`${API_BASE}/referrals/my-info`, {
      headers: getAuthHeaders()
    });
    return response.data;
  },

  getReferralRanking: async () => {
    const response = await axios.get(`${API_BASE}/referrals/ranking`);
    return response.data;
  },

  getMyRewards: async () => {
    const response = await axios.get(`${API_BASE}/referrals/my-rewards`, {
      headers: getAuthHeaders()
    });
    return response.data;
  },

  claimReward: async (rewardId) => {
    const response = await axios.post(
      `${API_BASE}/referrals/claim-reward/${rewardId}`,
      {},
      { headers: getAuthHeaders() }
    );
    return response.data;
  },

  validateReferralCode: async (code) => {
    const response = await axios.get(`${API_BASE}/referrals/validate/${code}`);
    return response.data;
  },

  // Payment
  getPaymentInfo: async (purchaseId) => {
    const response = await axios.get(`${API_BASE}/payment/info/${purchaseId}`, {
      headers: getAuthHeaders()
    });
    return response.data;
  },

  submitPaymentProof: async (purchaseId, proofDescription) => {
    const response = await axios.post(
      `${API_BASE}/payment/submit-proof`,
      { purchase_id: purchaseId, proof_description: proofDescription },
      { headers: getAuthHeaders() }
    );
    return response.data;
  },

  // Admin
  admin: {
    getDashboard: async () => {
      const response = await axios.get(`${API_BASE}/admin/dashboard`, {
        headers: getAuthHeaders()
      });
      return response.data;
    },

    getRaffles: async () => {
      const response = await axios.get(`${API_BASE}/admin/raffles`, {
        headers: getAuthHeaders()
      });
      return response.data;
    },

    createRaffle: async (raffleData) => {
      const response = await axios.post(`${API_BASE}/admin/raffles`, raffleData, {
        headers: getAuthHeaders()
      });
      return response.data;
    },

    executeDraw: async (raffleId) => {
      const response = await axios.post(
        `${API_BASE}/admin/raffles/${raffleId}/execute-draw`,
        {},
        { headers: getAuthHeaders() }
      );
      return response.data;
    },

    getRngLogs: async (raffleId) => {
      const response = await axios.get(`${API_BASE}/admin/rng-logs/${raffleId}`, {
        headers: getAuthHeaders()
      });
      return response.data;
    },

    getClaims: async () => {
      const response = await axios.get(`${API_BASE}/admin/claims`, {
        headers: getAuthHeaders()
      });
      return response.data;
    },

    approveClaim: async (claimId) => {
      const response = await axios.post(
        `${API_BASE}/admin/claims/${claimId}/approve`,
        {},
        { headers: getAuthHeaders() }
      );
      return response.data;
    },

    rejectClaim: async (claimId) => {
      const response = await axios.post(
        `${API_BASE}/admin/claims/${claimId}/reject`,
        {},
        { headers: getAuthHeaders() }
      );
      return response.data;
    },

    getPendingPayments: async () => {
      const response = await axios.get(`${API_BASE}/admin/pending-payments`, {
        headers: getAuthHeaders()
      });
      return response.data;
    },

    approvePayment: async (purchaseId) => {
      const response = await axios.post(
        `${API_BASE}/admin/approve-payment/${purchaseId}`,
        {},
        { headers: getAuthHeaders() }
      );
      return response.data;
    },

    rejectPayment: async (purchaseId) => {
      const response = await axios.post(
        `${API_BASE}/admin/reject-payment/${purchaseId}`,
        {},
        { headers: getAuthHeaders() }
      );
      return response.data;
    },

    getReferralRanking: async () => {
      const response = await axios.get(`${API_BASE}/admin/referral-ranking`, {
        headers: getAuthHeaders()
      });
      return response.data;
    },
  },

  // Setup (for development)
  setup: {
    createAdmin: async () => {
      const response = await axios.post(`${API_BASE}/setup/create-admin`);
      return response.data;
    },

    createSampleRaffle: async () => {
      const response = await axios.post(`${API_BASE}/setup/create-sample-raffle`);
      return response.data;
    },
  },
};
