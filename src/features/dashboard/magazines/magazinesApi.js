import { apiRequest } from '../../../services/apiClient'

export function normalizeApiMagazine(raw) {
  if (!raw || typeof raw !== 'object') return null

  const summary = raw.summary ?? raw.excerpt ?? ''
  const coverUrl = raw.coverUrl ?? raw.image ?? raw.cover ?? ''
  const status = String(raw.status || 'PENDING').toUpperCase()
  const authorObj =
    raw.author && typeof raw.author === 'object' ? raw.author : null
  const authorName =
    authorObj?.name ||
    (typeof raw.author === 'string' ? raw.author : '') ||
    raw.authorName ||
    (raw.authorId ? `Author #${raw.authorId}` : 'Unknown Author')
  const rawDate = raw.publishedAt || raw.createdAt || raw.updatedAt || null

  return {
    ...raw,
    id: raw.id,
    title: raw.title || 'Untitled Magazine',
    category: raw.category || '',
    summary,
    excerpt: summary,
    description: summary || raw.content || '',
    coverUrl,
    image: coverUrl,
    cover: coverUrl,
    status,
    reviewNote: raw.reviewNote ?? null,
    authorId: raw.authorId || authorObj?.id || '',
    authorObj,
    authorName,
    author: authorName,
    publishedAt: raw.publishedAt || null,
    createdAt: raw.createdAt || null,
    updatedAt: raw.updatedAt || null,
    date: rawDate,
    content: raw.content || '',
  }
}

export const magazinesApi = {
  async getMagazines({ page = 1, limit = 20 } = {}) {
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('limit', String(limit))

    const response = await apiRequest(`/magazines?${params.toString()}`, {
      method: 'GET',
    })
    const rawList = Array.isArray(response?.data) ? response.data : []

    return {
      ...response,
      data: rawList.map(normalizeApiMagazine).filter(Boolean),
      meta: response?.meta || null,
    }
  },

  async getMagazineById(id) {
    const response = await apiRequest(
      `/magazines/${encodeURIComponent(id)}`,
      { method: 'GET' },
    )

    return {
      ...response,
      data: normalizeApiMagazine(response?.data),
    }
  },

  async reviewMagazine(id, { status, note = '' } = {}) {
    const trimmedNote = String(note ?? '').trim()
    const normalizedStatus = String(status || '').toUpperCase()
    if (!['PUBLISHED', 'REJECTED'].includes(normalizedStatus)) {
      throw new Error('Magazine review status must be PUBLISHED or REJECTED.')
    }
    const body = {
      status: normalizedStatus,
      ...(trimmedNote ? { note: trimmedNote } : {}),
    }

    const response = await apiRequest(
      `/magazines/${encodeURIComponent(id)}/review`,
      {
        method: 'PATCH',
        body,
      },
    )

    return {
      ...response,
      data: response?.data ? normalizeApiMagazine(response.data) : null,
    }
  },
}

export default magazinesApi
