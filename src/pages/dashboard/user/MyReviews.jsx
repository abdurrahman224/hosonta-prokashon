import { useMemo, useState } from 'react';
import {
  FiAlertCircle,
  FiBook,
  FiEdit2,
  FiEye,
  FiRotateCcw,
  FiSearch,
  FiTrash2,
  FiX,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import ConfirmModal from '../../../components/dashboard/ConfirmModal';
import StatusBadge from '../../../components/dashboard/StatusBadge';
import StarRating from '../../../components/reviews/StarRating';
import { useAuth } from '../../../features/auth/useAuth';
import { useData } from '../../../features/data/useData';
import books from '../../../data/books';
import { getBookPath } from '../../../utils/bookSlug';

const statusTabs = [
  { value: '', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Published' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'hidden', label: 'Hidden' },
];

function MyReviews() {
  const { currentUser, can } = useAuth();
  const { reviews, deleteReview } = useData();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const ownReviews = useMemo(
    () =>
      reviews
        .filter(review => review.userId === currentUser.id)
        .map(review => ({
          ...review,
          book: books.find(item => String(item.id) === String(review.bookId)),
        })),
    [currentUser.id, reviews],
  );

  const counts = useMemo(() => {
    const result = { '': ownReviews.length };
    ownReviews.forEach(review => {
      result[review.status] = (result[review.status] ?? 0) + 1;
    });
    return result;
  }, [ownReviews]);

  const myReviews = useMemo(() => {
    const search = query.trim().toLowerCase();
    return ownReviews.filter(
      review =>
        (!status || review.status === status) &&
        (!search ||
          `${review.book?.title ?? ''} ${review.title ?? ''} ${review.comment}`
            .toLowerCase()
            .includes(search)),
    );
  }, [ownReviews, query, status]);

  const confirmDelete = () => {
    const result = deleteReview(deleteTarget.id, currentUser);
    toast[result.success ? 'success' : 'error'](
      result.success ? 'Review deleted.' : result.message,
    );
    setDeleteTarget(null);
  };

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
            return (
              <button
                key={tab.value || 'all'}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatus(tab.value)}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'border-dark bg-dark text-white'
                    : 'border-slate-200 bg-white text-dark hover:bg-slate-50'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 text-[10px] ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {counts[tab.value] ?? 0}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200/80 bg-white empty:hidden sm:space-y-3 sm:divide-y-0 sm:overflow-visible sm:rounded-none sm:border-0 sm:bg-transparent">
        {myReviews.map(review => (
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
                  {review.book?.title ?? 'Book'}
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
                  <IconLink
                    to={`${getBookPath(review.bookId, books)}#reviews`}
                    label="Edit and resubmit"
                    tone="primary"
                  >
                    <FiRotateCcw />
                  </IconLink>
                )}
                <IconLink
                  to={`${getBookPath(review.bookId, books)}#reviews`}
                  label="View review"
                  className="hidden sm:flex"
                >
                  <FiEye />
                </IconLink>
                <IconLink
                  to={`${getBookPath(review.bookId, books)}#reviews`}
                  label="Edit review"
                >
                  <FiEdit2 />
                </IconLink>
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
        ))}
      </div>

      {myReviews.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-10 text-center">
          <span className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-base text-dark-muted">
            <FiSearch aria-hidden="true" />
          </span>
          <p className="mt-2.5 text-sm font-semibold text-dark">
            {ownReviews.length ? 'No matching reviews' : 'No reviews yet'}
          </p>
          <p className="mt-0.5 text-xs text-dark-muted">
            {ownReviews.length
              ? 'Try another search or status.'
              : 'Visit any book page to write your first review.'}
          </p>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete review?"
        message="This action cannot be undone."
        confirmLabel="Delete"
        isDanger
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}

function IconLink({
  to,
  label,
  tone = 'default',
  className = 'flex',
  children,
}) {
  const toneClass =
    tone === 'primary'
      ? 'border-primary/40 bg-primary/15 text-dark hover:bg-primary/25'
      : 'border-slate-200 bg-white text-dark hover:bg-slate-50';
  return (
    <Link
      to={to}
      aria-label={label}
      title={label}
      className={`${className} h-7 w-7 items-center justify-center rounded-md border text-xs transition sm:h-8 sm:w-8 ${toneClass}`}
    >
      {children}
    </Link>
  );
}

export default MyReviews;
