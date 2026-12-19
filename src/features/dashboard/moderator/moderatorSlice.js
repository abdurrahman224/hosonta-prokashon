import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { moderatorApi } from './moderatorApi'

export const fetchAuthorApplications = createAsyncThunk(
  'moderatorDashboard/fetchAuthorApplications',
  async ({ page = 1, limit = 20 } = {}, { rejectWithValue }) => {
    try {
      const response = await moderatorApi.getAuthorApplications({ page, limit })
      return {
        items: Array.isArray(response?.data) ? response.data : [],
        meta: response?.meta || null,
      }
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to load author applications.')
    }
  },
)

export const reviewAuthorApplication = createAsyncThunk(
  'moderatorDashboard/reviewAuthorApplication',
  async ({ id, status, reviewNote = '' }, { rejectWithValue }) => {
    try {
      const upperStatus = String(status || '').toUpperCase()
      const response = await moderatorApi.reviewAuthorApplication({
        id,
        status: upperStatus,
        reviewNote,
      })
      return {
        id,
        status: response?.data?.status || upperStatus,
        reviewNote: response?.data?.reviewNote ?? reviewNote,
        reviewedAt: response?.data?.reviewedAt || new Date().toISOString(),
        application: response?.data || null,
      }
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to review application.')
    }
  },
)

export const fetchModerationReviews = createAsyncThunk(
  'moderatorDashboard/fetchModerationReviews',
  async ({ page = 1, limit = 20, tab = 'pending' } = {}, { rejectWithValue }) => {
    try {
      const response = await moderatorApi.getModerationReviews({ page, limit, tab })
      return {
        items: Array.isArray(response?.data) ? response.data : [],
        meta: response?.meta || null,
        counts: response?.counts || null,
      }
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to load moderation reviews.')
    }
  },
)

export const moderateReviewEntry = createAsyncThunk(
  'moderatorDashboard/moderateReviewEntry',
  async ({ id, status, moderatorNote = '' }, { rejectWithValue }) => {
    try {
      const upperStatus = String(status || '').toUpperCase()
      const response = await moderatorApi.moderateReview({
        id,
        status: upperStatus,
        moderatorNote,
      })
      return {
        id,
        status: response?.data?.status || upperStatus,
        moderatorNote: response?.data?.moderatorNote ?? moderatorNote,
        review: response?.data || null,
      }
    } catch (error) {
      return rejectWithValue(error.message || 'Failed to update review status.')
    }
  },
)

export const fetchModeratorDashboardData = createAsyncThunk(
  'moderatorDashboard/fetchData',
  async () => moderatorApi.getSnapshot(),
)

function getInitialModeratorState() {
  return {
    authorApplications: [],
    authorApplicationsMeta: null,
    applicationsStatus: 'idle',
    applicationsError: null,
    moderationReviews: [],
    moderationReviewsMeta: null,
    moderationReviewCounts: null,
    reviewsModerationStatus: 'idle',
    reviewsModerationError: null,
    ...moderatorApi.getSnapshot(),
    status: 'idle',
    error: null,
  }
}

const moderatorSlice = createSlice({
  name: 'moderatorDashboard',
  initialState: getInitialModeratorState,
  reducers: {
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
      .addCase(fetchAuthorApplications.pending, (state) => {
        state.applicationsStatus = 'loading'
        state.applicationsError = null
      })
      .addCase(fetchAuthorApplications.fulfilled, (state, action) => {
        state.applicationsStatus = 'succeeded'
        state.authorApplications = action.payload.items
        state.authorApplicationsMeta = action.payload.meta
      })
      .addCase(fetchAuthorApplications.rejected, (state, action) => {
        state.applicationsStatus = 'failed'
        state.applicationsError = action.payload || action.error.message
      })
      .addCase(reviewAuthorApplication.fulfilled, (state, action) => {
        const { id, status, reviewNote, reviewedAt, application } = action.payload
        state.authorApplications = state.authorApplications.map((item) =>
          String(item.id) === String(id)
            ? { ...item, ...(application || {}), status, reviewNote, reviewedAt }
            : item,
        )
      })
      .addCase(fetchModerationReviews.pending, (state) => {
        state.reviewsModerationStatus = 'loading'
        state.reviewsModerationError = null
      })
      .addCase(fetchModerationReviews.fulfilled, (state, action) => {
        state.reviewsModerationStatus = 'succeeded'
        state.moderationReviews = action.payload.items
        state.moderationReviewsMeta = action.payload.meta
        state.moderationReviewCounts = action.payload.counts
      })
      .addCase(fetchModerationReviews.rejected, (state, action) => {
        state.reviewsModerationStatus = 'failed'
        state.reviewsModerationError = action.payload || action.error.message
      })
      .addCase(moderateReviewEntry.fulfilled, (state, action) => {
        const { id, status, moderatorNote, review } = action.payload
        state.moderationReviews = state.moderationReviews.map((item) =>
          String(item.id) === String(id)
            ? { ...item, ...(review || {}), status, moderatorNote }
            : item,
        )
      })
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
