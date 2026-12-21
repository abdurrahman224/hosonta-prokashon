import { apiRequest } from '../../../services/apiClient'

export function normalizeModerationReview(raw) {
  if (!raw || typeof raw !== 'object') return null

  const bookId = raw.bookId || raw.book?.id || ''
  const bundleId = raw.bundleId || raw.bundle?.id || ''
  const productTitle =
    raw.book?.title ||
    raw.bundle?.title ||
    raw.productTitle ||
    raw.bookTitle ||
    (bundleId ? `Package #${bundleId}` : bookId ? `Book #${bookId}` : 'Product')
  const bookTitle =
    productTitle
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
    bundleId,
    bookTitle,
    productTitle,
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
    verifiedPurchase: Boolean(
      raw.isVerifiedPurchase ?? raw.verifiedPurchase,
    ),
    createdAt: raw.createdAt || null,
    updatedAt: raw.updatedAt || null,
  }
}

export function normalizeApiManuscript(raw) {
  if (!raw || typeof raw !== 'object') return null

  const authorObj =
    raw.author && typeof raw.author === 'object' ? raw.author : null
  const authorName =
    raw.authorName ||
    authorObj?.name ||
    authorObj?.user?.name ||
    raw.submittedBy?.name ||
    (typeof raw.author === 'string' ? raw.author : '') ||
    'Unknown Author'
  const authorEmail =
    raw.authorEmail ||
    authorObj?.email ||
    authorObj?.user?.email ||
    raw.submittedBy?.email ||
    ''
  const authorAvatar =
    authorObj?.avatarUrl ||
    authorObj?.avatar ||
    authorObj?.user?.avatarUrl ||
    raw.authorAvatar ||
    ''
  const categoryName =
    raw.category?.nameBn ||
    raw.category?.nameEn ||
    raw.categoryName ||
    (typeof raw.category === 'string' ? raw.category : '') ||
    raw.type ||
    raw.genre ||
    'General'
  const fileUrl =
    raw.fileUrl ||
    raw.manuscriptUrl ||
    raw.documentUrl ||
    raw.pdfUrl ||
    raw.fileDataUrl ||
    ''
  const fileName =
    raw.fileName ||
    raw.originalFileName ||
    (fileUrl ? String(fileUrl).split('/').pop()?.split('?')[0] || 'Manuscript' : '')
  const fileType =
    raw.fileType ||
    raw.mimeType ||
    (String(fileName || fileUrl).toLowerCase().endsWith('.pdf')
      ? 'application/pdf'
      : '')
  // Backend field is `textContent`; older shapes kept as fallbacks.
  const textContent =
    raw.textContent ||
    raw.content ||
    raw.text ||
    raw.body ||
    raw.sampleExcerpt ||
    raw.excerpt ||
    ''
  const submitMode =
    String(raw.submitType || '').toUpperCase() === 'TEXT'
      ? 'text'
      : String(raw.submitType || '').toUpperCase() === 'FILE'
        ? 'file'
        : raw.submitMode || (fileUrl || fileName ? 'file' : 'text')
  // Backend returns feedback as a thread: feedbacks[] { message, user, createdAt }.
  const feedbacks = Array.isArray(raw.feedbacks) ? raw.feedbacks : []
  const latestFeedback = feedbacks.length
    ? feedbacks[feedbacks.length - 1]?.message || ''
    : ''
  const editorObj = raw.editor && typeof raw.editor === 'object' ? raw.editor : null

  return {
    ...raw,
    id: raw.id,
    title: raw.title || raw.bookTitle || 'Untitled Manuscript',
    type: categoryName,
    category: categoryName,
    summary: raw.summary || raw.subtitle || '',
    text: textContent,
    content: textContent,
    authorId: raw.authorId || authorObj?.id || raw.userId || '',
    authorName,
    authorEmail,
    authorAvatar,
    submitMode,
    fileUrl,
    fileName,
    fileSize: Number(raw.fileSize || 0),
    fileType,
    wordCount: Number(raw.wordCount || 0),
    pagesCount: Number(raw.pagesCount ?? raw.pageCount ?? raw.totalPages ?? 0),
    status: String(raw.status || 'SUBMITTED').toUpperCase(),
    feedbacks,
    feedback: latestFeedback || raw.reviewNote || raw.feedback || raw.note || '',
    reviewNote: latestFeedback || raw.reviewNote || raw.feedback || raw.note || '',
    editorId: raw.editorId || editorObj?.id || '',
    editorName: editorObj?.name || '',
    comments: raw.authorNote || raw.comments || '',
    submittedAt: raw.createdAt || raw.submittedAt || null,
    reviewedAt: raw.reviewedAt || null,
    updatedAt: raw.updatedAt || raw.reviewedAt || raw.createdAt || null,
  }
}

export const moderatorApi = {
  // Overview Queue Stats API
  getDashboardOverview: (year = new Date().getFullYear()) =>
    apiRequest(`/dashboard?year=${encodeURIComponent(year)}`, { method: 'GET' }),

  // Author Applications API
  getAuthorApplications: ({ page = 1, limit = 20 } = {}) =>
    apiRequest(`/author-applications?page=${page}&limit=${limit}`, { method: 'GET' }),
  reviewAuthorApplication: ({ id, status, reviewNote = '' }) =>
    apiRequest(`/author-applications/${encodeURIComponent(id)}/review`, {
      method: 'PATCH',
      body: {
        status: String(status || '').toUpperCase(),
        ...(String(reviewNote || '').trim()
          ? { reviewNote: String(reviewNote).trim() }
          : {}),
      },
    }),

  // Manuscripts API
  async getManuscripts({ page = 1, limit = 20, status = '' } = {}) {
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('limit', String(limit))
    if (status) params.set('status', String(status).toUpperCase())

    const response = await apiRequest(`/manuscripts?${params.toString()}`, {
      method: 'GET',
    })
    const rawItems = Array.isArray(response?.data) ? response.data : []
    const meta = response?.meta || null

    return {
      ...response,
      data: rawItems.map(normalizeApiManuscript).filter(Boolean),
      meta,
      stats: meta?.stats || response?.stats || null,
    }
  },

  async getManuscriptById(id) {
    const response = await apiRequest(`/manuscripts/${encodeURIComponent(id)}`, {
      method: 'GET',
    })
    return {
      ...response,
      data: response?.data ? normalizeApiManuscript(response.data) : null,
    }
  },

  async getEmployees({ page = 1, limit = 100 } = {}) {
    const response = await apiRequest(
      `/employees?page=${page}&limit=${limit}`,
      { method: 'GET' },
    )
    const rows = Array.isArray(response?.data) ? response.data : []
    return {
      ...response,
      data: rows
        .map((employee) => {
          const user =
            employee?.user && typeof employee.user === 'object'
              ? employee.user
              : employee
          const id = user?.id || employee?.userId || employee?.id
          if (!id) return null
          return {
            id,
            name: user?.name || employee?.name || user?.email || 'Employee',
            role: user?.role || employee?.role || 'WORKER',
            status: user?.status || employee?.status || 'ACTIVE',
          }
        })
        .filter(Boolean),
    }
  },

  // The API can assign or reassign an editor but cannot clear the assignment.
  async assignManuscript(id, editorId) {
    if (!editorId) {
      throw new Error('Select an editor to assign. Removing an editor is not supported.')
    }
    return apiRequest(`/manuscripts/${encodeURIComponent(id)}/assign`, {
      method: 'PATCH',
      body: { editorId: String(editorId) },
    })
  },

  async updateManuscriptStatus(id, { status, priority } = {}) {
    const normalizedStatus = String(status || '').toUpperCase()
    const normalizedPriority = priority ? String(priority).toUpperCase() : ''
    if (
      !['SUBMITTED', 'IN_REVIEW', 'REVISION_REQUESTED', 'APPROVED', 'REJECTED'].includes(
        normalizedStatus,
      )
    ) {
      throw new Error('Manuscript status is not supported by the API.')
    }
    if (
      normalizedPriority &&
      !['LOW', 'NORMAL', 'HIGH'].includes(normalizedPriority)
    ) {
      throw new Error('Manuscript priority is not supported by the API.')
    }
    const response = await apiRequest(`/manuscripts/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: {
        status: normalizedStatus,
        ...(normalizedPriority ? { priority: normalizedPriority } : {}),
      },
    })
    return {
      ...response,
      data: response?.data ? normalizeApiManuscript(response.data) : null,
    }
  },

  sendManuscriptFeedback(id, message) {
    return apiRequest(`/manuscripts/${encodeURIComponent(id)}/feedback`, {
      method: 'POST',
      body: { message: String(message || '').trim() },
    })
  },

  convertManuscriptToBook(id, { publisherId, categoryId }) {
    return apiRequest(
      `/manuscripts/${encodeURIComponent(id)}/convert-to-book`,
      {
        method: 'POST',
        body: { publisherId, categoryId },
      },
    )
  },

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

  getFollowUps({ page = 1, limit = 20 } = {}) {
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('limit', String(limit))
    return apiRequest(`/follow-ups?${params.toString()}`, { method: 'GET' })
  },

  getFollowUpCustomers({ page = 1, limit = 20 } = {}) {
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('limit', String(limit))
    return apiRequest(`/follow-ups/customers?${params.toString()}`, {
      method: 'GET',
    })
  },

  // Active workers/moderators a customer can be assigned to (MODERATION roles).
  // Returns [{ id, name, email, role }] with the role in frontend form.
  async getFollowUpAssignees() {
    const response = await apiRequest('/follow-ups/assignees', { method: 'GET' })
    const rows = Array.isArray(response?.data) ? response.data : []
    return rows.map((staff) => ({
      ...staff,
      apiRole: String(staff.role || '').toUpperCase(),
      role: String(staff.role || '').toUpperCase() === 'WORKER' ? 'employee' : 'moderator',
    }))
  },

  getFollowUpCustomer(customerId) {
    return apiRequest(`/follow-ups/${encodeURIComponent(customerId)}`, {
      method: 'GET',
    })
  },

  getFollowUpHistory(customerId) {
    return apiRequest(
      `/follow-ups/${encodeURIComponent(customerId)}/history`,
      { method: 'GET' },
    )
  },

  assignFollowUpCustomer(customerId, assignedToId) {
    return apiRequest(
      `/follow-ups/${encodeURIComponent(customerId)}/assign`,
      {
        method: 'POST',
        body: { assignedToId: String(assignedToId) },
      },
    )
  },

  createFollowUpLog(customerId, { note, status, nextFollowUpAt } = {}) {
    const normalizedStatus = String(status || '').toUpperCase()
    if (
      !['PENDING', 'CALLBACK_REQUESTED', 'INTERESTED', 'HOT_LEAD', 'PLACED_ORDER'].includes(
        normalizedStatus,
      )
    ) {
      throw new Error('Follow-up status is not supported by the API.')
    }
    return apiRequest(
      `/follow-ups/${encodeURIComponent(customerId)}/logs`,
      {
        method: 'POST',
        body: {
          note: String(note || '').trim(),
          status: normalizedStatus,
          ...(nextFollowUpAt ? { nextFollowUpAt } : {}),
        },
      },
    )
  },

  async moderateReview({ id, status, moderatorNote = '' }) {
    const trimmedNote = String(moderatorNote || '').trim()
    const body = {
      status: String(status || '').toUpperCase(),
      ...(trimmedNote ? { note: trimmedNote } : {}),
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

  // Follow-up progress for the signed-in staff member (GET /follow-ups/stats).
  // Returns { assigned, dueToday, completed, totalCalls, dailyTarget, remaining }.
  async getFollowUpStats({ date } = {}) {
    const params = new URLSearchParams()
    if (date) params.set('date', String(date))
    const query = params.toString()
    const response = await apiRequest(`/follow-ups/stats${query ? `?${query}` : ''}`, {
      method: 'GET',
    })
    const data = response?.data || {}
    return {
      assigned: Number(data.assigned || 0),
      dueToday: Number(data.dueToday || 0),
      completed: Number(data.completed || 0),
      totalCalls: Number(data.totalCalls || 0),
      dailyTarget: Number(data.dailyTarget || 0),
      remaining: Number(data.remaining || 0),
    }
  },

  // Legacy moderator-slice state (magazines/messages/follow-up plan) is only
  // read by unrouted pages. Magazines, messages and follow-ups now live in the
  // API, so these keep the slice working without loading local seed data.
  getSnapshot: () => ({
    magazines: [],
    messages: [],
    activityLog: [],
    followUpSettings: { dailyTarget: 0, assignedModeratorId: '', assignedModeratorName: '' },
    followUpAssignments: [],
    followUpLogs: [],
  }),
  saveMagazines: (magazines) => magazines,
  saveMessages: (messages) => messages,
  logActivity: () => [],
  saveFollowUpConfig: (settings) => settings,
  assignFollowUp: () => undefined,
  assignDailyBatch: () => undefined,
  addFollowUpLog: () => undefined,
}
