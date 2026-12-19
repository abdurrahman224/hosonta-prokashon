import { apiRequest } from '../../../services/apiClient'

export const counterSalesApi = {
  // Counter Orders
  getCounterOrders({ page = 1, limit = 20, tab = 'all' } = {}) {
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('limit', String(limit))
    if (tab) params.set('tab', String(tab))
    return apiRequest(`/counter-orders?${params.toString()}`, { method: 'GET' })
  },

  getCounterOrderById(id) {
    return apiRequest(`/counter-orders/${encodeURIComponent(id)}`, {
      method: 'GET',
    })
  },

  createCounterOrder(body) {
    const paymentMethod = String(body?.paymentMethod || '').toUpperCase()
    if (!['CASH', 'BKASH', 'NAGAD', 'BANK'].includes(paymentMethod)) {
      throw new Error('Counter order payment method is not supported by the API.')
    }
    return apiRequest('/counter-orders', {
      method: 'POST',
      body: { ...body, paymentMethod },
    })
  },

  addCounterOrderPayment(id, { amount, method = 'CASH', transactionId = '' }) {
    const trimmedTxn = String(transactionId || '').trim()
    const normalizedMethod = String(method || 'CASH').toUpperCase()
    if (!['CASH', 'BKASH', 'NAGAD', 'BANK'].includes(normalizedMethod)) {
      throw new Error('Counter order payment method is not supported by the API.')
    }
    return apiRequest(`/counter-orders/${encodeURIComponent(id)}/payments`, {
      method: 'POST',
      body: {
        amount: Number(amount),
        method: normalizedMethod,
        ...(trimmedTxn ? { transactionId: trimmedTxn } : {}),
      },
    })
  },

  // Shops
  getShops({ page = 1, limit = 20 } = {}) {
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('limit', String(limit))
    return apiRequest(`/shops?${params.toString()}`, { method: 'GET' })
  },

  getShopsSummary() {
    return apiRequest('/shops/summary', { method: 'GET' })
  },

  getShopOptions() {
    return apiRequest('/shops/options', { method: 'GET' })
  },

  getShopById(id) {
    return apiRequest(`/shops/${encodeURIComponent(id)}`, { method: 'GET' })
  },

  createShop(body) {
    return apiRequest('/shops', {
      method: 'POST',
      body,
    })
  },

  updateShop(id, body) {
    return apiRequest(`/shops/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body,
    })
  },

  deleteShop(id) {
    return apiRequest(`/shops/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
  },
}

export default counterSalesApi
