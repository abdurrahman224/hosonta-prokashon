import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { FiDownload } from 'react-icons/fi'
import PageHeader from '../../../components/dashboard/PageHeader'
import { reportsApi } from '../../../features/dashboard/admin/reportsApi'
import { formatCurrency } from '../../../utils/format'

const reportOptions = [
  { id: 'sales', label: 'Sales' },
  { id: 'topBooks', label: 'Top Books' },
  { id: 'stockValuation', label: 'Stock Valuation' },
  { id: 'authorRoyalties', label: 'Author Royalties' },
  { id: 'costs', label: 'Costs' },
  { id: 'reviews', label: 'Reviews' },
]

// Reports that ignore the date range (a snapshot of the current state).
const SNAPSHOT_REPORTS = new Set(['stockValuation'])

const MONEY_KEY = /revenue|total|value|price|royalt|amount|cost/i
const HIDDEN_KEYS = new Set(['id', 'coverImageUrl', 'bookId', 'authorId'])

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

function labelOf(key) {
  return key
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/^./, c => c.toUpperCase())
}

// A nested record ({ book: {title}, author: {user: {name}} }) shows as its name.
function nameOf(value) {
  if (!value || typeof value !== 'object') return value
  return (
    value.title ||
    value.name ||
    value.user?.name ||
    value.email ||
    value.user?.email ||
    '—'
  )
}

function formatCell(key, value) {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'object') return nameOf(value)
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  const number = Number(value)
  if (MONEY_KEY.test(key) && Number.isFinite(number)) return formatCurrency(number)
  if (key === 'averageRating' && Number.isFinite(number)) return number.toFixed(1)
  if (/At$|date/i.test(key) && !Number.isFinite(number)) {
    const date = new Date(value)
    if (!Number.isNaN(date.getTime())) return date.toLocaleDateString('en-GB')
  }
  return String(value)
}

function columnsOf(rows) {
  const keys = []
  rows.forEach(row => {
    Object.keys(row || {}).forEach(key => {
      if (!HIDDEN_KEYS.has(key) && !keys.includes(key)) keys.push(key)
    })
  })
  return keys
}

function ReportTable({ rows }) {
  if (rows.length === 0) {
    return <p className="py-10 text-center text-sm text-dark-muted">No data in this range.</p>
  }
  const columns = columnsOf(rows)
  return (
    <div className="mt-3 max-h-[60vh] overflow-auto rounded-lg border border-dark/10">
      <table className="w-full min-w-max text-left text-sm">
        <thead className="sticky top-0 bg-cream text-xs uppercase text-dark-muted">
          <tr>
            {columns.map(key => (
              <th key={key} className="px-3 py-2 font-semibold">
                {labelOf(key)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-dark/5">
          {rows.map((row, index) => (
            <tr key={row?.id ?? index} className="hover:bg-cream/50">
              {columns.map(key => (
                <td
                  key={key}
                  className={`px-3 py-2 ${MONEY_KEY.test(key) ? 'font-semibold' : ''}`}
                >
                  {formatCell(key, row?.[key])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// Arrays become tables; objects split into summary numbers and tables.
function ReportView({ data }) {
  if (Array.isArray(data)) return <ReportTable rows={data} />
  if (!data || typeof data !== 'object') {
    return <p className="py-10 text-center text-sm text-dark-muted">No data.</p>
  }
  const entries = Object.entries(data)
  const summary = entries.filter(([, value]) => value === null || typeof value !== 'object')
  const tables = entries.filter(([, value]) => Array.isArray(value))
  return (
    <div className="space-y-5">
      {summary.length > 0 && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {summary.map(([key, value]) => (
            <div key={key} className="rounded-lg border border-dark/10 bg-cream/60 p-3">
              <p className="text-xs font-semibold text-dark-muted">{labelOf(key)}</p>
              <p className="mt-1 font-heading text-xl font-bold text-dark">
                {formatCell(key, value)}
              </p>
            </div>
          ))}
        </div>
      )}
      {tables.map(([key, rows]) => (
        <div key={key}>
          <h3 className="text-sm font-bold text-dark">{labelOf(key)}</h3>
          <ReportTable rows={rows} />
        </div>
      ))}
    </div>
  )
}

function Reports() {
  const [reportId, setReportId] = useState('sales')
  const [range, setRange] = useState({ from: '', to: '' })
  const [reportData, setReportData] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isDownloading, setIsDownloading] = useState(false)

  const usesRange = !SNAPSHOT_REPORTS.has(reportId)
  const invalidRange = Boolean(range.from && range.to && range.from > range.to)

  useEffect(() => {
    if (invalidRange) return undefined
    let active = true
    setIsLoading(true)
    reportsApi
      .getReport(reportId, usesRange ? range : undefined)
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
  }, [reportId, range, usesRange, invalidRange])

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
  const inputCls = 'rounded-lg border border-dark/15 bg-white px-3 py-2 text-sm'

  return (
    <div className="space-y-5">
      <PageHeader
        title="রিপোর্ট"
        description="বিক্রয়, বই, স্টক, রয়্যালটি, খরচ ও রিভিউ রিপোর্ট দেখুন এবং CSV ডাউনলোড করুন।"
      />
      <section className="rounded-xl border border-dark/10 bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-xs font-semibold text-dark">
              Report
              <select
                value={reportId}
                onChange={event => setReportId(event.target.value)}
                className={inputCls}
              >
                {reportOptions.map(option => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            {usesRange && (
              <>
                <label className="flex flex-col gap-1 text-xs font-semibold text-dark">
                  From
                  <input
                    type="date"
                    value={range.from}
                    onChange={event => setRange(prev => ({ ...prev, from: event.target.value }))}
                    className={inputCls}
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-dark">
                  To
                  <input
                    type="date"
                    value={range.to}
                    onChange={event => setRange(prev => ({ ...prev, to: event.target.value }))}
                    className={inputCls}
                  />
                </label>
                {(range.from || range.to) && (
                  <button
                    type="button"
                    onClick={() => setRange({ from: '', to: '' })}
                    className="rounded-lg px-3 py-2 text-xs font-semibold text-dark-muted hover:bg-cream"
                  >
                    Clear dates
                  </button>
                )}
              </>
            )}
          </div>
          <button
            type="button"
            disabled={isDownloading || invalidRange}
            onClick={() =>
              download(selected.label, () =>
                reportsApi.downloadReport(reportId, usesRange ? range : undefined),
              )
            }
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-dark disabled:opacity-50"
          >
            <FiDownload />
            {isDownloading ? 'Exporting...' : `Export ${selected.label} CSV`}
          </button>
        </div>
        {invalidRange && (
          <p className="mt-2 text-xs font-semibold text-red-600">
            “From” date cannot be after the “To” date.
          </p>
        )}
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
          <ReportView data={reportData} />
        )}
      </section>
    </div>
  )
}

export default Reports
