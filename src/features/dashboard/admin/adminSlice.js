import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { adminApi } from './adminApi'

export const fetchAdminDashboardData = createAsyncThunk(
  'adminDashboard/fetchData',
  async () => {
    const costs = adminApi.getCostsSnapshot()
    return {
      shops: adminApi.getShops(),
      duePayments: adminApi.getDuePayments(),
      paymentRequests: adminApi.getPaymentRequests(),
      ...costs,
    }
  },
)

function getInitialAdminState() {
  const costs = adminApi.getCostsSnapshot()
  return {
    shops: adminApi.getShops(),
    duePayments: adminApi.getDuePayments(),
    bookCosts: costs.bookCosts,
    authorCommissions: costs.authorCommissions,
    employeeExpenses: costs.employeeExpenses,
    marketingCosts: costs.marketingCosts,
    paymentRequests: adminApi.getPaymentRequests(),
    status: 'idle',
    error: null,
  }
}

const adminSlice = createSlice({
  name: 'adminDashboard',
  initialState: getInitialAdminState,
  reducers: {
    shopAdded(state, action) {
      const created = adminApi.createShop(action.payload)
      state.shops = [created, ...state.shops]
    },
    shopUpdated(state, action) {
      const { id, updates } = action.payload
      state.shops = adminApi.updateShop(id, updates)
    },
    duePaymentRecorded(state, action) {
      state.duePayments = adminApi.recordDuePayment(action.payload)
    },
    bookCostAdded(state, action) {
      const record = adminApi.addBookCost(action.payload)
      state.bookCosts = [record, ...state.bookCosts]
    },
    bookCostDeleted(state, action) {
      adminApi.deleteBookCost(action.payload)
      state.bookCosts = state.bookCosts.filter((item) => item.id !== action.payload)
    },
    authorCommissionAdded(state, action) {
      const record = adminApi.addAuthorCommission(action.payload)
      state.authorCommissions = [record, ...state.authorCommissions]
    },
    authorCommissionDeleted(state, action) {
      adminApi.deleteAuthorCommission(action.payload)
      state.authorCommissions = state.authorCommissions.filter((item) => item.id !== action.payload)
    },
    employeeExpenseAdded(state, action) {
      const record = adminApi.addEmployeeExpense(action.payload)
      state.employeeExpenses = [record, ...state.employeeExpenses]
    },
    employeeExpenseDeleted(state, action) {
      adminApi.deleteEmployeeExpense(action.payload)
      state.employeeExpenses = state.employeeExpenses.filter((item) => item.id !== action.payload)
    },
    marketingCostAdded(state, action) {
      const record = adminApi.addMarketingCost(action.payload)
      state.marketingCosts = [record, ...state.marketingCosts]
    },
    marketingCostDeleted(state, action) {
      adminApi.deleteMarketingCost(action.payload)
      state.marketingCosts = state.marketingCosts.filter((item) => item.id !== action.payload)
    },
    payoutStatusUpdated(state, action) {
      state.paymentRequests = adminApi.updatePayoutStatus(action.payload)
    },
    directPayoutCreated(state, action) {
      const record = adminApi.createDirectPayout(action.payload)
      state.paymentRequests = [record, ...state.paymentRequests]
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAdminDashboardData.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(fetchAdminDashboardData.fulfilled, (state, action) => {
        state.status = 'succeeded'
        Object.assign(state, action.payload)
      })
      .addCase(fetchAdminDashboardData.rejected, (state, action) => {
        state.status = 'failed'
        state.error = action.error.message || 'Failed to load admin dashboard data.'
      })
  },
})

export const {
  shopAdded,
  shopUpdated,
  duePaymentRecorded,
  bookCostAdded,
  bookCostDeleted,
  authorCommissionAdded,
  authorCommissionDeleted,
  employeeExpenseAdded,
  employeeExpenseDeleted,
  marketingCostAdded,
  marketingCostDeleted,
  payoutStatusUpdated,
  directPayoutCreated,
} = adminSlice.actions

export const selectAdminDashboard = (state) => state.adminDashboard
export const selectAdminShops = (state) => state.adminDashboard.shops
export const selectAdminPaymentRequests = (state) => state.adminDashboard.paymentRequests

export default adminSlice.reducer
