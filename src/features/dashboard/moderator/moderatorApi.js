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

export function normalizeModerationReview(raw) {
  if (!raw || typeof raw !== 'object') return null

  const bookId = raw.bookId || raw.book?.id || ''
  const bookTitle =
    raw.book?.title ||
    raw.bookTitle ||
    (bookId ? `Book #${bookId}` : 'Untitled Book')
  const userName =
    raw.user?.name || raw.userName || raw.reviewerName || 'Reader'
  const reports = Array.isArray(raw.reports) ? raw.reports : []
  const reportCount = Number(
    raw.reportCount ?? raw._count?.reports ?? reports.length,
  )

  return {
    ...raw,
    id: raw.id,
    bookId,
    bookTitle,
    bookSlug: raw.book?.slug || '',
    userId: raw.userId || raw.user?.id || '',
    userName,
    userAvatar: raw.user?.avatarUrl || raw.userAvatar || '',
    rating: Number(raw.rating ?? 0),
    title: raw.title || '',
    comment: raw.comment || raw.content || raw.body || '',
    status: String(raw.status || 'PENDING').toUpperCase(),
    moderatorNote: raw.moderatorNote ?? raw.moderationNote ?? raw.note ?? '',
    reports,
    reportCount,
    verifiedPurchase: Boolean(raw.verifiedPurchase),
    createdAt: raw.createdAt || null,
    updatedAt: raw.updatedAt || null,
  }
}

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

  // Reviews Moderation API
  async getModerationReviews({ page = 1, limit = 20, tab = 'pending' } = {}) {
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('limit', String(limit))
    if (tab) params.set('tab', String(tab).toLowerCase())

    const response = await apiRequest(`/reviews/moderation?${params.toString()}`, {
      method: 'GET',
    })

    const rawItems = Array.isArray(response?.data)
      ? response.data
      : Array.isArray(response?.data?.items)
        ? response.data.items
        : Array.isArray(response?.data?.reviews)
          ? response.data.reviews
          : []

    const meta = response?.meta || response?.data?.meta || null
    const counts =
      response?.counts ||
      meta?.counts ||
      response?.data?.counts ||
      response?.summary ||
      null

    return {
      ...response,
      data: rawItems.map(normalizeModerationReview).filter(Boolean),
      meta,
      counts,
    }
  },

  async moderateReview({ id, status, moderatorNote = '' }) {
    const trimmedNote = String(moderatorNote || '').trim()
    const body = {
      status: String(status || '').toUpperCase(),
      ...(trimmedNote ? { moderatorNote: trimmedNote } : {}),
    }

    const response = await apiRequest(
      `/reviews/${encodeURIComponent(id)}/moderate`,
      {
        method: 'PATCH',
        body,
      },
    )

    return {
      ...response,
      data: response?.data ? normalizeModerationReview(response.data) : null,
    }
  },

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
