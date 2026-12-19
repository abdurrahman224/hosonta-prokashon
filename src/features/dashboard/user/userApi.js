import { apiRequest } from '../../../services/apiClient'
import { normalizeApiMagazine } from '../magazines/magazinesApi'

function normalizeOrderStatus(rawStatus) {
  const upper = String(rawStatus || 'NEW').toUpperCase()
  if (['CANCELLED', 'CANCELED'].includes(upper)) return 'cancelled'
  if (['DELIVERED', 'COMPLETED'].includes(upper)) return 'delivered'
  if (['SHIPPED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DISPATCHED'].includes(upper)) {
    return 'shipped'
  }
  if (['PROCESSING', 'CONFIRMED', 'APPROVED', 'PACKING', 'READY_TO_SHIP'].includes(upper)) {
    return 'processing'
  }
  return 'new'
}

export function normalizeOrderItem(item) {
  if (!item || typeof item !== 'object') return null
  const book = item.book && typeof item.book === 'object' ? item.book : null
  const qty = Number(item.quantity ?? item.qty ?? 1)
  const price = Number(
    item.unitPrice ??
      item.salePrice ??
      item.price ??
      book?.salePrice ??
      book?.price ??
      0,
  )
  return {
    ...item,
    bookId: item.bookId || book?.id || '',
    slug: book?.slug || item.slug || '',
    title: book?.title || item.title || item.bookTitle || 'Book',
    author:
      book?.authorName ||
      book?.author?.name ||
      book?.author ||
      item.author ||
      '',
    image:
      book?.coverImageUrl ||
      book?.cover ||
      item.coverImageUrl ||
      item.image ||
      item.cover ||
      '',
    cover:
      book?.coverImageUrl ||
      book?.cover ||
      item.coverImageUrl ||
      item.image ||
      item.cover ||
      '',
    quantity: qty,
    qty,
    price,
    book,
  }
}

export function normalizeMyOrder(raw) {
  if (!raw || typeof raw !== 'object') return null
  const rawItems = Array.isArray(raw.items)
    ? raw.items
    : Array.isArray(raw.orderItems)
      ? raw.orderItems
      : []
  const items = rawItems.map(normalizeOrderItem).filter(Boolean)
  const computedSubtotal = items.reduce(
    (sum, item) => sum + Number(item.price || 0) * Number(item.qty || 1),
    0,
  )
  const subtotal = Number(raw.subtotal ?? raw.itemsTotal ?? computedSubtotal)
  const deliveryCharge = Number(
    raw.deliveryCharge ?? raw.shippingCharge ?? raw.shippingFee ?? 0,
  )
  const discount = Number(raw.discount ?? raw.discountAmount ?? 0)
  const total = Number(
    raw.total ??
      raw.totalAmount ??
      raw.payableAmount ??
      Math.max(0, subtotal + deliveryCharge - discount),
  )

  const rawAddress =
    raw.address && typeof raw.address === 'object'
      ? raw.address
      : raw.shippingAddress && typeof raw.shippingAddress === 'object'
        ? raw.shippingAddress
        : null

  return {
    ...raw,
    id: raw.id,
    orderNumber: raw.orderNumber || raw.code || raw.id,
    userId: raw.userId || raw.user?.id || '',
    date: raw.createdAt || raw.orderDate || raw.date || '',
    rawStatus: String(raw.status || 'NEW').toUpperCase(),
    status: normalizeOrderStatus(raw.status),
    items,
    subtotal,
    deliveryCharge,
    discount,
    total,
    paymentMethod: String(raw.paymentMethod || 'COD').toUpperCase(),
    paymentStatus: String(raw.paymentStatus || '').toUpperCase(),
    shippingAddress: rawAddress || raw.shippingAddress || raw.address || '',
    customerName:
      rawAddress?.fullName ||
      raw.customerName ||
      raw.user?.name ||
      '',
    phone: rawAddress?.phone || raw.phone || raw.user?.phone || '',
    note: raw.note || raw.notes || '',
    cancelledAt: raw.cancelledAt || raw.canceledAt || null,
    deliveredAt: raw.deliveredAt || null,
    shippedAt: raw.shippedAt || null,
    approvedAt: raw.approvedAt || raw.confirmedAt || null,
  }
}

export function normalizeOrderTracking(raw) {
  if (!raw) return []
  const list = Array.isArray(raw)
    ? raw
    : Array.isArray(raw.timeline)
      ? raw.timeline
      : Array.isArray(raw.steps)
        ? raw.steps
        : Array.isArray(raw.history)
          ? raw.history
          : Array.isArray(raw.statusHistory)
            ? raw.statusHistory
            : Array.isArray(raw.events)
              ? raw.events
              : []

  return list
    .map((entry) => {
      if (!entry || typeof entry !== 'object') return null
      const statusUpper = String(entry.status || '').toUpperCase()
      const isDanger = ['CANCELLED', 'CANCELED', 'FAILED', 'RETURNED'].includes(
        statusUpper,
      )
      return {
        title: entry.title || entry.label || entry.status || 'Update',
        text: entry.description || entry.message || entry.note || entry.text || '',
        date: entry.createdAt || entry.at || entry.date || entry.timestamp || null,
        done: entry.done !== undefined ? Boolean(entry.done) : true,
        danger: Boolean(entry.danger) || isDanger,
      }
    })
    .filter(Boolean)
}

export function normalizeOrderIssue(raw) {
  if (!raw || typeof raw !== 'object') return null
  return {
    ...raw,
    id: raw.id,
    orderId: raw.orderId || raw.order?.id || '',
    subject: raw.subject || raw.reason || '',
    details: raw.details || raw.note || raw.description || '',
    status: String(raw.status || 'OPEN').toUpperCase(),
    resolutionNote: raw.resolutionNote || raw.adminNote || raw.note || '',
    createdAt: raw.createdAt || raw.submittedAt || null,
    updatedAt: raw.updatedAt || null,
  }
}

export function normalizeApiAddress(raw) {
  if (!raw || typeof raw !== 'object') return null
  const upperType = String(raw.type || 'HOME').toUpperCase()
  const label =
    upperType === 'OFFICE' ? 'অফিস' : upperType === 'OTHER' ? 'অন্যান্য' : 'বাড়ি'
  return {
    ...raw,
    id: raw.id,
    fullName: raw.fullName || raw.name || '',
    name: raw.fullName || raw.name || '',
    phone: raw.phone || '',
    division: raw.division || '',
    district: raw.district || '',
    upazila: raw.upazila || raw.area || raw.thana || '',
    area: raw.upazila || raw.area || raw.thana || '',
    thana: raw.upazila || raw.area || raw.thana || '',
    details: raw.details || raw.detail || raw.address || '',
    detail: raw.details || raw.detail || raw.address || '',
    type: upperType,
    label,
    isDefault: Boolean(raw.isDefault),
    createdAt: raw.createdAt || null,
  }
}

export function normalizeWishlistEntry(raw) {
  if (!raw) return null
  if (typeof raw === 'string') {
    return {
      id: raw,
      bookId: raw,
      title: '',
      author: '',
      authorName: '',
      cover: '',
      coverImageUrl: '',
      price: 0,
      discountPercent: 0,
      salePrice: 0,
      stock: 0,
      slug: '',
    }
  }
  const book = raw.book && typeof raw.book === 'object' ? raw.book : raw
  const bookId = book.id || raw.bookId || raw.id
  const price = Number(book.price ?? 0)
  const discountPercent = Number(book.discountPercent ?? 0)
  const salePrice =
    book.salePrice !== undefined && book.salePrice !== null
      ? Number(book.salePrice)
      : Math.max(0, Math.round(price * (1 - discountPercent / 100)))
  const availability = String(book.availability || 'IN_STOCK').toUpperCase()
  const stock =
    book.stock !== undefined && book.stock !== null
      ? Number(book.stock)
      : availability === 'OUT_OF_STOCK'
        ? 0
        : availability === 'LOW_STOCK'
          ? 3
          : 20
  const authorName =
    book.authorName || book.author?.user?.name || book.author?.name || book.author || ''
  const cover = book.coverImageUrl || book.cover || book.image || ''

  return {
    ...book,
    wishlistId: raw.id !== bookId ? raw.id : undefined,
    id: bookId,
    bookId,
    title: book.title || '',
    slug: book.slug || '',
    author: authorName || 'লেখক',
    authorName: authorName || 'লেখক',
    price,
    discountPercent,
    salePrice,
    availability,
    stock,
    cover,
    coverImageUrl: cover,
  }
}

export function normalizeMyReview(raw) {
  if (!raw || typeof raw !== 'object') return null
  const bookObj = raw.book && typeof raw.book === 'object' ? raw.book : null
  const bundleObj =
    raw.bundle && typeof raw.bundle === 'object' ? raw.bundle : null
  const bookId = raw.bookId || bookObj?.id || ''
  const bundleId = raw.bundleId || bundleObj?.id || ''
  const bundleTitle = bundleObj?.title || raw.bundleTitle || ''
  const bookTitle = bookObj?.title || raw.bookTitle || bundleTitle || 'Book'
  const statusLower = String(raw.status || 'PENDING').toLowerCase()
  return {
    ...raw,
    id: raw.id,
    bookId,
    bundleId,
    bundle: bundleObj
      ? { ...bundleObj, id: bundleId, title: bundleTitle, slug: bundleObj.slug || '' }
      : null,
    book: bookObj
      ? { ...bookObj, id: bookId, title: bookTitle, slug: bookObj.slug || '' }
      : bundleObj
        ? { id: bundleId, title: bundleTitle, slug: bundleObj.slug || '' }
        : { id: bookId, title: bookTitle, slug: raw.bookSlug || '' },
    productTitle: bookObj?.title || bundleTitle || bookTitle,
    bookTitle,
    rating: Number(raw.rating ?? 0),
    title: raw.title || '',
    comment: raw.comment || raw.body || raw.content || '',
    status: statusLower,
    moderatorNote:
      raw.moderatorNote ?? raw.moderationNote ?? raw.reviewNote ?? raw.note ?? '',
    createdAt: raw.createdAt || null,
    updatedAt: raw.updatedAt || null,
  }
}

export const userApi = {
  // Orders
  async createOrder({
    paymentMethod = 'COD',
    addressId,
    items = [],
    bundles = [],
    note = '',
  }) {
    const normalizedPaymentMethod = String(paymentMethod || 'COD').toUpperCase()
    if (!['COD', 'BKASH', 'NAGAD'].includes(normalizedPaymentMethod)) {
      throw new Error('Order payment method is not supported by the API.')
    }
    const trimmedNote = String(note || '').trim()
    const response = await apiRequest('/orders', {
      method: 'POST',
      body: {
        paymentMethod: normalizedPaymentMethod,
        addressId: String(addressId),
        items: items.map((item) => ({
          bookId: String(item.bookId),
          quantity: Number(item.quantity || 1),
        })),
        ...(bundles.length
          ? {
              bundles: bundles.map((bundle) => ({
                bundleId: String(bundle.bundleId),
                quantity: Number(bundle.quantity || 1),
              })),
            }
          : {}),
        ...(trimmedNote ? { note: trimmedNote } : {}),
      },
    })
    return {
      ...response,
      data: response?.data ? normalizeMyOrder(response.data) : null,
    }
  },

  async getMyOrders({ page = 1, limit = 50 } = {}) {
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('limit', String(limit))
    const response = await apiRequest(`/orders/me?${params.toString()}`, {
      method: 'GET',
    })
    const items = Array.isArray(response?.data) ? response.data : []
    return {
      ...response,
      data: items.map(normalizeMyOrder).filter(Boolean),
      meta: response?.meta || null,
    }
  },

  async getMyOrderById(id) {
    const response = await apiRequest(`/orders/me/${encodeURIComponent(id)}`, {
      method: 'GET',
    })
    return {
      ...response,
      data: response?.data ? normalizeMyOrder(response.data) : null,
    }
  },

  async getMyOrderTrack(id) {
    const response = await apiRequest(
      `/orders/me/${encodeURIComponent(id)}/track`,
      { method: 'GET' },
    )
    return {
      ...response,
      data: normalizeOrderTracking(response?.data),
      raw: response?.data ?? null,
    }
  },

  cancelMyOrder(orderId) {
    return apiRequest(`/orders/me/${encodeURIComponent(orderId)}/cancel`, {
      method: 'POST',
    })
  },

  async getMyOrderIssues({ page = 1, limit = 50 } = {}) {
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('limit', String(limit))
    const response = await apiRequest(`/orders/me/issues?${params.toString()}`, {
      method: 'GET',
    })
    const items = Array.isArray(response?.data) ? response.data : []
    return {
      ...response,
      data: items.map(normalizeOrderIssue).filter(Boolean),
      meta: response?.meta || null,
    }
  },

  async submitOrderIssue(orderId, { subject, details }) {
    const response = await apiRequest(
      `/orders/me/${encodeURIComponent(orderId)}/issues`,
      {
        method: 'POST',
        body: {
          subject: String(subject || '').trim(),
          details: String(details || '').trim(),
        },
      },
    )
    return {
      ...response,
      data: response?.data ? normalizeOrderIssue(response.data) : null,
    }
  },

  // Wishlist
  async getWishlist() {
    const response = await apiRequest('/wishlist', { method: 'GET' })
    const items = Array.isArray(response?.data) ? response.data : []
    return {
      ...response,
      data: items.map(normalizeWishlistEntry).filter(Boolean),
    }
  },

  addToWishlist(bookId) {
    return apiRequest(`/wishlist/${encodeURIComponent(bookId)}`, {
      method: 'POST',
    })
  },

  removeFromWishlist(bookId) {
    return apiRequest(`/wishlist/${encodeURIComponent(bookId)}`, {
      method: 'DELETE',
    })
  },

  // Addresses
  async getAddresses() {
    const response = await apiRequest('/addresses', { method: 'GET' })
    const items = Array.isArray(response?.data) ? response.data : []
    return {
      ...response,
      data: items.map(normalizeApiAddress).filter(Boolean),
    }
  },

  async createAddress({
    fullName,
    phone,
    division,
    district,
    upazila,
    details,
    type = 'HOME',
    isDefault = false,
  }) {
    const response = await apiRequest('/addresses', {
      method: 'POST',
      body: {
        fullName: String(fullName || '').trim(),
        phone: String(phone || '').trim(),
        division: String(division || '').trim(),
        district: String(district || '').trim(),
        upazila: String(upazila || '').trim(),
        details: String(details || '').trim(),
        type: String(type || 'HOME').toUpperCase(),
        isDefault: Boolean(isDefault),
      },
    })
    return {
      ...response,
      data: response?.data ? normalizeApiAddress(response.data) : null,
    }
  },

  async updateAddress(
    id,
    {
      fullName,
      phone,
      division,
      district,
      upazila,
      details,
      type = 'HOME',
      isDefault = false,
    },
  ) {
    const response = await apiRequest(`/addresses/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: {
        fullName: String(fullName || '').trim(),
        phone: String(phone || '').trim(),
        division: String(division || '').trim(),
        district: String(district || '').trim(),
        upazila: String(upazila || '').trim(),
        details: String(details || '').trim(),
        type: String(type || 'HOME').toUpperCase(),
        isDefault: Boolean(isDefault),
      },
    })
    return {
      ...response,
      data: response?.data ? normalizeApiAddress(response.data) : null,
    }
  },

  setDefaultAddress(id) {
    return apiRequest(`/addresses/${encodeURIComponent(id)}/default`, {
      method: 'PATCH',
    })
  },

  deleteAddress(id) {
    return apiRequest(`/addresses/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
  },

  // Magazines
  async getMyMagazines() {
    const response = await apiRequest('/magazines/me', { method: 'GET' })
    const items = Array.isArray(response?.data) ? response.data : []
    return {
      ...response,
      data: items.map(normalizeApiMagazine).filter(Boolean),
    }
  },

  async createMagazine({ title, category, summary, content, coverUrl = '' }) {
    const trimmedCover = String(coverUrl || '').trim()
    const response = await apiRequest('/magazines', {
      method: 'POST',
      body: {
        title: String(title || '').trim(),
        category: String(category || '').trim(),
        summary: String(summary || '').trim(),
        content: String(content || '').trim(),
        ...(trimmedCover ? { coverUrl: trimmedCover } : {}),
      },
    })
    return {
      ...response,
      data: response?.data ? normalizeApiMagazine(response.data) : null,
    }
  },

  async updateMagazine(id, { title, category, summary, content, coverUrl = '' }) {
    const trimmedCover = String(coverUrl || '').trim()
    const response = await apiRequest(`/magazines/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: {
        title: String(title || '').trim(),
        category: String(category || '').trim(),
        summary: String(summary || '').trim(),
        content: String(content || '').trim(),
        ...(trimmedCover ? { coverUrl: trimmedCover } : {}),
      },
    })
    return {
      ...response,
      data: response?.data ? normalizeApiMagazine(response.data) : null,
    }
  },

  deleteMagazine(id) {
    return apiRequest(`/magazines/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
  },

  // Reviews
  async getMyReviews({ page = 1, limit = 20, tab = 'all' } = {}) {
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('limit', String(limit))
    if (tab) params.set('tab', String(tab).toLowerCase())
    const response = await apiRequest(`/reviews/me?${params.toString()}`, {
      method: 'GET',
    })
    const items = Array.isArray(response?.data) ? response.data : []
    return {
      ...response,
      data: items.map(normalizeMyReview).filter(Boolean),
      meta: response?.meta || null,
    }
  },

  createReview({ bookId, rating, title = '', comment }) {
    const trimmedTitle = String(title || '').trim()
    return apiRequest('/reviews', {
      method: 'POST',
      body: {
        bookId: String(bookId),
        rating: Number(rating),
        ...(trimmedTitle ? { title: trimmedTitle } : {}),
        comment: String(comment || '').trim(),
      },
    })
  },

  getMyBundleReview(bundleId) {
    return apiRequest(
      `/reviews/me/bundle/${encodeURIComponent(bundleId)}`,
      { method: 'GET' },
    ).then((response) => ({
      ...response,
      data: normalizeMyReview(response?.data || null),
    }))
  },

  createBundleReview({ bundleId, rating, title = '', comment }) {
    const trimmedTitle = String(title || '').trim()
    return apiRequest('/reviews', {
      method: 'POST',
      body: {
        bundleId: String(bundleId),
        rating: Number(rating),
        ...(trimmedTitle ? { title: trimmedTitle } : {}),
        comment: String(comment || '').trim(),
      },
    })
  },

  updateReview(id, { rating, title, comment }) {
    const body = {}
    if (rating !== undefined) body.rating = Number(rating)
    if (title !== undefined) {
      const trimmedTitle = String(title || '').trim()
      if (trimmedTitle) body.title = trimmedTitle
    }
    if (comment !== undefined) body.comment = String(comment || '').trim()
    return apiRequest(`/reviews/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body,
    })
  },

  reportReview(id, reason) {
    return apiRequest(`/reviews/${encodeURIComponent(id)}/report`, {
      method: 'POST',
      body: { reason: String(reason || '').trim() },
    })
  },

  deleteReview(id) {
    return apiRequest(`/reviews/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
  },

  // Profile
  getMyProfile() {
    return apiRequest('/users/me', { method: 'GET' })
  },

  updateMyProfile({ name, phone, avatarUrl, language = 'bn' }) {
    const trimmedAvatar = String(avatarUrl || '').trim()
    const trimmedPhone = String(phone || '').trim()
    // UpdateMeDTO accepts only http(s) or /uploads avatar URLs; generated
    // placeholder images (data: URLs) must not be sent back.
    const isStoredAvatar = /^(https?:\/\/|\/uploads\/)/.test(trimmedAvatar)
    return apiRequest('/users/me', {
      method: 'PATCH',
      body: {
        name: String(name || '').trim(),
        phone: trimmedPhone || null,
        ...(isStoredAvatar ? { avatarUrl: trimmedAvatar } : {}),
        ...(language ? { language } : {}),
      },
    })
  },

  deleteMyAvatar() {
    return apiRequest('/users/me/avatar', { method: 'DELETE' })
  },

  changeMyPassword({ currentPassword, newPassword }) {
    return apiRequest('/users/me/change-password', {
      method: 'POST',
      body: { currentPassword, newPassword },
    })
  },

  // Author Application
  async getMyAuthorApplication() {
    try {
      const response = await apiRequest('/author-applications/me', {
        method: 'GET',
      })
      return {
        ...response,
        data: response?.data || null,
      }
    } catch (err) {
      const msg = String(err?.message || '').toLowerCase()
      if (msg.includes('not found') || msg.includes('404')) {
        return { success: true, data: null }
      }
      throw err
    }
  },

  submitAuthorApplication({
    fullName,
    email,
    phone,
    writingSince,
    address,
    primaryGenre,
    shortBio,
    writingSample,
  }) {
    const body = {
      fullName: String(fullName || '').trim(),
      email: String(email || '').trim().toLowerCase(),
      phone: String(phone || '').trim(),
      writingSince: String(writingSince || '').trim(),
      address: String(address || '').trim(),
      primaryGenre: String(primaryGenre || '').trim(),
      shortBio: String(shortBio || '').trim(),
      writingSample: String(writingSample || '').trim(),
    }
    return apiRequest('/author-applications', {
      method: 'POST',
      body,
    })
  },
}

export default userApi
