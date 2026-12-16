import { apiRequest } from '../../../services/apiClient'

export function normalizeApiPublisher(raw) {
  if (!raw || typeof raw !== 'object') return null
  const nameBn = raw.nameBn || raw.name || raw.nameEn || ''
  const nameEn = raw.nameEn || raw.nameBn || raw.name || ''
  const logoUrl = raw.logoUrl || raw.logo || ''
  // Backend uses UserStatus (ACTIVE | SUSPENDED); the UI calls SUSPENDED 'INACTIVE'.
  const rawStatus = String(raw.status || 'ACTIVE').toUpperCase()
  const status = rawStatus === 'SUSPENDED' ? 'INACTIVE' : rawStatus

  return {
    ...raw,
    id: raw.id,
    nameBn,
    nameEn,
    name: nameBn || nameEn,
    code: raw.code || '',
    phone: raw.phone || '',
    email: raw.email || '',
    address: raw.address || '',
    website: raw.website || '',
    logoUrl,
    logo: logoUrl,
    description: raw.description || '',
    status,
    bookCount: Number(raw.bookCount ?? raw.stats?.titles ?? 0),
    createdAt: raw.createdAt || null,
    updatedAt: raw.updatedAt || null,
  }
}

export function normalizePublisherBook(raw) {
  if (!raw || typeof raw !== 'object') return null
  const price = Number(raw.price ?? 0)
  const salePrice =
    raw.salePrice !== undefined && raw.salePrice !== null
      ? Number(raw.salePrice)
      : price
  const coverImageUrl = raw.coverImageUrl || raw.cover || raw.image || ''

  return {
    ...raw,
    id: raw.id,
    title: raw.title || 'Untitled Book',
    slug: raw.slug || '',
    sku: raw.sku || '',
    authorName: raw.authorName || raw.author?.user?.name || raw.author || 'Unknown Author',
    author: raw.authorName || raw.author?.user?.name || raw.author || 'Unknown Author',
    stock: Number(raw.stock ?? 0),
    price,
    salePrice,
    status: String(raw.status || 'DRAFT').toUpperCase(),
    coverImageUrl,
    cover: coverImageUrl,
    publishedAt: raw.publishedAt || null,
  }
}

export function normalizePublisherDetail(raw) {
  const base = normalizeApiPublisher(raw)
  if (!base) return null

  const rawStats = raw.stats || {}
  const rawBooks = raw.books || {}
  const booksData = Array.isArray(rawBooks.data)
    ? rawBooks.data.map(normalizePublisherBook).filter(Boolean)
    : Array.isArray(raw.books)
      ? raw.books.map(normalizePublisherBook).filter(Boolean)
      : []

  return {
    ...base,
    stats: {
      titles: Number(rawStats.titles ?? base.bookCount ?? booksData.length),
      copiesInStock: Number(rawStats.copiesInStock ?? 0),
      stockValue: Number(rawStats.stockValue ?? 0),
    },
    books: {
      data: booksData,
      meta: rawBooks.meta || null,
    },
  }
}

export function normalizePublisherSummary(raw) {
  const data = raw && typeof raw === 'object' ? raw : {}
  return {
    totalPublishers: Number(data.totalPublishers ?? 0),
    totalTitles: Number(data.totalTitles ?? 0),
    totalCopies: Number(data.totalCopies ?? 0),
  }
}

function buildPublisherBody(input = {}) {
  const nameBn = String(input.nameBn ?? input.name ?? '').trim()
  const nameEn = String(input.nameEn || nameBn).trim()
  const code = String(input.code || '').trim()
  const phone = String(input.phone || '').trim()
  const email = String(input.email || '').trim()
  const address = String(input.address || '').trim()
  const website = String(input.website || '').trim()
  const logoUrl = String(input.logoUrl ?? input.logo ?? '').trim()
  const description = String(input.description || '').trim()
  const status =
    String(input.status || 'ACTIVE').toUpperCase() === 'INACTIVE' ||
    String(input.status || '').toUpperCase() === 'SUSPENDED'
      ? 'SUSPENDED'
      : 'ACTIVE'

  return {
    nameBn: nameBn || nameEn,
    nameEn: nameEn || nameBn,
    ...(code ? { code } : {}),
    ...(phone ? { phone } : {}),
    ...(email ? { email } : {}),
    ...(address ? { address } : {}),
    ...(website ? { website } : {}),
    ...(logoUrl ? { logoUrl } : {}),
    ...(description ? { description } : {}),
    status,
  }
}

export const publishersApi = {
  async getPublishers({ page = 1, limit = 20 } = {}) {
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('limit', String(limit))

    const response = await apiRequest(`/publishers?${params.toString()}`, {
      method: 'GET',
    })
    const rawList = Array.isArray(response?.data) ? response.data : []
    return {
      ...response,
      data: rawList.map(normalizeApiPublisher).filter(Boolean),
      meta: response?.meta || null,
    }
  },

  async getPublishersSummary() {
    const response = await apiRequest('/publishers/summary', {
      method: 'GET',
    })
    return {
      ...response,
      data: normalizePublisherSummary(response?.data),
    }
  },

  async getPublisherById(id, { page = 1, limit = 20 } = {}) {
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('limit', String(limit))

    const response = await apiRequest(
      `/publishers/${encodeURIComponent(id)}?${params.toString()}`,
      { method: 'GET' },
    )
    return {
      ...response,
      data: normalizePublisherDetail(response?.data),
    }
  },

  async createPublisher(payload) {
    const response = await apiRequest('/publishers', {
      method: 'POST',
      body: buildPublisherBody(payload),
    })
    return {
      ...response,
      data: normalizeApiPublisher(response?.data),
    }
  },

  async updatePublisher(id, payload) {
    const response = await apiRequest(`/publishers/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: buildPublisherBody(payload),
    })
    return {
      ...response,
      data: normalizeApiPublisher(response?.data),
    }
  },

  deletePublisher(id) {
    return apiRequest(`/publishers/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
  },
}

export default publishersApi
