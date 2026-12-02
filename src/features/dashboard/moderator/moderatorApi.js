import { apiRequest } from '../../../services/apiClient'
import {
  addActivityLog,
  getActivityLog,
  getStoredMagazines,
  getStoredMessages,
  saveStoredMagazines,
  saveStoredMessages,
} from '../../../utils/moderationStorage'
import {
  addFollowUpLog,
  assignDailyFollowUpBatch,
  assignUserFollowUp,
  getFollowUpAssignments,
  getFollowUpLogs,
  getFollowUpSettings,
  saveFollowUpSettings,
} from '../../../utils/followUpStorage'

export const moderatorApi = {
  // Author Applications API
  getAuthorApplications: ({ page = 1, limit = 20 } = {}) =>
    apiRequest(`/author-applications?page=${page}&limit=${limit}`, { method: 'GET' }),
  reviewAuthorApplication: ({ id, status, reviewNote = '' }) =>
    apiRequest(`/author-applications/${encodeURIComponent(id)}/review`, {
      method: 'PATCH',
      body: {
        status: String(status || '').toUpperCase(),
        reviewNote,
      },
    }),

  getSnapshot: () => ({
    magazines: getStoredMagazines(),
    messages: getStoredMessages(),
    activityLog: getActivityLog(),
    followUpSettings: getFollowUpSettings(),
    followUpAssignments: getFollowUpAssignments(),
    followUpLogs: getFollowUpLogs(),
  }),
  saveMagazines: (magazines) => {
    saveStoredMagazines(magazines)
    return magazines
  },
  saveMessages: (messages) => {
    saveStoredMessages(messages)
    return messages
  },
  logActivity: (entry) => addActivityLog(entry),
  saveFollowUpConfig: (settings) => saveFollowUpSettings(settings),
  assignFollowUp: (payload) => assignUserFollowUp(payload),
  assignDailyBatch: (payload) => assignDailyFollowUpBatch(payload),
  addFollowUpLog: (payload) => addFollowUpLog(payload),
}
