import { getAuthorApplications, saveAuthorApplications } from '../../../utils/userStorage'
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
// Future REST replacement: import { apiRequest } from '../../../services/apiClient'

export const moderatorApi = {
  getSnapshot: () => ({
    authorApplications: getAuthorApplications(),
    magazines: getStoredMagazines(),
    messages: getStoredMessages(),
    activityLog: getActivityLog(),
    followUpSettings: getFollowUpSettings(),
    followUpAssignments: getFollowUpAssignments(),
    followUpLogs: getFollowUpLogs(),
  }),
  saveApplications: (applications) => {
    saveAuthorApplications(applications)
    return applications
  },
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
