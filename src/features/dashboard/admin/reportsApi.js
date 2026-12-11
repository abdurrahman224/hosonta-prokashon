import { apiRequest, downloadApiFile } from '../../../services/apiClient'

const REPORTS = {
  sales: '/reports/sales',
  topBooks: '/reports/top-books',
  stockValuation: '/reports/stock-valuation',
  authorRoyalties: '/reports/author-royalties',
  costs: '/reports/costs',
  reviews: '/reports/reviews',
}

export const reportsApi = {
  getReport(name) {
    const endpoint = REPORTS[name]
    if (!endpoint) throw new Error(`Unknown report: ${name}`)
    return apiRequest(endpoint, { method: 'GET' })
  },

  downloadReport(name) {
    const endpoint = REPORTS[name]
    if (!endpoint) throw new Error(`Unknown report: ${name}`)
    return downloadApiFile(`${endpoint}.csv`)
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
