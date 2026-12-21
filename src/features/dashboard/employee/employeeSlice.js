import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { employeeApi } from './employeeApi'

export const fetchEmployeeDashboardData = createAsyncThunk(
  'employeeDashboard/fetchData',
  async () => employeeApi.getSnapshot(),
)

function getInitialEmployeeState() {
  return {
    ...employeeApi.getSnapshot(),
    status: 'idle',
    error: null,
  }
}

const employeeSlice = createSlice({
  name: 'employeeDashboard',
  initialState: getInitialEmployeeState,
  reducers: {
    employeeProfileSaved(state, action) {
      const { employeeId, updates } = action.payload
      employeeApi.upsertProfile(employeeId, updates)
      Object.assign(state, employeeApi.getSnapshot())
    },
    employeeCheckedIn(state, action) {
      const { employeeId, note = '' } = action.payload
      employeeApi.checkIn(employeeId, note)
      Object.assign(state, employeeApi.getSnapshot())
    },
    employeeCheckedOut(state, action) {
      const { employeeId, note = '' } = action.payload
      employeeApi.checkOut(employeeId, note)
      Object.assign(state, employeeApi.getSnapshot())
    },
    websiteVisitRecorded(state, action) {
      const { employeeId, source = 'Website Portal' } = action.payload
      employeeApi.recordWebsiteVisit(employeeId, source)
      Object.assign(state, employeeApi.getSnapshot())
    },
    manualAttendanceSaved(state, action) {
      const { employeeId, record } = action.payload
      employeeApi.saveManualAttendance(employeeId, record)
      Object.assign(state, employeeApi.getSnapshot())
    },
    activityLogged(state, action) {
      const { employeeId, entry } = action.payload
      employeeApi.logActivity(employeeId, entry)
      Object.assign(state, employeeApi.getSnapshot())
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchEmployeeDashboardData.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(fetchEmployeeDashboardData.fulfilled, (state, action) => {
        state.status = 'succeeded'
        Object.assign(state, action.payload)
      })
      .addCase(fetchEmployeeDashboardData.rejected, (state, action) => {
        state.status = 'failed'
        state.error = action.error.message || 'Failed to load employee dashboard data.'
      })
  },
})

export const {
  employeeProfileSaved,
  employeeCheckedIn,
  employeeCheckedOut,
  websiteVisitRecorded,
  manualAttendanceSaved,
  activityLogged,
} = employeeSlice.actions

export const selectEmployeeDashboard = (state) => state.employeeDashboard

export default employeeSlice.reducer
