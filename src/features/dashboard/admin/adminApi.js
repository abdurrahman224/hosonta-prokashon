import { addStoredShop, getStoredShops, updateStoredShop } from '../../../utils/shopStorage'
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

function getPayoutRows(response) {
  const data = response?.data
  const rows = Array.isArray(data)
    ? data
    : Array.isArray(data?.items)
      ? data.items
      : Array.isArray(data?.payouts)
        ? data.payouts
        : []

  return rows.map((payout) => {
    // Backend shape: author: { id (author profile id), user: { id, name, email } }
    const author = payout.author || {}
    const authorUser = author.user || payout.user || {}
    const rawStatus = String(payout.status || 'PENDING').toLowerCase()
    const status = rawStatus.charAt(0).toUpperCase() + rawStatus.slice(1)

    return {
      ...payout,
      id: String(payout.id),
      userId: String(author.id || payout.userId || ''),
      authorName: payout.authorName || authorUser.name || author.name || 'Author',
      authorEmail: payout.authorEmail || authorUser.email || author.email || '',
      method: payout.method || payout.paymentMethod || '',
      account: payout.account || payout.accountNo || payout.accountNumber || '',
      requestedAt: payout.requestedAt || payout.createdAt || '',
      amount: Number(payout.amount || 0),
      status,
    }
  })
}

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
  updateAuthorProfile: (id, body) =>
    apiRequest(`/authors/${encodeURIComponent(id)}/profile`, {
      method: 'PATCH',
      body,
    }),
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
  getPayouts: async ({ page = 1, limit = 100 } = {}) =>
    getPayoutRows(
      await apiRequest(`/payouts?page=${page}&limit=${limit}`, { method: 'GET' }),
    ),
  updatePayout: ({ id, status, adminNote = '' }) => {
    const normalizedStatus = String(status || '').toUpperCase()
    // Backend flow: PENDING -> APPROVED | REJECTED, APPROVED -> PAID | REJECTED.
    if (!['APPROVED', 'PAID', 'REJECTED'].includes(normalizedStatus)) {
      throw new Error('Payout status must be APPROVED, PAID or REJECTED.')
    }
    return apiRequest(`/payouts/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: {
        status: normalizedStatus,
        ...(String(adminNote || '').trim()
          ? { adminNote: String(adminNote).trim() }
          : {}),
      },
    })
  },

  // Per-book royalty breakdown (copies sold, royalty earned). Totals are in `meta`.
  getBookRoyalties: ({ page = 1, limit = 100, authorId, search } = {}) => {
    const params = new URLSearchParams({ page: String(page), limit: String(limit) })
    if (authorId) params.set('authorId', String(authorId))
    if (search) params.set('search', String(search))
    return apiRequest(`/admin/royalties/books?${params.toString()}`, { method: 'GET' })
  },

  // Settings
  getSetting: (key) =>
    apiRequest(`/settings/${encodeURIComponent(key)}`, { method: 'GET' }),
  updateSetting: (key, value) =>
    apiRequest(`/settings/${encodeURIComponent(key)}`, {
      method: 'PUT',
      body: { value },
    }),

  getPaymentRequests: () => getAllPaymentRequests(),
  updatePayoutStatus: ({ id, status, adminNote = '' }) =>
    updatePaymentRequestStatus(id, status, adminNote),
  createDirectPayout: (payload) => addDirectAuthorPayment(payload),
}
