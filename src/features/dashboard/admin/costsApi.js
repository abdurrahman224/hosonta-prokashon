import { apiRequest } from '../../../services/apiClient'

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
  const payload = await apiRequest('/costs/books', { method: 'GET' })
  return getArrayData(payload, '/costs/books')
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

export async function getCostsSummary() {
  const payload = await apiRequest('/costs/summary', { method: 'GET' })
  if (!payload?.data || typeof payload.data !== 'object') {
    throw new Error('Invalid response from /costs/summary.')
  }
  return payload.data
}

export function createBookCost({ bookId, productionType, amount, date, note }) {
  return apiRequest('/costs/book', {
    method: 'POST',
    body: {
      bookId,
      productionType,
      amount,
      date: toApiDate(date),
      note,
    },
  })
}

export function createSalaryCost({ employeeId, amount, date, note }) {
  return apiRequest('/costs/salary', {
    method: 'POST',
    body: { employeeId, amount, date: toApiDate(date), note },
  })
}

export function createMarketingCost({ title, amount, date, note }) {
  return apiRequest('/costs/marketing', {
    method: 'POST',
    body: { title, amount, date: toApiDate(date), note },
  })
}

export function updateCost(id, updates) {
  const body = { ...updates }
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
