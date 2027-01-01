import { apiRequest } from '../../../services/apiClient'

export const stockApi = {
  getStock({ page = 1, limit = 20, tab = 'all' } = {}) {
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('limit', String(limit))
    if (tab) params.set('tab', String(tab))
    return apiRequest(`/stock?${params.toString()}`, { method: 'GET' })
  },

  getStockSummary() {
    return apiRequest('/stock/summary', { method: 'GET' })
  },

  createStockMovement(
    bookId,
    { type = 'PURCHASE', quantity, direction = 'in', note = '' },
  ) {
    const movementType = String(type || 'PURCHASE').toUpperCase()
    return apiRequest(`/stock/${encodeURIComponent(bookId)}/movements`, {
      method: 'POST',
      body: {
        type: movementType,
        quantity: Number(quantity),
        ...(movementType === 'ADJUSTMENT'
          ? { direction: String(direction || 'in').toLowerCase() }
          : {}),
        ...(String(note || '').trim() ? { note: String(note).trim() } : {}),
      },
    })
  },

  getStockHistory({ page = 1, limit = 20 } = {}) {
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('limit', String(limit))
    return apiRequest(`/stock/history?${params.toString()}`, { method: 'GET' })
  },

  updateStockAlertLimit(bookId, alertLimit) {
    return apiRequest(`/stock/${encodeURIComponent(bookId)}/alert-limit`, {
      method: 'PATCH',
      body: {
        alertLimit: Number(alertLimit),
      },
    })
  },

  getStockAlerts() {
    return apiRequest('/stock/alerts', { method: 'GET' })
  },
}

export default stockApi
