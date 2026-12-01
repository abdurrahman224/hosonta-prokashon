import { addStoredShop, getStoredShops, updateStoredShop } from '../../../data/shops'
import {
  addAuthorCommission,
  addBookCost,
  addEmployeeExpense,
  addMarketingCost,
  deleteAuthorCommission,
  deleteBookCost,
  deleteEmployeeExpense,
  deleteMarketingCost,
  getAuthorCommissions,
  getBookCosts,
  getEmployeeExpenses,
  getMarketingCosts,
} from '../../../utils/costStorage'
import {
  addDirectAuthorPayment,
  getAllPaymentRequests,
  updatePaymentRequestStatus,
} from '../../../utils/paymentStorage'
// Future REST replacement: import { apiRequest } from '../../../services/apiClient'

const DUE_PAYMENTS_KEY = 'hosonta_wholesale_due_payments_v1'

function readDuePayments() {
  try {
    const raw = localStorage.getItem(DUE_PAYMENTS_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export const adminApi = {
  // Shops & Wholesale
  getShops: () => getStoredShops(),
  createShop: (shopInput) => addStoredShop(shopInput),
  updateShop: (id, updates) => updateStoredShop(id, updates),
  getDuePayments: () => readDuePayments(),
  recordDuePayment: (receipt) => {
    const next = [receipt, ...readDuePayments()]
    localStorage.setItem(DUE_PAYMENTS_KEY, JSON.stringify(next))
    return next
  },

  // Costs & Expenses
  getCostsSnapshot: () => ({
    bookCosts: getBookCosts(),
    authorCommissions: getAuthorCommissions(),
    employeeExpenses: getEmployeeExpenses(),
    marketingCosts: getMarketingCosts(),
  }),
  addBookCost: (payload) => addBookCost(payload),
  deleteBookCost: (id) => deleteBookCost(id),
  addAuthorCommission: (payload) => addAuthorCommission(payload),
  deleteAuthorCommission: (id) => deleteAuthorCommission(id),
  addEmployeeExpense: (payload) => addEmployeeExpense(payload),
  deleteEmployeeExpense: (id) => deleteEmployeeExpense(id),
  addMarketingCost: (payload) => addMarketingCost(payload),
  deleteMarketingCost: (id) => deleteMarketingCost(id),

  // Author Payouts
  getPaymentRequests: () => getAllPaymentRequests(),
  updatePayoutStatus: ({ id, status, adminNote = '' }) =>
    updatePaymentRequestStatus(id, status, adminNote),
  createDirectPayout: (payload) => addDirectAuthorPayment(payload),
}
