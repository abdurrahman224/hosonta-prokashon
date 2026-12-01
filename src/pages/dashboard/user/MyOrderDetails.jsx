import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  FiAlertCircle,
  FiCheckCircle,
  FiClock,
  FiCopy,
  FiPackage,
  FiPrinter,
  FiTruck,
  FiXCircle,
} from 'react-icons/fi';
import { Link, useLocation, useParams } from 'react-router-dom';
import ConfirmModal from '../../../components/dashboard/ConfirmModal';
import StatusBadge from '../../../components/dashboard/StatusBadge';
import { useAuth } from '../../../features/auth/useAuth';
import { useData } from '../../../features/data/useData';
import { getBookPath } from '../../../utils/bookSlug';
import {
  buildTracking,
  formatDate,
  getAmounts,
  getShipping,
  resolveItem,
} from '../../../utils/orderUtils';
import {
  getOrderIssues,
  getReviews,
  saveOrderIssue,
  saveReviews,
} from '../../../utils/userStorage';

const COMPANY = {
  name: 'হসন্ত প্রকাশন',
  legalName: 'Hosonta Prokashon',
  hotline: 'যোগাযোগ করুন',
  email: 'support@hosontoprokashon.com',
};

const ISSUE_REASONS = [
  'Damaged book received',
  'Wrong book delivered',
  'Missing item in parcel',
  'Delivery delayed',
  'Payment or billing issue',
  'Other',
];

const money = value => `৳${Number(value || 0).toLocaleString('en-US')}`;

function MyOrderDetails() {
  const { id } = useParams();
  const location = useLocation();
  const { currentUser } = useAuth();
  const { orders, cancelOrder } = useData();
  const order = orders.find(
    item => item.id === id && item.userId === currentUser.id,
  );
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [reviewing, setReviewing] = useState(null);
  const [reviewText, setReviewText] = useState('');

  const [issuesMap, setIssuesMap] = useState(() => getOrderIssues(currentUser.id));
  const savedIssue = order ? issuesMap[order.id] : null;
  const [issueReason, setIssueReason] = useState(
    () => savedIssue?.reason || ISSUE_REASONS[0],
  );
  const [issueNote, setIssueNote] = useState(() => savedIssue?.note || '');

  useEffect(() => {
    if (location.hash === '#issue') {
      document.getElementById('issue')?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [location.hash]);

  if (!order) {
    return (
      <div className="p-8 text-center text-sm text-dark-muted">
        Order not found.
      </div>
    );
  }

  const items = order.items.map(resolveItem);
  const amounts = getAmounts(order, items);
  const shipping = getShipping(order, currentUser);
  const tracking = buildTracking(order);

  const cancel = () => {
    const result = cancelOrder(order.id, currentUser.id);
    if (result.success) {
      toast.success('Order canceled.');
      setConfirmCancel(false);
    } else {
      toast.error(result.message);
    }
  };

  const submitReview = () => {
    if (!reviewText.trim()) return toast.error('Please write a review.');
    const reviews = getReviews();
    saveReviews([
      ...reviews,
      {
        id: `review-${Date.now()}`,
        userId: currentUser.id,
        bookTitle: reviewing.title,
        bookId: reviewing.bookId,
        rating: 5,
        text: reviewText.trim(),
        status: 'pending',
        date: new Date().toISOString().slice(0, 10),
      },
    ]);
    setReviewing(null);
    setReviewText('');
    toast.success('Review submitted for moderation.');
  };

  const submitIssue = event => {
    event.preventDefault();
    const next = saveOrderIssue(currentUser.id, order.id, {
      reason: issueReason,
      note: issueNote.trim(),
    });
    setIssuesMap(next);
    toast.success('Order issue submitted.');
  };

  return (
    <>
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #invoice-print, #invoice-print * { visibility: visible !important; }
          #invoice-print {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            border: 0 !important;
            box-shadow: none !important;
          }
          @page { margin: 12mm; }
        }
      `}</style>

      <main className="mx-auto max-w-5xl space-y-4 print:hidden">
        <nav className="flex items-center gap-1.5 text-xs text-dark-muted">
          <Link to="/dashboard/my-orders" className="hover:text-dark">
            My Orders
          </Link>
          <span>/</span>
          <span className="text-dark">Order #{order.id}</span>
        </nav>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-heading text-lg font-bold text-dark sm:text-xl">
            Order Details
          </h1>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-bold text-dark transition hover:bg-primary-hover"
          >
            <FiPrinter size={14} /> Download Invoice
          </button>
        </div>

        {/* Status Banner in Brand Colors */}
        <section className="relative overflow-hidden rounded-xl border border-primary/30 bg-primary/10 px-4 py-4 sm:px-5">
          <div className="relative z-10 max-w-xl">
            <h2 className="text-sm font-bold text-dark sm:text-base">
              {order.status === 'delivered'
                ? 'Order Delivered'
                : order.status === 'cancelled'
                  ? 'Order Canceled'
                  : order.status === 'processing'
                    ? 'Order Processing'
                    : order.status === 'shipped'
                      ? 'Order Shipped'
                      : 'Order Placed'}
            </h2>
            <p className="mt-0.5 text-xs text-dark-muted">
              {order.status === 'delivered'
                ? 'Your order has been delivered successfully.'
                : order.status === 'cancelled'
                  ? 'This order has been canceled.'
                  : order.status === 'processing'
                    ? 'Your order is confirmed and being prepared.'
                    : order.status === 'shipped'
                      ? 'Your parcel is out for delivery.'
                      : 'Order received and waiting confirmation.'}
            </p>
          </div>
          <FiTruck className="absolute right-5 top-1/2 hidden -translate-y-1/2 text-5xl text-primary-shade/35 sm:block" />
        </section>

        {/* Order Summary Info */}
        <section className="grid gap-4 rounded-xl border border-slate-200/80 bg-white p-4 text-xs sm:grid-cols-3 sm:p-5">
          <div>
            <p className="font-semibold text-dark">
              Order ID
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(order.id);
                  toast.success('Order ID copied.');
                }}
                className="ml-1.5 inline-flex items-center gap-0.5 text-[11px] font-medium text-primary-shade hover:underline"
              >
                <FiCopy size={11} /> Copy
              </button>
            </p>
            <p className="mt-1 break-all text-dark-muted">{order.id}</p>
          </div>
          <div>
            <p className="font-semibold text-dark">Order Date</p>
            <p className="mt-1 text-dark-muted">{formatDate(order.date, true)}</p>
          </div>
          <div>
            <p className="font-semibold text-dark">Payment</p>
            <p className="mt-1 text-dark-muted">
              {order.paymentMethod === 'cod'
                ? 'Cash on Delivery'
                : String(order.paymentMethod || '').toUpperCase()}
            </p>
          </div>
          <div className="border-t border-slate-100 pt-3 sm:col-span-3">
            <p className="font-semibold text-dark">Shipping Address</p>
            <p className="mt-1 leading-relaxed text-dark-muted">
              {shipping.name}
              {shipping.phone ? ` · ${shipping.phone}` : ''}
              {shipping.text ? ` — ${shipping.text}` : ''}
            </p>
          </div>
        </section>

        {/* Tracking Update (Compact & Brand Styled) */}
        <section className="rounded-xl border border-slate-200/80 bg-white p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-2.5">
            <h2 className="font-heading text-sm font-bold text-dark sm:text-base">
              Tracking Update
            </h2>
            <StatusBadge status={order.status} />
          </div>
          <div className="space-y-0">
            {tracking.map((step, index) => (
              <div
                key={`${step.title}-${index}`}
                className="relative flex gap-3 pb-4 last:pb-0"
              >
                {index < tracking.length - 1 && (
                  <span
                    className={`absolute left-[63px] top-6 h-[calc(100%-14px)] border-l-2 border-dotted sm:left-[67px] ${
                      step.danger ? 'border-red-300' : 'border-primary/60'
                    }`}
                  />
                )}
                <TrackingDate date={step.date} />
                <span
                  className={`relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs ${
                    step.danger
                      ? 'bg-red-500 text-white'
                      : step.done
                        ? 'bg-primary text-dark'
                        : 'bg-slate-100 text-slate-400'
                  }`}
                >
                  {step.danger ? (
                    <FiXCircle />
                  ) : step.done ? (
                    <FiCheckCircle />
                  ) : (
                    <FiClock />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-xs font-bold text-dark sm:text-sm">
                    {step.title}
                  </h3>
                  {step.text && (
                    <p className="mt-0.5 text-[11px] leading-relaxed text-dark-muted">
                      {step.text}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Order Items (Book title + Qty below, no author) */}
        <section className="rounded-xl border border-slate-200/80 bg-white p-4 sm:p-5">
          <h2 className="border-b border-slate-100 pb-2.5 font-heading text-sm font-bold text-dark sm:text-base">
            Order Items
          </h2>
          <div className="divide-y divide-slate-100">
            {items.map(item => (
              <article
                key={`${order.id}-${item.bookId}`}
                className="flex items-center gap-3 py-3"
              >
                {item.image ? (
                  <img
                    src={item.image}
                    alt=""
                    className="h-14 w-11 shrink-0 rounded border border-slate-200/70 object-cover"
                  />
                ) : (
                  <span className="flex h-14 w-11 shrink-0 items-center justify-center rounded border border-slate-200/70 bg-slate-50 text-dark-muted">
                    <FiPackage size={15} />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <Link
                    to={getBookPath({ id: item.bookId, title: item.title })}
                    className="line-clamp-1 text-xs font-semibold text-dark hover:text-primary-shade sm:text-sm"
                  >
                    {item.title}
                  </Link>
                  <p className="mt-0.5 text-[11px] text-dark-muted">
                    Qty: {item.qty}
                  </p>
                  {order.status === 'delivered' && (
                    <button
                      type="button"
                      onClick={() => setReviewing(item)}
                      className="mt-1 text-[11px] font-semibold text-primary-shade hover:underline"
                    >
                      Write Review
                    </button>
                  )}
                </div>
                <strong className="shrink-0 text-xs text-dark sm:text-sm">
                  ৳{item.price * item.qty}
                </strong>
              </article>
            ))}
          </div>
          <dl className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-dark-muted">
            <div className="flex justify-between">
              <dt>Items ({amounts.count}):</dt>
              <dd className="text-dark">৳{amounts.subtotal}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Delivery Charge:</dt>
              <dd className="text-dark">৳{amounts.delivery}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Discount:</dt>
              <dd className="text-dark">৳{amounts.discount}</dd>
            </div>
            <div className="flex justify-between border-t border-slate-100 pt-2 text-sm">
              <dt className="font-semibold text-dark">Payable Amount:</dt>
              <dd className="font-bold text-dark">৳{amounts.payable}</dd>
            </div>
          </dl>
        </section>

        {/* Submit / View Order Issue */}
        {order.status !== 'cancelled' && (
          <section
            id="issue"
            className="rounded-xl border border-slate-200/80 bg-white p-4 sm:p-5"
          >
            <div className="mb-3 flex items-center gap-2">
              <FiAlertCircle className="text-primary-shade" size={16} />
              <h2 className="font-heading text-sm font-bold text-dark sm:text-base">
                Order Issue
              </h2>
            </div>

            {savedIssue && (
              <div className="mb-3 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-xs text-dark">
                <p className="font-semibold">
                  Submitted Reason: {savedIssue.reason}
                </p>
                {savedIssue.note && (
                  <p className="mt-0.5 text-dark-muted">{savedIssue.note}</p>
                )}
              </div>
            )}

            <form onSubmit={submitIssue} className="grid gap-3 sm:grid-cols-2">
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
                  Note (Optional)
                </label>
                <input
                  type="text"
                  value={issueNote}
                  onChange={e => setIssueNote(e.target.value)}
                  placeholder="Write details..."
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-dark focus:border-primary focus:outline-none sm:text-sm"
                />
              </div>
              <div className="sm:col-span-2 flex justify-end">
                <button
                  type="submit"
                  className="rounded-lg bg-primary px-4 py-2 text-xs font-bold text-dark transition hover:bg-primary-hover"
                >
                  {savedIssue ? 'Update Issue' : 'Submit Issue'}
                </button>
              </div>
            </form>
          </section>
        )}

        {order.status === 'new' && (
          <div>
            <button
              type="button"
              onClick={() => setConfirmCancel(true)}
              className="w-full rounded-lg border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 sm:w-auto"
            >
              Cancel Order
            </button>
          </div>
        )}
      </main>

      <Invoice
        order={order}
        items={items}
        amounts={amounts}
        shipping={shipping}
      />
      <ConfirmModal
        isOpen={confirmCancel}
        title="Cancel this order?"
        message="Stock will be restored and this action cannot be undone."
        onCancel={() => setConfirmCancel(false)}
        onConfirm={cancel}
        confirmLabel="Cancel Order"
        isDanger
      />
      {reviewing && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-dark/60 px-4 print:hidden">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
            <h2 className="font-heading text-base font-bold text-dark">
              Write Review
            </h2>
            <p className="mt-1 text-xs text-dark-muted">{reviewing.title}</p>
            <textarea
              value={reviewText}
              onChange={event => setReviewText(event.target.value)}
              rows="3"
              className="mt-3 w-full rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs text-dark focus:border-primary focus:bg-white focus:outline-none sm:text-sm"
              placeholder="Write your experience..."
            />
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewing(null)}
                className="rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-dark-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submitReview}
                className="rounded-lg bg-primary px-4 py-1.5 text-xs font-bold text-dark"
              >
                Submit
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Invoice({ order, items, amounts, shipping }) {
  return (
    <article
      id="invoice-print"
      className="hidden print:absolute print:left-0 print:top-0 print:w-full print:border-0 print:bg-white print:p-8 print:shadow-none"
    >
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="font-heading text-xl font-bold text-dark sm:text-3xl">
            {COMPANY.name}
          </p>
          <p className="mt-1 text-[11px] leading-5 text-dark-muted sm:text-sm">
            {COMPANY.legalName}
            <br />
            Hotline: {COMPANY.hotline}
            <br />
            {COMPANY.email}
          </p>
        </div>
        <div className="text-xs sm:text-right sm:text-sm">
          <h2 className="text-xl font-extrabold tracking-wide text-dark sm:text-3xl">
            INVOICE
          </h2>
          <p className="mt-1 text-dark-muted">
            Invoice No:{' '}
            <span className="break-all font-bold text-dark">{order.id}</span>
          </p>
          <p className="text-dark-muted">
            Order Date:{' '}
            <span className="font-bold text-dark">{formatDate(order.date)}</span>
          </p>
          <p className="text-dark-muted">
            Payment:{' '}
            <span className="font-bold text-dark">
              {order.paymentMethod || 'Cash on Delivery'}
            </span>
          </p>
          <span className="mt-1.5 inline-block">
            <StatusBadge status={order.status} />
          </span>
        </div>
      </header>

      <section className="mt-5 grid gap-4 border-y border-dark/10 py-4 text-xs sm:mt-6 sm:grid-cols-2 sm:gap-6 sm:py-5 sm:text-sm">
        <div>
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-dark-muted">
            Billed to
          </h3>
          <p className="mt-1 leading-5 text-dark">
            <span className="font-semibold">{shipping.name}</span>
            {shipping.phone && (
              <>
                <br />
                {shipping.phone}
              </>
            )}
          </p>
        </div>
        <div className="sm:text-right">
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-dark-muted">
            Shipping address
          </h3>
          <p className="mt-1 leading-5 text-dark">
            {shipping.name && <span className="font-semibold">{shipping.name}</span>}
            {shipping.phone && <> {shipping.phone}</>}
            {shipping.text && (
              <>
                <br />
                {shipping.text}
              </>
            )}
          </p>
        </div>
      </section>

      <div className="mt-4 overflow-x-auto sm:mt-5">
        <table className="w-full min-w-[26rem] text-left text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-dark/10 text-[11px] font-semibold text-dark-muted sm:text-xs">
              <th className="w-8 py-2 pr-2">SL</th>
              <th className="py-2 pr-2">ITEM</th>
              <th className="w-12 py-2 text-center">QTY</th>
              <th className="w-20 py-2 text-right">UNIT PRICE</th>
              <th className="w-20 py-2 text-right">AMOUNT</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => (
              <tr
                key={`${order.id}-${item.bookId}`}
                className="border-b border-dark/10 align-top"
              >
                <td className="py-2.5 pr-2 font-semibold text-dark">
                  {index + 1}
                </td>
                <td className="py-2.5 pr-2 text-dark">{item.title}</td>
                <td className="py-2.5 text-center text-dark">{item.qty}</td>
                <td className="py-2.5 text-right text-dark">
                  {money(item.price)}
                </td>
                <td className="py-2.5 text-right text-dark">
                  {money(item.price * item.qty)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <dl className="ml-auto mt-4 w-full space-y-1.5 text-xs sm:mt-5 sm:max-w-xs sm:text-sm">
        <InvoiceLine
          label={`Subtotal (${amounts.count} ${amounts.count === 1 ? 'item' : 'items'})`}
          value={money(amounts.subtotal)}
        />
        <InvoiceLine
          label="Delivery and Service Charge"
          value={money(amounts.delivery)}
        />
        <InvoiceLine
          label="Discount"
          value={`${amounts.discount ? '- ' : ''}${money(amounts.discount)}`}
        />
        <div className="border-t border-dark/15 pt-2">
          <InvoiceLine
            label="Payable Total"
            value={money(amounts.payable)}
            strong
          />
        </div>
      </dl>

      <footer className="mt-6 border-t border-dark/10 pt-3 text-[11px] leading-5 text-dark-muted sm:mt-8 sm:text-xs">
        This is a computer generated invoice and does not require a signature. For any query please contact {COMPANY.hotline} or {COMPANY.email}.
      </footer>
    </article>
  );
}

function InvoiceLine({ label, value, strong = false }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className={strong ? 'font-bold text-dark' : 'text-dark-muted'}>
        {label}
      </dt>
      <dd
        className={
          strong ? 'text-sm font-bold text-dark sm:text-base' : 'text-dark'
        }
      >
        {value}
      </dd>
    </div>
  );
}

function TrackingDate({ date }) {
  if (!date) return <div className="w-[52px] shrink-0 sm:w-[56px]" />;
  const fullDate = formatDate(date);
  const fullTime = formatDate(date, true);
  const timeMatch = fullTime.match(/\b\d{1,2}:\d{2}\s*(?:AM|PM)\b/i);
  return (
    <div className="w-[52px] shrink-0 text-right text-[10px] leading-4 text-dark-muted sm:w-[56px] sm:text-[11px]">
      <span>{fullDate}</span>
      {timeMatch && (
        <>
          <br />
          <span>{timeMatch[0]}</span>
        </>
      )}
    </div>
  );
}

export default MyOrderDetails;
