import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { authorApi } from './authorApi'

export const fetchAuthorDashboardData = createAsyncThunk(
  'authorDashboard/fetchData',
  async (userId) => ({
    manuscripts: authorApi.getManuscripts(),
    paymentRequests: authorApi.getPaymentRequests(userId),
  }),
)

const initialState = {
  manuscripts: authorApi.getManuscripts(),
  paymentRequests: authorApi.getPaymentRequests(),
  status: 'idle',
  error: null,
}

const authorSlice = createSlice({
  name: 'authorDashboard',
  initialState,
  reducers: {
    manuscriptsUpdated(state, action) {
      state.manuscripts = authorApi.saveManuscripts(action.payload)
    },
    manuscriptSubmitted(state, action) {
      const next = [action.payload, ...state.manuscripts]
      state.manuscripts = authorApi.saveManuscripts(next)
    },
    paymentRequested(state, action) {
      const created = authorApi.requestPayment(action.payload)
      state.paymentRequests = [created, ...state.paymentRequests]
    },
    paymentRequestCancelled(state, action) {
      state.paymentRequests = authorApi.cancelPayment(action.payload)
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAuthorDashboardData.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(fetchAuthorDashboardData.fulfilled, (state, action) => {
        state.status = 'succeeded'
        state.manuscripts = action.payload.manuscripts
        state.paymentRequests = action.payload.paymentRequests
      })
      .addCase(fetchAuthorDashboardData.rejected, (state, action) => {
        state.status = 'failed'
        state.error = action.error.message || 'Failed to load author dashboard data.'
      })
  },
})

export const {
  manuscriptsUpdated,
  manuscriptSubmitted,
  paymentRequested,
  paymentRequestCancelled,
} = authorSlice.actions

export const selectAuthorDashboard = (state) => state.authorDashboard
export const selectManuscripts = (state) => state.authorDashboard.manuscripts

export default authorSlice.reducer
