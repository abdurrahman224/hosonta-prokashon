import { apiRequest } from '../../../services/apiClient'

const BASE = '/courier-integrations'

export const COURIER_PROVIDERS = {
  STEADFAST: {
    label: 'Steadfast',
    tagline: 'Steadfast Courier (Packzy) merchant API',
    accent: 'emerald',
    fields: {
      apiKey: { label: 'API Key', placeholder: 'Steadfast API key' },
      secretKey: { label: 'Secret Key', placeholder: 'Steadfast secret key' },
    },
    help: 'Steadfast merchant panel → API → generate API Key and Secret Key.',
    /** Steadfast has no cancel API: parcels are cancelled in its panel. */
    cancelViaApi: false,
    panelName: 'Steadfast merchant panel (portal.packzy.com)',
    /** No price API: the charge comes from the admin's rate card. */
    priceFromApi: false,
  },
  PATHAO: {
    label: 'Pathao',
    tagline: 'Pathao Courier merchant API',
    accent: 'rose',
    fields: {
      clientId: { label: 'Client ID', placeholder: 'Merchant client ID' },
      clientSecret: { label: 'Client Secret', placeholder: 'Merchant client secret' },
      username: { label: 'Login Email', placeholder: 'Pathao merchant login email' },
      password: { label: 'Login Password', placeholder: 'Pathao merchant password' },
    },
    help: 'Pathao merchant panel → Developers API → enable to get Client ID and Secret. Username/password are your merchant login.',
    cancelViaApi: true,
    panelName: 'Pathao merchant panel',
    priceFromApi: true,
  },
}

export const DELIVERY_ZONES = [
  { value: 'INSIDE_DHAKA', label: 'Inside Dhaka' },
  { value: 'SUB_DHAKA', label: 'Dhaka suburbs (Savar, Gazipur, Narayanganj…)' },
  { value: 'OUTSIDE_DHAKA', label: 'Outside Dhaka' },
]

export const formatTaka = (value) =>
  `৳${Number(value || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`

/** Courier status → readable label and tone. */
export function courierStatusTone(status) {
  const s = String(status || '').toLowerCase()
  if (!s) return { label: 'Unknown', tone: 'slate' }
  if (s.includes('partial')) return { label: status, tone: 'amber' }
  if (s === 'delivered') return { label: 'Delivered', tone: 'emerald' }
  if (s.includes('cancel') || s.includes('fail') || s.includes('return')) {
    return { label: status, tone: 'rose' }
  }
  if (s.includes('approval') || s.includes('hold') || s.includes('unknown')) {
    return { label: status, tone: 'amber' }
  }
  return { label: status, tone: 'blue' }
}

export const courierApi = {
  // Admin settings
  listIntegrations() {
    return apiRequest(BASE, { method: 'GET' })
  },
  saveIntegration(provider, { isActive, sandbox, credentials, settings } = {}) {
    const cleanCredentials = Object.fromEntries(
      Object.entries(credentials || {})
        .map(([key, value]) => [key, key === 'password' ? String(value ?? '') : String(value ?? '').trim()])
        .filter(([, value]) => value !== ''),
    )
    return apiRequest(`${BASE}/${provider}`, {
      method: 'PUT',
      body: {
        ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
        ...(sandbox !== undefined ? { sandbox: Boolean(sandbox) } : {}),
        ...(Object.keys(cleanCredentials).length ? { credentials: cleanCredentials } : {}),
        ...(settings ? { settings } : {}),
      },
    })
  },
  setIntegrationStatus(provider, isActive) {
    return apiRequest(`${BASE}/${provider}/status`, {
      method: 'PATCH',
      body: { isActive: Boolean(isActive) },
    })
  },
  testIntegration(provider) {
    return apiRequest(`${BASE}/${provider}/test`, { method: 'POST' })
  },

  rotateWebhookSecret(provider) {
    return apiRequest(`${BASE}/${provider}/webhook-secret`, { method: 'POST' })
  },
  disableWebhook(provider) {
    return apiRequest(`${BASE}/${provider}/webhook-secret`, { method: 'DELETE' })
  },

  // Staff dispatch
  /** Books up to 10 orders per call using each order's saved address. */
  bulkCreateShipments({ provider, orderIds }) {
    return apiRequest(`${BASE}/shipments/bulk`, {
      method: 'POST',
      body: { provider, orderIds },
    })
  },
  listActive() {
    return apiRequest(`${BASE}/active`, { method: 'GET' })
  },
  getPathaoStores() {
    return apiRequest(`${BASE}/pathao/stores`, { method: 'GET' })
  },
  getPathaoCities() {
    return apiRequest(`${BASE}/pathao/cities`, { method: 'GET' })
  },
  getPathaoZones(cityId) {
    return apiRequest(`${BASE}/pathao/cities/${encodeURIComponent(cityId)}/zones`, {
      method: 'GET',
    })
  },
  getPathaoAreas(zoneId) {
    return apiRequest(`${BASE}/pathao/zones/${encodeURIComponent(zoneId)}/areas`, {
      method: 'GET',
    })
  },
  listShipments({ orderId, provider, search, page = 1, limit = 20 } = {}) {
    const params = new URLSearchParams({ page: String(page), limit: String(limit) })
    if (orderId) params.set('orderId', orderId)
    if (provider) params.set('provider', provider)
    if (search) params.set('search', search)
    return apiRequest(`${BASE}/shipments?${params.toString()}`, { method: 'GET' })
  },
  createShipment(body) {
    return apiRequest(`${BASE}/shipments`, { method: 'POST', body })
  },
  syncShipment(id) {
    return apiRequest(`${BASE}/shipments/${encodeURIComponent(id)}/sync`, {
      method: 'POST',
    })
  },
  syncOpenShipments() {
    return apiRequest(`${BASE}/shipments/sync-open`, { method: 'POST' })
  },
  /** Delivery charge before booking (Pathao price plan / Steadfast rate card). */
  quote(body) {
    return apiRequest(`${BASE}/quote`, { method: 'POST', body })
  },
  /**
   * Cancels a parcel before pickup. `cancelledInPanel` = already cancelled in
   * the courier's own panel (required for Steadfast, which has no cancel API).
   */
  cancelShipment(id, { reason, cancelOrder, cancelledInPanel } = {}) {
    return apiRequest(`${BASE}/shipments/${encodeURIComponent(id)}/cancel`, {
      method: 'POST',
      body: {
        ...(reason?.trim() ? { reason: reason.trim().slice(0, 200) } : {}),
        cancelOrder: Boolean(cancelOrder),
        cancelledInPanel: Boolean(cancelledInPanel),
      },
    })
  },
  detachShipment(id) {
    return apiRequest(`${BASE}/shipments/${encodeURIComponent(id)}/detach`, {
      method: 'POST',
    })
  },
}

export default courierApi
