import { addStoredShop, getStoredShops, updateStoredShop } from '../../../data/shops'
import { apiRequest } from '../../../services/apiClient'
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
  // Dashboard Overview API
  getDashboardOverview: (year = new Date().getFullYear()) =>
    apiRequest(`/dashboard?year=${encodeURIComponent(year)}`, { method: 'GET' }),

  // Authors API
  getAuthors: ({ page = 1, limit = 20 } = {}) =>
    apiRequest(`/authors?page=${page}&limit=${limit}`, { method: 'GET' }),
  getAuthorsSummary: () =>
    apiRequest('/authors/summary', { method: 'GET' }),
  getAuthorById: (id) =>
    apiRequest(`/authors/${encodeURIComponent(id)}`, { method: 'GET' }),
  updateAuthorStatus: ({ id, status }) =>
    apiRequest(`/authors/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: { status: String(status || '').toUpperCase() },
    }),

  // Users API
  getUsers: ({ page = 1, limit = 20 } = {}) =>
    apiRequest(`/users?page=${page}&limit=${limit}`, { method: 'GET' }),
  getUsersSummary: () =>
    apiRequest('/users/summary', { method: 'GET' }),
  getUserById: (id) =>
    apiRequest(`/users/${encodeURIComponent(id)}`, { method: 'GET' }),
  createUser: ({ name, email, phone, role = 'WORKER' }) =>
    apiRequest('/users', {
      method: 'POST',
      body: {
        name: String(name || '').trim(),
        email: String(email || '').trim().toLowerCase(),
        phone: String(phone || '').trim(),
        role: String(role || 'WORKER').toUpperCase(),
      },
    }),
  updateUserStatus: ({ id, status }) =>
    apiRequest(`/users/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: { status: String(status || '').toUpperCase() },
    }),
  updateUserRole: ({ id, role }) =>
    apiRequest(`/users/${encodeURIComponent(id)}/role`, {
      method: 'PATCH',
      body: { role: String(role || '').toUpperCase() },
    }),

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
