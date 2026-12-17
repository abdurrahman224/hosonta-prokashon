import { useCallback, useEffect, useMemo, useState } from 'react'
import { FiEye, FiRefreshCw, FiSlash } from 'react-icons/fi'
import toast from 'react-hot-toast'
import Pagination from '../../../components/common/Pagination'
import DataTable from '../../../components/dashboard/DataTable'
import PageHeader from '../../../components/dashboard/PageHeader'
import ReviewModal from '../../../components/dashboard/ReviewModal'
import StatusBadge from '../../../components/dashboard/StatusBadge'
import { useAuth } from '../../../features/auth/useAuth'
import { magazinesApi } from '../../../features/dashboard/magazines/magazinesApi'
import { getMagazineCategoryLabel } from '../../../utils/i18n'
import { PERMISSIONS } from '../../../utils/roles'

const TABS = [
  ['PENDING', 'Pending'],
  ['PUBLISHED', 'Published'],
  ['REJECTED', 'Rejected'],
  ['all', 'All'],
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

const toModalItem = (item) => ({
  ...item,
  cover: item.coverUrl || item.image || '',
  image: item.coverUrl || item.image || '',
  author: item.authorName || item.author,
  category: getMagazineCategoryLabel(item.category) || item.category,
  date: formatDate(item.publishedAt || item.createdAt),
  description:
    item.content && item.summary && item.content !== item.summary
      ? `${item.summary}\n\n${item.content}`
      : item.summary || item.content || '',
  comments: item.reviewNote || '',
})

function MagazineReview() {
  const { can } = useAuth()
  const [magazines, setMagazines] = useState([])
  const [meta, setMeta] = useState(null)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(20)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('PENDING')
  const [selected, setSelected] = useState(null)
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

  const counts = useMemo(
    () => ({
      PENDING: magazines.filter(
        (m) => String(m.status).toUpperCase() === 'PENDING',
      ).length,
      PUBLISHED: magazines.filter(
        (m) => String(m.status).toUpperCase() === 'PUBLISHED',
      ).length,
      REJECTED: magazines.filter(
        (m) => String(m.status).toUpperCase() === 'REJECTED',
      ).length,
      all: meta?.total ?? magazines.length,
    }),
    [magazines, meta],
  )

  const visibleMagazines = useMemo(() => {
    if (tab === 'all') return magazines
    return magazines.filter((m) => String(m.status).toUpperCase() === tab)
  }, [magazines, tab])

  const openReviewModal = async (magazine) => {
    setSelected(toModalItem(magazine))
    try {
      const res = await magazinesApi.getMagazineById(magazine.id)
      if (res?.data) {
        setSelected((current) =>
          current && String(current.id) === String(magazine.id)
            ? toModalItem(res.data)
            : current,
        )
      }
    } catch {
      // Keep row data if detail request fails transiently
    }
  }

  const submitReview = async (magazine, nextStatus, note = '') => {
    if (!can(PERMISSIONS.MAGAZINES_UPDATE)) {
      toast.error('You do not have permission to review magazines.')
      return
    }

    const upperStatus = String(nextStatus || '').toUpperCase()
    const wasPublished =
      String(magazine.status || '').toUpperCase() === 'PUBLISHED'

    setSubmittingId(magazine.id)
    try {
      const res = await magazinesApi.reviewMagazine(magazine.id, {
        status: upperStatus,
        note,
      })
      const updated = res?.data || {
        ...magazine,
        status: upperStatus,
        reviewNote: note.trim() || magazine.reviewNote,
      }
      setMagazines((prev) =>
        prev.map((item) =>
          String(item.id) === String(magazine.id) ? updated : item,
        ),
      )
      setSelected(null)

      if (upperStatus === 'PUBLISHED') {
        toast.success('Magazine published.')
      } else if (upperStatus === 'REJECTED') {
        toast.success('Magazine rejected.')
      } else if (wasPublished) {
        toast.success('Magazine publish status canceled.')
      } else {
        toast.success('Magazine moved to pending.')
      }
      fetchMagazines(page, limit)
    } catch (err) {
      toast.error(err?.message || 'Failed to update magazine status.')
    } finally {
      setSubmittingId(null)
    }
  }

  const handleModalDecision = (magazine, decision, comment, internalNote) => {
    const nextStatus = decision === 'approve' ? 'PUBLISHED' : 'REJECTED'
    const note = (comment || internalNote || '').trim()
    submitReview(magazine, nextStatus, note)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader
          title="Magazine Reviews"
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

      <DataTable
        title="Magazine Submissions"
        subtitle="Magazine awaiting editorial review"
        data={visibleMagazines}
        loading={loading}
        pagination={false}
        selectable={false}
        searchKeys={['title', 'summary', 'category', 'authorName']}
        searchPlaceholder="Search Magazine..."
        columns={[
          {
            key: 'title',
            header: 'Post Title',
            sortable: true,
            render: (magazine) => (
              <div className="min-w-[200px]">
                <p className="font-semibold text-slate-800">{magazine.title}</p>
                {magazine.summary && (
                  <p className="truncate text-xs text-slate-500">
                    {magazine.summary}
                  </p>
                )}
              </div>
            ),
          },
          {
            key: 'authorName',
            header: 'Author',
            sortable: true,
            render: (magazine) => (
              <span className="whitespace-nowrap text-xs text-slate-700">
                {magazine.authorName}
              </span>
            ),
          },
          {
            key: 'category',
            header: 'Category',
            sortable: true,
            render: (magazine) => (
              <span className="whitespace-nowrap text-xs text-slate-600">
                {getMagazineCategoryLabel(magazine.category) || '—'}
              </span>
            ),
          },
          {
            key: 'date',
            header: 'Submission Date',
            sortable: true,
            render: (magazine) => (
              <span className="whitespace-nowrap text-xs text-slate-500">
                {formatDate(magazine.publishedAt || magazine.createdAt)}
              </span>
            ),
          },
          {
            key: 'status',
            header: 'Status',
            render: (magazine) => <StatusBadge status={magazine.status} />,
          },
          {
            key: 'actions',
            header: 'Actions',
            align: 'right',
            render: (magazine) => {
              const busy = String(submittingId) === String(magazine.id)
              const isPublished =
                String(magazine.status || '').toUpperCase() === 'PUBLISHED'
              return (
                <div
                  className="flex items-center justify-end gap-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => openReviewModal(magazine)}
                    className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                    title="Review"
                    aria-label="Review magazine"
                  >
                    <FiEye size={15} />
                  </button>
                  {isPublished && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => submitReview(magazine, 'PENDING')}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 disabled:opacity-40"
                      title="Cancel Publish"
                      aria-label="Cancel publish"
                    >
                      <FiSlash size={13} />
                      Cancel Publish
                    </button>
                  )}
                </div>
              )
            },
          },
        ]}
        onRowClick={openReviewModal}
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

      {selected && (
        <ReviewModal
          item={selected}
          kind="magazine"
          onClose={() => setSelected(null)}
          onDecision={(decision, comment, internalNote) =>
            handleModalDecision(selected, decision, comment, internalNote)
          }
        />
      )}
    </div>
  )
}

export default MagazineReview
