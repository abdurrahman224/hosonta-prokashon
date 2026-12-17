import { apiRequest } from '../../../services/apiClient'

/** Email service status and test send (admin). Settings live in backend env vars. */
export const mailApi = {
  getStatus() {
    return apiRequest('/admin/mail', { method: 'GET' })
  },
  sendTest(to) {
    const address = String(to || '').trim()
    return apiRequest('/admin/mail/test', {
      method: 'POST',
      body: address ? { to: address } : {},
    })
  },
}

export default mailApi
