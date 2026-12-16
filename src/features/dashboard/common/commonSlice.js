import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { commonApi } from './commonApi'

export const fetchCommonDashboardData = createAsyncThunk(
  'commonDashboard/fetchData',
  async () => commonApi.getExpensesSnapshot(),
)

function getInitialCommonState() {
  return {
    language: commonApi.getLanguage(),
    ...commonApi.getExpensesSnapshot(),
    status: 'idle',
    error: null,
  }
}

const commonSlice = createSlice({
  name: 'commonDashboard',
  initialState: getInitialCommonState,
  reducers: {
    dashboardLanguageUpdated(state, action) {
      state.language = commonApi.saveLanguage(action.payload)
    },
    expenseProfileCreated(state, action) {
      commonApi.addProfile(action.payload)
      Object.assign(state, commonApi.getExpensesSnapshot())
    },
    expenseProfileDeleted(state, action) {
      commonApi.deleteProfile(action.payload)
      Object.assign(state, commonApi.getExpensesSnapshot())
    },
    expenseVendorCreated(state, action) {
      commonApi.addVendor(action.payload)
      Object.assign(state, commonApi.getExpensesSnapshot())
    },
    expenseEntryCreated(state, action) {
      commonApi.addEntry(action.payload)
      Object.assign(state, commonApi.getExpensesSnapshot())
    },
    expenseEntryUpdated(state, action) {
      const { entryId, patch } = action.payload
      commonApi.updateEntry(entryId, patch)
      Object.assign(state, commonApi.getExpensesSnapshot())
    },
    expenseEntryDeleted(state, action) {
      commonApi.deleteEntry(action.payload)
      Object.assign(state, commonApi.getExpensesSnapshot())
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCommonDashboardData.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(fetchCommonDashboardData.fulfilled, (state, action) => {
        state.status = 'succeeded'
        Object.assign(state, action.payload)
      })
      .addCase(fetchCommonDashboardData.rejected, (state, action) => {
        state.status = 'failed'
        state.error = action.error.message || 'Failed to load common dashboard data.'
      })
  },
})

export const {
  dashboardLanguageUpdated,
  expenseProfileCreated,
  expenseProfileDeleted,
  expenseVendorCreated,
  expenseEntryCreated,
  expenseEntryUpdated,
  expenseEntryDeleted,
} = commonSlice.actions

export const selectCommonDashboard = (state) => state.commonDashboard
export const selectDashboardLanguage = (state) => state.commonDashboard.language

export default commonSlice.reducer
