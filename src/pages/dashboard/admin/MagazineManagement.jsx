import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  FiCheck,
  FiClock,
  FiEye,
  FiImage,
  FiRefreshCw,
  FiSlash,
  FiX,
} from 'react-icons/fi'
import toast from 'react-hot-toast'
import Pagination from '../../../components/common/Pagination'
import DataTable from '../../../components/dashboard/DataTable'
import PageHeader from '../../../components/dashboard/PageHeader'
import StatusBadge from '../../../components/dashboard/StatusBadge'
import { magazinesApi } from '../../../features/dashboard/magazines/magazinesApi'
import {
  getLocalizedValue,
  getMagazineCategoryLabel,
} from '../../../utils/i18n'
import { getKpiTone } from '../../../utils/statCardTones'

const TABS = [
  ['all', 'All'],
  ['PENDING', 'Pending'],
  ['PUBLISHED', 'Published'],
  ['REJECTED', 'Rejected'],
]

const formatDate = (value) => {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

const getContentParagraphs = (content) => {
  if (!content) return []
  if (Array.isArray(content)) {
    return content.map((p) => getLocalizedValue(p)).filter(Boolean)
  }
  const text =
    typeof content === 'object' ? getLocalizedValue(content) : String(content)
  return String(text || '')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
}

function MagazineCover({ src, alt = '', className = '', iconSize = 16 }) {
  const [failedSrc, setFailedSrc] = useState('')
  const showImage = Boolean(src) && failedSrc !== src

  if (!showImage) {
    return (
      <span
        className={`flex items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-400 ${className}`}
      >
        <FiImage size={iconSize} />
      </span>
    )
  }

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailedSrc(src)}
      className={`rounded-md border border-slate-200 object-cover ${className}`}
    />
  )
}

function MagazineManagement() {
  const [magazines, setMagazines] = useState([])
  const [meta, setMeta] = useState(null)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(20)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('all')
  const [previewItem, setPreviewItem] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [noteInput, setNoteInput] = useState('')
  const [submittingId, setSubmittingId] = useState(null)

  const fetchMagazines = useCallback(
    async (targetPage = page, targetLimit = limit) => {
      setLoading(true)
      setError('')
      try {
        const res = await magazinesApi.getMagazines({
          page: targetPage,
          limit: targetLimit,
        })
        setMagazines(Array.isArray(res?.data) ? res.data : [])
        setMeta(res?.meta || null)
      } catch (err) {
        setError(err?.message || 'Failed to load magazines.')
      } finally {
        setLoading(false)
      }
    },
    [limit, page],
  )

  useEffect(() => {
    let active = true
    magazinesApi
      .getMagazines({ page, limit })
      .then((res) => {
        if (!active) return
        setMagazines(Array.isArray(res?.data) ? res.data : [])
        setMeta(res?.meta || null)
        setError('')
      })
      .catch((err) => {
        if (!active) return
        setError(err?.message || 'Failed to load magazines.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [limit, page])

  const counts = useMemo(() => {
    const published = magazines.filter(
      (m) => String(m.status).toUpperCase() === 'PUBLISHED',
    ).length
    const pending = magazines.filter(
      (m) => String(m.status).toUpperCase() === 'PENDING',
    ).length
    const rejected = magazines.filter(
      (m) => String(m.status).toUpperCase() === 'REJECTED',
    ).length

    return {
      all: meta?.total ?? magazines.length,
      PUBLISHED: published,
      PENDING: pending,
      REJECTED: rejected,
    }
  }, [magazines, meta])

  const visibleMagazines = useMemo(() => {
    if (tab === 'all') return magazines
    return magazines.filter((m) => String(m.status).toUpperCase() === tab)
  }, [magazines, tab])

  const openPreview = async (item) => {
    setPreviewItem(item)
    setNoteInput(item.reviewNote ?? '')
    setDetailLoading(true)
    try {
      const res = await magazinesApi.getMagazineById(item.id)
      if (res?.data) {
        setPreviewItem((current) =>
          current && String(current.id) === String(item.id) ? res.data : current,
        )
        setNoteInput(res.data.reviewNote ?? '')
      }
    } catch {
      // Keep list item preview if detail endpoint fails transiently
    } finally {
      setDetailLoading(false)
    }
  }

  const updateStatus = async (item, nextStatus, note = '') => {
    const upperStatus = String(nextStatus || '').toUpperCase()
    const wasPublished = String(item.status || '').toUpperCase() === 'PUBLISHED'

    setSubmittingId(item.id)
    try {
      const res = await magazinesApi.reviewMagazine(item.id, {
        status: upperStatus,
        note,
      })
      const updated = res?.data || {
        ...item,
        status: upperStatus,
        reviewNote: note.trim() || item.reviewNote,
      }

      setMagazines((prev) =>
        prev.map((m) => (String(m.id) === String(item.id) ? updated : m)),
      )

      if (previewItem && String(previewItem.id) === String(item.id)) {
        setPreviewItem(updated)
        setNoteInput(updated.reviewNote ?? '')
      }

      if (upperStatus === 'PUBLISHED') {
        toast.success('Magazine published.')
      } else if (upperStatus === 'REJECTED') {
        toast.success('Magazine rejected.')
      } else if (wasPublished) {
        toast.success('Magazine publish status canceled.')
      } else {
        toast.success('Magazine moved to pending.')
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to update magazine status.')
    } finally {
      setSubmittingId(null)
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader
          title="Magazine"
          description="Review, publish, or cancel publish status of submitted magazines."
        />
        <button
          type="button"
          onClick={() => fetchMagazines(page, limit)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
        >
          <FiRefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* Summary strip with unified KPI tones */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Total', value: counts.all },
          { label: 'Pending', value: counts.PENDING },
          { label: 'Published', value: counts.PUBLISHED },
          { label: 'Rejected', value: counts.REJECTED },
        ].map((card, idx) => {
          const tone = getKpiTone(idx)
          return (
            <div
              key={card.label}
              className={`rounded-xl border px-4 py-3 ${tone.card}`}
            >
              <p className={`text-xs font-medium ${tone.label}`}>{card.label}</p>
              <p className={`mt-1 text-xl font-bold ${tone.value}`}>
                {card.value}
              </p>
            </div>
          )
        })}
      </div>

      {/* Filter Tabs (Always English & Brand Color) */}
      <div
        data-no-translate="true"
        className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-3"
      >
        {TABS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              tab === id
                ? 'bg-primary font-bold text-dark shadow-2xs'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {label} ({counts[id] ?? 0})
          </button>
        ))}
      </div>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => fetchMagazines(page, limit)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100/50"
          >
            <FiRefreshCw size={12} />
            Retry
          </button>
        </div>
      )}

      {/* Table */}
      <DataTable
        data={visibleMagazines}
        loading={loading}
        pagination={false}
        selectable={false}
        searchKeys={['title', 'authorName', 'category', 'summary']}
        searchPlaceholder="Search title, author, or category..."
        onRowClick={openPreview}
        columns={[
          {
            key: 'title',
            header: 'Article',
            sortable: true,
            render: (item) => (
              <div className="flex min-w-[220px] items-center gap-3">
                <MagazineCover
                  src={item.coverUrl}
                  className="h-11 w-16 shrink-0"
                  iconSize={16}
                />
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900">
                    {getLocalizedValue(item.title)}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {getLocalizedValue(item.summary) || '—'}
                  </p>
                </div>
              </div>
            ),
          },
          {
            key: 'authorName',
            header: 'Author',
            sortable: true,
            render: (item) => (
              <span className="whitespace-nowrap text-xs text-slate-700">
                {item.authorName}
              </span>
            ),
          },
          {
            key: 'category',
            header: 'Category',
            sortable: true,
            render: (item) => (
              <span className="whitespace-nowrap text-xs text-slate-600">
                {getMagazineCategoryLabel(item.category) || '—'}
              </span>
            ),
          },
          {
            key: 'date',
            header: 'Date',
            sortable: true,
            render: (item) => (
              <span className="whitespace-nowrap text-xs text-slate-500">
                {formatDate(item.publishedAt || item.createdAt)}
              </span>
            ),
          },
          {
            key: 'status',
            header: 'Status',
            render: (item) => <StatusBadge status={item.status} />,
          },
          {
            key: 'actions',
            header: 'Actions',
            align: 'right',
            render: (item) => {
              const busy = String(submittingId) === String(item.id)
              const upperStatus = String(item.status || '').toUpperCase()
              return (
                <div
                  className="flex items-center justify-end gap-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => openPreview(item)}
                    className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                    title="Preview & Review"
                    aria-label="Preview magazine"
                  >
                    <FiEye size={15} />
                  </button>
                  {upperStatus !== 'PUBLISHED' ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => updateStatus(item, 'PUBLISHED')}
                      className="rounded-lg p-1.5 text-slate-500 transition hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-40"
                      title="Approve & Publish"
                      aria-label="Publish magazine"
                    >
                      <FiCheck size={15} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => updateStatus(item, 'PENDING')}
                      className="rounded-lg p-1.5 text-amber-600 transition hover:bg-amber-50 hover:text-amber-700 disabled:opacity-40"
                      title="Cancel Publish"
                      aria-label="Cancel publish"
                    >
                      <FiSlash size={15} />
                    </button>
                  )}
                  {upperStatus !== 'PENDING' && upperStatus !== 'PUBLISHED' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => updateStatus(item, 'PENDING')}
                      className="rounded-lg p-1.5 text-slate-500 transition hover:bg-amber-50 hover:text-amber-700 disabled:opacity-40"
                      title="Set Pending"
                      aria-label="Set magazine pending"
                    >
                      <FiClock size={15} />
                    </button>
                  )}
                  {upperStatus !== 'REJECTED' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => updateStatus(item, 'REJECTED')}
                      className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                      title="Reject"
                      aria-label="Reject magazine"
                    >
                      <FiX size={15} />
                    </button>
                  )}
                </div>
              )
            },
          },
        ]}
        emptyMessage="No magazines found."
      />

      {meta && (
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
          <Pagination
            currentPage={meta.page ?? page}
            totalPages={meta.totalPages ?? 1}
            totalItems={meta.total ?? magazines.length}
            pageSize={limit}
            pageSizeOptions={[10, 20, 50]}
            itemLabel="magazines"
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setLimit(size)
              setPage(1)
            }}
          />
        </div>
      )}

      {/* Preview & Review Modal */}
      {previewItem && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/45 px-4 py-6"
          onClick={() => setPreviewItem(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-500">
                    {getMagazineCategoryLabel(previewItem.category) || 'Uncategorized'}
                  </span>
                  <StatusBadge status={previewItem.status} />
                  {detailLoading && (
                    <span className="text-xs text-slate-400">Loading details...</span>
                  )}
                </div>
                <h2 className="mt-1 font-heading text-xl font-bold text-slate-900">
                  {getLocalizedValue(previewItem.title)}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {previewItem.authorName} ·{' '}
                  {formatDate(previewItem.publishedAt || previewItem.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              >
                <FiX size={14} /> Close
              </button>
            </div>

            {previewItem.coverUrl && (
              <MagazineCover
                src={previewItem.coverUrl}
                alt={previewItem.title}
                className="mt-4 aspect-[16/8] w-full"
                iconSize={28}
              />
            )}

            {previewItem.summary && (
              <p className="mt-4 text-sm font-medium leading-6 text-slate-700">
                {getLocalizedValue(previewItem.summary)}
              </p>
            )}

            <div className="mt-4 space-y-3 border-t border-slate-100 pt-4 text-sm leading-7 text-slate-600">
              {getContentParagraphs(previewItem.content).length > 0 ? (
                getContentParagraphs(previewItem.content).map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))
              ) : (
                <p className="text-xs text-slate-400">No article content provided.</p>
              )}
            </div>

            {previewItem.reviewNote && (
              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                <span className="font-semibold text-slate-800">Current Note: </span>
                {previewItem.reviewNote}
              </div>
            )}

            <div className="mt-4 border-t border-slate-100 pt-4">
              <label className="mb-1.5 block text-xs font-medium text-slate-600">
                Review Note (optional)
              </label>
              <textarea
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                rows={2}
                placeholder="Write a review or cancellation note..."
                className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm text-slate-800 outline-none focus:border-slate-500"
              />
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
              {String(previewItem.status).toUpperCase() !== 'PUBLISHED' ? (
                <button
                  type="button"
                  disabled={String(submittingId) === String(previewItem.id)}
                  onClick={() =>
                    updateStatus(previewItem, 'PUBLISHED', noteInput)
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50 disabled:opacity-50"
                >
                  <FiCheck size={14} /> Publish
                </button>
              ) : (
                <button
                  type="button"
                  disabled={String(submittingId) === String(previewItem.id)}
                  onClick={() =>
                    updateStatus(previewItem, 'PENDING', noteInput)
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 disabled:opacity-50"
                >
                  <FiSlash size={14} /> Cancel Publish
                </button>
              )}

              {String(previewItem.status).toUpperCase() !== 'PENDING' &&
                String(previewItem.status).toUpperCase() !== 'PUBLISHED' && (
                  <button
                    type="button"
                    disabled={String(submittingId) === String(previewItem.id)}
                    onClick={() =>
                      updateStatus(previewItem, 'PENDING', noteInput)
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-amber-700 transition hover:bg-amber-50 disabled:opacity-50"
                  >
                    <FiClock size={14} /> Pending
                  </button>
                )}

              {String(previewItem.status).toUpperCase() !== 'REJECTED' && (
                <button
                  type="button"
                  disabled={String(submittingId) === String(previewItem.id)}
                  onClick={() =>
                    updateStatus(previewItem, 'REJECTED', noteInput)
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                >
                  <FiX size={14} /> Reject
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default MagazineManagement
