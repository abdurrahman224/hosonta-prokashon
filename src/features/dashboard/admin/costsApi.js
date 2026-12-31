import { apiRequest } from '../../../services/apiClient'
import { adminApi } from './adminApi'
import { booksApi } from '../books/booksApi'

function getArrayData(payload, endpoint) {
  if (!Array.isArray(payload?.data)) {
    throw new Error(`Invalid response from ${endpoint}.`)
  }
  return payload.data
}

function toApiDate(date) {
  return date && date.length === 10 ? `${date}T00:00:00.000Z` : date
}

export async function getCostBooks() {
  const limit = 100
  const firstPage = await booksApi.getBooks({ page: 1, limit })
  const books = Array.isArray(firstPage.data) ? [...firstPage.data] : []
  const totalPages = Math.max(1, Number(firstPage.meta?.totalPages) || 1)

  for (let page = 2; page <= totalPages; page += 1) {
    const payload = await booksApi.getBooks({ page, limit })
    books.push(...payload.data)
  }

  return books
    .map((book) => ({
      ...book,
      id: book.id ?? book._id,
      title: book.title || book.name || '',
    }))
    .filter((book) => book.id && book.title)
}

export async function getAllCosts() {
  const limit = 20
  const firstPage = await apiRequest(`/costs?page=1&limit=${limit}`, {
    method: 'GET',
  })
  const costs = getArrayData(firstPage, '/costs')
  const totalPages = Math.max(1, Number(firstPage.meta?.totalPages) || 1)

  for (let page = 2; page <= totalPages; page += 1) {
    const payload = await apiRequest(`/costs?page=${page}&limit=${limit}`, {
      method: 'GET',
    })
    costs.push(...getArrayData(payload, '/costs'))
  }

  return costs
}

export async function getCostEmployees() {
  const limit = 100
  const firstPage = await adminApi.getUsers({ page: 1, limit })
  const users = getArrayData(firstPage, '/users')
  const totalPages = Math.max(1, Number(firstPage.meta?.totalPages) || 1)

  for (let page = 2; page <= totalPages; page += 1) {
    const payload = await adminApi.getUsers({ page, limit })
    users.push(...getArrayData(payload, '/users'))
  }

  return users
    .map(user => {
      const rawRole = String(user.role || '').toUpperCase()
      return {
        ...user,
        id: user.id ?? user._id,
        role:
          rawRole === 'WORKER'
            ? 'employee'
            : rawRole === 'SUPER_ADMIN'
              ? 'admin'
              : rawRole.toLowerCase(),
      }
    })
    .filter(user => user.id && ['employee', 'admin'].includes(user.role))
}

export async function getBookProductionCosts() {
  const payload = await apiRequest('/costs/books', { method: 'GET' })
  const groups = getArrayData(payload, '/costs/books')

  return groups.flatMap(group => {
    const book = group?.book
    const entries = group?.entries
    const bookId = book?.id ?? book?._id
    if (!bookId || !Array.isArray(entries)) {
      throw new Error('Invalid response from /costs/books.')
    }

    return entries.map(entry => {
      if (!entry || typeof entry !== 'object') {
        throw new Error('Invalid response from /costs/books.')
      }
      return {
        ...entry,
        book,
        bookId,
        bookName: book.title || book.name || '',
      }
    })
  })
}

export async function getCostsSummary() {
  const payload = await apiRequest('/costs/summary', { method: 'GET' })
  if (!payload?.data || typeof payload.data !== 'object') {
    throw new Error('Invalid response from /costs/summary.')
  }
  return payload.data
}

const PRODUCTION_TYPES = [
  'PRINTING',
  'PAPER',
  'BINDING',
  'DESIGN',
  'EDITING',
  'TRANSPORT',
  'OTHER',
  'FULL', // one amount for the whole book
]

export function createBookCost({ bookId, productionType, amount, date, note, title }) {
  const normalizedType = String(productionType || '').toUpperCase()
  if (!PRODUCTION_TYPES.includes(normalizedType)) {
    throw new Error('Book production cost type is not supported by the API.')
  }
  return apiRequest('/costs/book', {
    method: 'POST',
    body: {
      bookId,
      productionType: normalizedType,
      amount,
      date: toApiDate(date),
      note,
      ...(String(title || '').trim() ? { title: String(title).trim() } : {}),
    },
  })
}

// Several cost types of one book, saved together or not at all.
export function createBookCostBreakdown({ bookId, date, items }) {
  return apiRequest('/costs/book/breakdown', {
    method: 'POST',
    body: {
      bookId,
      date: toApiDate(date),
      items: items.map(({ productionType, amount, title, note }) => ({
        productionType,
        amount,
        ...(String(title || '').trim() ? { title: String(title).trim() } : {}),
        ...(note ? { note } : {}),
      })),
    },
  })
}

export function createSalaryCost({ employeeId, amount, date, note, title }) {
  const trimmedTitle = String(title || '').trim()
  return apiRequest('/costs/salary', {
    method: 'POST',
    body: {
      employeeId,
      amount,
      date: toApiDate(date),
      note,
      ...(trimmedTitle ? { title: trimmedTitle } : {}),
    },
  })
}

// Salary/bonus payments recorded for one employee (newest first, all pages).
export async function getEmployeeSalaryCosts(employeeId) {
  const limit = 100
  const query = page =>
    `/costs?category=EMPLOYEE_SALARY&employeeId=${encodeURIComponent(employeeId)}&page=${page}&limit=${limit}`
  const firstPage = await apiRequest(query(1), { method: 'GET' })
  const costs = getArrayData(firstPage, '/costs')
  const totalPages = Math.max(1, Number(firstPage.meta?.totalPages) || 1)

  for (let page = 2; page <= totalPages; page += 1) {
    const payload = await apiRequest(query(page), { method: 'GET' })
    costs.push(...getArrayData(payload, '/costs'))
  }

  return costs
}

export function createMarketingCost({ title, amount, date, note }) {
  return apiRequest('/costs/marketing', {
    method: 'POST',
    body: { title, amount, date: toApiDate(date), note },
  })
}

export function updateCost(id, updates) {
  const body = { ...updates }
  if (body.productionType) {
    body.productionType = String(body.productionType).toUpperCase()
    if (!PRODUCTION_TYPES.includes(body.productionType)) {
      throw new Error('Book production cost type is not supported by the API.')
    }
  }
  if (body.date) body.date = toApiDate(body.date)
  return apiRequest(`/costs/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body,
  })
}

export function deleteCost(id) {
  return apiRequest(`/costs/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}
