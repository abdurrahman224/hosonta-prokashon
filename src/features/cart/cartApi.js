import { apiRequest } from '../../services/apiClient'

/** Signed-in user's cart on the server (so staff can see it). */
export const cartApi = {
  async get() {
    const response = await apiRequest('/cart', { method: 'GET' })
    return {
      items: Array.isArray(response?.data?.items) ? response.data.items : [],
      bundles: Array.isArray(response?.data?.bundles) ? response.data.bundles : [],
    }
  },
  replace(items, bundles = []) {
    return apiRequest('/cart', { method: 'PUT', body: { items, bundles } })
  },
}
