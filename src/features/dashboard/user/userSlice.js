import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { loginSuccess, loginUserThunk, logoutSuccess } from '../../auth/authSlice'
import { userApi } from './userApi'

export const fetchUserDashboardData = createAsyncThunk(
  'userDashboard/fetchData',
  async (_, { rejectWithValue }) => {
    try {
      const [addressesRes, issuesRes, authorAppRes, magazinesRes] =
        await Promise.all([
          userApi.getAddresses().catch(() => ({ data: [] })),
          userApi.getMyOrderIssues({ page: 1, limit: 50 }).catch(() => ({ data: [] })),
          userApi.getMyAuthorApplication().catch(() => ({ data: null })),
          userApi.getMyMagazines().catch(() => ({ data: [] })),
        ])
      const issuesMap = {}
      ;(Array.isArray(issuesRes?.data) ? issuesRes.data : []).forEach((issue) => {
        if (issue?.orderId && !issuesMap[issue.orderId]) {
          issuesMap[issue.orderId] = issue
        }
      })
      return {
        addresses: Array.isArray(addressesRes?.data) ? addressesRes.data : [],
        orderIssues: issuesMap,
        myAuthorApplication: authorAppRes?.data || null,
        myMagazines: Array.isArray(magazinesRes?.data) ? magazinesRes.data : [],
      }
    } catch (error) {
      return rejectWithValue(error?.message || 'Failed to load user dashboard data.')
    }
  },
)

const initialState = {
  addresses: [],
  orderIssues: {},
  myAuthorApplication: null,
  myMagazines: [],
  status: 'idle',
  error: null,
}

const userSlice = createSlice({
  name: 'userDashboard',
  initialState,
  reducers: {
    addressesUpdated(state, action) {
      state.addresses = Array.isArray(action.payload) ? action.payload : []
    },
    orderIssueUpdated(state, action) {
      const issue = action.payload
      if (issue?.orderId) {
        state.orderIssues = { ...state.orderIssues, [issue.orderId]: issue }
      }
    },
    authorApplicationUpdated(state, action) {
      state.myAuthorApplication = action.payload || null
    },
    magazinesUpdated(state, action) {
      state.myMagazines = Array.isArray(action.payload) ? action.payload : []
    },
  },
  extraReducers: (builder) => {
    const resetState = (state) => {
      state.addresses = []
      state.orderIssues = {}
      state.myAuthorApplication = null
      state.myMagazines = []
      state.status = 'idle'
      state.error = null
    }

    builder
      .addCase(loginSuccess, resetState)
      .addCase(loginUserThunk.fulfilled, resetState)
      .addCase(logoutSuccess, resetState)
      .addCase(fetchUserDashboardData.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(fetchUserDashboardData.fulfilled, (state, action) => {
        state.status = 'succeeded'
        Object.assign(state, action.payload)
      })
      .addCase(fetchUserDashboardData.rejected, (state, action) => {
        state.status = 'failed'
        state.error =
          action.payload || action.error?.message || 'Failed to load user dashboard data.'
      })
  },
})

export const {
  addressesUpdated,
  orderIssueUpdated,
  authorApplicationUpdated,
  magazinesUpdated,
} = userSlice.actions

export const selectUserDashboard = (state) => state.userDashboard

export default userSlice.reducer
