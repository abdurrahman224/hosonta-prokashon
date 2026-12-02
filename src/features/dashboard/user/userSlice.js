import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { getStoredSession, loginSuccess, loginUserThunk, logoutSuccess } from '../../auth/authSlice'
import { userApi } from './userApi'

export const fetchUserDashboardData = createAsyncThunk(
  'userDashboard/fetchData',
  async (userId) => userApi.getSnapshot(userId),
)

function getInitialUserState() {
  const session = getStoredSession()
  return {
    ...userApi.getSnapshot(session?.id),
    status: 'idle',
    error: null,
  }
}

const userSlice = createSlice({
  name: 'userDashboard',
  initialState: getInitialUserState,
  reducers: {
    addressesSaved(state, action) {
      const { userId, addresses } = action.payload
      state.addresses = userApi.saveAddresses(userId, addresses)
    },
    orderIssueSubmitted(state, action) {
      const { userId, orderId, issue } = action.payload
      state.orderIssues = userApi.saveOrderIssue(userId, orderId, issue)
    },
    authorApplicationSubmitted(state, action) {
      const { userId, application } = action.payload
      state.myAuthorApplication = userApi.submitAuthorApplication(userId, application)
    },
    magazineSubmitted(state, action) {
      const created = userApi.submitMagazine(action.payload)
      state.myMagazines = [created, ...state.myMagazines]
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginSuccess, (state, action) => {
        Object.assign(state, userApi.getSnapshot(action.payload?.id))
      })
      .addCase(loginUserThunk.fulfilled, (state, action) => {
        Object.assign(state, userApi.getSnapshot(action.payload?.user?.id))
      })
      .addCase(logoutSuccess, (state) => {
        Object.assign(state, userApi.getSnapshot(null))
      })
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
        state.error = action.error.message || 'Failed to load user dashboard data.'
      })
  },
})

export const {
  addressesSaved,
  orderIssueSubmitted,
  authorApplicationSubmitted,
  magazineSubmitted,
} = userSlice.actions

export const selectUserDashboard = (state) => state.userDashboard

export default userSlice.reducer
