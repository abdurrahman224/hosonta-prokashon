import { apiRequest } from '../../../services/apiClient'

export const messagesApi = {
  getMessages({ page = 1, limit = 20 } = {}) {
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('limit', String(limit))
    return apiRequest(`/messages?${params.toString()}`, { method: 'GET' })
  },

  getMessageById(id) {
    return apiRequest(`/messages/${encodeURIComponent(id)}`, { method: 'GET' })
  },

  updateMessageStatus(id, status) {
    return apiRequest(`/messages/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: {
        status: String(status || 'OPEN').toUpperCase(),
      },
    })
  },

  replyToMessage(id, reply) {
    return apiRequest(`/messages/${encodeURIComponent(id)}/reply`, {
      method: 'POST',
      body: {
        reply: String(reply || '').trim(),
      },
    })
  },
}

export default messagesApi
