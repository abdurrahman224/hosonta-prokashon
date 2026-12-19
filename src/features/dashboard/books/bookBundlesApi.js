import { apiRequest } from '../../../services/apiClient'

function normalizeBundle(bundle) {
  if (!bundle || typeof bundle !== 'object') return null
  const items = Array.isArray(bundle.items) ? bundle.items : []
  return {
    ...bundle,
    id: String(bundle.id || ''),
    title: String(bundle.title || ''),
    slug: String(bundle.slug || ''),
    description: String(bundle.description || ''),
    discountType: String(bundle.discountType || 'PERCENTAGE').toUpperCase(),
    discountValue: Number(bundle.discountValue ?? 0),
    basePrice: Number(bundle.basePrice ?? 0),
    bundlePrice: Number(bundle.bundlePrice ?? 0),
    savings: Number(bundle.savings ?? 0),
    maxQuantity: Number(bundle.maxQuantity ?? 0),
    isActive: Boolean(bundle.isActive),
    isAvailable: Boolean(bundle.isAvailable),
    items: items.map((item) => ({
      ...item,
      id: String(item.id || ''),
      title: String(item.title || ''),
      salePrice: Number(item.salePrice ?? 0),
      stock: Number(item.stock ?? 0),
    })),
  }
}

export const bookBundlesApi = {
  async getPackages() {
    const response = await apiRequest('/packages', { method: 'GET' })
    const rows = Array.isArray(response?.data) ? response.data : []
    return { ...response, data: rows.map(normalizeBundle).filter(Boolean) }
  },

  async createPackage(payload) {
    const response = await apiRequest('/packages', {
      method: 'POST',
      body: payload,
    })
    return { ...response, data: normalizeBundle(response?.data) }
  },

  async updatePackage(id, payload) {
    const response = await apiRequest(`/packages/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: payload,
    })
    return { ...response, data: normalizeBundle(response?.data) }
  },
}
