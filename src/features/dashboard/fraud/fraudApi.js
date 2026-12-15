import { apiRequest } from '../../../services/apiClient'

const BASE = '/fraud-check'

/** Customer fraud check (courier delivery history via FraudBD). */
export const fraudApi = {
  // Admin
  getSettings() {
    return apiRequest(`${BASE}/settings`, { method: 'GET' })
  },
  updateSettings(body) {
    return apiRequest(`${BASE}/settings`, { method: 'PUT', body })
  },
  testConnection() {
    return apiRequest(`${BASE}/settings/test`, { method: 'POST' })
  },

  // Staff
  checkPhone(phone, { refresh = false } = {}) {
    return apiRequest(BASE, { method: 'POST', body: { phone, refresh } })
  },
  checkOrder(orderId, { refresh = false } = {}) {
    return apiRequest(`${BASE}/orders/${encodeURIComponent(orderId)}`, {
      method: 'POST',
      body: { refresh },
    })
  },
  /** Saved full reports by phone (no FraudBD call). */
  lookupPhones(phones) {
    return apiRequest(`${BASE}/lookup`, { method: 'POST', body: { phones } })
  },
  /** Saved results only (no FraudBD call): for badges in the order list. */
  lookupOrders(orderIds) {
    return apiRequest(`${BASE}/orders/lookup`, {
      method: 'POST',
      body: { orderIds },
    })
  },
}
