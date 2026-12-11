import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { FiDownload } from 'react-icons/fi'
import PageHeader from '../../../components/dashboard/PageHeader'
import { reportsApi } from '../../../features/dashboard/admin/reportsApi'

const reportOptions = [
  { id: 'sales', label: 'Sales' },
  { id: 'topBooks', label: 'Top Books' },
  { id: 'stockValuation', label: 'Stock Valuation' },
  { id: 'authorRoyalties', label: 'Author Royalties' },
  { id: 'costs', label: 'Costs' },
  { id: 'reviews', label: 'Reviews' },
]

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}

function getReportPayload(response) {
  return response?.data ?? response
}

function Reports() {
  const [reportId, setReportId] = useState('sales')
  const [reportData, setReportData] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isDownloading, setIsDownloading] = useState(false)

  useEffect(() => {
    let active = true
    setIsLoading(true)
    reportsApi
      .getReport(reportId)
      .then(response => {
        if (active) setReportData(getReportPayload(response))
      })
      .catch(error => {
        if (active) {
          setReportData(null)
          toast.error(error.message || 'Failed to load report.')
        }
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [reportId])

  const download = async (label, request) => {
    setIsDownloading(true)
    try {
      saveBlob(await request(), `${label.toLowerCase().replace(/\s+/g, '-')}.csv`)
    } catch (error) {
      toast.error(error.message || `Failed to export ${label.toLowerCase()}.`)
    } finally {
      setIsDownloading(false)
    }
  }

  const selected = reportOptions.find(item => item.id === reportId)

  return (
    <div className="space-y-5">
      <PageHeader
        title="রিপোর্ট"
        description="বিক্রয়, বই, স্টক, রয়্যালটি, খরচ ও রিভিউ রিপোর্ট দেখুন এবং CSV ডাউনলোড করুন।"
      />
      <section className="rounded-xl border border-dark/10 bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-sm font-semibold text-dark">
            Report
            <select
              value={reportId}
              onChange={event => setReportId(event.target.value)}
              className="rounded-lg border border-dark/15 bg-white px-3 py-2 text-sm"
            >
              {reportOptions.map(option => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={isDownloading}
            onClick={() => download(selected.label, () => reportsApi.downloadReport(reportId))}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-dark disabled:opacity-50"
          >
            <FiDownload />
            {isDownloading ? 'Exporting...' : `Export ${selected.label} CSV`}
          </button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2 border-t border-dark/10 pt-4">
          {[
            ['Costs', reportsApi.downloadCostsCsv],
            ['Orders', reportsApi.downloadOrdersCsv],
            ['Stock', reportsApi.downloadStockCsv],
          ].map(([label, request]) => (
            <button
              key={label}
              type="button"
              disabled={isDownloading}
              onClick={() => download(label, request)}
              className="inline-flex items-center gap-2 rounded-lg border border-dark/15 px-3 py-2 text-xs font-semibold text-dark hover:bg-cream disabled:opacity-50"
            >
              <FiDownload /> Export {label} CSV
            </button>
          ))}
        </div>
      </section>
      <section className="min-h-64 rounded-xl border border-dark/10 bg-white p-4 sm:p-5">
        <h2 className="font-heading text-lg font-bold text-dark">
          {selected.label} report
        </h2>
        {isLoading ? (
          <p className="py-12 text-center text-sm text-dark-muted">Loading report...</p>
        ) : reportData === null ? (
          <p className="py-12 text-center text-sm text-dark-muted">
            Report data is unavailable.
          </p>
        ) : (
          <pre className="mt-4 max-h-[60vh] overflow-auto rounded-lg bg-slate-950 p-4 text-xs leading-5 text-slate-100">
            {JSON.stringify(reportData, null, 2)}
          </pre>
        )}
      </section>
    </div>
  )
}

export default Reports
