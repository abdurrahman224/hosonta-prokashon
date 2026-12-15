import { apiRequest, downloadApiFile } from '../../../services/apiClient'

const REPORTS = {
  sales: '/reports/sales',
  topBooks: '/reports/top-books',
  stockValuation: '/reports/stock-valuation',
  authorRoyalties: '/reports/author-royalties',
  costs: '/reports/costs',
  reviews: '/reports/reviews',
}

// from/to are yyyy-mm-dd strings; empty values are left out.
function rangeQuery({ from = '', to = '' } = {}) {
  const query = new URLSearchParams()
  if (from) query.set('from', from)
  if (to) query.set('to', `${to}T23:59:59.999`)
  const text = query.toString()
  return text ? `?${text}` : ''
}

export const reportsApi = {
  getReport(name, range) {
    const endpoint = REPORTS[name]
    if (!endpoint) throw new Error(`Unknown report: ${name}`)
    return apiRequest(`${endpoint}${rangeQuery(range)}`, { method: 'GET' })
  },

  downloadReport(name, range) {
    const endpoint = REPORTS[name]
    if (!endpoint) throw new Error(`Unknown report: ${name}`)
    return downloadApiFile(`${endpoint}.csv${rangeQuery(range)}`)
  },

  downloadCostsCsv() {
    return downloadApiFile('/costs/export.csv')
  },

  downloadOrdersCsv(params = {}) {
    const query = new URLSearchParams({
      page: String(params.page || 1),
      limit: String(params.limit || 20),
      sort: String(params.sort || 'placedAt'),
    })
    return downloadApiFile(`/admin/orders/export.csv?${query.toString()}`)
  },

  downloadStockCsv(params = {}) {
    const query = new URLSearchParams({
      page: String(params.page || 1),
      limit: String(params.limit || 20),
    })
    return downloadApiFile(`/stock/export.csv?${query.toString()}`)
  },
}

export default reportsApi
