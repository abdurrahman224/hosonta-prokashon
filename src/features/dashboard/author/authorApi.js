import { apiRequest } from '../../../services/apiClient'
import {
  normalizeApiBook,
  normalizeBookSubmission,
} from '../books/booksApi'
import { normalizeApiManuscript } from '../moderator/moderatorApi'

function createPageParams({ page = 1, limit = 20 } = {}) {
  const params = new URLSearchParams()
  params.set('page', String(page))
  params.set('limit', String(limit))
  return params
}

export const authorApi = {
  async getMyBooks({ page = 1, limit = 20 } = {}) {
    const response = await apiRequest(
      `/books/mine?${createPageParams({ page, limit })}`,
      { method: 'GET' },
    )
    return {
      ...response,
      data: Array.isArray(response?.data)
        ? response.data
            .map(raw => {
              const book = normalizeApiBook(raw)
              if (!book) return null
              return {
                ...book,
                status: String(book.status || '').toLowerCase(),
                coverImage: book.coverImageUrl,
                discountPrice: book.salePrice,
                royaltyPercent: book.royaltyRate,
                soldCopies: Number(raw.soldCopies ?? raw.sales?.copiesSold ?? 0),
                royaltyPerCopy: Number(raw.royaltyPerCopy ?? 0),
                rating: Number(raw.rating?.averageRating ?? raw.rating ?? 0),
                reviewCount: Number(raw.rating?.reviewCount ?? raw.reviewCount ?? 0),
                wishlistCount: Number(raw.wishlistCount ?? 0),
                views: Number(raw.views ?? 0),
              }
            })
            .filter(Boolean)
        : [],
      meta: response?.meta || null,
    }
  },
  async getMyManuscripts({ page = 1, limit = 20 } = {}) {
    const response = await apiRequest(
      `/manuscripts/me?${createPageParams({ page, limit })}`,
      { method: 'GET' },
    )
    return {
      ...response,
      data: Array.isArray(response?.data)
        ? response.data.map(normalizeApiManuscript).filter(Boolean)
        : [],
      meta: response?.meta || null,
    }
  },
  async getMyManuscriptById(id) {
    const response = await apiRequest(
      `/manuscripts/me/${encodeURIComponent(id)}`,
      { method: 'GET' },
    )
    return {
      ...response,
      data: response?.data ? normalizeApiManuscript(response.data) : null,
    }
  },
  async submitManuscript(payload) {
    const response = await apiRequest('/manuscripts', {
      method: 'POST',
      body: payload,
    })
    return {
      ...response,
      data: response?.data ? normalizeApiManuscript(response.data) : null,
    }
  },
  sendManuscriptFeedback(id, message) {
    return apiRequest(`/manuscripts/me/${encodeURIComponent(id)}/feedback`, {
      method: 'POST',
      body: { message: String(message || '').trim() },
    })
  },
  async resubmitManuscript(id, payload) {
    const response = await apiRequest(
      `/manuscripts/me/${encodeURIComponent(id)}/resubmit`,
      { method: 'PATCH', body: payload },
    )
    return {
      ...response,
      data: response?.data ? normalizeApiManuscript(response.data) : null,
    }
  },
  getMyBookSubmissions({ page = 1, limit = 20 } = {}) {
    return apiRequest(`/book-submissions/mine?${createPageParams({ page, limit })}`, {
      method: 'GET',
    }).then(response => ({
      ...response,
      data: Array.isArray(response?.data)
        ? response.data.map(normalizeBookSubmission).filter(Boolean)
        : [],
      meta: response?.meta || null,
    }))
  },
  createBookSubmission(payload) {
    return apiRequest('/book-submissions', { method: 'POST', body: payload })
  },
  updateBookSubmission(id, payload) {
    return apiRequest(`/book-submissions/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: payload,
    })
  },
  getAuthorReviews({ page = 1, limit = 20 } = {}) {
    return apiRequest(
      `/reviews/author?${createPageParams({ page, limit })}`,
      { method: 'GET' },
    )
  },
  getMyAuthorProfile() {
    return apiRequest('/authors/me', { method: 'GET' })
  },
  updateMyAuthorProfile(payload) {
    // Links are validated with @IsUrl (protocol required): send null when empty
    // and add https:// when the author typed a bare domain.
    const normalizeLink = (value) => {
      const trimmed = value.trim()
      if (!trimmed) return null
      return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
    }
    const entries = Object.entries(payload || {}).filter(([, value]) => value !== undefined)
    if (entries.length === 0) {
      throw new Error('At least one author profile field is required.')
    }
    const body = Object.fromEntries(
      entries.map(([key, value]) => [
        key,
        key === 'avatarUrl'
          ? value === null || !String(value).trim()
            ? null
            : String(value).trim()
          : typeof value === 'string' && key.endsWith('Url')
            ? normalizeLink(value)
            : typeof value === 'string'
              ? value.trim()
              : value,
      ]),
    )
    return apiRequest('/authors/me', { method: 'PATCH', body })
  },
  agreeToPublishingTerms() {
    return apiRequest('/authors/me/agree-terms', { method: 'POST' })
  },
  getPublishingTermsStatus() {
    return apiRequest('/authors/me/terms-status', { method: 'GET' })
  },
  getAnalytics() {
    return apiRequest('/author/analytics', { method: 'GET' })
  },
  getMonthlyAnalytics(year = new Date().getFullYear()) {
    return apiRequest(
      `/author/analytics/monthly?year=${encodeURIComponent(year)}`,
      { method: 'GET' },
    )
  },
  getBookAnalytics() {
    return apiRequest('/author/analytics/books', { method: 'GET' })
  },
  createPayoutRequest({ amount, method, accountNo }) {
    return apiRequest('/payouts', {
      method: 'POST',
      body: { amount: Number(amount), method, accountNo: String(accountNo || '') },
    })
  },
  getMyPayouts({ page = 1, limit = 20, tab = 'all' } = {}) {
    const params = createPageParams({ page, limit })
    if (tab) params.set('tab', String(tab).toLowerCase())
    return apiRequest(`/payouts/me?${params.toString()}`, { method: 'GET' })
  },
  cancelPayoutRequest(id) {
    return apiRequest(`/payouts/${encodeURIComponent(id)}/cancel`, {
      method: 'POST',
    })
  },
}
