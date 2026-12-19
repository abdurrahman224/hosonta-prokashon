import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FiAlertCircle,
  FiBook,
  FiEdit2,
  FiEye,
  FiRefreshCw,
  FiRotateCcw,
  FiSearch,
  FiTrash2,
  FiX,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import Pagination from '../../../components/common/Pagination';
import Skeleton from '../../../components/common/Skeleton';
import ConfirmModal from '../../../components/dashboard/ConfirmModal';
import StatusBadge from '../../../components/dashboard/StatusBadge';
import StarRating from '../../../components/reviews/StarRating';
import { useAuth } from '../../../features/auth/useAuth';
import { userApi } from '../../../features/dashboard/user/userApi';
import { getBookPath } from '../../../utils/bookSlug';

const statusTabs = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Published' },
  { value: 'rejected', label: 'Rejected' },
];

function MyReviews() {
  const { can } = useAuth();
  const [reviews, setReviews] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [tabCounts, setTabCounts] = useState({});
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({ rating: 5, title: '', comment: '' });
  const [savingEdit, setSavingEdit] = useState(false);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const response = await userApi.getMyReviews({
        page,
        limit: 20,
        tab: status,
      });
      const list = response.data || [];
      setReviews(list);
      setMeta(response.meta || null);
      const serverCounts =
        response.meta?.tabCounts || response.meta?.counts || null;
      if (serverCounts && typeof serverCounts === 'object') {
        setTabCounts(prev => ({ ...prev, ...serverCounts }));
      } else if (response.meta?.total !== undefined) {
        setTabCounts(prev => ({ ...prev, [status]: response.meta.total }));
      }
    } catch (err) {
      setLoadError(err?.message || 'রিভিউ তালিকা লোড করা যায়নি।');
    } finally {
      setLoading(false);
    }
  }, [page, status]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const myReviews = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (!search) return reviews;
    return reviews.filter(review =>
      `${review.book?.title ?? review.bookTitle ?? ''} ${review.title ?? ''} ${review.comment ?? ''}`
        .toLowerCase()
        .includes(search),
    );
  }, [query, reviews]);

  const openEditModal = review => {
    setEditTarget(review);
    setEditForm({
      rating: Number(review.rating || 5),
      title: review.title || '',
      comment: review.comment || '',
    });
  };

  const handleEditSubmit = async event => {
    event.preventDefault();
    if (!editTarget) return;
    if (!editForm.rating) {
      toast.error('রেটিং নির্বাচন করুন।');
      return;
    }
    if (editForm.comment.trim().length < 20) {
      toast.error('মন্তব্যে অন্তত ২০টি অক্ষর লিখুন।');
      return;
    }
    setSavingEdit(true);
    try {
      await userApi.updateReview(editTarget.id, {
        rating: editForm.rating,
        title: editForm.title,
        comment: editForm.comment,
      });
      toast.success('রিভিউ আপডেট করা হয়েছে।');
      setEditTarget(null);
      await loadReviews();
    } catch (err) {
      toast.error(err?.message || 'রিভিউ আপডেট করা যায়নি।');
    } finally {
      setSavingEdit(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await userApi.deleteReview(deleteTarget.id);
      toast.success('রিভিউ মুছে ফেলা হয়েছে।');
      setDeleteTarget(null);
      await loadReviews();
    } catch (err) {
      toast.error(err?.message || 'রিভিউ মুছে ফেলা যায়নি।');
    } finally {
      setDeleting(false);
    }
  };

  const totalPages = Math.max(1, Number(meta?.totalPages ?? 1));

  return (
    <>
      <div className="mb-4">
        <h1 className="font-heading text-lg font-bold text-dark sm:text-xl">
          My Reviews
        </h1>
        <p className="mt-0.5 text-xs text-dark-muted">
          Track the status of your book reviews.
        </p>
      </div>

      {/* Search + Always-English status filter */}
      <div className="mb-4 space-y-2.5">
        <div className="flex w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 transition focus-within:border-primary md:max-w-sm">
          <FiSearch
            className="shrink-0 text-sm text-dark-muted"
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Search book or review..."
            aria-label="Search reviews"
            className="min-w-0 flex-1 border-0 bg-transparent py-2 text-xs text-dark outline-none placeholder:text-dark-muted/60 sm:text-sm"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="shrink-0 rounded-full p-1 text-dark-muted hover:bg-slate-100 hover:text-dark"
            >
              <FiX size={14} />
            </button>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Status filter"
          data-no-translate="true"
          className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-0.5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden"
        >
          {statusTabs.map(tab => {
            const active = status === tab.value;
            const countValue = tabCounts[tab.value];
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setStatus(tab.value);
                  setPage(1);
                }}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'border-dark bg-dark text-white'
                    : 'border-slate-200 bg-white text-dark hover:bg-slate-50'
                }`}
              >
                <span>{tab.label}</span>
                {countValue !== undefined && (
                  <span
                    className={`rounded-full px-1.5 text-[10px] ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {countValue}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-28 w-full rounded-xl" />
          ))}
        </div>
      ) : loadError ? (
        <div className="rounded-xl border border-dashed border-rose-200 bg-white px-4 py-10 text-center">
          <p className="text-sm font-semibold text-rose-700">{loadError}</p>
          <button
            type="button"
            onClick={loadReviews}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-dark transition hover:bg-primary-hover"
          >
            <FiRefreshCw size={14} /> আবার চেষ্টা করুন
          </button>
        </div>
      ) : (
        <>
          <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200/80 bg-white empty:hidden sm:space-y-3 sm:divide-y-0 sm:overflow-visible sm:rounded-none sm:border-0 sm:bg-transparent">
            {myReviews.map(review => {
              const bookHref = review.bundleId
                ? `/packages/${encodeURIComponent(review.bundle?.slug || review.bundleId)}#reviews`
                : `${getBookPath(review.book || review.bookId)}#reviews`;
              return (
                <article
                  key={review.id}
                  className="px-3.5 py-3 sm:rounded-xl sm:border sm:border-slate-200/80 sm:bg-white sm:p-4"
                >
                  <div className="flex items-center gap-2 sm:items-start sm:gap-3">
                    <span
                      className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-sm text-dark-muted sm:flex"
                      aria-hidden="true"
                    >
                      <FiBook />
                    </span>

                    <div className="min-w-0 flex-1">
                      <h2 className="truncate font-heading text-xs font-semibold text-dark sm:text-sm">
                        {review.productTitle ?? review.book?.title ?? review.bookTitle ?? 'Book'}
                      </h2>
                      <div className="mt-0.5 hidden sm:block">
                        <StarRating value={review.rating} />
                      </div>
                    </div>

                    <span className="shrink-0 whitespace-nowrap">
                      <StatusBadge status={review.status} />
                    </span>

                    <div className="flex shrink-0 items-center gap-1">
                      {review.status === 'rejected' && (
                        <button
                          type="button"
                          onClick={() => openEditModal(review)}
                          aria-label="Edit and resubmit"
                          title="Edit and resubmit"
                          className="flex h-7 w-7 items-center justify-center rounded-md border border-primary/40 bg-primary/15 text-xs text-dark transition hover:bg-primary/25 sm:h-8 sm:w-8"
                        >
                          <FiRotateCcw />
                        </button>
                      )}
                      {(review.bookId || review.bundleId) && (
                        <IconLink
                          to={bookHref}
                          label="View review"
                          className="hidden sm:flex"
                        >
                          <FiEye />
                        </IconLink>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditModal(review)}
                        aria-label="Edit review"
                        title="Edit"
                        className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-xs text-dark transition hover:bg-slate-50 sm:h-8 sm:w-8"
                      >
                        <FiEdit2 />
                      </button>
                      {can('review:delete-own') && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(review)}
                          aria-label="Delete review"
                          title="Delete"
                          className="flex h-7 w-7 items-center justify-center rounded-md border border-red-200 bg-white text-xs text-red-600 transition hover:bg-red-50 sm:h-8 sm:w-8"
                        >
                          <FiTrash2 />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-1 flex items-center gap-2 sm:hidden">
                    <span
                      className="shrink-0 origin-left scale-[0.8]"
                      style={{ marginRight: '-0.9rem' }}
                    >
                      <StarRating value={review.rating} />
                    </span>
                    {review.title && (
                      <h3 className="min-w-0 flex-1 truncate pl-1 text-xs font-semibold text-dark">
                        {review.title}
                      </h3>
                    )}
                  </div>

                  {review.title && (
                    <h3 className="mt-2.5 hidden text-xs font-semibold text-dark sm:block">
                      {review.title}
                    </h3>
                  )}

                  <p className="mt-0.5 truncate text-xs text-dark-muted sm:mt-1 sm:whitespace-normal sm:leading-relaxed">
                    {review.comment}
                  </p>

                  {review.moderatorNote && review.status === 'rejected' && (
                    <p className="mt-2 flex items-center gap-1.5 rounded-md bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-700">
                      <FiAlertCircle className="shrink-0 text-xs" aria-hidden="true" />
                      <span className="truncate sm:whitespace-normal">
                        {review.moderatorNote}
                      </span>
                    </p>
                  )}
                </article>
              );
            })}
          </div>

          {myReviews.length === 0 && (
            <div className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-10 text-center">
              <span className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-base text-dark-muted">
                <FiSearch aria-hidden="true" />
              </span>
              <p className="mt-2.5 text-sm font-semibold text-dark">
                {reviews.length ? 'No matching reviews' : 'No reviews yet'}
              </p>
              <p className="mt-0.5 text-xs text-dark-muted">
                {reviews.length
                  ? 'Try another search or status.'
                  : 'Visit any book page to write your first review.'}
              </p>
            </div>
          )}

          {totalPages > 1 && (
            <div className="mt-4">
              <Pagination
                variant="minimal"
                ariaLabel="My reviews pagination"
                currentPage={page}
                totalPages={totalPages}
                onPageChange={nextPage => {
                  setPage(nextPage);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            </div>
          )}
        </>
      )}

      {editTarget && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-dark/55 px-4 py-6"
          role="dialog"
          aria-modal="true"
          onMouseDown={event => {
            if (event.target === event.currentTarget && !savingEdit) {
              setEditTarget(null);
            }
          }}
        >
          <form
            onSubmit={handleEditSubmit}
            className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="font-heading text-base font-bold text-dark">
                রিভিউ সম্পাদনা করুন
              </h2>
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => setEditTarget(null)}
                className="rounded-full p-1 text-dark-muted hover:bg-slate-100"
                aria-label="বন্ধ করুন"
              >
                <FiX />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <p className="mb-1 text-xs font-semibold text-dark">রেটিং</p>
                <StarRating
                  value={editForm.rating}
                  onChange={value => setEditForm(prev => ({ ...prev, rating: value }))}
                  interactive
                  size="text-xl"
                />
              </div>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-dark">
                  শিরোনাম (ঐচ্ছিক)
                </span>
                <input
                  type="text"
                  maxLength={80}
                  value={editForm.title}
                  onChange={e =>
                    setEditForm(prev => ({ ...prev, title: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-dark outline-none focus:border-primary sm:text-sm"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-dark">
                  মন্তব্য (কমপক্ষে ২০ অক্ষর)
                </span>
                <textarea
                  rows={4}
                  maxLength={1000}
                  value={editForm.comment}
                  onChange={e =>
                    setEditForm(prev => ({ ...prev, comment: e.target.value }))
                  }
                  className="w-full resize-none rounded-lg border border-slate-200 px-3 py-2 text-xs text-dark outline-none focus:border-primary sm:text-sm"
                />
              </label>
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => setEditTarget(null)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-dark hover:bg-slate-50"
              >
                বাতিল
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="rounded-lg bg-primary px-4 py-2 text-xs font-bold text-dark hover:bg-primary-hover disabled:opacity-50"
              >
                {savingEdit ? 'আপডেট হচ্ছে...' : 'আপডেট করুন'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete review?"
        message="This action cannot be undone."
        confirmLabel={deleting ? 'Deleting...' : 'Delete'}
        isDanger
        onConfirm={confirmDelete}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />
    </>
  );
}

function IconLink({
  to,
  label,
  className = 'flex',
  children,
}) {
  return (
    <Link
      to={to}
      aria-label={label}
      title={label}
      className={`${className} h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-xs text-dark transition hover:bg-slate-50 sm:h-8 sm:w-8`}
    >
      {children}
    </Link>
  );
}

export default MyReviews;
