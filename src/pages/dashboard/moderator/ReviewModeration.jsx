import { useCallback, useEffect, useState } from 'react';
import {
  FiCheck,
  FiClock,
  FiEye,
  FiRefreshCw,
  FiX,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import StarRating from '../../../components/reviews/StarRating';
import DataTable from '../../../components/dashboard/DataTable';
import PageHeader from '../../../components/dashboard/PageHeader';
import StatusBadge from '../../../components/dashboard/StatusBadge';
import Pagination from '../../../components/common/Pagination';
import { useAuth } from '../../../features/auth/useAuth';
import { useModerator } from '../../../features/dashboard/moderator/useModerator';
import { PERMISSIONS } from '../../../utils/roles';

const TABS = [
  ['pending', 'Pending'],
  ['reported', 'Reported'],
  ['approved', 'Approved'],
  ['closed', 'Closed'],
  ['all', 'All'],
];

const formatDate = value => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

function ReviewModeration() {
  const { can } = useAuth();
  const {
    moderationReviews: reviews,
    moderationReviewsMeta: meta,
    moderationReviewCounts: counts,
    reviewsModerationStatus,
    reviewsModerationError,
    loadModerationReviews,
    moderateReview,
  } = useModerator();

  const [tab, setTab] = useState('pending');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [selected, setSelected] = useState([]);
  const [detail, setDetail] = useState(null);
  const [moderatorNote, setModeratorNote] = useState('');
  const [submittingId, setSubmittingId] = useState(null);
  const [bulkLoading, setBulkLoading] = useState(false);

  const isLoading = reviewsModerationStatus === 'loading';

  const fetchReviews = useCallback(
    (targetPage = page, targetLimit = limit, targetTab = tab) => {
      loadModerationReviews({
        page: targetPage,
        limit: targetLimit,
        tab: targetTab,
      }).catch(() => {});
    },
    [limit, loadModerationReviews, page, tab],
  );

  useEffect(() => {
    fetchReviews(page, limit, tab);
  }, [fetchReviews, limit, page, tab]);

  const getTabCount = id => {
    if (counts && counts[id] !== undefined && counts[id] !== null) {
      return Number(counts[id]);
    }
    if (id === tab && meta?.total !== undefined) {
      return Number(meta.total);
    }
    if (id === tab) {
      return reviews.length;
    }
    return null;
  };

  const updateDecision = async (review, status, note = '') => {
    if (!can(PERMISSIONS.REVIEW_MODERATE)) {
      toast.error('You do not have permission to moderate reviews.');
      return;
    }

    const nextStatus = String(status || '').toUpperCase();
    setSubmittingId(review.id);
    try {
      await moderateReview({
        id: review.id,
        status: nextStatus,
        moderatorNote: (note || '').trim(),
      });
      toast.success(
        nextStatus === 'APPROVED'
          ? 'Review approved.'
          : nextStatus === 'REJECTED'
            ? 'Review rejected.'
            : 'Review moved to pending.',
      );
      setDetail(null);
      setModeratorNote('');
      setSelected(prev => prev.filter(item => String(item) !== String(review.id)));
      fetchReviews(page, limit, tab);
    } catch (err) {
      toast.error(err?.message || 'Failed to update review status.');
    } finally {
      setSubmittingId(null);
    }
  };

  const applyBulkDecision = async status => {
    if (!can(PERMISSIONS.REVIEW_MODERATE)) {
      toast.error('You do not have permission to moderate reviews.');
      return;
    }
    if (selected.length === 0) return;

    const nextStatus = String(status || '').toUpperCase();
    setBulkLoading(true);
    try {
      const results = await Promise.allSettled(
        selected.map(id => moderateReview({ id, status: nextStatus })),
      );
      const succeeded = results.filter(r => r.status === 'fulfilled').length;
      const failed = results.length - succeeded;

      if (succeeded > 0) {
        toast.success(
          `${succeeded} review(s) marked as ${nextStatus.toLowerCase()}.`,
        );
      }
      if (failed > 0) {
        toast.error(`${failed} review(s) failed to update.`);
      }
      setSelected([]);
      fetchReviews(page, limit, tab);
    } finally {
      setBulkLoading(false);
    }
  };

  const openDetail = review => {
    setDetail(review);
    setModeratorNote(review.moderatorNote ?? '');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reviews"
        description="Approve, hold as pending, or reject reader reviews."
      />

      {/* Tabs + Bulk actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap gap-1.5" data-no-translate="true">
          {TABS.map(([id, label]) => {
            const count = getTabCount(id);
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTab(id);
                  setPage(1);
                  setSelected([]);
                }}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  tab === id
                    ? 'bg-primary font-bold text-dark shadow-2xs'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {label}
                {count !== null ? ` (${count})` : ''}
              </button>
            );
          })}
        </div>

        {selected.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs">
            <span className="font-semibold text-slate-700">
              {selected.length} selected
            </span>
            <button
              type="button"
              disabled={bulkLoading}
              onClick={() => applyBulkDecision('APPROVED')}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 font-medium text-emerald-700 transition hover:bg-emerald-50 disabled:opacity-50"
              title="Approve Selected"
            >
              <FiCheck size={13} />
              Approve
            </button>
            <button
              type="button"
              disabled={bulkLoading}
              onClick={() => applyBulkDecision('PENDING')}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 font-medium text-amber-700 transition hover:bg-amber-50 disabled:opacity-50"
              title="Set Pending"
            >
              <FiClock size={13} />
              Pending
            </button>
            <button
              type="button"
              disabled={bulkLoading}
              onClick={() => applyBulkDecision('REJECTED')}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 font-medium text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
              title="Reject Selected"
            >
              <FiX size={13} />
              Reject
            </button>
          </div>
        )}
      </div>

      {reviewsModerationError && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <span>{reviewsModerationError}</span>
          <button
            type="button"
            onClick={() => fetchReviews(page, limit, tab)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100/50"
          >
            <FiRefreshCw size={12} />
            Retry
          </button>
        </div>
      )}

      {/* Table */}
      <DataTable
        data={reviews}
        loading={isLoading}
        pagination={false}
        searchKeys={['userName', 'bookTitle', 'title', 'comment']}
        searchPlaceholder="Search by reviewer, book, or comment..."
        selectable
        selectedRows={selected}
        onSelectRow={id =>
          setSelected(prev =>
            prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id],
          )
        }
        onSelectAll={checked =>
          setSelected(checked ? reviews.map(item => item.id) : [])
        }
        onRowClick={openDetail}
        columns={[
          {
            key: 'userName',
            header: 'Reviewer',
            sortable: true,
            render: review => (
              <div className="min-w-[160px]">
                <div className="flex items-center gap-1.5">
                  <p className="font-semibold text-slate-900">
                    {review.userName}
                  </p>
                  {review.verifiedPurchase && (
                    <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                      Verified
                    </span>
                  )}
                </div>
                <p className="truncate text-xs text-slate-500">
                  {review.bookTitle}
                </p>
              </div>
            ),
          },
          {
            key: 'rating',
            header: 'Rating',
            sortable: true,
            render: review => <StarRating value={review.rating} size="text-sm" />,
          },
          {
            key: 'comment',
            header: 'Review',
            render: review => (
              <div className="max-w-md">
                {review.title && (
                  <p className="truncate text-xs font-semibold text-slate-800">
                    {review.title}
                  </p>
                )}
                <p className="truncate text-sm text-slate-700">
                  {review.comment}
                </p>
              </div>
            ),
          },
          {
            key: 'status',
            header: 'Status',
            render: review => <StatusBadge status={review.status} />,
          },
          {
            key: 'reports',
            header: 'Reports',
            align: 'center',
            render: review => {
              const count = review.reportCount ?? review.reports?.length ?? 0;
              return (
                <span
                  className={`text-xs font-medium ${
                    count > 0 ? 'text-rose-600' : 'text-slate-500'
                  }`}
                >
                  {count}
                </span>
              );
            },
          },
          {
            key: 'actions',
            header: 'Actions',
            align: 'right',
            render: review => {
              const busy = String(submittingId) === String(review.id);
              const upperStatus = String(review.status || '').toUpperCase();
              return (
                <div
                  className="flex items-center justify-end gap-1"
                  onClick={e => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => openDetail(review)}
                    className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                    title="View"
                    aria-label="View review"
                  >
                    <FiEye size={15} />
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => updateDecision(review, 'APPROVED')}
                    className={`rounded-lg p-1.5 transition disabled:opacity-40 ${
                      upperStatus === 'APPROVED'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'text-slate-500 hover:bg-emerald-50 hover:text-emerald-700'
                    }`}
                    title="Approve"
                    aria-label="Approve review"
                  >
                    <FiCheck size={15} />
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => updateDecision(review, 'PENDING')}
                    className={`rounded-lg p-1.5 transition disabled:opacity-40 ${
                      upperStatus === 'PENDING'
                        ? 'bg-amber-50 text-amber-700'
                        : 'text-slate-500 hover:bg-amber-50 hover:text-amber-700'
                    }`}
                    title="Pending"
                    aria-label="Set pending"
                  >
                    <FiClock size={15} />
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => updateDecision(review, 'REJECTED')}
                    className={`rounded-lg p-1.5 transition disabled:opacity-40 ${
                      upperStatus === 'REJECTED'
                        ? 'bg-rose-50 text-rose-700'
                        : 'text-slate-500 hover:bg-rose-50 hover:text-rose-600'
                    }`}
                    title="Reject"
                    aria-label="Reject review"
                  >
                    <FiX size={15} />
                  </button>
                </div>
              );
            },
          },
        ]}
        emptyMessage="No reviews found."
      />

      {meta && (
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
          <Pagination
            currentPage={meta.page ?? page}
            totalPages={meta.totalPages ?? 1}
            totalItems={meta.total ?? reviews.length}
            pageSize={limit}
            pageSizeOptions={[10, 20, 50]}
            itemLabel="reviews"
            onPageChange={setPage}
            onPageSizeChange={size => {
              setLimit(size);
              setPage(1);
            }}
          />
        </div>
      )}

      {detail && (
        <ReviewDetail
          review={detail}
          moderatorNote={moderatorNote}
          submitting={String(submittingId) === String(detail.id)}
          onNoteChange={setModeratorNote}
          onClose={() => {
            setDetail(null);
            setModeratorNote('');
          }}
          onDecision={status => updateDecision(detail, status, moderatorNote)}
        />
      )}
    </div>
  );
}

function ReviewDetail({
  review,
  moderatorNote,
  submitting,
  onNoteChange,
  onClose,
  onDecision,
}) {
  const reportCount = review.reportCount ?? review.reports?.length ?? 0;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/45 px-4 py-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-heading text-lg font-bold text-slate-900">
                {review.userName}
              </h2>
              <StatusBadge status={review.status} />
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Product:{' '}
              <span className="font-medium text-slate-700">
                {review.bookTitle}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
          >
            <FiX size={14} />
            Close
          </button>
        </div>

        {/* Review Content */}
        <div className="mt-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <StarRating value={review.rating} />
            {review.createdAt && (
              <span className="text-xs text-slate-400">
                {formatDate(review.createdAt)}
              </span>
            )}
          </div>
          {review.title && (
            <h3 className="text-sm font-semibold text-slate-900">
              {review.title}
            </h3>
          )}
          <p className="whitespace-pre-line rounded-lg border border-slate-100 bg-slate-50/70 p-3.5 text-sm leading-6 text-slate-700">
            {review.comment}
          </p>
        </div>

        {/* Reports if any */}
        {reportCount > 0 && (
          <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50/60 p-3.5">
            <p className="text-xs font-semibold text-rose-700">
              Reports ({reportCount})
            </p>
            {review.reports?.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-rose-700">
                {review.reports.map((report, idx) => (
                  <li key={report.id || `${report.userId}-${idx}`}>
                    {report.reason || 'Flagged by user'}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Note */}
        <div className="mt-4">
          <label className="mb-1.5 block text-xs font-medium text-slate-600">
            Moderation Note (optional)
          </label>
          <textarea
            value={moderatorNote}
            onChange={event => onNoteChange(event.target.value)}
            placeholder="Add internal or moderation note..."
            rows={2}
            className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm text-slate-800 outline-none focus:border-slate-500"
          />
        </div>

        {/* Actions: Approve, Pending, Reject */}
        <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            disabled={submitting}
            onClick={() => onDecision('APPROVED')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50 disabled:opacity-50"
            title="Approve"
          >
            <FiCheck size={14} />
            Approve
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => onDecision('PENDING')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-amber-700 transition hover:bg-amber-50 disabled:opacity-50"
            title="Pending"
          >
            <FiClock size={14} />
            Pending
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => onDecision('REJECTED')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
            title="Reject"
          >
            <FiX size={14} />
            Reject
          </button>
        </div>
      </div>
    </div>
  );
}

export default ReviewModeration;
