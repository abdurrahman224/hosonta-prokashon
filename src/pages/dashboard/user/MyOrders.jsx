import { useMemo, useState } from 'react';
import {
  FiAlertCircle,
  FiBook,
  FiCopy,
  FiSearch,
  FiTruck,
  FiX,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';
import StatusBadge from '../../../components/dashboard/StatusBadge';
import { useAuth } from '../../../features/auth/useAuth';
import { useData } from '../../../features/data/useData';
import books from '../../../data/books';
import { getBookPath } from '../../../utils/bookSlug';
import { getOrderIssues, saveOrderIssue } from '../../../utils/userStorage';

const statusTabs = [
  { value: '', label: 'All' },
  { value: 'new', label: 'New' },
  { value: 'processing', label: 'Processing' },
  { value: 'shipped', label: 'In Transit' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Canceled' },
];

const ISSUE_REASONS = [
  'Damaged book received',
  'Wrong book delivered',
  'Missing item in parcel',
  'Delivery delayed',
  'Payment or billing issue',
  'Other',
];

const formatDate = value => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

const resolveItem = item => {
  const book = books.find(entry => String(entry.id) === String(item.bookId));
  return {
    ...item,
    image:
      item.image ||
      item.cover ||
      book?.image ||
      book?.cover ||
      book?.coverImage ||
      '',
    qty: item.quantity ?? item.qty ?? 1,
    price: item.price ?? book?.price ?? 0,
  };
};

function MyOrders() {
  const { currentUser } = useAuth();
  const { orders, reviews } = useData();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [issuesMap, setIssuesMap] = useState(() => getOrderIssues(currentUser.id));
  const [issueOrder, setIssueOrder] = useState(null);
  const [issueReason, setIssueReason] = useState(ISSUE_REASONS[0]);
  const [issueNote, setIssueNote] = useState('');

  const mine = useMemo(
    () =>
      orders
        .filter(order => order.userId === currentUser.id)
        .map(order => ({
          ...order,
          items: order.items.map(resolveItem),
        }))
        .sort((a, b) => new Date(b.date) - new Date(a.date)),
    [orders, currentUser.id],
  );

  const counts = useMemo(() => {
    const result = { '': mine.length };
    mine.forEach(order => {
      result[order.status] = (result[order.status] ?? 0) + 1;
    });
    return result;
  }, [mine]);

  const visible = useMemo(() => {
    const search = query.trim().toLowerCase();
    return mine.filter(
      order =>
        (!status || order.status === status) &&
        (!search ||
          `${order.id} ${order.items.map(item => item.title).join(' ')}`
            .toLowerCase()
            .includes(search)),
    );
  }, [mine, query, status]);

  const hasReview = item =>
    reviews.some(
      review =>
        review.userId === currentUser.id &&
        String(review.bookId) === String(item.bookId),
    );

  const copyId = async id => {
    try {
      await navigator.clipboard.writeText(String(id));
      toast.success('Order ID copied.');
    } catch {
      toast.error('Could not copy the order ID.');
    }
  };

  const openIssueModal = order => {
    const existing = issuesMap[order.id];
    setIssueReason(existing?.reason || ISSUE_REASONS[0]);
    setIssueNote(existing?.note || '');
    setIssueOrder(order);
  };

  const handleIssueSubmit = event => {
    event.preventDefault();
    if (!issueOrder) return;
    const next = saveOrderIssue(currentUser.id, issueOrder.id, {
      reason: issueReason,
      note: issueNote.trim(),
    });
    setIssuesMap(next);
    setIssueOrder(null);
    setIssueNote('');
    toast.success('Issue submitted.');
  };

  return (
    <>
      <div className="mb-4">
        <h1 className="font-heading text-lg font-bold text-dark sm:text-xl">
          My Orders
        </h1>
        <p className="mt-0.5 text-xs text-dark-muted">
          Track orders and shipment updates.
        </p>
      </div>

      {/* Search + English status filter */}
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
            placeholder="Search order ID or book..."
            aria-label="Search orders"
            className="min-w-0 flex-1 border-0 bg-transparent py-2 text-sm text-dark outline-none placeholder:text-dark-muted/60"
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
          aria-label="Order status filter"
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

      {/* Order cards */}
      <div className="space-y-3">
        {visible.map(order => {
          const itemCount = order.items.reduce(
            (sum, item) => sum + Number(item.qty || 1),
            0,
          );
          const submittedIssue = issuesMap[order.id];
          return (
            <article
              key={order.id}
              className="overflow-hidden rounded-xl border border-slate-200/80 bg-white"
            >
              <div className="flex items-start justify-between gap-3 px-4 py-3 sm:px-5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="truncate text-sm font-bold text-dark">
                      Order #{order.id}
                    </h2>
                    <button
                      type="button"
                      onClick={() => copyId(order.id)}
                      aria-label="Copy order ID"
                      title="Copy order ID"
                      className="shrink-0 rounded p-1 text-xs text-dark-muted hover:bg-slate-100 hover:text-dark"
                    >
                      <FiCopy />
                    </button>
                  </div>
                  {order.date && (
                    <p className="mt-0.5 text-[11px] text-dark-muted">
                      Placed on {formatDate(order.date)}
                    </p>
                  )}
                </div>
                <span className="shrink-0">
                  <StatusBadge status={order.status} />
                </span>
              </div>

              {/* Items (Book title + Qty below, no author) */}
              <ul className="divide-y divide-slate-100 border-t border-slate-100">
                {order.items.map(item => (
                  <li
                    key={`${order.id}-${item.bookId}`}
                    className="flex gap-3 px-4 py-3 sm:px-5"
                  >
                    <Link
                      to={getBookPath(item.bookId, books)}
                      className="flex h-16 w-12 shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200/70 bg-slate-50"
                      aria-label={item.title}
                    >
                      {item.image ? (
                        <img
                          src={item.image}
                          alt=""
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <FiBook
                          className="text-dark-muted"
                          aria-hidden="true"
                        />
                      )}
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link
                        to={getBookPath(item.bookId, books)}
                        className="line-clamp-2 text-xs font-semibold leading-snug text-dark hover:underline sm:text-sm"
                      >
                        {item.title}
                      </Link>
                      <p className="mt-1 text-[11px] text-dark-muted">
                        Qty: {item.qty}
                      </p>
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-dark">
                          ৳{item.price}
                        </p>
                        {order.status === 'delivered' && (
                          <button
                            type="button"
                            onClick={() =>
                              navigate(`${getBookPath(item.bookId, books)}#reviews`)
                            }
                            className="text-[11px] font-semibold text-primary-shade hover:underline"
                          >
                            {hasReview(item) ? 'View Review' : 'Write Review'}
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              {submittedIssue && (
                <div className="border-t border-slate-100 bg-amber-50/60 px-4 py-2 text-[11px] text-amber-900 sm:px-5">
                  <span className="font-semibold">Issue:</span> {submittedIssue.reason}
                  {submittedIssue.note ? ` — ${submittedIssue.note}` : ''}
                </div>
              )}

              <div className="flex flex-col gap-2 border-t border-slate-100 bg-slate-50/60 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <p className="text-xs text-dark-muted">
                  {itemCount} {itemCount === 1 ? 'item' : 'items'}
                  <span className="mx-2 text-slate-300">|</span>
                  Total{' '}
                  <span className="font-bold text-dark">৳{order.total}</span>
                </p>
                <div className="grid grid-cols-2 gap-2 sm:flex">
                  {order.status !== 'cancelled' && (
                    <button
                      type="button"
                      onClick={() => openIssueModal(order)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                    >
                      <FiAlertCircle size={13} />
                      {submittedIssue ? 'Update Issue' : 'Submit Issue'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => navigate(`/dashboard/my-orders/${order.id}`)}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-dark transition hover:bg-slate-100 ${
                      order.status === 'cancelled' ? 'col-span-2' : ''
                    }`}
                  >
                    <FiTruck size={13} /> Track Order
                  </button>
                </div>
              </div>
            </article>
          );
        })}

        {visible.length === 0 && (
          <div className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-10 text-center">
            <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-base text-dark-muted">
              <FiSearch aria-hidden="true" />
            </span>
            <p className="mt-2.5 text-sm font-semibold text-dark">
              No orders found
            </p>
            <p className="mt-0.5 text-xs text-dark-muted">
              {mine.length
                ? 'Try another search or filter.'
                : 'Your orders will appear here.'}
            </p>
          </div>
        )}
      </div>

      {/* Submit Issue Modal */}
      {issueOrder && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-dark/55 p-4 backdrop-blur-xs"
          onClick={() => setIssueOrder(null)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-xl bg-white shadow-xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <div>
                <h2 className="font-heading text-sm font-bold text-dark">
                  Submit Order Issue
                </h2>
                <p className="text-[11px] text-dark-muted">
                  Order #{issueOrder.id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIssueOrder(null)}
                className="rounded-lg p-1 text-dark-muted hover:bg-slate-100 hover:text-dark"
                aria-label="Close"
              >
                <FiX size={16} />
              </button>
            </div>

            <form onSubmit={handleIssueSubmit} className="space-y-3 p-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-dark">
                  Issue Reason
                </label>
                <select
                  value={issueReason}
                  onChange={e => setIssueReason(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-dark focus:border-primary focus:outline-none sm:text-sm"
                >
                  {ISSUE_REASONS.map(reason => (
                    <option key={reason} value={reason}>
                      {reason}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-dark">
                  Details (Optional)
                </label>
                <textarea
                  rows={3}
                  value={issueNote}
                  onChange={e => setIssueNote(e.target.value)}
                  placeholder="Briefly describe the issue..."
                  className="w-full resize-none rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-dark focus:border-primary focus:outline-none sm:text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIssueOrder(null)}
                  className="rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-dark-muted hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-primary px-4 py-1.5 text-xs font-bold text-dark hover:bg-primary-hover"
                >
                  Submit Issue
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

export default MyOrders;
