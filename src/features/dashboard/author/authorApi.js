import { getStoredManuscripts, saveStoredManuscripts } from '../../../utils/authorStorage'
import {
  addPaymentRequest,
  cancelPaymentRequest,
  getAllPaymentRequests,
} from '../../../utils/paymentStorage'
// Future REST replacement: import { apiRequest } from '../../../services/apiClient'

export const authorApi = {
  getManuscripts: () => getStoredManuscripts(),
  saveManuscripts: (manuscripts) => {
    saveStoredManuscripts(manuscripts)
    return manuscripts
  },
  getPaymentRequests: (userId) =>
    userId
      ? getAllPaymentRequests().filter((r) => String(r.userId) === String(userId))
      : getAllPaymentRequests(),
  requestPayment: (payload) => addPaymentRequest(payload),
  cancelPayment: (id) => {
    cancelPaymentRequest(id)
    return getAllPaymentRequests()
  },
}
