import { apiRequest } from '../../../services/apiClient'

export const ordersApi = {
  // Admin & Employee Orders
  getAdminOrders({
    page = 1,
    limit = 20,
    sort = 'placedAt',
    channel = '',
    orderStatus = '',
    deliveryStatus = '',
    paymentStatus = '',
    search = '',
  } = {}) {
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('limit', String(limit))
    if (sort) params.set('sort', String(sort))
    if (channel) params.set('channel', String(channel))
    if (orderStatus) params.set('orderStatus', String(orderStatus))
    if (deliveryStatus) params.set('deliveryStatus', String(deliveryStatus))
    if (paymentStatus) params.set('paymentStatus', String(paymentStatus))
    if (search) params.set('search', String(search).trim())
    return apiRequest(`/admin/orders?${params.toString()}`, { method: 'GET' })
  },

  getAdminOrderStats({ channel = '' } = {}) {
    const query = channel ? `?channel=${encodeURIComponent(channel)}` : ''
    return apiRequest(`/admin/orders/stats${query}`, { method: 'GET' })
  },

  getAdminOrderById(id) {
    return apiRequest(`/admin/orders/${encodeURIComponent(id)}`, {
      method: 'GET',
    })
  },

  readyPreOrderFulfillment(orderId, fulfillmentId) {
    return apiRequest(
      `/admin/orders/${encodeURIComponent(orderId)}/fulfillments/${encodeURIComponent(fulfillmentId)}/ready`,
      { method: 'PATCH' },
    )
  },

  retryFailedFulfillment(orderId, fulfillmentId) {
    return apiRequest(
      `/admin/orders/${encodeURIComponent(orderId)}/fulfillments/${encodeURIComponent(fulfillmentId)}/retry`,
      { method: 'PATCH' },
    )
  },

  getAdminOrderInvoice(id) {
    return apiRequest(`/admin/orders/${encodeURIComponent(id)}/invoice`, {
      method: 'GET',
    })
  },

  updateOrderStatus(id, { status, deliveryStatus, note } = {}) {
    const body = {}
    if (status) {
      body.status = String(status).toUpperCase()
      if (!['NEW', 'PENDING', 'PROCESSING', 'COMPLETED', 'CANCELLED', 'RETURNED'].includes(body.status)) {
        throw new Error('Order status is not supported by the API.')
      }
    }
    if (deliveryStatus) {
      body.deliveryStatus = String(deliveryStatus).toUpperCase()
      if (!['NOT_DISPATCHED', 'READY_TO_SHIP', 'IN_TRANSIT', 'DELIVERED', 'FAILED', 'RETURNED', 'COUNTER_HANDOVER'].includes(body.deliveryStatus)) {
        throw new Error('Delivery status is not supported by the API.')
      }
    }
    if (note !== undefined && String(note).trim()) {
      body.note = String(note).trim()
    }
    return apiRequest(`/admin/orders/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body,
    })
  },

  updateOrderCourier(id, { courierId, trackingNo } = {}) {
    const body = {}
    if (courierId) body.courierId = String(courierId)
    if (trackingNo !== undefined) body.trackingNo = String(trackingNo || '').trim()
    return apiRequest(`/admin/orders/${encodeURIComponent(id)}/courier`, {
      method: 'PATCH',
      body,
    })
  },

  assignOrderStaff(id, { staffId }) {
    return apiRequest(`/admin/orders/${encodeURIComponent(id)}/assign`, {
      method: 'PATCH',
      body: { staffId: staffId ? String(staffId) : null },
    })
  },

  recordOrderPayment(id, { amount, method = 'CASH', transactionId = '' }) {
    const trimmedTxn = String(transactionId || '').trim()
    const normalizedMethod = String(method || 'CASH').toUpperCase()
    if (!['CASH', 'COD', 'BKASH', 'NAGAD', 'BANK'].includes(normalizedMethod)) {
      throw new Error('Payment method is not supported by the API.')
    }
    return apiRequest(`/admin/orders/${encodeURIComponent(id)}/payments`, {
      method: 'POST',
      body: {
        amount: Number(amount),
        method: normalizedMethod,
        ...(trimmedTxn ? { transactionId: trimmedTxn } : {}),
      },
    })
  },

  // Order Issues
  getOrderIssues({ page = 1, limit = 20 } = {}) {
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('limit', String(limit))
    return apiRequest(`/admin/order-issues?${params.toString()}`, {
      method: 'GET',
    })
  },

  updateOrderIssue(id, { status, resolution = '' }) {
    const trimmedResolution = String(resolution || '').trim()
    return apiRequest(`/admin/order-issues/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: {
        status: String(status || 'RESOLVED').toUpperCase(),
        ...(trimmedResolution ? { resolution: trimmedResolution } : {}),
      },
    })
  },

  // Couriers
  getCouriers() {
    return apiRequest('/couriers', { method: 'GET' })
  },

  createCourier({ name, phone = '', isActive = true }) {
    return apiRequest('/couriers', {
      method: 'POST',
      body: {
        name: String(name || '').trim(),
        ...(String(phone || '').trim() ? { phone: String(phone).trim() } : {}),
        isActive: Boolean(isActive),
      },
    })
  },

  updateCourier(id, { name, phone, isActive }) {
    const body = {}
    if (name !== undefined) body.name = String(name).trim()
    if (phone !== undefined) body.phone = String(phone).trim()
    if (isActive !== undefined) body.isActive = Boolean(isActive)
    return apiRequest(`/couriers/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body,
    })
  },

  deleteCourier(id) {
    return apiRequest(`/couriers/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
  },

  // Admin-only staff list for assignment dropdown
  async getStaffUsers() {
    const response = await apiRequest('/users?page=1&limit=100', {
      method: 'GET',
    })
    const rows = Array.isArray(response?.data) ? response.data : []
    return rows.filter((u) => {
      const r = String(u.role || '').toUpperCase()
      return ['ADMIN', 'SUPER_ADMIN', 'WORKER', 'EMPLOYEE', 'MODERATOR'].includes(r)
    })
  },
}

export default ordersApi
