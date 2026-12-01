import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { moderatorApi } from './moderatorApi'

export const fetchModeratorDashboardData = createAsyncThunk(
  'moderatorDashboard/fetchData',
  async () => moderatorApi.getSnapshot(),
)

function getInitialModeratorState() {
  return {
    ...moderatorApi.getSnapshot(),
    status: 'idle',
    error: null,
  }
}

const moderatorSlice = createSlice({
  name: 'moderatorDashboard',
  initialState: getInitialModeratorState,
  reducers: {
    authorApplicationsUpdated(state, action) {
      state.authorApplications = moderatorApi.saveApplications(action.payload)
    },
    magazinesUpdated(state, action) {
      state.magazines = moderatorApi.saveMagazines(action.payload)
    },
    moderationMessagesUpdated(state, action) {
      state.messages = moderatorApi.saveMessages(action.payload)
    },
    moderationActivityAdded(state, action) {
      state.activityLog = moderatorApi.logActivity(action.payload)
    },
    followUpSettingsSaved(state, action) {
      state.followUpSettings = moderatorApi.saveFollowUpConfig(action.payload)
    },
    userFollowUpAssigned(state, action) {
      moderatorApi.assignFollowUp(action.payload)
      Object.assign(state, {
        followUpAssignments: moderatorApi.getSnapshot().followUpAssignments,
      })
    },
    dailyFollowUpBatchAssigned(state, action) {
      moderatorApi.assignDailyBatch(action.payload)
      const snapshot = moderatorApi.getSnapshot()
      state.followUpAssignments = snapshot.followUpAssignments
      state.followUpSettings = snapshot.followUpSettings
    },
    followUpLogCreated(state, action) {
      moderatorApi.addFollowUpLog(action.payload)
      const snapshot = moderatorApi.getSnapshot()
      state.followUpLogs = snapshot.followUpLogs
      state.followUpAssignments = snapshot.followUpAssignments
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchModeratorDashboardData.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(fetchModeratorDashboardData.fulfilled, (state, action) => {
        state.status = 'succeeded'
        Object.assign(state, action.payload)
      })
      .addCase(fetchModeratorDashboardData.rejected, (state, action) => {
        state.status = 'failed'
        state.error = action.error.message || 'Failed to load moderator dashboard data.'
      })
  },
})

export const {
  authorApplicationsUpdated,
  magazinesUpdated,
  moderationMessagesUpdated,
  moderationActivityAdded,
  followUpSettingsSaved,
  userFollowUpAssigned,
  dailyFollowUpBatchAssigned,
  followUpLogCreated,
} = moderatorSlice.actions

export const selectModeratorDashboard = (state) => state.moderatorDashboard

export default moderatorSlice.reducer
