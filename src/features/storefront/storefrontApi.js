import { apiRequest } from '../../services/apiClient'
import { flattenCategories, normalizeApiCategory } from '../dashboard/books/booksApi'
import { normalizeApiMagazine } from '../dashboard/magazines/magazinesApi'

export function normalizeStoreBook(raw) {
  if (!raw || typeof raw !== 'object') return null

  const availability = String(raw.availability || 'IN_STOCK').toUpperCase()
  const stock =
    raw.stock !== undefined && raw.stock !== null
      ? Number(raw.stock)
      : availability === 'OUT_OF_STOCK'
        ? 0
        : availability === 'LOW_STOCK'
          ? 3
          : 20

  const categoryLabel =
    raw.category?.nameBn || raw.category?.nameEn || raw.categoryName || ''
  const categoryList = [raw.category?.nameBn, raw.category?.nameEn]
    .map((v) => String(v || '').trim())
    .filter((v, idx, arr) => v && arr.indexOf(v) === idx)

  const authorName =
    raw.authorName || raw.author?.user?.name || raw.author?.name || 'লেখক'
  const publisherName =
    raw.publisher?.nameBn || raw.publisher?.nameEn || raw.publisherName || ''

  const price = Number(raw.price ?? 0)
  const discountPercent = Number(raw.discountPercent ?? 0)
  const salePrice =
    raw.salePrice !== undefined && raw.salePrice !== null
      ? Number(raw.salePrice)
      : Math.max(0, Math.round(price * (1 - discountPercent / 100)))

  const cover = raw.coverImageUrl || raw.cover || raw.image || ''
  const publishYear =
    raw.publishYear ??
    raw.publishedYear ??
    (raw.publishedAt ? new Date(raw.publishedAt).getFullYear() : '')

  return {
    ...raw,
    id: raw.id,
    title: raw.title || '',
    slug: raw.slug || '',
    author: authorName,
    authorName,
    authorId: raw.author?.id || raw.authorId || '',
    authorObj: raw.author || null,
    publisher: publisherName,
    publisherId: raw.publisher?.id || raw.publisherId || '',
    publisherObj: raw.publisher || null,
    category: categoryLabel,
    categoryId: raw.category?.id || raw.categoryId || '',
    categorySlug: raw.category?.slug || '',
    categoryObj: raw.category || null,
    categories: categoryList,
    price,
    discountPercent,
    salePrice,
    availability,
    stock,
    cover,
    coverImageUrl: cover,
    samplePdfUrl: raw.samplePdfUrl || '',
    description: raw.description || '',
    totalPages: raw.totalPages ?? null,
    translatorName: raw.translatorName || '',
    isbn: raw.isbn || '',
    coverType: raw.coverType || '',
    publishYear,
    publishedYear: publishYear,
    publishedAt: raw.publishedAt || null,
    bookImages: Array.isArray(raw.bookImages) ? raw.bookImages : [],
    relatedBooks: Array.isArray(raw.relatedBooks)
      ? raw.relatedBooks.map(normalizeStoreBook).filter(Boolean)
      : [],
    rating: raw.rating || null,
    status: 'published',
  }
}

export function normalizeStoreReview(raw) {
  if (!raw || typeof raw !== 'object') return null
  return {
    ...raw,
    id: raw.id,
    bookId: raw.bookId,
    userId: raw.userId || raw.user?.id || '',
    userName: raw.userName || raw.user?.name || raw.reviewerName || 'পাঠক',
    avatar: raw.avatar || raw.user?.avatarUrl || raw.user?.avatar || '',
    rating: Number(raw.rating ?? 0),
    title: raw.title || '',
    comment: raw.comment || raw.body || raw.content || '',
    images: Array.isArray(raw.images) ? raw.images : [],
    status: String(raw.status || 'approved').toLowerCase(),
    verifiedPurchase: Boolean(raw.verifiedPurchase),
    helpfulCount: Number(raw.helpfulCount ?? 0),
    helpfulBy: Array.isArray(raw.helpfulBy) ? raw.helpfulBy : [],
    reports: Array.isArray(raw.reports) ? raw.reports : [],
    createdAt: raw.createdAt || new Date().toISOString(),
  }
}

export function extractAuthorsFromBooks(bookList = []) {
  const map = new Map()
  bookList.forEach((book) => {
    const name = String(book.authorName || book.author || '').trim()
    const profileId = String(book.authorId || '').trim()
    const id = profileId || name
    if (!id || !name) return
    const existing = map.get(id)
    if (existing) {
      existing.booksCount += 1
      if (!existing.photo && (book.authorObj?.avatarUrl || book.coverImageUrl || book.cover)) {
        existing.photo = book.authorObj?.avatarUrl || book.coverImageUrl || book.cover || ''
      }
      return
    }
    map.set(id, {
      id,
      hasProfile: Boolean(profileId),
      name,
      slug: book.authorObj?.slug || '',
      bio: book.authorObj?.bio || '',
      photo: book.authorObj?.avatarUrl || book.coverImageUrl || book.cover || '',
      booksCount: 1,
    })
  })
  return Array.from(map.values())
}

export const storefrontApi = {
  getHealth() {
    return apiRequest('/health', { method: 'GET', auth: false })
  },

  getPublicSettings() {
    return apiRequest('/settings/public', { method: 'GET', auth: false })
  },

  async getCategories() {
    const response = await apiRequest('/categories', { method: 'GET', auth: false })
    const rawList = Array.isArray(response?.data) ? response.data : []
    return {
      ...response,
      data: rawList.map((c) => normalizeApiCategory(c)).filter(Boolean),
      flat: flattenCategories(rawList),
    }
  },

  async getStoreBooks({
    page = 1,
    limit = 20,
    sort = 'newest',
    search = '',
    categoryId = '',
    publisherId = '',
  } = {}) {
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('limit', String(limit))
    if (sort) params.set('sort', String(sort))
    if (String(search || '').trim()) params.set('search', String(search).trim())
    if (categoryId) params.set('categoryId', String(categoryId))
    if (publisherId) params.set('publisherId', String(publisherId))

    const response = await apiRequest(`/store/books?${params.toString()}`, {
      method: 'GET',
      auth: false,
    })
    const items = Array.isArray(response?.data) ? response.data : []
    return {
      ...response,
      data: items.map(normalizeStoreBook).filter(Boolean),
      meta: response?.meta || null,
    }
  },

  async getStoreBookBySlug(slug) {
    const response = await apiRequest(
      `/store/books/${encodeURIComponent(slug)}`,
      { method: 'GET', auth: false },
    )
    return {
      ...response,
      data: response?.data ? normalizeStoreBook(response.data) : null,
    }
  },

  getPublicAuthorById(id) {
    return apiRequest(`/public/authors/${encodeURIComponent(id)}`, {
      method: 'GET',
      auth: false,
    })
  },

  async getBookReviews(bookId, { page = 1, limit = 20 } = {}) {
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('limit', String(limit))
    const response = await apiRequest(
      `/store/books/${encodeURIComponent(bookId)}/reviews?${params.toString()}`,
      { method: 'GET', auth: false },
    )
    const items = Array.isArray(response?.data) ? response.data : []
    return {
      ...response,
      data: items.map(normalizeStoreReview).filter(Boolean),
      meta: response?.meta || null,
    }
  },

  getBookReviewsSummary(bookId) {
    return apiRequest(
      `/store/books/${encodeURIComponent(bookId)}/reviews/summary`,
      { method: 'GET', auth: false },
    )
  },

  async getMagazines({ page = 1, limit = 50 } = {}) {
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('limit', String(limit))
    const response = await apiRequest(`/magazines?${params.toString()}`, {
      method: 'GET',
      auth: false,
    })
    const items = Array.isArray(response?.data) ? response.data : []
    return {
      ...response,
      data: items
        .map(normalizeApiMagazine)
        .filter((item) => item && item.status === 'PUBLISHED'),
      meta: response?.meta || null,
    }
  },

  async getMagazineById(id) {
    const response = await apiRequest(
      `/magazines/${encodeURIComponent(id)}`,
      { method: 'GET', auth: false },
    )
    return {
      ...response,
      data: response?.data ? normalizeApiMagazine(response.data) : null,
    }
  },

  submitContact({ name, email, subject, message, website = '' }) {
    const payload = {
      name: String(name || '').trim(),
      email: String(email || '').trim(),
      subject: String(subject || '').trim(),
      message: String(message || '').trim(),
    }
    if (String(website || '').trim()) {
      payload.website = String(website).trim()
    }
    return apiRequest('/contact', {
      method: 'POST',
      auth: false,
      body: payload,
    })
  },
}

export default storefrontApi
