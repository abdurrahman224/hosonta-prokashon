import { apiRequest } from '../../../services/apiClient'
import { normalizeApiPublisher } from '../publishers/publishersApi'

export const BOOK_AVAILABILITY_OPTIONS = [
  { value: 'IN_STOCK', label: 'In Stock' },
  { value: 'LOW_STOCK', label: 'Low Stock' },
  { value: 'OUT_OF_STOCK', label: 'Out of Stock' },
  { value: 'PRE_ORDER', label: 'Pre-Order' },
]

const BOOK_AVAILABILITY_VALUES = new Set(
  BOOK_AVAILABILITY_OPTIONS.map((option) => option.value),
)

export function getBookAvailability(book) {
  const availability = String(book?.availability || '').toUpperCase()
  if (BOOK_AVAILABILITY_VALUES.has(availability)) return availability

  const stockValue = Number(book?.stock ?? 0)
  const stock = Number.isFinite(stockValue) ? stockValue : 0
  const alertValue = Number(book?.alertLimit ?? book?.lowStockLimit ?? 5)
  const alertLimit = Number.isFinite(alertValue) ? alertValue : 5

  if (stock <= 0) return 'OUT_OF_STOCK'
  if (stock <= alertLimit) return 'LOW_STOCK'
  return 'IN_STOCK'
}

export function normalizeApiCategory(cat, parent = null) {
  if (!cat || typeof cat !== 'object') return null
  return {
    id: cat.id,
    nameBn: cat.nameBn || cat.nameEn || '',
    nameEn: cat.nameEn || cat.nameBn || '',
    slug: cat.slug || '',
    imageUrl: cat.imageUrl || null,
    parentId: cat.parentId ?? parent?.id ?? null,
    parentName: parent ? parent.nameBn || parent.nameEn || '' : '',
    bookCount: Number(cat.bookCount ?? 0),
    children: Array.isArray(cat.children)
      ? cat.children.map((child) => normalizeApiCategory(child, cat)).filter(Boolean)
      : [],
  }
}

export function flattenCategories(categories = []) {
  const result = []
  const visit = (list, parent = null, depth = 0) => {
    list.forEach((item) => {
      const normalized = normalizeApiCategory(item, parent)
      if (!normalized) return
      result.push({ ...normalized, depth })
      if (normalized.children.length > 0) {
        visit(normalized.children, normalized, depth + 1)
      }
    })
  }
  visit(Array.isArray(categories) ? categories : [])
  return result
}

export function normalizeApiBook(raw) {
  if (!raw || typeof raw !== 'object') return null
  const categoryName =
    raw.category?.nameBn || raw.category?.nameEn || raw.categoryName || ''
  const publisherName =
    raw.publisher?.nameBn || raw.publisher?.nameEn || raw.publisherName || ''
  const authorName =
    raw.authorName || raw.author?.user?.name || raw.author?.name || ''
  const price = Number(raw.price ?? 0)
  const discountPercent = Number(raw.discountPercent ?? raw.discount ?? 0)
  const salePrice =
    raw.salePrice !== undefined && raw.salePrice !== null
      ? Number(raw.salePrice)
      : Math.max(0, Math.round(price * (1 - discountPercent / 100)))
  const wholesalePrice =
    raw.wholesalePrice !== undefined && raw.wholesalePrice !== null
      ? Number(raw.wholesalePrice)
      : null
  const royaltyRate =
    raw.royaltyRate !== undefined && raw.royaltyRate !== null
      ? Number(raw.royaltyRate)
      : null
  const imageUrls = Array.isArray(raw.bookImages)
    ? raw.bookImages
        .map((img) => (typeof img === 'string' ? img : img?.imageUrl || img?.url || ''))
        .filter(Boolean)
    : Array.isArray(raw.imageUrls)
      ? raw.imageUrls.filter(Boolean)
      : []

  const statusUpper = String(raw.status || 'DRAFT').toUpperCase()

  return {
    ...raw,
    id: raw.id,
    title: raw.title || '',
    slug: raw.slug || '',
    sku: raw.sku || '',
    isbn: raw.isbn || '',
    translatorName: raw.translatorName || '',
    description: raw.description || '',
    categoryId: raw.categoryId || raw.category?.id || '',
    categoryObj: raw.category || null,
    category: categoryName,
    publisherId: raw.publisherId || raw.publisher?.id || '',
    publisherObj: raw.publisher || null,
    publisher: publisherName,
    authorId: raw.authorId || raw.author?.id || '',
    authorObj: raw.author || null,
    authorName,
    author: authorName || 'Unknown Author',
    totalPages: Number(raw.totalPages ?? raw.pages ?? 0),
    pages: Number(raw.totalPages ?? raw.pages ?? 0),
    coverType: String(raw.coverType || 'PAPERBACK').toUpperCase(),
    publishYear: raw.publishYear ?? raw.publishedYear ?? null,
    publishedYear: raw.publishYear ?? raw.publishedYear ?? null,
    price,
    retailPrice: price,
    discountPercent,
    discount: discountPercent,
    offer: discountPercent,
    salePrice,
    wholesalePrice,
    royaltyRate,
    stock: Number(raw.stock ?? 0),
    preOrderReleaseDate: raw.preOrderReleaseDate || null,
    alertLimit: Number(raw.alertLimit ?? raw.lowStockLimit ?? 5),
    lowStockLimit: Number(raw.alertLimit ?? raw.lowStockLimit ?? 5),
    availability: raw.availability || '',
    coverImageUrl: raw.coverImageUrl || raw.cover || raw.image || '',
    cover: raw.coverImageUrl || raw.cover || raw.image || '',
    image: raw.coverImageUrl || raw.cover || raw.image || '',
    bookImages: Array.isArray(raw.bookImages) ? raw.bookImages : [],
    imageUrls,
    samplePdfUrl: raw.samplePdfUrl || '',
    status: statusUpper,
    isScheduled: statusUpper === 'SCHEDULED' || Boolean(raw.scheduledAt),
    scheduledAt: raw.scheduledAt || null,
    publishedAt: raw.publishedAt || null,
    createdAt: raw.createdAt || null,
    updatedAt: raw.updatedAt || null,
  }
}

export function normalizeBookHistoryEntry(entry) {
  if (!entry || typeof entry !== 'object') return null
  let changesList = []
  if (Array.isArray(entry.changes)) {
    changesList = entry.changes
  } else if (entry.changes && typeof entry.changes === 'object') {
    changesList = Object.entries(entry.changes).map(([field, value]) => {
      if (value && typeof value === 'object' && ('from' in value || 'to' in value)) {
        return { field, from: value.from ?? '—', to: value.to ?? '—' }
      }
      if (value && typeof value === 'object' && ('old' in value || 'new' in value)) {
        return { field, from: value.old ?? '—', to: value.new ?? '—' }
      }
      if (value && typeof value === 'object' && ('before' in value || 'after' in value)) {
        return { field, from: value.before ?? '—', to: value.after ?? '—' }
      }
      return {
        field,
        from: '—',
        to: typeof value === 'object' && value !== null ? JSON.stringify(value) : value,
      }
    })
  }

  return {
    ...entry,
    id: entry.id,
    bookId: entry.bookId,
    bookTitle: entry.book?.title || entry.bookTitle || 'Untitled Book',
    bookSku: entry.book?.sku || '',
    bookSlug: entry.book?.slug || '',
    action: String(entry.action || 'UPDATED').toLowerCase(),
    editedBy: entry.editor?.name || entry.editedBy || 'System',
    role: entry.editor?.role || entry.role || '',
    editedAt: entry.createdAt || entry.editedAt || null,
    changes: changesList,
  }
}

export function normalizeBookSubmission(raw) {
  if (!raw || typeof raw !== 'object') return null
  const book = raw.book || {}
  // The backend keeps the submitted book fields in the `submittedData` JSON column.
  const data =
    raw.submittedData && typeof raw.submittedData === 'object' ? raw.submittedData : {}
  const authorName =
    raw.authorName ||
    data.authorName ||
    book.authorName ||
    raw.author?.user?.name ||
    raw.author?.name ||
    raw.submittedBy?.name ||
    'Unknown Author'
  const categoryName =
    raw.category?.nameBn ||
    raw.category?.nameEn ||
    book.category?.nameBn ||
    book.category?.nameEn ||
    raw.categoryName ||
    ''
  const coverImageUrl = data.coverImageUrl || raw.coverImageUrl || book.coverImageUrl || raw.cover || ''
  return {
    ...data,
    ...raw,
    id: raw.id,
    bookId: raw.bookId || book.id || '',
    title: raw.title || data.title || book.title || 'Untitled Submission',
    author: authorName,
    authorName,
    categoryId: data.categoryId || raw.categoryId || '',
    publisherId: data.publisherId || raw.publisherId || '',
    category: categoryName || 'General',
    coverType: String(data.coverType || raw.coverType || 'PAPERBACK').toUpperCase(),
    totalPages: data.totalPages ?? raw.totalPages ?? null,
    discountPercent: Number(data.discountPercent ?? raw.discountPercent ?? 0),
    imageUrls: Array.isArray(data.imageUrls) ? data.imageUrls : [],
    price: Number(data.price ?? raw.price ?? book.price ?? 0),
    publishYear: data.publishYear ?? raw.publishYear ?? book.publishYear ?? null,
    publishedYear: data.publishYear ?? raw.publishYear ?? book.publishYear ?? raw.publishedYear ?? '—',
    description: data.description || raw.description || book.description || raw.note || '',
    coverImageUrl,
    cover: coverImageUrl,
    samplePdfUrl: data.samplePdfUrl || raw.samplePdfUrl || book.samplePdfUrl || '',
    status: String(raw.status || 'PENDING').toUpperCase(),
    reviewNote: raw.reviewNote || '',
    submittedAt: raw.createdAt || raw.submittedAt || null,
    reviewedAt: raw.reviewedAt || null,
  }
}

export const booksApi = {
  // Categories
  async getCategories() {
    const response = await apiRequest('/categories', { method: 'GET' })
    const rawList = Array.isArray(response?.data) ? response.data : []
    return {
      ...response,
      data: rawList.map((c) => normalizeApiCategory(c)).filter(Boolean),
    }
  },

  createCategory({ nameBn, nameEn, parentId, imageUrl }) {
    return apiRequest('/categories', {
      method: 'POST',
      body: {
        nameBn: String(nameBn || '').trim(),
        nameEn: String(nameEn || '').trim(),
        ...(parentId ? { parentId } : {}),
        ...(imageUrl ? { imageUrl } : {}),
      },
    })
  },

  /** `imageUrl`: a URL sets it, null removes it, undefined leaves it. */
  updateCategory(id, { nameBn, nameEn, parentId, clearParent = false, imageUrl }) {
    return apiRequest(`/categories/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: {
        nameBn: String(nameBn || '').trim(),
        nameEn: String(nameEn || '').trim(),
        ...(parentId ? { parentId } : clearParent ? { parentId: null } : {}),
        ...(imageUrl !== undefined ? { imageUrl } : {}),
      },
    })
  },

  deleteCategory(id) {
    return apiRequest(`/categories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
  },

  // Publishers lookup for book forms and filters (AddBook, BooksView, ManuscriptReview).
  // Uses /publishers/options, which authors and moderators can read too.
  async getPublishers() {
    const response = await apiRequest('/publishers/options', { method: 'GET' })
    const rawList = Array.isArray(response?.data) ? response.data : []
    return {
      ...response,
      data: rawList.map(normalizeApiPublisher).filter(Boolean),
    }
  },

  // Books CRUD
  async getBooks({ page = 1, limit = 20, search = '', categoryId = '', publisherId = '', status = '' } = {}) {
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('limit', String(limit))
    if (search.trim()) params.set('search', search.trim())
    if (categoryId) params.set('categoryId', categoryId)
    if (publisherId) params.set('publisherId', publisherId)
    if (status) params.set('status', String(status).toUpperCase())

    const response = await apiRequest(`/books?${params.toString()}`, { method: 'GET' })
    const items = Array.isArray(response?.data) ? response.data : []
    return {
      ...response,
      data: items.map(normalizeApiBook).filter(Boolean),
      meta: response?.meta || null,
    }
  },

  async getBookById(id) {
    const response = await apiRequest(`/books/${encodeURIComponent(id)}`, {
      method: 'GET',
    })
    return {
      ...response,
      data: normalizeApiBook(response?.data),
    }
  },

  async createBook(payload) {
    const response = await apiRequest('/books', {
      method: 'POST',
      body: payload,
    })
    return {
      ...response,
      data: normalizeApiBook(response?.data),
    }
  },

  async updateBook(id, payload) {
    const response = await apiRequest(`/books/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: payload,
    })
    return {
      ...response,
      data: normalizeApiBook(response?.data),
    }
  },

  async updateBookStatus(id, { status, scheduledAt }) {
    const body = {
      status: String(status || '').toUpperCase(),
      ...(scheduledAt ? { scheduledAt } : {}),
    }
    const response = await apiRequest(`/books/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body,
    })
    return {
      ...response,
      data: response?.data ? normalizeApiBook(response.data) : null,
    }
  },

  deleteBook(id) {
    return apiRequest(`/books/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
  },

  async getBooksHistory({ page = 1, limit = 20 } = {}) {
    const response = await apiRequest(`/books/history?page=${page}&limit=${limit}`, {
      method: 'GET',
    })
    const items = Array.isArray(response?.data) ? response.data : []
    return {
      ...response,
      data: items.map(normalizeBookHistoryEntry).filter(Boolean),
      meta: response?.meta || null,
    }
  },

  // Book Submissions
  async getBookSubmissions({ page = 1, limit = 20, status = '' } = {}) {
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('limit', String(limit))
    if (status) params.set('status', String(status).toUpperCase())

    const response = await apiRequest(`/book-submissions?${params.toString()}`, {
      method: 'GET',
    })
    const items = Array.isArray(response?.data) ? response.data : []
    return {
      ...response,
      data: items.map(normalizeBookSubmission).filter(Boolean),
      meta: response?.meta || null,
    }
  },

  reviewBookSubmission(id, { status, reviewNote = '' }) {
    return apiRequest(`/book-submissions/${encodeURIComponent(id)}/review`, {
      method: 'PATCH',
      body: {
        status: String(status || '').toUpperCase(),
        reviewNote: String(reviewNote || '').trim(),
      },
    })
  },
}

export default booksApi
