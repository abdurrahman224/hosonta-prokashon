import { useEffect, useMemo, useState } from 'react';
import {
  FiArrowLeft,
  FiCheckCircle,
  FiClock,
  FiCopy,
  FiExternalLink,
  FiEye,
  FiHeart,
  FiMail,
  FiMapPin,
  FiPackage,
  FiPhone,
  FiPhoneCall,
  FiPlus,
  FiPrinter,
  FiSearch,
  FiShoppingBag,
  FiTrendingUp,
  FiTruck,
  FiUserPlus,
  FiUsers,
  FiX,
  FiXCircle,
} from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import toast from 'react-hot-toast';
import { useNavigate, useParams } from 'react-router-dom';
import { TableSkeletonRows } from '../../../components/common/Skeleton';
import FollowUpModal from '../../../components/dashboard/FollowUpModal';
import PageHeader from '../../../components/dashboard/PageHeader';
import StatusBadge from '../../../components/dashboard/StatusBadge';
import { PhoneFraudPanel } from '../../../components/dashboard/fraud/FraudCheck';
import UserBookList from '../../../components/dashboard/users/UserBookList';
import { useAuth } from '../../../features/auth/useAuth';
import { adminApi } from '../../../features/dashboard/admin/adminApi';
import { useAdmin } from '../../../features/dashboard/admin/useAdmin';
import { moderatorApi } from '../../../features/dashboard/moderator/moderatorApi';
import { getKpiTone } from '../../../utils/statCardTones';

/* ------------------------------------------------------------------ */
/* Constants & Helpers                                                 */
/* ------------------------------------------------------------------ */

const COMPANY = {
  name: 'Hosonta Prokashon',
  legalName: 'Hosonta Prokashon',
  address: '38/2 Mannan Market (2nd Floor), Banglabazar, Dhaka-1100',
  hotline: '01628-037591',
  email: 'support@hosontoprokashon.com',
  website: 'www.hosontoprokashon.com',
};

const toEnDigits = (value) => {
  const bnDigits = '০১২৩৪৫৬৭৮৯';
  return String(value ?? '').replace(/[০-৯]/g, (d) =>
    String(bnDigits.indexOf(d))
  );
};

const formatCurrency = (value) => {
  const num = Number(value || 0);
  return `৳${num.toLocaleString('en-US', {
    maximumFractionDigits: 2,
  })}`;
};

const formatDate = (isoString) => {
  if (!isoString) return '—';
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return isoString;
    return d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return isoString;
  }
};

// PATCH /users/:id/role (super admin only) accepts every role.
const USER_ROLE_OPTIONS = ['USER', 'AUTHOR', 'MODERATOR', 'WORKER', 'ADMIN', 'SUPER_ADMIN'];
// POST /users (CreateStaffDTO) creates staff only; ADMIN needs a super admin.
const STAFF_ROLE_OPTIONS = ['WORKER', 'MODERATOR', 'ADMIN'];
const USER_STATUS_OPTIONS = ['ACTIVE', 'SUSPENDED'];
const FOLLOW_UP_TARGET_SETTING = 'followup_daily_target';
const MAX_BATCH_ASSIGN = 50;

const FOLLOW_UP_STATUS_LABELS = {
  PENDING: 'Pending',
  INTERESTED: 'Interested',
  HOT_LEAD: 'Hot Lead',
  CALLBACK_REQUESTED: 'Callback Requested',
  PLACED_ORDER: 'Placed Order',
};

const formatFollowUpStatus = (status) =>
  FOLLOW_UP_STATUS_LABELS[String(status || '').toUpperCase()] || status || 'Pending';

const isCustomerAccount = (user) => String(user?.role || 'USER').toUpperCase() === 'USER';

// Follow-up records come from GET /follow-ups, /follow-ups/:id (customerFollowUp)
// or /follow-ups/customers; all carry assignedToId and an optional assignedTo.
function toFollowUpAssignment(record, staffUsers = []) {
  if (!record) return null;
  const assignedToId = record.assignedToId || record.assignedTo?.id || '';
  const staff = staffUsers.find((s) => String(s.id) === String(assignedToId));
  return {
    id: record.id,
    assignedToId,
    assignedToName: record.assignedTo?.name || staff?.name || (assignedToId ? 'Staff member' : ''),
    status: formatFollowUpStatus(record.status),
    nextFollowUpAt: record.nextFollowUpAt || null,
    logCount: Number(record._count?.logs ?? 0),
  };
}

// GET /follow-ups/:customerId/history → [{ id, note, status, createdAt, actor }]
function toFollowUpLog(log, staffUsers = []) {
  const note = String(log.note || '');
  const assignedMatch = note.match(/^Assigned to staff member (\S+)$/);
  const assignedStaff = assignedMatch
    ? staffUsers.find((s) => String(s.id) === assignedMatch[1])
    : null;
  return {
    id: log.id,
    outcome: assignedMatch
      ? 'Assigned'
      : log.status
        ? formatFollowUpStatus(log.status)
        : 'Note',
    note: assignedMatch
      ? `Assigned to ${assignedStaff?.name || 'a staff member'}`
      : note,
    createdAt: log.createdAt,
    followedByName: log.actor?.name || '',
    followedByRole: getRoleLabel(log.actor?.role),
  };
}

// Orders embedded in GET /users/:id and /follow-ups/:id (most recent only).
const toDisplayOrder = (order) => ({
  ...order,
  displayId: order.orderNo || order.id,
  date: order.date || order.placedAt || order.createdAt,
  items: Array.isArray(order.items) ? order.items : [],
});

const getRoleLabel = (role) => {
  const upper = String(role || 'USER').toUpperCase();
  if (upper === 'SUPER_ADMIN') return 'Super Admin';
  if (upper === 'ADMIN') return 'Admin';
  if (upper === 'AUTHOR') return 'Author';
  if (upper === 'MODERATOR') return 'Moderator';
  if (upper === 'WORKER' || upper === 'EMPLOYEE') return 'Worker';
  return 'User';
};

const toUserRouteParam = (name = '') =>
  encodeURIComponent(String(name).trim().replace(/\s+/g, '-'));

// Resolves book details (cover, title, author, price) from the books dataset
function resolveOrderItem(item, allBooks = []) {
  const matchedBook = allBooks.find(
    (b) => String(b.id) === String(item.bookId || item.id)
  );

  return {
    ...item,
    cover:
      item.cover ||
      item.image ||
      matchedBook?.cover ||
      matchedBook?.image ||
      'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=400&q=80',
    title: item.title || matchedBook?.title || 'Book Title',
    author: item.author || matchedBook?.author || 'Author',
    category: item.category || matchedBook?.category || 'Literature',
    price: Number(item.price ?? matchedBook?.price ?? 0),
    quantity: Number(item.quantity ?? item.qty ?? 1),
  };
}

// Courier details and status from the order's own fields (no invented tracking ids)
function getCourierInfo(order) {
  const deliveryStatus = String(order.deliveryStatus || '').toUpperCase();
  const orderStatus = String(order.status || '').toLowerCase();
  const isCounter =
    String(order.orderType || '').toLowerCase() === 'counter' ||
    deliveryStatus === 'COUNTER_HANDOVER';
  const courierName =
    order.courier ||
    order.courierName ||
    (isCounter ? 'Counter Delivery / Showroom' : 'Courier not booked');

  const consignmentId = order.consignmentId || order.trackingCode || '—';

  let courierStatusText = 'Processing';
  let badgeColor = 'bg-amber-50 text-amber-700 ring-amber-200/60';

  if (
    deliveryStatus === 'DELIVERED' ||
    deliveryStatus === 'COUNTER_HANDOVER' ||
    orderStatus === 'delivered' ||
    orderStatus === 'completed'
  ) {
    courierStatusText = 'Delivered';
    badgeColor = 'bg-emerald-50 text-emerald-700 ring-emerald-200/60';
  } else if (deliveryStatus === 'IN_TRANSIT' || orderStatus === 'shipped') {
    courierStatusText = 'In Transit - Out for Delivery';
    badgeColor = 'bg-blue-50 text-blue-700 ring-blue-200/60';
  } else if (deliveryStatus === 'READY_TO_SHIP' || orderStatus === 'processing') {
    courierStatusText = 'Parcel Packed & Booked';
    badgeColor = 'bg-indigo-50 text-indigo-700 ring-indigo-200/60';
  } else if (
    ['FAILED', 'RETURNED'].includes(deliveryStatus) ||
    ['cancelled', 'returned'].includes(orderStatus)
  ) {
    courierStatusText = 'Cancelled / Returned';
    badgeColor = 'bg-rose-50 text-rose-700 ring-rose-200/60';
  } else {
    courierStatusText = 'Pending Pickup';
  }

  return {
    courierName,
    consignmentId,
    courierStatusText,
    badgeColor,
    isCounter,
  };
}

/* ------------------------------------------------------------------ */
/* Order Details & Invoice Modal Component                            */
/* ------------------------------------------------------------------ */

function OrderDetailsInvoiceModal({ order, user, allBooks, onClose }) {
  const [modalTab, setModalTab] = useState('details'); // 'details' | 'invoice'

  if (!order) return null;

  const items = (order.items || []).map((item) =>
    resolveOrderItem(item, allBooks)
  );

  const subtotal = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );
  const deliveryCharge = Number(
    order.deliveryCharge ?? (order.orderType === 'counter' ? 0 : 60)
  );
  const discount = Number(order.discount ?? 0);
  const grandTotal = Number(order.total ?? subtotal + deliveryCharge - discount);
  const totalItemCount = items.reduce((sum, item) => sum + item.quantity, 0);

  const courier = getCourierInfo(order);

  const handleCopy = (text, label = 'ID') => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      toast.success(`${label} copied!`);
    }
  };

  const handlePrint = () => {
    setModalTab('invoice');
    setTimeout(() => {
      window.print();
    }, 150);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 sm:p-4 backdrop-blur-xs transition-opacity print:p-0 print:bg-white"
    >
      {/* Print Specific CSS */}
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #invoice-printable, #invoice-printable * { visibility: visible !important; }
          #invoice-printable {
            position: absolute;
            left: 0;
            top: 0;
            width: 100% !important;
            margin: 0 !important;
            padding: 15mm !important;
            border: none !important;
            box-shadow: none !important;
            background: white !important;
          }
          @page { margin: 10mm; size: A4 portrait; }
        }
      `}</style>

      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[95vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl animate-in fade-in zoom-in-95 duration-200 print:max-h-none print:shadow-none print:rounded-none"
      >
        {/* Modal Top Header (Hidden when printing) */}
        <div className="flex flex-wrap items-center justify-between border-b border-slate-200 bg-slate-50/70 px-4 py-3 sm:px-6 print:hidden">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-heading text-sm sm:text-base font-bold text-slate-900">
              Order Details & Invoice
            </span>
            <span className="font-mono text-xs font-semibold text-primary-hover bg-primary/10 px-2 py-0.5 rounded">
              {order.displayId || order.id}
            </span>
            <button
              type="button"
              onClick={() => handleCopy(order.displayId || order.id, 'Order ID')}
              title="Copy"
              className="rounded p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-200"
            >
              <FiCopy className="text-xs" />
            </button>
            <StatusBadge status={order.status} />
          </div>

          <div className="flex items-center gap-2">
            {/* View Mode Toggle */}
            <div className="flex rounded-lg bg-slate-200/80 p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setModalTab('details')}
                className={`rounded-md px-3 py-1 transition ${
                  modalTab === 'details'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Order & Courier Info
              </button>
              <button
                type="button"
                onClick={() => setModalTab('invoice')}
                className={`rounded-md px-3 py-1 transition ${
                  modalTab === 'invoice'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Invoice / Cash Memo
              </button>
            </div>

            {/* Print button */}
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-dark transition hover:bg-primary-hover shadow-xs"
            >
              <FiPrinter className="text-sm" />
              <span className="hidden sm:inline">Print Invoice</span>
            </button>

            {/* Close button */}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200 hover:text-slate-700"
            >
              <FiX className="text-lg" />
            </button>
          </div>
        </div>

        {/* Modal Body: Tab 1 - Order & Courier Details */}
        {modalTab === 'details' && (
          <div className="overflow-y-auto p-4 sm:p-6 space-y-6">
            {/* Courier & Delivery Status Card */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                    <FiTruck className="text-2xl" />
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Courier & Delivery Partner
                      </p>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ${courier.badgeColor}`}
                      >
                        {courier.courierStatusText}
                      </span>
                    </div>
                    <h3 className="font-heading text-base sm:text-lg font-bold text-slate-900">
                      {courier.courierName}
                    </h3>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 sm:text-right">
                  <p className="text-[11px] font-medium text-slate-400">
                    Consignment / Tracking Number
                  </p>
                  <div className="mt-0.5 flex items-center gap-1.5 sm:justify-end">
                    <span className="font-mono text-sm font-bold text-slate-800">
                      {courier.consignmentId}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(courier.consignmentId, 'Tracking Code')
                      }
                      title="Copy"
                      className="text-slate-400 hover:text-primary-hover"
                    >
                      <FiCopy className="text-xs" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Delivery Step Progression */}
              <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4 border-t border-slate-200/80 pt-4">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-white text-xs">
                    <FiCheckCircle />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-slate-900">Order Placed</p>
                    <p className="text-[10px] text-slate-500">{formatDate(order.date)}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-xs ${
                      order.status !== 'new'
                        ? 'bg-emerald-500 text-white'
                        : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    <FiCheckCircle />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-slate-900">Packaging Complete</p>
                    <p className="text-[10px] text-slate-500">Stock Allocated</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-xs ${
                      order.status === 'shipped' || order.status === 'delivered'
                        ? 'bg-emerald-500 text-white'
                        : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    <FiTruck />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-slate-900">Handed to Courier</p>
                    <p className="text-[10px] text-slate-500">{courier.courierName}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-xs ${
                      order.status === 'delivered'
                        ? 'bg-emerald-500 text-white'
                        : order.status === 'cancelled'
                        ? 'bg-rose-500 text-white'
                        : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {order.status === 'delivered' ? (
                      <FiCheckCircle />
                    ) : order.status === 'cancelled' ? (
                      <FiXCircle />
                    ) : (
                      <FiClock />
                    )}
                  </span>
                  <div>
                    <p className="text-xs font-bold text-slate-900">
                      {order.status === 'delivered'
                        ? 'Delivered'
                        : order.status === 'cancelled'
                        ? 'Order Cancelled'
                        : 'Pending Delivery'}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {order.status === 'delivered' ? 'Received by customer' : 'In progress'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Books Ordered List Section */}
            <div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                <h4 className="font-heading text-sm sm:text-base font-bold text-slate-900">
                  Ordered Books ({totalItemCount} {totalItemCount === 1 ? 'Book' : 'Books'})
                </h4>
                <span className="text-xs font-medium text-slate-500">
                  Total Items: {items.length}
                </span>
              </div>

              <div className="mt-3 divide-y divide-slate-100">
                {items.map((item, idx) => (
                  <div
                    key={`${item.bookId || item.id || idx}`}
                    className="flex items-center justify-between gap-3 py-3 hover:bg-slate-50/50 rounded-xl px-2 transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={item.cover}
                        alt={item.title}
                        className="h-14 w-11 rounded-lg border border-slate-200 object-cover shadow-2xs shrink-0"
                      />
                      <div className="min-w-0">
                        <h5 className="font-heading text-sm font-bold text-slate-900 truncate">
                          {item.title}
                        </h5>
                        <p className="text-xs text-slate-500 truncate">
                          Author: {item.author}
                        </p>
                        <span className="inline-block mt-0.5 rounded bg-slate-100 px-1.5 py-0.2 text-[10px] font-medium text-slate-600">
                          {item.category}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-5 shrink-0 text-right">
                      <div>
                        <p className="text-xs text-slate-500">
                          Unit Price: {formatCurrency(item.price)}
                        </p>
                        <p className="text-xs font-semibold text-slate-800">
                          Qty: {item.quantity} {item.quantity === 1 ? 'copy' : 'copies'}
                        </p>
                      </div>
                      <div className="w-20 text-right font-heading text-sm font-bold text-slate-900">
                        {formatCurrency(item.price * item.quantity)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Order Details & Summary Grid */}
            <div className="grid gap-5 md:grid-cols-2 pt-2">
              {/* Shipping & Customer Information */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5 text-xs sm:text-sm">
                <h5 className="font-heading text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100 pb-2">
                  Customer & Delivery Details
                </h5>
                <div className="flex justify-between">
                  <span className="text-slate-500">Customer Name:</span>
                  <span className="font-semibold text-slate-900">
                    {order.customerName || user?.name || 'Customer'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Phone Number:</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {toEnDigits(order.phone || user?.phone || '—')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Delivery Address:</span>
                  <span className="max-w-[200px] text-right font-medium text-slate-800">
                    {order.address || user?.address || '—'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Order Date:</span>
                  <span className="font-medium text-slate-800">
                    {formatDate(order.date)}
                  </span>
                </div>
                {order.notes && (
                  <div className="pt-2 border-t border-slate-100">
                    <span className="text-[11px] text-slate-400 block">Special Note:</span>
                    <p className="text-xs font-medium text-slate-700 mt-0.5">
                      {order.notes}
                    </p>
                  </div>
                )}
              </div>

              {/* Payment & Total Amount Calculation */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2 text-xs sm:text-sm">
                <h5 className="font-heading text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100 pb-2">
                  Payment & Summary
                </h5>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment Method:</span>
                  <span className="font-semibold uppercase text-slate-800">
                    {order.paymentMethod || 'Cash on Delivery (COD)'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment Status:</span>
                  <span
                    className={`font-semibold rounded-full px-2 py-0.2 text-xs ${
                      order.paymentStatus === 'paid' || order.paymentStatus === 'verified'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {order.paymentStatus === 'paid' || order.paymentStatus === 'verified'
                      ? 'Paid'
                      : 'Due / COD'}
                  </span>
                </div>
                <div className="flex justify-between pt-1">
                  <span className="text-slate-500">Items Subtotal:</span>
                  <span className="font-medium text-slate-800">
                    {formatCurrency(subtotal)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Delivery Charge:</span>
                  <span className="font-medium text-slate-800">
                    {formatCurrency(deliveryCharge)}
                  </span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-emerald-600">
                    <span>Discount:</span>
                    <span>- {formatCurrency(discount)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-200 pt-2 text-sm sm:text-base font-bold text-slate-900">
                  <span>Grand Total:</span>
                  <span className="text-primary-hover font-heading">
                    {formatCurrency(grandTotal)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal Body: Tab 2 - Official Printable Invoice */}
        {modalTab === 'invoice' && (
          <div className="overflow-y-auto p-4 sm:p-8 bg-slate-100/50 print:bg-white print:p-0">
            {/* The printable invoice element */}
            <article
              id="invoice-printable"
              className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-6 sm:p-10 shadow-sm print:max-w-none print:border-none print:shadow-none print:p-0"
            >
              {/* Invoice Header */}
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between border-b border-slate-200 pb-6">
                <div>
                  <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-slate-900">
                    {COMPANY.name}
                  </h2>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    {COMPANY.address}
                    <br />
                    Hotline: {COMPANY.hotline} | {COMPANY.email}
                  </p>
                </div>

                <div className="text-left sm:text-right">
                  <span className="inline-block rounded-md bg-dark px-3 py-1 font-heading text-sm font-bold uppercase tracking-widest text-white">
                    INVOICE / CASH MEMO
                  </span>
                  <p className="mt-2 text-xs text-slate-500">
                    Invoice No: <strong className="text-slate-900 font-mono">{order.displayId || order.id}</strong>
                  </p>
                  <p className="text-xs text-slate-500">
                    Date: <strong className="text-slate-900">{formatDate(order.date)}</strong>
                  </p>
                  <p className="text-xs text-slate-500">
                    Courier:{' '}
                    <strong className="text-slate-900">{courier.courierName}</strong>
                  </p>
                </div>
              </div>

              {/* Billed To / Shipping Address */}
              <div className="grid grid-cols-2 gap-4 py-5 border-b border-slate-200 text-xs sm:text-sm">
                <div>
                  <p className="font-heading text-xs font-bold uppercase tracking-wider text-slate-400">
                    Billed To / Recipient
                  </p>
                  <p className="mt-1 font-bold text-slate-900 text-sm">
                    {order.customerName || user?.name || 'Customer'}
                  </p>
                  <p className="text-slate-600 font-mono mt-0.5">
                    Phone: {toEnDigits(order.phone || user?.phone || '—')}
                  </p>
                  <p className="text-slate-600 mt-0.5">
                    Email: {user?.email || '—'}
                  </p>
                </div>

                <div className="text-right">
                  <p className="font-heading text-xs font-bold uppercase tracking-wider text-slate-400">
                    Delivery Address & Courier
                  </p>
                  <p className="mt-1 font-medium text-slate-800">
                    {order.address || user?.address || '—'}
                  </p>
                  <p className="text-slate-600 font-mono text-xs mt-0.5">
                    Tracking ID: <strong>{courier.consignmentId}</strong>
                  </p>
                  <p className="text-slate-600 text-xs mt-0.5">
                    Payment:{' '}
                    <strong className="uppercase">
                      {order.paymentMethod || 'Cash on Delivery'}
                    </strong>
                  </p>
                </div>
              </div>

              {/* Invoice Items Table */}
              <div className="mt-5 overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b-2 border-slate-300 bg-slate-50 text-xs font-bold text-slate-700">
                      <th className="py-2.5 px-3 w-10 text-center">#</th>
                      <th className="py-2.5 px-3">Book Title & Author</th>
                      <th className="py-2.5 px-3 w-20 text-center">Qty</th>
                      <th className="py-2.5 px-3 w-24 text-right">Unit Price</th>
                      <th className="py-2.5 px-3 w-28 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {items.map((item, index) => (
                      <tr key={index}>
                        <td className="py-3 px-3 text-center text-slate-500 font-mono">
                          {index + 1}
                        </td>
                        <td className="py-3 px-3">
                          <p className="font-bold text-slate-900">{item.title}</p>
                          <p className="text-xs text-slate-500">Author: {item.author}</p>
                        </td>
                        <td className="py-3 px-3 text-center font-bold text-slate-800 font-mono">
                          {item.quantity}
                        </td>
                        <td className="py-3 px-3 text-right font-medium text-slate-700">
                          {formatCurrency(item.price)}
                        </td>
                        <td className="py-3 px-3 text-right font-bold text-slate-900">
                          {formatCurrency(item.price * item.quantity)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Invoice Calculations */}
              <div className="mt-6 flex flex-col sm:flex-row items-start justify-between gap-4 border-t border-slate-200 pt-4">
                <div className="text-xs text-slate-500 max-w-sm">
                  <p className="font-bold text-slate-700">Terms & Conditions:</p>
                  <p className="mt-1 leading-relaxed">
                    1. Books with printing or binding defects can be exchanged within 7 days.
                    <br />
                    2. This is a computer-generated invoice and requires no signature.
                  </p>
                </div>

                <div className="w-full sm:w-64 space-y-1.5 text-xs sm:text-sm">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal:</span>
                    <span className="font-medium">{formatCurrency(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Delivery Fee:</span>
                    <span className="font-medium">{formatCurrency(deliveryCharge)}</span>
                  </div>
                  {discount > 0 && (
                    <div className="flex justify-between text-emerald-600 font-medium">
                      <span>Discount:</span>
                      <span>- {formatCurrency(discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between border-t-2 border-slate-900 pt-2 text-base font-bold text-slate-900">
                    <span>Grand Total:</span>
                    <span className="font-heading">{formatCurrency(grandTotal)}</span>
                  </div>
                </div>
              </div>

              {/* Invoice Footer / Signatures */}
              <div className="mt-12 flex items-center justify-between border-t border-dashed border-slate-200 pt-6 text-xs text-slate-400">
                <p>Thank you for choosing Hosonta Prokashon.</p>
                <div className="text-right">
                  <p className="font-heading font-semibold text-slate-700">Authorized Signature</p>
                  <p className="text-[10px]">Hosonta Prokashon Authority</p>
                </div>
              </div>
            </article>
          </div>
        )}

        {/* Modal Bottom Actions */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-3 sm:px-6 print:hidden">
          <p className="text-xs text-slate-500">
            Order Status:{' '}
            <strong className="text-slate-800">{courier.courierStatusText}</strong>
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-xl bg-dark px-4 py-2 text-xs font-bold text-white transition hover:bg-slate-800"
            >
              <FiPrinter />
              <span>Print / Download Invoice</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* User Profile Details View                                          */
/* ------------------------------------------------------------------ */

export function UserDetailsView({
  user,
  onBack,
  allBooks = [],
  staffUsers = [],
  currentUser,
  onRefresh,
  onAssignFollowUp,
  onStatusChange,
  onRoleChange,
}) {
  const [activeTab, setActiveTab] = useState('orders');
  const [selectedOrderForModal, setSelectedOrderForModal] = useState(null);
  const [followUpModalOpen, setFollowUpModalOpen] = useState(false);
  const [followUpTick, setFollowUpTick] = useState(0);
  const [followUpData, setFollowUpData] = useState({
    userId: null,
    logs: [],
    record: null,
  });

  const isActiveStatus = String(user.status || 'ACTIVE').toUpperCase() === 'ACTIVE';
  // Follow-ups exist only for customer accounts (the API rejects other roles).
  const isCustomer = isCustomerAccount(user);
  const canAssignFollowUp =
    isCustomer && (Boolean(onAssignFollowUp) || ['admin', 'moderator'].includes(currentUser?.role));

  // Follow-up history and current assignment from the API
  useEffect(() => {
    if (!isCustomer || !user.id) return undefined;
    let active = true;
    Promise.allSettled([
      moderatorApi.getFollowUpHistory(user.id),
      moderatorApi.getFollowUpCustomer(user.id),
    ]).then(([historyResult, customerResult]) => {
      if (!active) return;
      setFollowUpData({
        userId: user.id,
        logs:
          historyResult.status === 'fulfilled' && Array.isArray(historyResult.value?.data)
            ? historyResult.value.data
            : [],
        record:
          customerResult.status === 'fulfilled'
            ? customerResult.value?.data?.customerFollowUp || null
            : null,
      });
      if (historyResult.status === 'rejected') {
        toast.error(historyResult.reason?.message || 'Failed to load follow-up history.');
      }
    });
    return () => {
      active = false;
    };
  }, [isCustomer, user.id, followUpTick]);

  const reloadFollowUps = () => {
    setFollowUpTick((t) => t + 1);
    onRefresh?.();
  };

  // Recent orders returned by the API with this user (no local/seed fallback)
  const userOrders = useMemo(
    () => (Array.isArray(user.orders) ? user.orders.map(toDisplayOrder) : []),
    [user.orders]
  );

  const cartItems = Array.isArray(user.cartItems) ? user.cartItems : [];
  const wishlistItems = Array.isArray(user.wishlist) ? user.wishlist : [];
  const wishlistCount = Array.isArray(user.wishlist)
    ? wishlistItems.length
    : Number(user.wishlistCount ?? user._count?.wishlist ?? 0);
  // Phone the courier calls: account phone, else the default/first address.
  const deliveryPhone =
    user.phone ||
    (Array.isArray(user.addresses)
      ? (user.addresses.find((a) => a.isDefault) || user.addresses[0])?.phone
      : '') ||
    '';
  const hasOwnFollowUpData = followUpData.userId === user.id;
  const userFollowUpLogs = useMemo(
    () =>
      hasOwnFollowUpData
        ? followUpData.logs.map((log) => toFollowUpLog(log, staffUsers))
        : [],
    [hasOwnFollowUpData, followUpData.logs, staffUsers]
  );
  const assignment =
    (hasOwnFollowUpData && toFollowUpAssignment(followUpData.record, staffUsers)) ||
    user.followUpAssignment ||
    null;

  return (
    <div className="space-y-6">
      {/* Top back button & User Name */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          <FiArrowLeft className="text-base" />
          <span>Back to Users</span>
        </button>

        <div className="flex items-center justify-center gap-2">
          <span className="text-xs text-slate-500">User Name:</span>
          <span className="rounded bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
            {user.name}
          </span>
        </div>
      </div>

      {/* Main Profile Header Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <div className="relative h-18 w-18 shrink-0 sm:h-20 sm:w-20">
              {user.avatar ? (
                <img
                  src={user.avatar}
                  alt={user.name}
                  className="h-full w-full rounded-2xl object-cover ring-2 ring-primary/30"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center rounded-2xl bg-primary/20 text-2xl font-bold text-dark">
                  {user.name.charAt(0)}
                </div>
              )}
              <span
                className={`absolute bottom-0 right-0 h-4 w-4 rounded-full border-2 border-white ${
                  isActiveStatus ? 'bg-emerald-500' : 'bg-rose-500'
                }`}
                title={isActiveStatus ? 'ACTIVE' : 'SUSPENDED'}
              />
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-heading text-xl font-bold text-slate-900 sm:text-2xl">
                  {user.name}
                </h1>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    isActiveStatus
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  {String(user.status || 'ACTIVE').toUpperCase()}
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                  {getRoleLabel(user.role)}
                </span>
                {onRoleChange && (
                  <select
                    value={String(user.role || 'USER').toUpperCase()}
                    onChange={(e) => onRoleChange(user.id, e.target.value)}
                    aria-label="Change user role"
                    className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-xs font-semibold text-slate-700 outline-none focus:border-primary"
                  >
                    {USER_ROLE_OPTIONS.map((roleOpt) => (
                      <option key={roleOpt} value={roleOpt}>
                        {roleOpt}
                      </option>
                    ))}
                  </select>
                )}
                {onStatusChange && (
                  <select
                    value={String(user.status || 'ACTIVE').toUpperCase()}
                    onChange={(e) => onStatusChange(user.id, e.target.value)}
                    aria-label="Change user status"
                    className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-xs font-semibold text-slate-700 outline-none focus:border-primary"
                  >
                    {USER_STATUS_OPTIONS.map((statusOpt) => (
                      <option key={statusOpt} value={statusOpt}>
                        {statusOpt}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 sm:text-sm">
                <span className="flex items-center gap-1.5">
                  <FiMail className="text-slate-400" />
                  <a
                    href={`mailto:${user.email}`}
                    className="hover:text-primary-hover hover:underline"
                  >
                    {user.email}
                  </a>
                </span>
                {user.phone && (
                  <span className="flex items-center gap-1.5">
                    <FiPhone className="text-slate-400" />
                    <a
                      href={`tel:${user.phone}`}
                      className="font-medium text-slate-700 hover:text-primary-hover"
                    >
                      {toEnDigits(user.phone)}
                    </a>
                  </span>
                )}
                {user.city && (
                  <span className="flex items-center gap-1.5">
                    <FiMapPin className="text-slate-400" />
                    <span>{user.city}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Quick contact & follow-up actions */}
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 md:border-0 md:pt-0">
            {isCustomer && (
              <button
                type="button"
                onClick={() => setFollowUpModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-bold text-dark transition hover:bg-primary-hover"
              >
                <FiPhoneCall /> Follow Up
              </button>
            )}
            {user.phone && (
              <a
                href={`tel:${user.phone}`}
                title="Call"
                aria-label="Call"
                className="p-2 text-slate-600 hover:text-dark transition"
              >
                <FiPhone size={16} />
              </a>
            )}
            {user.phone && (
              <a
                href={`https://wa.me/${toEnDigits(user.phone).replace(/[^\d]/g, '')}`}
                target="_blank"
                rel="noreferrer"
                title="WhatsApp"
                aria-label="WhatsApp"
                className="p-2 text-emerald-600 hover:text-emerald-800 transition"
              >
                <FaWhatsapp size={17} />
              </a>
            )}
            <a
              href={`mailto:${user.email}`}
              title="Send Email"
              aria-label="Send Email"
              className="p-2 text-slate-600 hover:text-dark transition"
            >
              <FiMail size={16} />
            </a>
          </div>
        </div>
      </div>

      {/* 4 Key Statistics Cards */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Total Orders</span>
            <FiShoppingBag className="text-base text-blue-600" />
          </div>
          <p className="mt-2 text-xl font-bold text-slate-900">
            {user.orderCount}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Delivered: {user.deliveredCount}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Total Spent</span>
            <FiTrendingUp className="text-base text-emerald-600" />
          </div>
          <p className="mt-2 text-xl font-bold text-slate-900">
            {formatCurrency(user.totalSpent)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Delivery: {user.deliveryRate}%</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Wishlist Saved</span>
            <FiHeart className="text-base text-rose-600" />
          </div>
          <p className="mt-2 text-xl font-bold text-slate-900">{wishlistCount}</p>
          <p className="mt-0.5 text-xs text-slate-500">Books ready to retarget</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Follow-Ups</span>
            <FiPhoneCall className="text-base text-amber-600" />
          </div>
          <p className="mt-2 text-xl font-bold text-slate-900">
            {userFollowUpLogs.length}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {assignment?.assignedToName
              ? `Assigned: ${assignment.assignedToName}`
              : isCustomer
                ? 'Unassigned'
                : 'Not a customer account'}
          </p>
        </div>
      </div>

      {isCustomer && <PhoneFraudPanel phone={deliveryPhone} />}

      {/* Tabs: Orders / Cart / Wishlist / Follow-Up History / Contact Info */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex overflow-x-auto border-b border-slate-200 bg-white px-4 pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`whitespace-nowrap border-b-2 px-4 py-3 text-xs sm:text-sm font-semibold transition ${
              activeTab === 'orders'
                ? 'border-primary text-dark font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Recent Orders ({userOrders.length})
          </button>
          {Array.isArray(user.cartItems) && ['cart', 'wishlist'].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`whitespace-nowrap border-b-2 px-4 py-3 text-xs sm:text-sm font-semibold transition ${
                activeTab === tab
                  ? 'border-primary text-dark font-bold'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {tab === 'cart'
                ? `Cart (${cartItems.length})`
                : `Wishlist (${wishlistCount})`}
            </button>
          ))}
          {isCustomer && (
            <button
              type="button"
              onClick={() => setActiveTab('followup')}
              className={`whitespace-nowrap border-b-2 px-4 py-3 text-xs sm:text-sm font-semibold transition ${
                activeTab === 'followup'
                  ? 'border-primary text-dark font-bold'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              Follow-Up History ({userFollowUpLogs.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveTab('info')}
            className={`whitespace-nowrap border-b-2 px-4 py-3 text-xs sm:text-sm font-semibold transition ${
              activeTab === 'info'
                ? 'border-primary text-dark font-bold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Address & Details
          </button>
        </div>

        {/* Tab 1: Orders Tab */}
        {activeTab === 'orders' && (
          <div className="p-4 sm:p-5">
            {userOrders.length === 0 ? (
              <div className="py-12 text-center text-slate-400">
                <FiPackage className="mx-auto text-4xl text-slate-300" />
                <p className="mt-2 text-sm font-medium">No orders found for this user.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-xs font-semibold text-slate-500">
                      <th className="pb-3 pr-4">Order ID</th>
                      <th className="pb-3 pr-4">Date</th>
                      <th className="pb-3 pr-4">Courier & Tracking</th>
                      <th className="pb-3 pr-4">Items</th>
                      <th className="pb-3 pr-4 text-right">Total</th>
                      <th className="pb-3 pr-4 text-center">Payment</th>
                      <th className="pb-3 pr-4 text-center">Status</th>
                      <th className="pb-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {userOrders.map((order) => {
                      const itemCount = (order.items || []).reduce(
                        (sum, i) => sum + (i.quantity || i.qty || 1),
                        0
                      );
                      const courier = getCourierInfo(order);

                      return (
                        <tr
                          key={order.id}
                          onClick={() => setSelectedOrderForModal(order)}
                          className="transition hover:bg-slate-50/80 cursor-pointer group"
                        >
                          <td className="py-3.5 pr-4 font-mono font-bold text-slate-900 group-hover:text-primary-hover">
                            <span className="flex items-center gap-1.5">
                              <span>{order.displayId || order.id}</span>
                              <FiExternalLink className="text-xs text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                            </span>
                          </td>
                          <td className="whitespace-nowrap py-3.5 pr-4 text-xs text-slate-500">
                            {formatDate(order.date)}
                          </td>
                          <td className="whitespace-nowrap py-3.5 pr-4">
                            <p className="text-xs font-bold text-slate-800">
                              {courier.courierName}
                            </p>
                            <span className="font-mono text-[11px] text-slate-400">
                              {courier.consignmentId}
                            </span>
                          </td>
                          <td className="py-3.5 pr-4">
                            <p className="max-w-xs truncate text-xs font-medium text-slate-800">
                              {(order.items || []).map((i) => i.title).join(', ') || 'Book Order'}
                            </p>
                            <span className="text-[11px] text-slate-400">
                              {itemCount} {itemCount === 1 ? 'Book' : 'Books'}
                            </span>
                          </td>
                          <td className="whitespace-nowrap py-3.5 pr-4 text-right font-bold text-slate-900">
                            {formatCurrency(order.total || 0)}
                          </td>
                          <td className="whitespace-nowrap py-3.5 pr-4 text-center">
                            <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium uppercase text-slate-700">
                              {order.paymentMethod || 'COD'}
                            </span>
                          </td>
                          <td className="whitespace-nowrap py-3.5 pr-4 text-center">
                            <StatusBadge status={order.status} />
                          </td>
                          <td className="whitespace-nowrap py-3.5 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedOrderForModal(order);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-primary/15 px-2.5 py-1 text-xs font-bold text-dark transition hover:bg-primary hover:scale-105"
                            >
                              <FiEye />
                              <span>View Invoice</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Tab 2.5: Follow-Up & Retargeting Call History */}
        {activeTab === 'followup' && (
          <div className="space-y-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="text-slate-500">
                  Assigned To:{' '}
                  <strong className="text-slate-900">
                    {assignment?.assignedToName || 'Unassigned'}
                  </strong>
                </span>
                {assignment?.status && (
                  <span className="font-semibold text-emerald-700">
                    Status: {assignment.status}
                  </span>
                )}
                {assignment?.nextFollowUpAt && (
                  <span className="text-amber-700">
                    Next: {formatDate(assignment.nextFollowUpAt)}
                  </span>
                )}
                {staffUsers.length > 0 && canAssignFollowUp && (
                  <select
                    value={assignment?.assignedToId || ''}
                    onChange={async (e) => {
                      const targetStaff = staffUsers.find(
                        (s) => String(s.id) === e.target.value
                      );
                      if (!targetStaff) return;
                      try {
                        // POST /follow-ups/:customerId/assign
                        if (onAssignFollowUp) {
                          await onAssignFollowUp(user.id, targetStaff.id);
                        } else {
                          await moderatorApi.assignFollowUpCustomer(user.id, targetStaff.id);
                        }
                        reloadFollowUps();
                        toast.success(`Assigned ${user.name} to ${targetStaff.name}.`);
                      } catch (error) {
                        toast.error(error.message || 'Failed to assign follow-up.');
                      }
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 outline-none focus:border-primary"
                  >
                    <option value="" disabled>
                      Assign Moderator / Staff...
                    </option>
                    {staffUsers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({getRoleLabel(s.apiRole || s.role)})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <button
                type="button"
                onClick={() => setFollowUpModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-dark hover:bg-primary-hover"
              >
                <FiPlus size={13} />
                <span>Log Call / Note</span>
              </button>
            </div>

            {userFollowUpLogs.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                No follow-up calls recorded yet. Click &ldquo;Log Call / Note&rdquo; to add the first update.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {userFollowUpLogs.map((log) => (
                  <div key={log.id} className="space-y-1.5 py-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-emerald-700">
                          {log.outcome}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {formatDate(log.createdAt)}
                        {log.followedByName && (
                          <>
                            {' · '}
                            <strong className="text-slate-700">{log.followedByName}</strong> (
                            {log.followedByRole})
                          </>
                        )}
                      </span>
                    </div>
                    <p className="whitespace-pre-line text-slate-600">{log.note}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {(activeTab === 'cart' || activeTab === 'wishlist') && (
          <div className="p-4 sm:p-5">
            <UserBookList
              type={activeTab}
              items={activeTab === 'cart' ? cartItems : wishlistItems}
            />
          </div>
        )}

        {/* Tab 3: Detailed Information Tab */}
        {activeTab === 'info' && (
          <div className="p-4 sm:p-6">
            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4">
                <h4 className="font-heading text-xs font-bold uppercase tracking-wider text-slate-500">
                  Contact & Delivery Address
                </h4>
                <div className="mt-3 space-y-2.5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Full Name:</span>
                    <span className="font-medium text-slate-900">{user.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Email:</span>
                    <span className="font-medium text-slate-900">{user.email}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Phone Number:</span>
                    <span className="font-medium text-slate-900">
                      {user.phone ? toEnDigits(user.phone) : 'Not provided'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">City / District:</span>
                    <span className="font-medium text-slate-900">
                      {user.addresses?.[0]?.district || user.city || 'Not provided'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Full Address:</span>
                    <span className="max-w-xs text-right font-medium text-slate-900">
                      {user.addresses?.[0]?.address || user.address || 'Not available'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4">
                <h4 className="font-heading text-xs font-bold uppercase tracking-wider text-slate-500">
                  Account & Membership Details
                </h4>
                <div className="mt-3 space-y-2.5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Account Role:</span>
                    <span className="font-semibold text-slate-800">
                      {getRoleLabel(user.role)} ({String(user.role || 'USER').toUpperCase()})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Account Status:</span>
                    <span
                      className={`font-semibold ${
                        isActiveStatus ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {String(user.status || 'ACTIVE').toUpperCase()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Joined Date:</span>
                    <span className="font-medium text-slate-900">
                      {formatDate(user.createdAt || user.joinedAt)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Delivery Rate:</span>
                    <span className="font-medium text-slate-900">
                      {user.deliveryRate ?? 0}%
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Selected Order Details & Invoice Modal */}
      {selectedOrderForModal && (
        <OrderDetailsInvoiceModal
          order={selectedOrderForModal}
          user={user}
          allBooks={allBooks}
          onClose={() => setSelectedOrderForModal(null)}
        />
      )}

      {/* Log Follow-Up / Retargeting Modal */}
      {isCustomer && (
        <FollowUpModal
          isOpen={followUpModalOpen}
          user={user}
          currentUser={currentUser}
          onClose={() => setFollowUpModalOpen(false)}
          onSaved={() => {
            toast.success('Follow-up note saved.');
            reloadFollowUps();
          }}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Users List View (Table & Metrics)                                  */
/* ------------------------------------------------------------------ */

function UsersManagement() {
  const { currentUser } = useAuth();
  const {
    users: apiUsers = [],
    usersSummary,
    selectedUser,
    usersStatus,
    usersError,
    loadUsers,
    loadUsersSummary,
    loadUserById,
    addUser,
    changeUserStatus,
    changeUserRole,
    resetSelectedUser,
  } = useAdmin();
  const { userName: routeUserName, id: routeUserId } = useParams();
  const navigate = useNavigate();

  const [refreshTick, setRefreshTick] = useState(0);
  const triggerRefresh = () => setRefreshTick((t) => t + 1);

  const [selectedUserId, setSelectedUserId] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('orders');

  // Create user modal state
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'WORKER',
  });
  const [isCreatingUser, setIsCreatingUser] = useState(false);
  // POST /users returns temporaryPassword when no password was sent (no email provider).
  const [createdCredentials, setCreatedCredentials] = useState(null);

  // PATCH /users/:id/role is super-admin only; normalizeAuthUser keeps the API role in rawRole.
  const isSuperAdmin = String(currentUser?.rawRole || '').toUpperCase() === 'SUPER_ADMIN';
  const createRoleOptions = isSuperAdmin
    ? STAFF_ROLE_OPTIONS
    : STAFF_ROLE_OPTIONS.filter((role) => role !== 'ADMIN');
  const canChangeRoleOf = (user) =>
    isSuperAdmin && String(user?.id) !== String(currentUser?.id);

  // Follow-up plan modal & quick call modal
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [planForm, setPlanForm] = useState({
    dailyTarget: '',
    assignedModeratorId: '',
    batchSize: '0',
  });
  const [isSavingPlan, setIsSavingPlan] = useState(false);
  const [quickFollowUpUser, setQuickFollowUpUser] = useState(null);

  // Follow-up data from the API
  const [staffUsers, setStaffUsers] = useState([]);
  const [followUpRecords, setFollowUpRecords] = useState([]);
  const [followUpStats, setFollowUpStats] = useState(null);

  useEffect(() => {
    loadUsers({ page: 1, limit: 20 }).catch(() => {});
    loadUsersSummary().catch(() => {});
  }, [loadUsers, loadUsersSummary]);

  // GET /follow-ups/assignees → active workers & moderators that can take customers
  useEffect(() => {
    let active = true;
    moderatorApi
      .getFollowUpAssignees()
      .then((rows) => {
        if (active) setStaffUsers(rows);
      })
      .catch(() => {
        if (active) setStaffUsers([]);
      });
    return () => {
      active = false;
    };
  }, []);

  // GET /follow-ups (latest 100 assignments) and GET /follow-ups/stats (daily target)
  useEffect(() => {
    let active = true;
    Promise.allSettled([
      moderatorApi.getFollowUps({ page: 1, limit: 100 }),
      moderatorApi.getFollowUpStats(),
    ]).then(([recordsResult, statsResult]) => {
      if (!active) return;
      setFollowUpRecords(
        recordsResult.status === 'fulfilled' && Array.isArray(recordsResult.value?.data)
          ? recordsResult.value.data
          : []
      );
      if (statsResult.status === 'fulfilled') setFollowUpStats(statsResult.value);
    });
    return () => {
      active = false;
    };
  }, [refreshTick]);

  const followUpByCustomer = useMemo(
    () =>
      new Map(
        followUpRecords.map((record) => [
          String(record.customerId || record.customer?.id || ''),
          toFollowUpAssignment(record, staffUsers),
        ])
      ),
    [followUpRecords, staffUsers]
  );

  // API users merged with their follow-up assignment
  const processedUsers = useMemo(
    () =>
      apiUsers.map((user) => {
        const orderCount = Number(user.orderCount ?? 0);
        const totalSpent = Number(user.totalSpent ?? 0);
        const deliveryRate = Number(user.deliveryRate ?? 0);

        return {
          ...user,
          avatar: user.avatarUrl || '',
          phone: toEnDigits(user.phone || ''),
          orderCount,
          totalSpent,
          deliveredCount: Math.round((orderCount * deliveryRate) / 100),
          deliveryRate,
          wishlistCount: Number(user.wishlistCount ?? 0),
          followUpAssignment: followUpByCustomer.get(String(user.id)) || null,
        };
      }),
    [apiUsers, followUpByCustomer]
  );

  const dailyTarget = Number(followUpStats?.dailyTarget || 0);

  // Active view: match by route param or selectedUserId, merged with fresh GET /users/:id details
  const matchedListUser = useMemo(() => {
    const rawParam = routeUserName ?? routeUserId;
    if (!rawParam) {
      return selectedUserId
        ? processedUsers.find((u) => u.id === selectedUserId) || null
        : null;
    }

    const decodedParam = decodeURIComponent(rawParam).trim();
    const normalizedParam = decodedParam.toLowerCase();

    if (selectedUserId) {
      const selectedMatch = processedUsers.find(
        (u) =>
          u.id === selectedUserId &&
          (u.name.trim().toLowerCase() === normalizedParam ||
            u.name.trim().replace(/\s+/g, '-').toLowerCase() === normalizedParam)
      );
      if (selectedMatch) return selectedMatch;
    }

    return (
      processedUsers.find(
        (u) =>
          u.name.trim().toLowerCase() === normalizedParam ||
          u.name.trim().replace(/\s+/g, '-').toLowerCase() === normalizedParam ||
          u.id === decodedParam
      ) || null
    );
  }, [routeUserName, routeUserId, selectedUserId, processedUsers]);

  useEffect(() => {
    if (matchedListUser?.id) {
      loadUserById(matchedListUser.id).catch(() => {});
    }
  }, [loadUserById, matchedListUser?.id]);

  const activeUser = useMemo(() => {
    if (!matchedListUser) return null;
    if (selectedUser && String(selectedUser.id) === String(matchedListUser.id)) {
      return {
        ...matchedListUser,
        ...selectedUser,
        avatar: selectedUser.avatarUrl || matchedListUser.avatar || '',
        phone: toEnDigits(selectedUser.phone || matchedListUser.phone || ''),
      };
    }
    return matchedListUser;
  }, [matchedListUser, selectedUser]);

  // Filtered & sorted list
  const visibleUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return processedUsers
      .filter((user) => {
        const upperRole = String(user.role || 'USER').toUpperCase();
        const upperStatus = String(user.status || 'ACTIVE').toUpperCase();
        if (statusFilter !== 'all') {
          if (statusFilter === 'ACTIVE' && upperStatus !== 'ACTIVE') return false;
          if (statusFilter === 'USER' && upperRole !== 'USER') return false;
          if (statusFilter === 'AUTHOR' && upperRole !== 'AUTHOR') return false;
        }
        if (!q) return true;
        return [user.name, user.email, user.phone]
          .filter(Boolean)
          .some((val) => String(val).toLowerCase().includes(q));
      })
      .sort((a, b) => {
        if (sortBy === 'orders') return b.orderCount - a.orderCount;
        if (sortBy === 'spent') return b.totalSpent - a.totalSpent;
        if (sortBy === 'deliveryRate') return b.deliveryRate - a.deliveryRate;
        if (sortBy === 'wishlist') return b.wishlistCount - a.wishlistCount;
        return a.name.localeCompare(b.name);
      });
  }, [processedUsers, search, statusFilter, sortBy]);

  // Overall summary metrics from GET /users/summary
  const totalUsersCount = Number(usersSummary?.totalUsers ?? processedUsers.length);
  const totalOrdersCount = Number(
    usersSummary?.totalOrders ?? processedUsers.reduce((s, u) => s + u.orderCount, 0)
  );
  const totalSpentAll = Number(
    usersSummary?.totalSales ?? processedUsers.reduce((s, u) => s + u.totalSpent, 0)
  );
  const avgDeliveryRate = Number(usersSummary?.avgDeliveryRate ?? 0);

  const handleStatusChange = async (userId, nextStatus) => {
    try {
      await changeUserStatus(userId, nextStatus);
      toast.success(`User status updated to ${nextStatus}.`);
    } catch (err) {
      toast.error(err?.message || 'Failed to update status.');
    }
  };

  const handleRoleChange = async (userId, nextRole) => {
    try {
      await changeUserRole(userId, nextRole);
      toast.success(`User role updated to ${nextRole}.`);
    } catch (err) {
      toast.error(err?.message || 'Failed to update role.');
    }
  };

  const handleCreateUserSubmit = async (e) => {
    e.preventDefault();
    if (!createForm.name.trim() || !createForm.email.trim() || !createForm.phone.trim()) {
      toast.error('Please enter name, email, and phone number.');
      return;
    }
    if (!createRoleOptions.includes(createForm.role)) {
      toast.error('Choose a staff role you are allowed to create.');
      return;
    }
    setIsCreatingUser(true);
    try {
      const created = await addUser(createForm);
      toast.success('User created successfully.');
      setCreateModalOpen(false);
      if (!created?.temporaryPassword && created?.emailSent) {
        toast.success(`Login details were emailed to ${created.email}.`);
      }
      if (created?.temporaryPassword) {
        setCreatedCredentials({
          name: created.name || createForm.name.trim(),
          email: created.email || createForm.email.trim().toLowerCase(),
          role: created.role || createForm.role,
          temporaryPassword: created.temporaryPassword,
          emailSent: Boolean(created.emailSent),
        });
      }
      setCreateForm({ name: '', email: '', phone: '', role: 'WORKER' });
      loadUsers({ page: 1, limit: 20 }).catch(() => {});
      loadUsersSummary().catch(() => {});
    } catch (err) {
      toast.error(err?.message || 'Failed to create user.');
    } finally {
      setIsCreatingUser(false);
    }
  };

  // Handle open user details using user's name in route
  const handleSelectUser = (user) => {
    setSelectedUserId(user.id);
    navigate(`/dashboard/all-users/users/${toUserRouteParam(user.name)}`);
  };

  // Handle back to list
  const handleBackToList = () => {
    setSelectedUserId(null);
    resetSelectedUser();
    navigate('/dashboard/all-users/users');
  };

  // If a user is selected, render the rich detail view
  if (activeUser) {
    return (
      <UserDetailsView
        user={activeUser}
        onBack={handleBackToList}
        staffUsers={staffUsers}
        currentUser={currentUser}
        onRefresh={triggerRefresh}
        onStatusChange={handleStatusChange}
        onRoleChange={canChangeRoleOf(activeUser) ? handleRoleChange : undefined}
      />
    );
  }

  const openPlanModal = () => {
    setPlanForm({
      dailyTarget: String(dailyTarget || ''),
      assignedModeratorId:
        staffUsers.find((s) => s.apiRole === 'MODERATOR')?.id || staffUsers[0]?.id || '',
      batchSize: '0',
    });
    setPlanModalOpen(true);
  };

  // Saves the shared daily target (Setting followup_daily_target, read by
  // GET /follow-ups/stats) and optionally assigns a batch of unassigned
  // customers to one staff member via POST /follow-ups/:customerId/assign.
  const handleSaveFollowUpPlan = async (e) => {
    e.preventDefault();
    const targetCount = Math.floor(Number(planForm.dailyTarget));
    const batchSize = Math.min(
      MAX_BATCH_ASSIGN,
      Math.max(0, Math.floor(Number(planForm.batchSize) || 0))
    );
    if (!Number.isInteger(targetCount) || targetCount < 1 || targetCount > 200) {
      toast.error('Daily target must be a whole number between 1 and 200.');
      return;
    }
    const targetStaff = staffUsers.find(
      (s) => String(s.id) === String(planForm.assignedModeratorId)
    );
    if (batchSize > 0 && !targetStaff) {
      toast.error('Select a staff member to assign customers to.');
      return;
    }

    setIsSavingPlan(true);
    try {
      if (targetCount !== dailyTarget) {
        await adminApi.updateSetting(FOLLOW_UP_TARGET_SETTING, targetCount);
      }

      let assignedCount = 0;
      let failedCount = 0;
      if (batchSize > 0) {
        const response = await moderatorApi.getFollowUpCustomers({ page: 1, limit: 100 });
        const candidates = (Array.isArray(response?.data) ? response.data : [])
          .filter((customer) => !customer.customerFollowUp?.assignedToId)
          // Retarget customers with saved wishlist books first, then repeat buyers.
          .sort(
            (a, b) =>
              Number(b._count?.wishlist ?? 0) - Number(a._count?.wishlist ?? 0) ||
              Number(b._count?.orders ?? 0) - Number(a._count?.orders ?? 0)
          )
          .slice(0, batchSize);
        for (const customer of candidates) {
          try {
            await moderatorApi.assignFollowUpCustomer(customer.id, targetStaff.id);
            assignedCount += 1;
          } catch {
            failedCount += 1;
          }
        }
      }

      setPlanModalOpen(false);
      triggerRefresh();
      if (batchSize > 0) {
        const failedText = failedCount ? `, ${failedCount} failed` : '';
        toast.success(
          `Target saved (${targetCount}/day). Assigned ${assignedCount} customers to ${targetStaff.name}${failedText}.`
        );
      } else {
        toast.success(`Daily follow-up target saved (${targetCount}/day).`);
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to save follow-up plan.');
    } finally {
      setIsSavingPlan(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Users Management"
        action={
          <div className="flex flex-wrap items-center gap-2">
            {followUpStats && (
              <span className="text-xs text-slate-500">
                Daily target:{' '}
                <strong className="text-slate-900">{dailyTarget} calls/staff</strong> · Your calls
                today:{' '}
                <strong className="text-slate-900">
                  {followUpStats.completed}/{dailyTarget}
                </strong>
              </span>
            )}
            <button
              type="button"
              onClick={() => setCreateModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-dark hover:bg-slate-50"
            >
              <FiUserPlus size={14} />
              <span>Add Staff</span>
            </button>
            <button
              type="button"
              onClick={openPlanModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-bold text-dark hover:bg-primary-hover"
            >
              <FiPhoneCall size={14} />
              <span>Follow-Up Plan</span>
            </button>
          </div>
        }
      />

      {usersError && (
        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          <span>{usersError}</span>
          <button
            type="button"
            onClick={() => {
              loadUsers({ page: 1, limit: 20 }).catch(() => {});
              loadUsersSummary().catch(() => {});
            }}
            className="rounded-lg bg-rose-600 px-3 py-1 font-semibold text-white hover:bg-rose-700"
          >
            Retry
          </button>
        </div>
      )}

      {/* 4 Summary Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className={`rounded-xl border p-4 ${getKpiTone(0).card}`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-semibold ${getKpiTone(0).label}`}>Total Users</span>
            <FiUsers className={`text-base ${getKpiTone(0).iconPlain}`} />
          </div>
          <p className={`mt-2 text-xl font-bold ${getKpiTone(0).value}`}>
            {totalUsersCount}
          </p>
        </div>

        <div className={`rounded-xl border p-4 ${getKpiTone(1).card}`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-semibold ${getKpiTone(1).label}`}>Total Orders</span>
            <FiPackage className={`text-base ${getKpiTone(1).iconPlain}`} />
          </div>
          <p className={`mt-2 text-xl font-bold ${getKpiTone(1).value}`}>
            {totalOrdersCount}
          </p>
        </div>

        <div className={`rounded-xl border p-4 ${getKpiTone(2).card}`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-semibold ${getKpiTone(2).label}`}>Total Sales</span>
            <FiTrendingUp className={`text-base ${getKpiTone(2).iconPlain}`} />
          </div>
          <p className={`mt-2 text-xl font-bold ${getKpiTone(2).value}`}>
            {formatCurrency(totalSpentAll)}
          </p>
        </div>

        <div className={`rounded-xl border p-4 ${getKpiTone(3).card}`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-semibold ${getKpiTone(3).label}`}>Delivery Rate</span>
            <FiTruck className={`text-base ${getKpiTone(3).iconPlain}`} />
          </div>
          <p className={`mt-2 text-xl font-bold ${getKpiTone(3).value}`}>
            {avgDeliveryRate}%
          </p>
        </div>
      </div>

      {/* Main Table Card */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {/* Controls: Search, Filter, Sort */}
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 border-b border-slate-100">
          <div className="relative w-full sm:w-72">
            <FiSearch
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email or phone..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2 pl-9 pr-3 text-xs sm:text-sm text-slate-800 outline-none transition focus:border-primary focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Status & Role filters */}
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
              {[
                ['all', 'All Users'],
                ['USER', 'Customers'],
                ['AUTHOR', 'Authors'],
                ['ACTIVE', 'Active'],
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                    statusFilter === key
                      ? 'bg-white text-dark shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Sort by */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-primary cursor-pointer"
            >
              <option value="orders">Orders (High to Low)</option>
              <option value="spent">Total Spent (High to Low)</option>
              <option value="deliveryRate">Delivery Rate (High to Low)</option>
              <option value="wishlist">Wishlist (High to Low)</option>
              <option value="name">Name (A-Z)</option>
            </select>
          </div>
        </div>

        {/* User Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead>
              <tr className="whitespace-nowrap border-b border-slate-200 bg-white text-xs font-semibold text-slate-500">
                <th className="px-5 py-3.5">User</th>
                <th className="px-5 py-3.5">Contact</th>
                <th className="px-5 py-3.5 text-center">Delivery Rate</th>
                <th className="px-5 py-3.5 text-center">Orders</th>
                <th className="px-5 py-3.5 text-right">Total Spent</th>
                <th className="px-5 py-3.5 text-center">Wishlist</th>
                <th className="px-5 py-3.5">Follow-Up</th>
                <th className="px-5 py-3.5 text-center">Status</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {usersStatus === 'loading' && visibleUsers.length === 0 ? (
                <TableSkeletonRows rows={6} columns={9} />
              ) : (
                visibleUsers.map((user) => (
                <tr
                  key={user.id}
                  onClick={() => handleSelectUser(user)}
                  className="group transition-colors hover:bg-slate-50/80 cursor-pointer"
                >
                  {/* User name & avatar */}
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="relative h-10 w-10 shrink-0">
                        {user.avatar ? (
                          <img
                            src={user.avatar}
                            alt={user.name}
                            className="h-10 w-10 rounded-full object-cover ring-1 ring-slate-200"
                          />
                        ) : (
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/20 text-sm font-bold text-dark">
                            {user.name.charAt(0)}
                          </div>
                        )}
                        <span
                          className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border border-white ${
                            String(user.status || 'ACTIVE').toUpperCase() === 'ACTIVE'
                              ? 'bg-emerald-500'
                              : 'bg-rose-500'
                          }`}
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900 group-hover:text-primary-hover transition-colors">
                          {user.name}
                        </p>
                        {canChangeRoleOf(user) ? (
                          <div onClick={(e) => e.stopPropagation()} className="mt-0.5">
                            <select
                              value={String(user.role || 'USER').toUpperCase()}
                              onChange={(e) => handleRoleChange(user.id, e.target.value)}
                              aria-label={`Change role for ${user.name}`}
                              className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 outline-none focus:border-primary"
                            >
                              {USER_ROLE_OPTIONS.map((roleOpt) => (
                                <option key={roleOpt} value={roleOpt}>
                                  {roleOpt}
                                </option>
                              ))}
                            </select>
                          </div>
                        ) : (
                          <span className="mt-0.5 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                            {getRoleLabel(user.role)}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Email & Phone */}
                  <td className="px-5 py-3.5">
                    <p className="truncate text-xs font-medium text-slate-700">
                      {user.email}
                      {user.emailVerified === false && user.emailVerificationRequired && (
                        <span
                          className="ml-1.5 rounded-full border border-amber-200 bg-amber-50 px-1.5 py-px text-[10px] font-semibold text-amber-700"
                          title="This user has not confirmed their email address yet"
                        >
                          Unverified
                        </span>
                      )}
                    </p>
                    <p className="truncate text-xs text-slate-500 font-mono">
                      {user.phone}
                    </p>
                  </td>

                  {/* Delivery Rate */}
                  <td className="whitespace-nowrap px-5 py-3.5 text-center">
                    <div className="inline-flex flex-col items-center">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          user.deliveryRate >= 90
                            ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/60'
                            : user.deliveryRate >= 80
                            ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/60'
                            : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/60'
                        }`}
                      >
                        {user.deliveryRate}%
                      </span>
                      <div className="mt-1 h-1 w-14 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full ${
                            user.deliveryRate >= 90
                              ? 'bg-emerald-500'
                              : user.deliveryRate >= 80
                              ? 'bg-amber-500'
                              : 'bg-rose-500'
                          }`}
                          style={{ width: `${user.deliveryRate}%` }}
                        />
                      </div>
                    </div>
                  </td>

                  {/* Total Orders */}
                  <td className="whitespace-nowrap px-5 py-3.5 text-center">
                    <span className="inline-flex items-center gap-1 rounded-lg bg-blue-50/70 px-2.5 py-1 text-xs font-bold text-blue-700">
                      <FiShoppingBag className="text-[11px]" />
                      <span>{user.orderCount} {user.orderCount === 1 ? 'order' : 'orders'}</span>
                    </span>
                  </td>

                  {/* Total Spent */}
                  <td className="whitespace-nowrap px-5 py-3.5 text-right">
                    <p className="font-heading text-sm font-bold text-slate-900">
                      {formatCurrency(user.totalSpent)}
                    </p>
                  </td>

                  {/* Wishlist count (GET /users wishlistCount) */}
                  <td className="whitespace-nowrap px-5 py-3.5 text-center">
                    <span
                      className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600"
                      title="Wishlist Books"
                    >
                      <FiHeart size={13} />
                      <span>{user.wishlistCount}</span>
                    </span>
                  </td>

                  {/* Assigned Moderator & Follow-Up Status */}
                  <td className="whitespace-nowrap px-5 py-3.5 text-xs">
                    {!isCustomerAccount(user) ? (
                      <span className="text-slate-300">—</span>
                    ) : user.followUpAssignment?.assignedToId ? (
                      <div>
                        <p className="font-semibold text-slate-800">
                          {user.followUpAssignment.assignedToName}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {user.followUpAssignment.status}
                        </p>
                      </div>
                    ) : (
                      <span className="text-slate-400">Unassigned</span>
                    )}
                  </td>

                  {/* Status */}
                  <td
                    onClick={(e) => e.stopPropagation()}
                    className="whitespace-nowrap px-5 py-3.5 text-center"
                  >
                    <select
                      value={String(user.status || 'ACTIVE').toUpperCase()}
                      onChange={(e) => handleStatusChange(user.id, e.target.value)}
                      aria-label={`Change status for ${user.name}`}
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold outline-none cursor-pointer ${
                        String(user.status || 'ACTIVE').toUpperCase() === 'ACTIVE'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-rose-200 bg-rose-50 text-rose-700'
                      }`}
                    >
                      {USER_STATUS_OPTIONS.map((statusOpt) => (
                        <option key={statusOpt} value={statusOpt}>
                          {statusOpt}
                        </option>
                      ))}
                    </select>
                  </td>

                  {/* Action */}
                  <td className="whitespace-nowrap px-5 py-3.5 text-right">
                    <div className="inline-flex items-center gap-2">
                      {isCustomerAccount(user) && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setQuickFollowUpUser(user);
                          }}
                          title="Follow Up / Log Call"
                          aria-label="Follow Up / Log Call"
                          className="p-1 text-emerald-600 hover:text-emerald-800 transition"
                        >
                          <FiPhoneCall size={15} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectUser(user);
                        }}
                        title="View User Profile"
                        aria-label="View User Profile"
                        className="p-1 text-slate-500 hover:text-dark transition"
                      >
                        <FiEye size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
              )}
            </tbody>
          </table>

          {usersStatus !== 'loading' && visibleUsers.length === 0 && (
            <div className="py-14 text-center">
              <FiUsers className="mx-auto text-4xl text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-slate-700">
                No users found
              </p>
              <p className="text-xs text-slate-400">Try searching with another name or phone number.</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-100 p-4 text-xs font-medium text-slate-500 sm:px-5">
          <span>
            Showing {visibleUsers.length} of {totalUsersCount} users
          </span>
          <span className="text-[11px] text-slate-400">
            Click any user row to view their full profile and order details
          </span>
        </div>
      </section>

      {/* Add User Modal (POST /users) */}
      {createModalOpen && (
        <div
          onClick={() => setCreateModalOpen(false)}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl bg-white p-5 sm:p-6 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">Add Staff Member</h3>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                aria-label="Close"
                className="p-1 text-slate-400 hover:text-dark"
              >
                <FiX size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateUserSubmit} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Full Name *</label>
                <input
                  type="text"
                  required
                  value={createForm.name}
                  onChange={(e) => setCreateForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Sample Name"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Email *</label>
                <input
                  type="email"
                  required
                  value={createForm.email}
                  onChange={(e) => setCreateForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="example@email.com"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Phone *</label>
                <input
                  type="tel"
                  required
                  value={createForm.phone}
                  onChange={(e) => setCreateForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="01XXXXXXXXX"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Role *</label>
                <select
                  value={createForm.role}
                  onChange={(e) => setCreateForm((p) => ({ ...p, role: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-primary"
                >
                  {createRoleOptions.map((roleOpt) => (
                    <option key={roleOpt} value={roleOpt}>
                      {getRoleLabel(roleOpt)}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-slate-500">
                  Staff accounts only. A temporary password is generated and shown once
                  after creation.
                </p>
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingUser}
                  className="rounded-lg bg-primary px-4 py-2 font-bold text-dark hover:bg-primary-hover disabled:opacity-60"
                >
                  {isCreatingUser ? 'Creating...' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Daily Follow-Up Plan & Moderator Assignment Modal */}
      {planModalOpen && (
        <div
          onClick={() => setPlanModalOpen(false)}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl bg-white p-5 sm:p-6 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                Daily Follow-Up Settings
              </h3>
              <button
                type="button"
                onClick={() => setPlanModalOpen(false)}
                aria-label="Close"
                className="p-1 text-slate-400 hover:text-dark"
              >
                <FiX size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveFollowUpPlan} className="mt-4 space-y-4 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  Daily Follow-Up Target (calls per staff member per day) *
                </label>
                <input
                  type="number"
                  min="1"
                  max="200"
                  step="1"
                  required
                  value={planForm.dailyTarget}
                  onChange={(e) =>
                    setPlanForm((p) => ({ ...p, dailyTarget: e.target.value }))
                  }
                  placeholder="e.g. 20"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-primary"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Shared by every worker and moderator on their dashboard.
                </p>
              </div>

              <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-3 space-y-3">
                <p className="font-semibold text-slate-700">
                  Assign unassigned customers (optional)
                </p>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Moderator / Staff
                  </label>
                  <select
                    value={planForm.assignedModeratorId}
                    onChange={(e) =>
                      setPlanForm((p) => ({ ...p, assignedModeratorId: e.target.value }))
                    }
                    disabled={staffUsers.length === 0}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-primary disabled:opacity-60"
                  >
                    {staffUsers.length === 0 && (
                      <option value="">No active workers or moderators</option>
                    )}
                    {staffUsers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({getRoleLabel(s.apiRole || s.role)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Number of customers to assign now
                  </label>
                  <input
                    type="number"
                    min="0"
                    max={MAX_BATCH_ASSIGN}
                    step="1"
                    value={planForm.batchSize}
                    onChange={(e) =>
                      setPlanForm((p) => ({ ...p, batchSize: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-primary"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    0 skips assignment. Customers with wishlist books are picked first
                    (max {MAX_BATCH_ASSIGN}).
                  </p>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setPlanModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingPlan}
                  className="rounded-lg bg-primary px-4 py-2 font-bold text-dark hover:bg-primary-hover disabled:opacity-60"
                >
                  {isSavingPlan ? 'Saving...' : 'Save Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Temporary password returned by POST /users (shown once) */}
      {createdCredentials && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="created-staff-title"
            className="w-full max-w-md rounded-xl bg-white p-5 sm:p-6 shadow-xl"
          >
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
              <FiCheckCircle className="text-emerald-600" size={18} />
              <h3 id="created-staff-title" className="text-base font-bold text-slate-900">
                Staff account created
              </h3>
            </div>
            <div className="mt-4 space-y-3 text-xs text-slate-600">
              <p>
                Share these sign-in details with{' '}
                <strong className="text-slate-900">{createdCredentials.name}</strong> (
                {getRoleLabel(createdCredentials.role)}). The password is shown only once;
                ask them to change it after signing in.
              </p>
              <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">Email</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {createdCredentials.email}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-500">Temporary password</span>
                  <span className="flex items-center gap-1.5">
                    <span className="font-mono font-semibold text-slate-900">
                      {createdCredentials.temporaryPassword}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard
                          ?.writeText(createdCredentials.temporaryPassword)
                          .then(() => toast.success('Password copied.'))
                          .catch(() => toast.error('Copy failed. Select the text instead.'));
                      }}
                      title="Copy password"
                      aria-label="Copy password"
                      className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                    >
                      <FiCopy size={13} />
                    </button>
                  </span>
                </div>
              </div>
              {createdCredentials.emailSent ? (
                <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-800">
                  These details were also emailed to {createdCredentials.email}.
                </p>
              ) : (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-800">
                  The welcome email was not sent (email service not set up or failed) — share
                  these details yourself.
                </p>
              )}
            </div>
            <div className="mt-4 flex justify-end border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setCreatedCredentials(null)}
                className="rounded-lg bg-primary px-4 py-2 text-xs font-bold text-dark hover:bg-primary-hover"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Follow-Up Modal from Table */}
      <FollowUpModal
        isOpen={Boolean(quickFollowUpUser)}
        user={quickFollowUpUser}
        currentUser={currentUser}
        onClose={() => setQuickFollowUpUser(null)}
        onSaved={() => {
          toast.success('Follow-up note saved.');
          triggerRefresh();
        }}
      />
    </div>
  );
}

export default UsersManagement;
