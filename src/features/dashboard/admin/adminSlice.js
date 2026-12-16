import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { adminApi } from './adminApi'

export const fetchAdminOverview = createAsyncThunk(
  'adminDashboard/fetchOverview',
  async (year = new Date().getFullYear(), { rejectWithValue }) => {
    try {
      const response = await adminApi.getDashboardOverview(year)
      return response?.data || null
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to load dashboard overview.')
    }
  },
)

export const fetchAdminAuthors = createAsyncThunk(
  'adminDashboard/fetchAuthors',
  async ({ page = 1, limit = 20 } = {}, { rejectWithValue }) => {
    try {
      const response = await adminApi.getAuthors({ page, limit })
      return {
        items: Array.isArray(response?.data) ? response.data : [],
        meta: response?.meta || null,
      }
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to load authors.')
    }
  },
)

export const fetchAdminAuthorsSummary = createAsyncThunk(
  'adminDashboard/fetchAuthorsSummary',
  async (_, { rejectWithValue }) => {
    try {
      const response = await adminApi.getAuthorsSummary()
      return response?.data || null
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to load authors summary.')
    }
  },
)

export const fetchAdminAuthorById = createAsyncThunk(
  'adminDashboard/fetchAuthorById',
  async (id, { rejectWithValue }) => {
    try {
      const response = await adminApi.getAuthorById(id)
      const data = response?.data
      return Array.isArray(data) ? data[0] || null : data || null
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to load author details.')
    }
  },
)

export const updateAdminAuthorStatus = createAsyncThunk(
  'adminDashboard/updateAuthorStatus',
  async ({ id, status }, { rejectWithValue }) => {
    try {
      const upperStatus = String(status || '').toUpperCase()
      const response = await adminApi.updateAuthorStatus({ id, status: upperStatus })
      const updated = response?.data
      return {
        id,
        status: updated?.status || upperStatus,
        author: Array.isArray(updated) ? updated[0] : updated,
      }
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to update author status.')
    }
  },
)

export const fetchAdminUsers = createAsyncThunk(
  'adminDashboard/fetchUsers',
  async ({ page = 1, limit = 20 } = {}, { rejectWithValue }) => {
    try {
      const response = await adminApi.getUsers({ page, limit })
      return {
        items: Array.isArray(response?.data) ? response.data : [],
        meta: response?.meta || null,
      }
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to load users.')
    }
  },
)

export const fetchAdminUsersSummary = createAsyncThunk(
  'adminDashboard/fetchUsersSummary',
  async (_, { rejectWithValue }) => {
    try {
      const response = await adminApi.getUsersSummary()
      return response?.data || null
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to load users summary.')
    }
  },
)

export const fetchAdminUserById = createAsyncThunk(
  'adminDashboard/fetchUserById',
  async (id, { rejectWithValue }) => {
    try {
      const response = await adminApi.getUserById(id)
      return response?.data || null
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to load user details.')
    }
  },
)

export const createAdminUser = createAsyncThunk(
  'adminDashboard/createUser',
  async (payload, { rejectWithValue }) => {
    try {
      const response = await adminApi.createUser(payload)
      return response?.data || null
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to create user.')
    }
  },
)

export const updateAdminUserStatus = createAsyncThunk(
  'adminDashboard/updateUserStatus',
  async ({ id, status }, { rejectWithValue }) => {
    try {
      const upperStatus = String(status || '').toUpperCase()
      const response = await adminApi.updateUserStatus({ id, status: upperStatus })
      return {
        id,
        status: response?.data?.status || upperStatus,
      }
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to update user status.')
    }
  },
)

export const updateAdminUserRole = createAsyncThunk(
  'adminDashboard/updateUserRole',
  async ({ id, role }, { rejectWithValue }) => {
    try {
      const upperRole = String(role || '').toUpperCase()
      const response = await adminApi.updateUserRole({ id, role: upperRole })
      return {
        id,
        role: response?.data?.role || upperRole,
      }
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to update user role.')
    }
  },
)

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
    overview: null,
    overviewStatus: 'idle',
    overviewError: null,
    authors: [],
    authorsMeta: null,
    authorsSummary: null,
    selectedAuthor: null,
    authorsStatus: 'idle',
    authorsError: null,
    users: [],
    usersMeta: null,
    usersSummary: null,
    selectedUser: null,
    usersStatus: 'idle',
    usersError: null,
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
    clearSelectedUser(state) {
      state.selectedUser = null
    },
    clearSelectedAuthor(state) {
      state.selectedAuthor = null
    },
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
      // Dashboard Overview
      .addCase(fetchAdminOverview.pending, (state) => {
        state.overviewStatus = 'loading'
        state.overviewError = null
      })
      .addCase(fetchAdminOverview.fulfilled, (state, action) => {
        state.overviewStatus = 'succeeded'
        state.overview = action.payload
      })
      .addCase(fetchAdminOverview.rejected, (state, action) => {
        state.overviewStatus = 'failed'
        state.overviewError = action.payload || action.error.message
      })
      // Authors
      .addCase(fetchAdminAuthors.pending, (state) => {
        state.authorsStatus = 'loading'
        state.authorsError = null
      })
      .addCase(fetchAdminAuthors.fulfilled, (state, action) => {
        state.authorsStatus = 'succeeded'
        state.authors = action.payload.items
        state.authorsMeta = action.payload.meta
      })
      .addCase(fetchAdminAuthors.rejected, (state, action) => {
        state.authorsStatus = 'failed'
        state.authorsError = action.payload || action.error.message
      })
      .addCase(fetchAdminAuthorsSummary.fulfilled, (state, action) => {
        state.authorsSummary = action.payload
      })
      .addCase(fetchAdminAuthorById.fulfilled, (state, action) => {
        state.selectedAuthor = action.payload
      })
      .addCase(updateAdminAuthorStatus.fulfilled, (state, action) => {
        const { id, status, author } = action.payload
        state.authors = state.authors.map((item) =>
          String(item.id) === String(id) ? { ...item, ...(author || {}), status } : item,
        )
        if (state.selectedAuthor && String(state.selectedAuthor.id) === String(id)) {
          state.selectedAuthor = { ...state.selectedAuthor, ...(author || {}), status }
        }
      })
      // Users
      .addCase(fetchAdminUsers.pending, (state) => {
        state.usersStatus = 'loading'
        state.usersError = null
      })
      .addCase(fetchAdminUsers.fulfilled, (state, action) => {
        state.usersStatus = 'succeeded'
        state.users = action.payload.items
        state.usersMeta = action.payload.meta
      })
      .addCase(fetchAdminUsers.rejected, (state, action) => {
        state.usersStatus = 'failed'
        state.usersError = action.payload || action.error.message
      })
      .addCase(fetchAdminUsersSummary.fulfilled, (state, action) => {
        state.usersSummary = action.payload
      })
      .addCase(fetchAdminUserById.fulfilled, (state, action) => {
        state.selectedUser = action.payload
      })
      .addCase(createAdminUser.fulfilled, (state, action) => {
        if (action.payload) {
          state.users = [action.payload, ...state.users]
          if (state.usersSummary) {
            state.usersSummary.totalUsers = Number(state.usersSummary.totalUsers || 0) + 1
          }
        }
      })
      .addCase(updateAdminUserStatus.fulfilled, (state, action) => {
        const { id, status } = action.payload
        state.users = state.users.map((u) => (String(u.id) === String(id) ? { ...u, status } : u))
        if (state.selectedUser && String(state.selectedUser.id) === String(id)) {
          state.selectedUser = { ...state.selectedUser, status }
        }
      })
      .addCase(updateAdminUserRole.fulfilled, (state, action) => {
        const { id, role } = action.payload
        state.users = state.users.map((u) => (String(u.id) === String(id) ? { ...u, role } : u))
        if (state.selectedUser && String(state.selectedUser.id) === String(id)) {
          state.selectedUser = { ...state.selectedUser, role }
        }
      })
      // Existing admin dashboard data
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
  clearSelectedUser,
  clearSelectedAuthor,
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
