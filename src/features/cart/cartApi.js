import { apiRequest } from '../../services/apiClient'

/** Signed-in user's cart on the server (so staff can see it). */
export const cartApi = {
  async get() {
    const response = await apiRequest('/cart', { method: 'GET' })
    return Array.isArray(response?.data?.items) ? response.data.items : []
  },
  replace(items) {
    return apiRequest('/cart', { method: 'PUT', body: { items } })
  },
}
