import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  FiAlertTriangle,
  FiBookmark,
  FiCheckCircle,
  FiChevronDown,
  FiChevronUp,
  FiClock,
  FiDollarSign,
  FiDownload,
  FiEdit2,
  FiEye,
  FiInbox,
  FiPackage,
  FiPlus,
  FiPrinter,
  FiRefreshCw,
  FiRotateCcw,
  FiSearch,
  FiSend,
  FiShoppingBag,
  FiSliders,
  FiTag,
  FiTrash2,
  FiTruck,
  FiX,
  FiXCircle,
} from 'react-icons/fi';
import Pagination from '../../../components/common/Pagination';
import { TableSkeletonRows } from '../../../components/common/Skeleton';
import PageHeader from '../../../components/dashboard/PageHeader';
import CourierDispatchPanel from '../../../components/dashboard/courier/CourierDispatchPanel';
import BulkCourierDialog from '../../../components/dashboard/courier/BulkCourierDialog';
import { useAuth } from '../../../features/auth/useAuth';
import { booksApi } from '../../../features/dashboard/books/booksApi';
import { ordersApi } from '../../../features/dashboard/employee/ordersApi';
import { courierApi } from '../../../features/dashboard/courier/courierApi';
import { formatCurrency, toEnglishDigits } from '../../../utils/format';
import { getKpiTone } from '../../../utils/statCardTones';
import {
  INVOICE_WATERMARK_CSS,
  INVOICE_WATERMARK_HTML,
} from '../../../utils/invoiceWatermark';
import { PUBLISHER } from './counterOrders/invoiceUtils';

/* ------------------------------------------------------------------ */
/* Config                                                              */
/* ------------------------------------------------------------------ */

const PIN_STORAGE_KEY = 'hosonta_pinned_order_ids';
const PRINT_STORAGE_KEY = 'hosonta_printed_order_ids';
const PAGE_SIZES = [10, 20, 50, 100];

const TONES = {
  slate: 'bg-slate-100 text-slate-600',
  indigo: 'bg-indigo-50 text-indigo-700',
  blue: 'bg-blue-50 text-blue-700',
  amber: 'bg-amber-50 text-amber-700',
  emerald: 'bg-emerald-50 text-emerald-700',
  rose: 'bg-rose-50 text-rose-700',
  violet: 'bg-violet-50 text-violet-700',
  orange: 'bg-orange-50 text-orange-700',
};

const CHANNELS = [
  { value: 'website', label: 'Website' },
  { value: 'facebook', label: 'Facebook' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'phone', label: 'Phone' },
  { value: 'counter', label: 'Counter' },
  { value: 'other', label: 'Other' },
];

const PAYMENT_METHODS = [
  { value: 'bkash', label: 'bKash', tone: 'rose' },
  { value: 'nagad', label: 'Nagad', tone: 'orange' },
  { value: 'cod', label: 'COD', tone: 'amber' },
  { value: 'bank', label: 'Bank', tone: 'blue' },
  { value: 'cash', label: 'Cash', tone: 'emerald' },
];

const PAYMENT_STATUSES = [
  { value: 'unpaid', label: 'Unpaid', tone: 'rose' },
  { value: 'paid', label: 'Paid', tone: 'emerald' },
  { value: 'partial', label: 'Partially Paid', tone: 'amber' },
  { value: 'refunded', label: 'Refunded', tone: 'violet' },
];

const ORDER_STATUSES = [
  { value: 'new', label: 'New', tone: 'indigo', apiValue: 'NEW' },
  { value: 'pending', label: 'Pending', tone: 'blue', apiValue: 'PENDING' },
  { value: 'processing', label: 'Processing', tone: 'amber', apiValue: 'PROCESSING' },
  { value: 'completed', label: 'Completed', tone: 'emerald', apiValue: 'COMPLETED' },
  { value: 'cancelled', label: 'Cancelled', tone: 'slate', apiValue: 'CANCELLED' },
  { value: 'returned', label: 'Returned', tone: 'violet', apiValue: 'RETURNED' },
];

const DELIVERY_STATUSES = [
  { value: 'not_dispatched', label: 'Not Dispatched', tone: 'slate', apiValue: 'NOT_DISPATCHED' },
  { value: 'ready_to_ship', label: 'Ready to Ship', tone: 'indigo', apiValue: 'READY_TO_SHIP' },
  { value: 'in_transit', label: 'In Transit', tone: 'blue', apiValue: 'IN_TRANSIT' },
  { value: 'delivered', label: 'Delivered', tone: 'emerald', apiValue: 'DELIVERED' },
  { value: 'failed', label: 'Failed', tone: 'rose', apiValue: 'FAILED' },
  { value: 'returned', label: 'Returned', tone: 'violet', apiValue: 'RETURNED' },
  { value: 'counter_handover', label: 'Counter Handover', tone: 'amber', apiValue: 'COUNTER_HANDOVER' },
];

const ISSUE_STATUSES = [
  { value: 'OPEN', label: 'Open', tone: 'rose' },
  { value: 'IN_PROGRESS', label: 'In Progress', tone: 'amber' },
  { value: 'RESOLVED', label: 'Resolved', tone: 'emerald' },
  { value: 'CLOSED', label: 'Closed', tone: 'slate' },
];

const ORDER_FLOW = {
  new: ['pending', 'cancelled'],
  pending: ['processing', 'cancelled'],
  processing: ['completed', 'returned', 'cancelled'],
  completed: ['returned'],
  cancelled: [],
  returned: [],
};

const ORDER_TO_API = {
  new: 'NEW',
  pending: 'PENDING',
  processing: 'PROCESSING',
  completed: 'COMPLETED',
  cancelled: 'CANCELLED',
  returned: 'RETURNED',
};

const DELIVERY_TO_API = {
  not_dispatched: 'NOT_DISPATCHED',
  ready_to_ship: 'READY_TO_SHIP',
  in_transit: 'IN_TRANSIT',
  delivered: 'DELIVERED',
  failed: 'FAILED',
  returned: 'RETURNED',
  counter_handover: 'COUNTER_HANDOVER',
};

const COLUMNS = [
  { id: 'id', label: 'Order ID',show: true },
  { id: 'customer', label: 'Name',  show: true },
  { id: 'phone', label: 'Phone', show: true },
  { id: 'items', label: 'Items', show: true },
  { id: 'amount', label: 'Amount', align: 'center', show: true },
  { id: 'charge', label: 'Charge',  show: true },
  { id: 'netProfit', label: 'Profit',  align: 'center', show: true },
  { id: 'payment', label: 'Payment', show: true },
  { id: 'orderStatus', label: 'Status', show: true },
  { id: 'date', label: 'Date',  show: true },
];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const labelOf = (list, value) =>
  list.find((item) => item.value === value)?.label ?? value ?? '—';
const toneOf = (list, value) =>
  TONES[list.find((item) => item.value === value)?.tone] ?? TONES.slate;

const toDay = (value) => {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? String(value || '').slice(0, 10)
    : d.toLocaleDateString('en-CA');
};
const todayLocal = () => new Date().toLocaleDateString('en-CA');
const shiftDay = (day, delta) => {
  const d = new Date(`${day}T12:00:00`);
  d.setDate(d.getDate() + delta);
  return d.toLocaleDateString('en-CA');
};
const fmtDate = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? String(value || '—')
    : d.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
};
const fmtDateTime = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? String(value || '—')
    : d.toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
};
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

function readIdSet(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '[]');
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function saveIdSet(key, set) {
  try {
    localStorage.setItem(key, JSON.stringify([...set]));
  } catch {
    // ignore storage failures
  }
}

function normalizeOrderStatus(raw) {
  const s = String(raw || 'NEW').toLowerCase();
  if (['new', 'placed'].includes(s)) return 'new';
  if (['pending', 'approved', 'confirmed'].includes(s)) return 'pending';
  if (['processing', 'packing', 'shipping', 'shipped', 'dispatched', 'in_transit'].includes(s)) return 'processing';
  if (['completed', 'delivered'].includes(s)) return 'completed';
  if (['cancelled', 'canceled'].includes(s)) return 'cancelled';
  if (s === 'returned') return 'returned';
  return 'new';
}

function normalizeDeliveryStatus(raw, orderStatus) {
  const s = String(raw || '').toLowerCase();
  if (DELIVERY_STATUSES.some((d) => d.value === s)) return s;
  if (['shipped', 'out_for_delivery'].includes(s)) return 'in_transit';
  if (s === 'delivery_failed') return 'failed';
  if (orderStatus === 'completed') return 'delivered';
  if (orderStatus === 'returned') return 'returned';
  if (orderStatus === 'processing') return 'in_transit';
  if (orderStatus === 'pending') return 'ready_to_ship';
  return 'not_dispatched';
}

function normalizePaymentStatus(raw, paid, payable) {
  const s = String(raw || '').toLowerCase();
  if (s === 'verified' || s === 'paid') return 'paid';
  if (s === 'partial' || s === 'partially_paid') return 'partial';
  if (s === 'refunded' || s === 'partially_refunded') return 'refunded';
  if (paid >= payable && payable > 0) return 'paid';
  if (paid > 0 && paid < payable) return 'partial';
  return 'unpaid';
}

function buildRow(rawOrder, books = [], pinnedSet, printedSet) {
  const addrObj =
    rawOrder.address && typeof rawOrder.address === 'object'
      ? rawOrder.address
      : rawOrder.shippingAddress && typeof rawOrder.shippingAddress === 'object'
        ? rawOrder.shippingAddress
        : null;

  const addressStr = addrObj
    ? [addrObj.details, addrObj.upazila, addrObj.district, addrObj.division]
        .filter(Boolean)
        .join(', ')
    : String(rawOrder.shippingAddress || rawOrder.address || '');

  const rawItems = Array.isArray(rawOrder.items)
    ? rawOrder.items
    : Array.isArray(rawOrder.orderItems)
      ? rawOrder.orderItems
      : [];

  const items = rawItems.map((it) => {
    const bookObj = it.book && typeof it.book === 'object' ? it.book : null;
    const bookId = it.bookId || bookObj?.id || '';
    const catalogBook = books.find((b) => String(b.id) === String(bookId));
    const qty = num(it.quantity ?? it.qty ?? 1);
    const unitPrice = num(
      it.unitPrice ??
        it.salePrice ??
        it.price ??
        bookObj?.salePrice ??
        bookObj?.price ??
        catalogBook?.salePrice ??
        catalogBook?.price ??
        0,
    );
    return {
      ...it,
      bookId,
      title: bookObj?.title || it.title || it.bookTitle || catalogBook?.title || 'Book',
      sku: bookObj?.sku || it.sku || catalogBook?.sku || '',
      isbn: bookObj?.isbn || it.isbn || catalogBook?.isbn || '',
      cover:
        bookObj?.coverImageUrl ||
        bookObj?.cover ||
        it.coverImageUrl ||
        it.cover ||
        catalogBook?.coverImageUrl ||
        '',
      quantity: qty,
      price: unitPrice,
    };
  });

  // The list API sends orderStatus; the detail API may send status.
  const orderStatus = normalizeOrderStatus(rawOrder.orderStatus ?? rawOrder.status);
  const isPreOrder =
    Array.isArray(rawOrder.fulfillments) &&
    rawOrder.fulfillments.some(
      (fulfillment) =>
        String(fulfillment?.type || '').toUpperCase() === 'PRE_ORDER',
    );
  const deliveryStatus = normalizeDeliveryStatus(rawOrder.deliveryStatus, orderStatus);

  const computedSubtotal = items.reduce(
    (s, i) => s + num(i.price) * num(i.quantity),
    0,
  );
  const subtotal = num(rawOrder.subtotal ?? rawOrder.itemsTotal ?? computedSubtotal);
  const charge = num(
    rawOrder.deliveryCharge ?? rawOrder.shippingCharge ?? rawOrder.shippingFee ?? 0,
  );
  const discount = num(rawOrder.discountAmount ?? rawOrder.discount ?? 0);
  const payable = num(
    rawOrder.totalAmount ??
      rawOrder.payableAmount ??
      rawOrder.total ??
      Math.max(0, subtotal + charge - discount),
  );

  const paymentsList = Array.isArray(rawOrder.payments) ? rawOrder.payments : [];
  const summedPayments = paymentsList.reduce((s, p) => s + num(p.amount), 0);
  const paid =
    rawOrder.paidAmount !== undefined && rawOrder.paidAmount !== null
      ? num(rawOrder.paidAmount)
      : rawOrder.amountPaid !== undefined && rawOrder.amountPaid !== null
        ? num(rawOrder.amountPaid)
        : summedPayments;

  const paymentMethod = String(rawOrder.paymentMethod || 'COD').toLowerCase();
  const paymentStatus = normalizePaymentStatus(rawOrder.paymentStatus, paid, payable);
  const effectivePaid =
    ['paid', 'refunded'].includes(paymentStatus) && paid === 0
      ? payable
      : paid;
  const outstanding = ['unpaid', 'partial'].includes(paymentStatus)
    ? Math.max(0, payable - effectivePaid)
    : 0;
  const cod = paymentMethod === 'cod' && outstanding > 0 ? outstanding : 0;

  const wholesaleCost = items.reduce((sum, item) => {
    const book = books.find((b) => String(b.id) === String(item.bookId));
    const unitWholesale =
      book?.wholesalePrice != null
        ? num(book.wholesalePrice)
        : Math.round(num(item.price) * 0.7);
    return sum + unitWholesale * num(item.quantity);
  }, 0);
  const netProfit = Math.round(payable - charge - wholesaleCost);

  const district =
    rawOrder.district ||
    addrObj?.district ||
    (addressStr.includes(',')
      ? addressStr.split(',').map((p) => p.trim()).filter(Boolean).slice(-1)[0]
      : '');
  const area = rawOrder.area || rawOrder.thana || addrObj?.upazila || '';

  const customerName =
    addrObj?.fullName ||
    rawOrder.customerName ||
    rawOrder.user?.name ||
    rawOrder.shopName ||
    'Customer';
  const phone = addrObj?.phone || rawOrder.phone || rawOrder.user?.phone || '';
  const email = rawOrder.email || rawOrder.user?.email || '';
  const placedAt = rawOrder.placedAt || rawOrder.createdAt || rawOrder.date || '';
  const day = toDay(placedAt);

  const courierObj =
    rawOrder.courier && typeof rawOrder.courier === 'object' ? rawOrder.courier : null;
  const courierId = rawOrder.courierId || courierObj?.id || '';
  const courierName =
    courierObj?.name ||
    (typeof rawOrder.courier === 'string' ? rawOrder.courier : '') ||
    rawOrder.courierName ||
    '';
  const trackingNo = rawOrder.trackingNo || rawOrder.trackingId || '';
  const shipmentObj =
    rawOrder.shipment && typeof rawOrder.shipment === 'object'
      ? rawOrder.shipment
      : rawOrder.courierShipment && typeof rawOrder.courierShipment === 'object'
        ? rawOrder.courierShipment
        : null;
  const consignmentId =
    rawOrder.consignmentId ||
    shipmentObj?.consignmentId ||
    '';
  const merchantId =
    rawOrder.merchantId ||
    rawOrder.merchantOrderId ||
    rawOrder.merchantInvoiceId ||
    shipmentObj?.merchantId ||
    shipmentObj?.merchantOrderId ||
    '';
  const parcelId =
    rawOrder.parcelId ||
    rawOrder.trackingCode ||
    shipmentObj?.parcelId ||
    shipmentObj?.trackingCode ||
    trackingNo ||
    '';

  const staffObj =
    rawOrder.assignedStaff || rawOrder.staff || rawOrder.assignedTo || null;
  const staffId =
    rawOrder.staffId ||
    rawOrder.assignedToId ||
    (typeof staffObj === 'object' ? staffObj?.id : '') ||
    '';
  const staffName =
    (typeof staffObj === 'object' ? staffObj?.name : staffObj) ||
    rawOrder.assignedStaffName ||
    '';

  const rawTimeline = Array.isArray(rawOrder.timeline)
    ? rawOrder.timeline
    : Array.isArray(rawOrder.statusHistory)
      ? rawOrder.statusHistory
      : Array.isArray(rawOrder.history)
        ? rawOrder.history
        : [];
  const timeline = rawTimeline.map((t) => ({
    label: t.label || t.title || t.status || 'Update',
    note: t.note || t.description || t.message || '',
    at: t.createdAt || t.at || t.timestamp || placedAt,
    by: t.actor?.name || t.by || t.staffName || '',
  }));

  const displayId =
    rawOrder.orderNo || rawOrder.orderNumber || rawOrder.code || rawOrder.id;

  const row = {
    id: rawOrder.id,
    displayId,
    raw: rawOrder,
    order: {
      ...rawOrder,
      id: rawOrder.id,
      displayId,
      customerName,
      phone,
      email,
      address: addressStr,
      area,
      date: placedAt,
      items,
      note: rawOrder.note || rawOrder.notes || rawOrder.deliveryInstructions || '',
    },
    pinned: pinnedSet.has(rawOrder.id),
    printed: printedSet.has(rawOrder.id) || Boolean(rawOrder.printed),
    isCounter: false,
    channel: String(rawOrder.channel || 'website').toLowerCase(),
    orderStatus,
    isPreOrder,
    deliveryStatus,
    paymentMethod,
    paymentStatus,
    courierId,
    courier: courierName,
    tracking: trackingNo,
    consignmentId,
    merchantId,
    parcelId,
    staffId,
    staff: staffName,
    district,
    charge,
    payable,
    netProfit,
    discount,
    subtotal,
    paid: effectivePaid,
    outstanding,
    cod,
    payments: paymentsList,
    timeline,
    // List rows carry only counts; a detail fetch carries the items.
    uniqueBooks: items.length || num(rawOrder.itemCount),
    copies: items.length
      ? items.reduce((s, i) => s + num(i.quantity), 0)
      : num(rawOrder.copiesCount),
    day,
    ts: new Date(placedAt).getTime() || 0,
    deliveredDay: rawOrder.deliveredAt
      ? toDay(rawOrder.deliveredAt)
      : deliveryStatus === 'delivered'
        ? day
        : '',
  };

  row.haystack = [
    row.id,
    row.displayId,
    customerName,
    phone,
    row.tracking,
    row.courier,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  return row;
}

function canOrderMove(row, to) {
  if (!ORDER_FLOW[row.orderStatus]?.includes(to)) {
    return 'Not a valid next step from the current status';
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Printing & export                                                   */
/* ------------------------------------------------------------------ */

const PRINT_CSS = `<style>
@page{size:A4 portrait;margin:12mm}
body{font-family:'Noto Sans Bengali','Hind Siliguri',Arial,Helvetica,sans-serif;color:#111;margin:0;padding:18mm 14mm;font-size:16px}
h1,h2,h3{margin:0}
.sheet{max-width:180mm;margin:auto}
.pub{text-align:center;padding-bottom:6px}
.pub h1{font-size:34px;line-height:1;font-weight:900;letter-spacing:-1px}
.pub p{margin:5px 0 0;font-size:15px}
.invoice-title{border-bottom:1.5px solid #111;text-align:center;padding:10px 0 7px;font-size:19px;font-weight:800}
.order-meta{display:flex;justify-content:space-between;gap:18px;padding:10px 0 12px}
.shop-lines{max-width:55%;line-height:1.55}.shop-lines p{margin:0;font-weight:700}.shop-lines b{font-size:16px;font-weight:800}
.date{text-align:right;white-space:nowrap;font-weight:700}
table{width:100%;border-collapse:collapse}
th,td{border-bottom:1px dotted #777;padding:7px 5px;text-align:left;font-size:16px}
th{font-weight:800}
thead tr:last-child th{border-bottom:1px solid #111}
tbody tr:last-child td{border-bottom:1px solid #111}
.r{text-align:right}.center{text-align:center}
.summary-row{display:flex;justify-content:flex-end}
.summary{width:220px;padding-top:7px}
.summary div{display:flex;justify-content:flex-end;gap:18px;padding:3px 0}
.summary div span:first-child{width:100px;text-align:right}
.summary div span:last-child{text-align:right;min-width:68px}
.summary .grand{border-bottom:1px dashed #777;font-weight:800;font-size:18px;padding:7px 0}
.foot{display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;border-bottom:1px dotted #777;padding:10px 0}
.foot div{text-align:center}.foot div:first-child{text-align:left}.foot div:last-child{text-align:right}
.foot span{display:block;font-size:15px}.foot b{display:block;font-size:16px;margin-top:3px}
.note{text-align:center;font-size:15px;margin:12px 0 0}
.brand{position:fixed;bottom:14mm;left:14mm;right:14mm;display:flex;justify-content:space-between;color:#777;font-size:14px}
.page{page-break-after:always;padding-bottom:20px}
.page:last-child{page-break-after:auto}
.box{border:2px solid #111;padding:14px;margin-bottom:16px;max-width:420px}
.muted{color:#666}
@media print{body{padding:0}}
${INVOICE_WATERMARK_CSS}
</style>`;

function openPrint(html, title) {
  const w = window.open('', '_blank', 'width=900,height=700');
  if (!w) {
    toast.error('Popup blocked. Please allow popups');
    return;
  }
  w.document.write(
    `<html><head><meta charset="utf-8"><title>${esc(title)}</title>${PRINT_CSS}</head><body>${html}</body></html>`,
  );
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 300);
}

function invoiceHtml(row) {
  const o = row.order;
  const lines = (o.items || [])
    .map(
      (i, idx) =>
        `<tr><td>${idx + 1}</td><td>${esc(i.title)}</td><td class="r">${num(i.quantity)}</td><td class="r">৳${num(i.price)}</td><td class="r">−</td><td class="r">৳${num(i.price) * num(i.quantity)}</td></tr>`,
    )
    .join('');
  const previousDue = num(o.previousDue ?? 0);
  const totalDue = Math.max(0, previousDue + row.payable - row.paid);
  const merchantId = PUBLISHER.merchantId || 'SAUYGXNC';
  const consignmentId = row.consignmentId || '';
  const courierInfo = [
    `Merchant ID: ${esc(merchantId)}`,
    consignmentId ? `Consignment ID: ${esc(consignmentId)}` : '',
  ].filter(Boolean).join('<br/>');
  return `<div class="page"><div class="sheet invoice-watermark">${INVOICE_WATERMARK_HTML}
<div class="pub"><h1>${esc(PUBLISHER.name)}</h1><p>${esc(PUBLISHER.address)}</p><p>Mobile: ${esc(PUBLISHER.phone)} । ${esc(PUBLISHER.phoneSecondary)}</p></div>
<div class="invoice-title">Invoice</div>
<div class="order-meta">
 <div class="shop-lines"><b>${esc(row.displayId)}</b><p>${esc(o.customerName)}</p><p>Phone: ${esc(o.phone)}</p><p>${esc(o.address || '—')}</p></div>
 <div class="date">${esc(fmtDateTime(o.date))}${courierInfo ? `<br/><br/>${courierInfo}` : ''}</div>
</div>
<table><thead><tr><th>Sl</th><th>Product</th><th class="r">Qty</th><th class="r">Unit Price</th><th class="r">Dis. Price</th><th class="r">Subtotal</th></tr></thead><tbody>${lines}</tbody></table>
<div class="summary-row"><div class="summary">
 <div><span>Round Off:</span><span>৳0</span></div>
 <div class="grand"><span>Total:</span><span>৳${row.payable}</span></div>
</div></div>
<div class="foot">
 <div><span>Previous Due:</span><b>৳${previousDue}</b></div>
 <div><span>Total Bill:</span><b>৳${previousDue + row.payable}</b></div>
 <div><span>Paid (${esc(row.paymentMethod)}):</span><b>৳${row.paid}</b></div>
</div>
<div class="summary-row"><div class="summary"><div class="grand"><span>Total Due:</span><span>৳${totalDue}</span></div></div></div>
<p class="note">${esc(o.note || 'পণ্য হাতে পেয়ে যাচাই করে নিন। বিক্রি করা পণ্য ফেরত নেওয়া হবে না।')}</p>
</div><div class="brand"><span>hosontoprokashon.com</span><span>1/1</span></div></div>`;
}

function labelHtml(row) {
  const o = row.order;
  return `<div class="page"><div class="box">
<h3>${esc(PUBLISHER.name)}</h3>
<p class="muted">Order ${esc(row.displayId)} · ${esc(labelOf(CHANNELS, row.channel))}</p>
<hr/>
<p><b>To:</b> ${esc(o.customerName)}</p>
<p><b>Phone:</b> ${esc(o.phone)}</p>
<p><b>Address:</b> ${esc(o.address || '—')}</p>
<p><b>District:</b> ${esc(row.district || '—')}</p>
<hr/>
<p><b>Courier:</b> ${esc(row.courier || '—')}</p>
<p><b>Tracking No:</b> ${esc(row.tracking || '—')}</p>
<p><b>Books:</b> ${row.copies} copies</p>
<h3>${row.cod > 0 ? `COLLECT (COD): ৳${row.cod}` : 'PREPAID'}</h3>
</div></div>`;
}

const exportColumns = [
  ['Order ID', (r) => r.displayId],
  ['Channel', (r) => labelOf(CHANNELS, r.channel)],
  ['Customer', (r) => r.order.customerName],
  ['Phone', (r) => r.order.phone],
  ['Books', (r) => r.uniqueBooks],
  ['Copies', (r) => r.copies],
  ['Order Amount', (r) => r.payable],
  ['Delivery Charge', (r) => r.charge],
  ['Payment Status', (r) => labelOf(PAYMENT_STATUSES, r.paymentStatus)],
  [
    'Order Status',
    (r) =>
      r.isPreOrder ? 'প্রি-অর্ডার' : labelOf(ORDER_STATUSES, r.orderStatus),
  ],
  ['Delivery Status', (r) => labelOf(DELIVERY_STATUSES, r.deliveryStatus)],
  ['Order Date', (r) => fmtDate(r.order.date)],
  ['Courier', (r) => r.courier],
  ['Tracking No', (r) => r.tracking],
  ['District', (r) => r.district],
  ['Assigned Staff', (r) => r.staff],
];

function downloadCsv(list) {
  const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [exportColumns.map(([h]) => cell(h)).join(',')];
  list.forEach((r) =>
    lines.push(exportColumns.map(([, f]) => cell(f(r))).join(',')),
  );
  const blob = new Blob([`\uFEFF${lines.join('\n')}`], {
    type: 'text/csv;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `orders-${todayLocal()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function reportHtml(list, subtitle) {
  const cols = exportColumns.filter(
    ([h]) =>
      ![
        'Phone',
        'Delivery Charge',
        'Tracking No',
        'District',
        'Assigned Staff',
        'Copies',
      ].includes(h),
  );
  const head = cols.map(([h]) => `<th>${esc(h)}</th>`).join('');
  const body = list
    .map(
      (r) => `<tr>${cols.map(([, f]) => `<td>${esc(f(r))}</td>`).join('')}</tr>`,
    )
    .join('');
  const total = list.reduce((s, r) => s + r.payable, 0);
  return `<h2>${esc(PUBLISHER.name)} — Orders report</h2><p class="muted">${esc(subtitle)} · ${list.length} orders · Total ৳${total}</p><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

/* ------------------------------------------------------------------ */
/* UI Primitives                                                       */
/* ------------------------------------------------------------------ */

const inputCls =
  'h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500 disabled:bg-slate-50 disabled:text-slate-400';
const btnBase =
  'inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50';
const btnOutline = `${btnBase} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`;
const btnPrimary = `${btnBase} bg-primary text-dark hover:bg-primary-hover`;

function Pill({ list, value }) {
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${toneOf(list, value)}`}
    >
      {labelOf(list, value)}
    </span>
  );
}

function OrderStatusPill({ row }) {
  if (row.isPreOrder) {
    return (
      <span className="inline-flex whitespace-nowrap rounded-full bg-violet-50 px-2.5 py-0.5 text-xs font-semibold text-violet-700">
        Pre-Orders
      </span>
    );
  }
  return <Pill list={ORDER_STATUSES} value={row.orderStatus} />;
}

function Field({ label, children, hint }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-slate-500">
        {label}
      </span>
      {children}
      {hint && (
        <span className="mt-1 block text-[11px] text-slate-400">{hint}</span>
      )}
    </label>
  );
}

function TextInput({ label, value, onChange, type = 'text', hint, ...rest }) {
  return (
    <Field label={label} hint={hint}>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={inputCls}
        {...rest}
      />
    </Field>
  );
}

function FilterSelect({ label, value, onChange, options }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-700 outline-none focus:border-blue-500"
    >
      <option value="">{`All ${label}`}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function Section({ title, children, right }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
        <h3 className="text-sm font-bold text-slate-800">{title}</h3>
        {right}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

function InfoGrid({ items }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
      {items.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-xs text-slate-500">{k}</dt>
          <dd className="mt-0.5 break-words text-sm font-medium text-slate-800">
            {v || '—'}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function ConfirmDialog({
  title,
  children,
  confirmLabel = 'Confirm',
  danger,
  withNote,
  disabled,
  onConfirm,
  onCancel,
}) {
  const [note, setNote] = useState('');
  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-dark/70 px-4 py-6 backdrop-blur-sm"
      onClick={onCancel}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl"
      >
        <h3 className="font-heading text-lg font-bold text-dark">{title}</h3>
        <div className="mt-2 space-y-3 text-sm text-slate-600">{children}</div>
        {withNote && (
          <div className="mt-3">
            <TextInput
              label="Note (optional)"
              value={note}
              onChange={setNote}
              placeholder="Reason or remarks"
            />
          </div>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onCancel} className={btnOutline}>
            Back
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onConfirm(note)}
            className={
              danger
                ? `${btnBase} bg-red-600 text-white hover:bg-red-700`
                : btnPrimary
            }
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Order details modal                                                 */
/* ------------------------------------------------------------------ */

function OrderDetailsModal({
  row,
  rows,
  books,
  couriers,
  staffOptions,
  api,
  isAdmin,
  onClose,
}) {
  const [detailRow, setDetailRow] = useState(row);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [saving, setSaving] = useState(false);

  const [courierForm, setCourierForm] = useState({
    courierId: row.courierId || '',
    trackingNo: row.tracking || '',
  });
  const [deliveryStatusDraft, setDeliveryStatusDraft] = useState(row.deliveryStatus);
  const [courierNote, setCourierNote] = useState('');
  const [showPaymentBox, setShowPaymentBox] = useState(false);
  const [paymentForm, setPaymentForm] = useState({
    amount: String(row.outstanding > 0 ? row.outstanding : row.payable || ''),
    method: row.paymentMethod?.toUpperCase() || 'CASH',
    transactionId: '',
  });

  useEffect(() => {
    setDetailRow(row);
    setCourierForm({
      courierId: row.courierId || '',
      trackingNo: row.tracking || '',
    });
    setDeliveryStatusDraft(row.deliveryStatus);
    setPaymentForm({
      amount: String(row.outstanding > 0 ? row.outstanding : row.payable || ''),
      method: row.paymentMethod?.toUpperCase() || 'CASH',
      transactionId: '',
    });
  }, [row]);

  useEffect(() => {
    let active = true;
    setLoadingDetail(true);
    ordersApi
      .getAdminOrderById(row.id)
      .then((res) => {
        if (!active || !res?.data) return;
        const normalized = api.normalizeSingleOrder(res.data);
        setDetailRow(normalized);
        setCourierForm({
          courierId: normalized.courierId || '',
          trackingNo: normalized.tracking || '',
        });
        setDeliveryStatusDraft(normalized.deliveryStatus);
      })
      .catch(() => {
        // Keep list row if single fetch fails
      })
      .finally(() => {
        if (active) setLoadingDetail(false);
      });
    return () => {
      active = false;
    };
  }, [api, row.id]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const activeRow = detailRow || row;
  const { order } = activeRow;

  const previousOrders = rows.filter(
    (r) => r.id !== activeRow.id && order.phone && r.order.phone === order.phone,
  ).length;

  const timeline = [
    {
      label: 'Order Placed',
      at: order.date,
      by: order.customerName || 'Customer',
      note: order.note || '',
    },
    ...(activeRow.timeline || []),
  ];

  const nextOrder = (ORDER_FLOW[activeRow.orderStatus] || []).filter(
    (s) => s !== 'cancelled',
  );
  const cancelReason = canOrderMove(activeRow, 'cancelled');
  const stageSteps = ['new', 'pending', 'processing', 'completed'];
  const stageIdx = stageSteps.indexOf(activeRow.orderStatus);

  const askCancel = () =>
    api.askConfirm({
      title: `Cancel order ${activeRow.displayId}?`,
      body: 'The order will be cancelled on the server.',
      confirmLabel: 'Cancel order',
      danger: true,
      withNote: true,
      onConfirm: async (note) => {
        setSaving(true);
        await api.moveOrder(activeRow, 'cancelled', note);
        setSaving(false);
      },
    });

  const handleSaveCourier = async (e) => {
    e.preventDefault();
    if (!courierForm.courierId) {
      toast.error('Please select a courier');
      return;
    }
    setSaving(true);
    const updated = await api.saveCourier(activeRow, courierForm);
    if (updated) setDetailRow(updated);
    setSaving(false);
  };

  const handleDeliveryStatusSave = async () => {
    setSaving(true);
    const updated = await api.updateDeliveryStatus(
      activeRow,
      deliveryStatusDraft,
      courierNote,
    );
    if (updated) {
      setDetailRow(updated);
      setCourierNote('');
    }
    setSaving(false);
  };

  const handleAssignStaff = async (staffId) => {
    setSaving(true);
    const updated = await api.assignStaff(activeRow, staffId);
    if (updated) setDetailRow(updated);
    setSaving(false);
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!Number(paymentForm.amount) || Number(paymentForm.amount) <= 0) {
      toast.error('Enter a valid payment amount');
      return;
    }
    setSaving(true);
    const updated = await api.recordPayment(activeRow, paymentForm);
    if (updated) {
      setDetailRow(updated);
      setShowPaymentBox(false);
    }
    setSaving(false);
  };

  const handleStatusMove = async (nextStatus) => {
    setSaving(true);
    const updated = await api.moveOrder(activeRow, nextStatus, courierNote);
    if (updated) {
      setDetailRow(updated);
      setCourierNote('');
    }
    setSaving(false);
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/45 px-3 py-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Order ${activeRow.displayId}`}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-50 shadow-2xl"
      >
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-heading text-lg font-bold text-slate-900">
                {activeRow.displayId}
              </h2>
              <OrderStatusPill row={activeRow} />
              <Pill list={DELIVERY_STATUSES} value={activeRow.deliveryStatus} />
              <Pill list={PAYMENT_METHODS} value={activeRow.paymentMethod} />
              {loadingDetail && (
                <span className="text-[11px] text-slate-400">Syncing...</span>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {fmtDateTime(order.date)}
              {order.note ? ` · Note: ${order.note}` : ''}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => api.printInvoices([activeRow])}
              className={btnOutline}
            >
              <FiPrinter size={14} /> {activeRow.printed ? 'Reprint' : 'Print'}
            </button>
            <button
              type="button"
              onClick={() => api.printLabels([activeRow])}
              className={btnOutline}
            >
              <FiTag size={14} /> Label
            </button>
            <button type="button" onClick={onClose} className={btnOutline}>
              Close
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="space-y-4 overflow-y-auto p-5">
          {/* 1. Book Items & Invoice Totals */}
          <Section
            title={`Book Items (${activeRow.uniqueBooks} ${activeRow.uniqueBooks === 1 ? 'book' : 'books'}, ${activeRow.copies} ${activeRow.copies === 1 ? 'copy' : 'copies'})`}
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[580px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="whitespace-nowrap py-2 pr-3 font-medium">Book</th>
                    <th className="whitespace-nowrap py-2 pr-3 font-medium">SKU / ISBN</th>
                    <th className="whitespace-nowrap py-2 pr-3 text-center font-medium">Qty</th>
                    <th className="whitespace-nowrap py-2 pr-3 text-right font-medium">Unit Price</th>
                    <th className="whitespace-nowrap py-2 pr-3 text-center font-medium">Discount</th>
                    <th className="whitespace-nowrap py-2 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(order.items || []).map((item, idx) => {
                    const book = books.find((b) => String(b.id) === String(item.bookId));
                    const cover = item.cover || book?.coverImageUrl || book?.cover;
                    const retail = num(book?.retailPrice ?? book?.price ?? item.price);
                    const unitPrice = num(item.price);
                    const discountPct =
                      book?.offer != null
                        ? num(book.offer)
                        : retail > unitPrice && retail > 0
                          ? Math.round(((retail - unitPrice) / retail) * 100)
                          : 0;
                    return (
                      <tr key={item.bookId ?? idx}>
                        <td className="py-2.5 pr-3">
                          <div className="flex items-center gap-3">
                            {cover ? (
                              <img
                                src={cover}
                                alt=""
                                className="h-11 w-8 shrink-0 rounded border border-slate-200 object-cover"
                              />
                            ) : (
                              <span className="flex h-11 w-8 shrink-0 items-center justify-center rounded border border-slate-200 bg-slate-50 text-slate-300">
                                <FiPackage size={14} />
                              </span>
                            )}
                            <span className="font-medium text-slate-900">
                              {item.title}
                            </span>
                          </div>
                        </td>
                        <td className="whitespace-nowrap py-2.5 pr-3 text-xs text-slate-500">
                          {item.sku || item.isbn || book?.sku || '—'}
                        </td>
                        <td className="whitespace-nowrap py-2.5 pr-3 text-center text-slate-700">
                          {item.quantity}
                        </td>
                        <td className="whitespace-nowrap py-2.5 pr-3 text-right text-slate-700">
                          {formatCurrency(unitPrice)}
                        </td>
                        <td className="whitespace-nowrap py-2.5 pr-3 text-center">
                          <span className="text-xs font-medium text-rose-600">
                            {discountPct}% OFF
                          </span>
                        </td>
                        <td className="whitespace-nowrap py-2.5 text-right font-semibold text-slate-900">
                          {formatCurrency(unitPrice * num(item.quantity))}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-4 border-t border-slate-100 pt-3">
              <div className="ml-auto max-w-xs space-y-1 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span>{formatCurrency(activeRow.subtotal)}</span>
                </div>
                {activeRow.discount > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Discount</span>
                    <span>− {formatCurrency(activeRow.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>Delivery Charge</span>
                  <span>{formatCurrency(activeRow.charge)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-bold text-slate-900">
                  <span>Invoice Total</span>
                  <span>{formatCurrency(activeRow.payable)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Paid Amount</span>
                  <span className="font-semibold text-emerald-700">
                    {formatCurrency(activeRow.paid)}
                  </span>
                </div>
                {activeRow.outstanding > 0 && (
                  <div className="flex justify-between text-rose-600">
                    <span>Due / Outstanding</span>
                    <span className="font-semibold">
                      {formatCurrency(activeRow.outstanding)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>Payment ({labelOf(PAYMENT_METHODS, activeRow.paymentMethod)})</span>
                  <span className="font-semibold">
                    {labelOf(PAYMENT_STATUSES, activeRow.paymentStatus)}
                  </span>
                </div>
              </div>
            </div>
          </Section>

          {/* 2. Customer Information */}
          <Section title="Customer Information">
            <InfoGrid
              items={[
                ['Name', order.customerName],
                ['Phone', toEnglishDigits(order.phone)],
                ['Email', order.email],
                ['Full Address', order.address],
                ['District', activeRow.district],
                ['Area / Thana', order.area],
                ['Note', order.note],
                ['Previous Orders', String(previousOrders)],
              ]}
            />
          </Section>

          {/* 3. Order Status, Payment & Courier Tracking */}
          <Section
            title="Order, Payment & Courier Tracking"
            right={
              <div className="flex flex-wrap items-center gap-1.5">
                {nextOrder.map((s) => {
                  const why = canOrderMove(activeRow, s);
                  return (
                    <button
                      key={s}
                      type="button"
                      disabled={saving || Boolean(why)}
                      title={why || ''}
                      onClick={() => handleStatusMove(s)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                    >
                      → {labelOf(ORDER_STATUSES, s)}
                    </button>
                  );
                })}
                {ORDER_FLOW[activeRow.orderStatus]?.includes('cancelled') && (
                  <button
                    type="button"
                    disabled={saving || Boolean(cancelReason)}
                    title={cancelReason || ''}
                    onClick={askCancel}
                    className="rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-40"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setShowPaymentBox((v) => !v)}
                  className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {showPaymentBox ? 'Close Payment' : 'Record Payment'}
                </button>
              </div>
            }
          >
            {showPaymentBox && (
              <form
                onSubmit={handleRecordPayment}
                className="mb-4 grid gap-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 sm:grid-cols-4"
              >
                <TextInput
                  label="Amount (৳)"
                  type="number"
                  min="1"
                  step="any"
                  value={paymentForm.amount}
                  onChange={(v) => setPaymentForm((p) => ({ ...p, amount: v }))}
                />
                <Field label="Method">
                  <select
                    value={paymentForm.method}
                    onChange={(e) =>
                      setPaymentForm((p) => ({ ...p, method: e.target.value }))
                    }
                    className={inputCls}
                  >
                    <option value="CASH">Cash</option>
                    <option value="COD">COD</option>
                    <option value="BKASH">bKash</option>
                    <option value="NAGAD">Nagad</option>
                    <option value="BANK">Bank</option>
                  </select>
                </Field>
                <TextInput
                  label="Transaction ID (optional)"
                  value={paymentForm.transactionId}
                  onChange={(v) =>
                    setPaymentForm((p) => ({ ...p, transactionId: v }))
                  }
                  placeholder="TXN12345"
                />
                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className={`${btnPrimary} w-full`}
                  >
                    <FiDollarSign size={14} /> Save Payment
                  </button>
                </div>
              </form>
            )}

            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_330px]">
              {/* Left: Stage Pipeline, Timeline & Delivery Status */}
              <div>
                <div className="mb-4 flex flex-wrap items-center gap-1.5">
                  {stageSteps.map((stage, idx) => {
                    const isCancelled = activeRow.orderStatus === 'cancelled';
                    const done = !isCancelled && idx <= stageIdx;
                    const current = !isCancelled && idx === stageIdx;
                    return (
                      <span
                        key={stage}
                        className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                          current
                            ? 'bg-blue-600 text-white'
                            : done
                              ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border border-slate-200 bg-slate-50 text-slate-400'
                        }`}
                      >
                        {labelOf(ORDER_STATUSES, stage)}
                      </span>
                    );
                  })}
                  {activeRow.orderStatus === 'cancelled' && (
                    <span className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700">
                      Cancelled
                    </span>
                  )}
                  {activeRow.orderStatus === 'returned' && (
                    <span className="rounded-md border border-violet-200 bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-700">
                      Returned
                    </span>
                  )}
                </div>

                {/* Delivery Status Selector */}
                <div className="mb-4 flex flex-wrap items-end gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  <div className="min-w-[170px] flex-1">
                    <Field label="Delivery Status">
                      <select
                        value={deliveryStatusDraft}
                        onChange={(e) => setDeliveryStatusDraft(e.target.value)}
                        className={inputCls}
                      >
                        {DELIVERY_STATUSES.map((ds) => (
                          <option key={ds.value} value={ds.value}>
                            {ds.label}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>
                  <div className="min-w-[180px] flex-1">
                    <TextInput
                      label="Update Note"
                      value={courierNote}
                      onChange={setCourierNote}
                      placeholder="Optional status note..."
                    />
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleDeliveryStatusSave}
                    className={btnPrimary}
                  >
                    Update Delivery
                  </button>
                </div>

                <ol className="relative space-y-4 border-l-2 border-slate-200 pl-5">
                  {timeline.map((event, idx) => {
                    const isLatest = idx === timeline.length - 1;
                    return (
                      <li key={idx} className="relative">
                        <span
                          className={`absolute -left-[25px] top-1 h-3 w-3 rounded-full border-2 border-white ${
                            isLatest ? 'bg-blue-600' : 'bg-emerald-500'
                          }`}
                        />
                        <div className="rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs font-semibold text-slate-900">
                              {event.label}
                            </p>
                            <span className="text-[11px] text-slate-400">
                              {fmtDateTime(event.at)}
                            </span>
                          </div>
                          {event.note && (
                            <p className="mt-1 text-xs text-slate-600">{event.note}</p>
                          )}
                          {event.by && (
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              By: {event.by}
                            </p>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>

              {/* Right: Courier API parcel + manual Courier & Staff Assignment */}
              <div className="space-y-3">
              <CourierDispatchPanel
                row={activeRow}
                isAdmin={isAdmin}
                onOrderUpdated={(raw) => {
                  const updated = api.applyServerOrder(raw);
                  if (updated) {
                    setDetailRow(updated);
                    setCourierForm({
                      courierId: updated.courierId || '',
                      trackingNo: updated.tracking || '',
                    });
                    setDeliveryStatusDraft(updated.deliveryStatus);
                  }
                }}
              />
              <form
                onSubmit={handleSaveCourier}
                className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-xs"
              >
                <p className="font-semibold text-slate-800">Courier & Staff Assignment</p>
                <Field label="Courier">
                  <select
                    value={courierForm.courierId}
                    onChange={(e) =>
                      setCourierForm((prev) => ({
                        ...prev,
                        courierId: e.target.value,
                      }))
                    }
                    className={inputCls}
                  >
                    <option value="">Select courier</option>
                    {couriers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                        {c.isActive === false ? ' (Inactive)' : ''}
                      </option>
                    ))}
                  </select>
                </Field>
                <TextInput
                  label="Tracking Number"
                  value={courierForm.trackingNo}
                  onChange={(v) =>
                    setCourierForm((prev) => ({ ...prev, trackingNo: v }))
                  }
                  placeholder="TRK123456"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className={`${btnPrimary} w-full`}
                >
                  <FiSend size={13} /> Save Courier Info
                </button>

                <div className="border-t border-slate-200 pt-3">
                  <Field label="Assigned Staff">
                    <select
                      value={activeRow.staffId}
                      disabled={saving}
                      onChange={(e) => handleAssignStaff(e.target.value)}
                      className={inputCls}
                    >
                      <option value="">Unassigned</option>
                      {staffOptions.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.role})
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
              </form>
              </div>
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Bulk actions                                                        */
/* ------------------------------------------------------------------ */

function BulkDialog({ def, selected, staffOptions, couriers, onCancel, onDone }) {
  const [value, setValue] = useState('');
  const [note, setNote] = useState('');
  const [running, setRunning] = useState(false);

  const checked = selected.map((r) => ({
    row: r,
    reason: def.check ? def.check(r, value) : null,
  }));
  const eligible = checked.filter((c) => !c.reason);
  const skipped = checked.filter((c) => c.reason);
  const needsValue = def.value === 'staff' || def.value === 'courier';

  const run = async () => {
    setRunning(true);
    let ok = 0;
    const failed = [];
    for (const { row } of eligible) {
      const res = await def.apply(row, value, note);
      if (res.ok) ok += 1;
      else failed.push(`${row.displayId}: ${res.message}`);
    }
    setRunning(false);
    if (ok) toast.success(`${def.label}: ${ok} order${ok > 1 ? 's' : ''} updated`);
    failed.forEach((f) => toast.error(f));
    onDone();
  };

  return (
    <ConfirmDialog
      title={def.label}
      confirmLabel={running ? 'Applying...' : `Apply to ${eligible.length}`}
      danger={def.danger}
      disabled={running || eligible.length === 0 || (needsValue && !value)}
      onConfirm={run}
      onCancel={onCancel}
    >
      {def.value === 'staff' && (
        <Field label="Staff member">
          <select
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className={inputCls}
          >
            <option value="">Select staff</option>
            {staffOptions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
      )}
      {def.value === 'courier' && (
        <Field label="Courier company">
          <select
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className={inputCls}
          >
            <option value="">Select courier</option>
            {couriers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
      )}
      {def.danger && (
        <TextInput
          label="Note (optional)"
          value={note}
          onChange={setNote}
          placeholder="Reason or remarks"
        />
      )}
      <p>
        <b>{eligible.length}</b> of {selected.length} selected orders can be updated.
      </p>
      {skipped.length > 0 && (
        <div className="max-h-32 overflow-y-auto rounded-lg bg-amber-50 p-2 text-xs text-amber-800">
          <p className="mb-1 font-semibold">Skipped:</p>
          {skipped.map(({ row, reason }) => (
            <p key={row.id}>
              {row.displayId} — {reason}
            </p>
          ))}
        </div>
      )}
    </ConfirmDialog>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

const EMPTY_FILTERS = {
  channel: '',
  orderStatus: '',
  delivery: '',
  payment: '',
  courier: '',
  district: '',
  staff: '',
  from: '',
  to: '',
};

function Orders() {
  const { currentUser } = useAuth();
  const canLoadStaff = ['ADMIN', 'SUPER_ADMIN'].includes(
    String(currentUser?.rawRole || currentUser?.role || '').toUpperCase(),
  );

  const [mainSection, setMainSection] = useState('orders'); // 'orders' | 'issues' | 'couriers'
  const [loading, setLoading] = useState(true);
  const [rawOrders, setRawOrders] = useState([]);
  const [orderStats, setOrderStats] = useState(null);
  const [books, setBooks] = useState([]);
  const [couriers, setCouriers] = useState([]);
  const [staffList, setStaffList] = useState([]);

  // Order Issues state
  const [issues, setIssues] = useState([]);
  const [issuesLoading, setIssuesLoading] = useState(false);
  const [editingIssue, setEditingIssue] = useState(null);
  const [issueForm, setIssueForm] = useState({ status: 'RESOLVED', resolution: '' });
  const [savingIssue, setSavingIssue] = useState(false);

  // Couriers CRUD state
  const [courierModalOpen, setCourierModalOpen] = useState(false);
  const [editingCourier, setEditingCourier] = useState(null);
  const [courierDraft, setCourierDraft] = useState({
    name: '',
    phone: '',
    isActive: true,
  });
  const [savingCourier, setSavingCourier] = useState(false);

  // Local UI preferences (pin / print flags only)
  const [pinnedIds, setPinnedIds] = useState(() => readIdSet(PIN_STORAGE_KEY));
  const [printedIds, setPrintedIds] = useState(() => readIdSet(PRINT_STORAGE_KEY));

  const [search, setSearch] = useState('');
  const [quick, setQuick] = useState('all');
  const [orderTab, setOrderTab] = useState('all'); // 'all' | 'regular' | 'preOrder'
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [sort, setSort] = useState({ key: 'date', dir: 'desc' });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [filterMenu, setFilterMenu] = useState(false);
  const [bulkMenu, setBulkMenu] = useState(false);
  const [selected, setSelected] = useState(() => new Set());
  const [detailId, setDetailId] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [bulkDef, setBulkDef] = useState(null);
  const [bulkCourierOpen, setBulkCourierOpen] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [
        ordersRes,
        statsRes,
        couriersRes,
        issuesRes,
        booksRes,
        usersRes,
        preOrdersRes,
      ] = await Promise.allSettled([
          ordersApi.getAdminOrders({
            page: 1,
            limit: 100,
            sort: 'placedAt',
            channel: 'WEBSITE',
          }),
          ordersApi.getAdminOrderStats({ channel: 'WEBSITE' }),
          ordersApi.getCouriers(),
          ordersApi.getOrderIssues({ page: 1, limit: 50 }),
          booksApi.getBooks({ page: 1, limit: 100 }),
          canLoadStaff ? ordersApi.getStaffUsers() : Promise.resolve([]),
          // Pre-orders wait for weeks, so older ones may not be in the latest 100
          ordersApi.getAdminOrders({
            page: 1,
            limit: 100,
            channel: 'WEBSITE',
            fulfillmentType: 'PRE_ORDER',
          }),
        ]);

      if (ordersRes.status === 'fulfilled') {
        const list = Array.isArray(ordersRes.value?.data) ? ordersRes.value.data : [];
        const preOrders =
          preOrdersRes.status === 'fulfilled' && Array.isArray(preOrdersRes.value?.data)
            ? preOrdersRes.value.data
            : [];
        const loaded = new Set(list.map((o) => o.id));
        setRawOrders([...list, ...preOrders.filter((o) => !loaded.has(o.id))]);
      } else {
        toast.error(ordersRes.reason?.message || 'Failed to load orders');
      }

      if (statsRes.status === 'fulfilled' && statsRes.value?.data) {
        setOrderStats(statsRes.value.data);
      }

      if (couriersRes.status === 'fulfilled') {
        setCouriers(Array.isArray(couriersRes.value?.data) ? couriersRes.value.data : []);
      }

      if (issuesRes.status === 'fulfilled') {
        setIssues(Array.isArray(issuesRes.value?.data) ? issuesRes.value.data : []);
      }

      if (booksRes.status === 'fulfilled') {
        setBooks(Array.isArray(booksRes.value?.data) ? booksRes.value.data : []);
      }

      if (usersRes.status === 'fulfilled') {
        setStaffList(Array.isArray(usersRes.value) ? usersRes.value : []);
      } else if (canLoadStaff) {
        toast.error(usersRes.reason?.message || 'Failed to load staff users');
      }
    } finally {
      setLoading(false);
    }
  }, [canLoadStaff]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const refreshIssues = useCallback(async () => {
    setIssuesLoading(true);
    try {
      const res = await ordersApi.getOrderIssues({ page: 1, limit: 50 });
      setIssues(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      toast.error(err?.message || 'Failed to load order issues');
    } finally {
      setIssuesLoading(false);
    }
  }, []);

  const refreshCouriers = useCallback(async () => {
    try {
      const res = await ordersApi.getCouriers();
      setCouriers(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      toast.error(err?.message || 'Failed to load couriers');
    }
  }, []);

  const [syncingCouriers, setSyncingCouriers] = useState(false);
  const syncCourierParcels = useCallback(async () => {
    setSyncingCouriers(true);
    try {
      const res = await courierApi.syncOpenShipments();
      const { checked = 0, updated = 0, failed = [], hasMore } = res?.data || {};
      if (!checked) {
        toast.success('No open courier parcels to sync.');
      } else {
        toast.success(
          `Checked ${checked} parcel${checked > 1 ? 's' : ''}, ${updated} updated${
            hasMore ? '. Click again for more.' : '.'
          }`,
        );
        if (updated) await loadAll();
      }
      if (failed.length) {
        toast.error(`${failed.length} could not be checked: ${failed[0].message}`);
      }
    } catch (err) {
      toast.error(err?.message || 'Could not sync courier parcels');
    } finally {
      setSyncingCouriers(false);
    }
  }, [loadAll]);

  const today = todayLocal();

  const rows = useMemo(
    () => rawOrders.map((o) => buildRow(o, books, pinnedIds, printedIds)),
    [rawOrders, books, pinnedIds, printedIds],
  );

  const staffOptions = useMemo(() => {
    const map = new Map();
    staffList.forEach((u) => {
      if (u?.id) map.set(u.id, { id: u.id, name: u.name || u.email, role: u.role || 'STAFF' });
    });
    if (currentUser?.id && !map.has(currentUser.id)) {
      map.set(currentUser.id, {
        id: currentUser.id,
        name: currentUser.name || 'Me',
        role: currentUser.rawRole || currentUser.role || 'STAFF',
      });
    }
    return Array.from(map.values());
  }, [staffList, currentUser]);

  const upsertOrderInState = useCallback((updatedRaw) => {
    if (!updatedRaw?.id) return;
    setRawOrders((prev) =>
      prev.map((o) => (o.id === updatedRaw.id ? { ...o, ...updatedRaw } : o)),
    );
  }, []);

  const markPrinted = useCallback((list) => {
    setPrintedIds((prev) => {
      const next = new Set(prev);
      list.forEach((item) => next.add(item.id));
      saveIdSet(PRINT_STORAGE_KEY, next);
      return next;
    });
  }, []);

  const api = useMemo(
    () => ({
      normalizeSingleOrder: (raw) => buildRow(raw, books, pinnedIds, printedIds),

      // Courier API booking/sync returns the updated order from the server.
      applyServerOrder: (raw) => {
        if (!raw?.id) return null;
        upsertOrderInState(raw);
        refreshCouriers();
        return buildRow(raw, books, pinnedIds, printedIds);
      },
      askConfirm: setConfirm,

      moveOrder: async (row, to, note = '') => {
        const why = canOrderMove(row, to);
        if (why) {
          toast.error(why);
          return null;
        }
        const deliveryMap = {
          pending: 'READY_TO_SHIP',
          processing: 'IN_TRANSIT',
          completed: 'DELIVERED',
          returned: 'RETURNED',
        };
        try {
          const res = await ordersApi.updateOrderStatus(row.id, {
            status: ORDER_TO_API[to],
            ...(deliveryMap[to] ? { deliveryStatus: deliveryMap[to] } : {}),
            ...(note ? { note } : {}),
          });
          const updated = res?.data;
          if (updated) {
            upsertOrderInState(updated);
            toast.success(`Order moved to ${labelOf(ORDER_STATUSES, to)}.`);
            return buildRow(updated, books, pinnedIds, printedIds);
          }
          await loadAll();
          toast.success(`Order moved to ${labelOf(ORDER_STATUSES, to)}.`);
          return null;
        } catch (err) {
          toast.error(err?.message || 'Failed to update order status');
          return null;
        }
      },

      updateDeliveryStatus: async (row, deliveryVal, note = '') => {
        try {
          const res = await ordersApi.updateOrderStatus(row.id, {
            deliveryStatus: DELIVERY_TO_API[deliveryVal],
            ...(note ? { note } : {}),
          });
          const updated = res?.data;
          if (updated) {
            upsertOrderInState(updated);
            toast.success(`Delivery status updated to ${labelOf(DELIVERY_STATUSES, deliveryVal)}.`);
            return buildRow(updated, books, pinnedIds, printedIds);
          }
          await loadAll();
          return null;
        } catch (err) {
          toast.error(err?.message || 'Failed to update delivery status');
          return null;
        }
      },

      saveCourier: async (row, { courierId, trackingNo }) => {
        try {
          const res = await ordersApi.updateOrderCourier(row.id, {
            courierId,
            trackingNo,
          });
          const updated = res?.data;
          if (updated) {
            upsertOrderInState(updated);
            toast.success('Courier details updated.');
            return buildRow(updated, books, pinnedIds, printedIds);
          }
          await loadAll();
          toast.success('Courier details updated.');
          return null;
        } catch (err) {
          toast.error(err?.message || 'Failed to update courier info');
          return null;
        }
      },

      assignStaff: async (row, staffId) => {
        try {
          const res = await ordersApi.assignOrderStaff(row.id, { staffId });
          const updated = res?.data;
          if (updated) {
            upsertOrderInState(updated);
            toast.success('Staff assignment updated.');
            return buildRow(updated, books, pinnedIds, printedIds);
          }
          await loadAll();
          toast.success('Staff assignment updated.');
          return null;
        } catch (err) {
          toast.error(err?.message || 'Failed to assign staff');
          return null;
        }
      },

      recordPayment: async (row, { amount, method, transactionId }) => {
        try {
          const res = await ordersApi.recordOrderPayment(row.id, {
            amount,
            method,
            transactionId,
          });
          const detailRes = await ordersApi.getAdminOrderById(row.id).catch(() => null);
          const updated = detailRes?.data || res?.data;
          if (updated && updated.id) {
            upsertOrderInState(updated);
            toast.success('Payment recorded successfully.');
            return buildRow(updated, books, pinnedIds, printedIds);
          }
          await loadAll();
          toast.success('Payment recorded successfully.');
          return null;
        } catch (err) {
          toast.error(err?.message || 'Failed to record payment');
          return null;
        }
      },

      printInvoices: async (list) => {
        markPrinted(list);
        if (list.length === 1) {
          try {
            const [invRes, shipmentRes] = await Promise.allSettled([
              ordersApi.getAdminOrderInvoice(list[0].id),
              courierApi.listShipments({ orderId: list[0].id, limit: 20 }),
            ]);
            const invoicePayload =
              invRes.status === 'fulfilled' ? invRes.value?.data : null;
            const shipmentList =
              shipmentRes.status === 'fulfilled' &&
              Array.isArray(shipmentRes.value?.data)
                ? shipmentRes.value.data
                : [];
            const activeShipment =
              shipmentList.find((shipment) => !shipment.isCancelled) ||
              shipmentList[0] ||
              null;
            if (invoicePayload && typeof invoicePayload === 'object') {
              const mergedRow = buildRow(
                {
                  ...list[0].raw,
                  ...invoicePayload,
                  consignmentId:
                    invoicePayload.consignmentId ||
                    activeShipment?.consignmentId ||
                    '',
                  merchantId:
                    invoicePayload.merchantId ||
                    invoicePayload.merchantOrderId ||
                    activeShipment?.merchantId ||
                    activeShipment?.merchantOrderId ||
                    '',
                  parcelId:
                    invoicePayload.parcelId ||
                    invoicePayload.trackingCode ||
                    activeShipment?.parcelId ||
                    activeShipment?.trackingCode ||
                    '',
                },
                books,
                pinnedIds,
                printedIds,
              );
              openPrint(invoiceHtml(mergedRow), 'Invoice');
              return;
            }
          } catch {
            // Fall back to local invoiceHtml from loaded order details
          }
        }
        openPrint(list.map(invoiceHtml).join(''), 'Invoices');
      },

      printLabels: (list) => {
        markPrinted(list);
        openPrint(list.map(labelHtml).join(''), 'Shipping labels');
      },
    }),
    [books, loadAll, markPrinted, pinnedIds, printedIds, refreshCouriers, upsertOrderInState],
  );

  /* ----- summary cards ----- */
  const QUICK = {
    all: () => true,
    preOrder: (r) => r.isPreOrder,
    new: (r) => r.orderStatus === 'new',
    pending: (r) => r.orderStatus === 'pending',
    processing: (r) => r.orderStatus === 'processing',
    ready: (r) => r.deliveryStatus === 'ready_to_ship',
    transit: (r) =>
      r.orderStatus === 'processing' ||
      r.deliveryStatus === 'in_transit',
    deliveredToday: (r) =>
      r.orderStatus === 'completed' && r.deliveredDay === today,
    cancelled: (r) => r.orderStatus === 'cancelled',
    failed: (r) => r.deliveryStatus === 'failed',
    returned: (r) => r.orderStatus === 'returned' || r.deliveryStatus === 'returned',
    cod: (r) =>
      r.cod > 0 &&
      r.orderStatus !== 'cancelled' &&
      r.orderStatus !== 'returned' &&
      r.deliveryStatus !== 'returned',
  };

  const ORDER_TABS = [
    { id: 'all', label: 'All Orders', test: () => true },
    { id: 'regular', label: 'Regular Orders', test: (r) => !r.isPreOrder },
    { id: 'preOrder', label: 'Pre-Orders', test: (r) => r.isPreOrder },
  ];
  const inOrderTab = ORDER_TABS.find((t) => t.id === orderTab).test;

  const trend = (id, days = 7) => {
    const test = QUICK[id];
    const curFrom = shiftDay(today, -(days - 1));
    const prevFrom = shiftDay(today, -(days * 2 - 1));
    const prevTo = shiftDay(today, -days);
    const cur = rows.filter(
      (r) => test(r) && r.day >= curFrom && r.day <= today,
    ).length;
    const prev = rows.filter(
      (r) => test(r) && r.day >= prevFrom && r.day <= prevTo,
    ).length;
    return { cur, prev };
  };

  const statOrFallback = (key, fallbackVal) =>
    orderStats && orderStats[key] !== undefined && orderStats[key] !== null
      ? Number(orderStats[key])
      : fallbackVal;

  const cards = [
    {
      id: 'all',
      label: 'Total Orders',
      icon: FiShoppingBag,
      value: statOrFallback('totalOrders', rows.length),
      trend: true,
    },
    {
      id: 'preOrder',
      label: 'Pre-Orders',
      icon: FiTag,
      value: rows.filter(QUICK.preOrder).length,
      trend: true,
    },
    {
      id: 'new',
      label: 'New Orders',
      icon: FiInbox,
      value: statOrFallback('newOrders', rows.filter(QUICK.new).length),
      trend: true,
      trendDays: 3,
    },
    {
      id: 'pending',
      label: 'Pending Orders',
      icon: FiClock,
      value: statOrFallback('pendingOrders', rows.filter(QUICK.pending).length),
    },
    {
      id: 'processing',
      label: 'Processing',
      icon: FiPackage,
      value: statOrFallback('processingOrders', rows.filter(QUICK.processing).length),
    },
    /*
    {
      id: 'ready',
      label: 'Ready to Ship',
      icon: FiSend,
      value: statOrFallback('readyToShipOrders', rows.filter(QUICK.ready).length),
    },
    {
      id: 'transit',
      label: 'In Transit',
      icon: FiTruck,
      value: statOrFallback('inTransitOrders', rows.filter(QUICK.transit).length),
    },
    */
    {
      id: 'deliveredToday',
      label: 'Delivered Today',
      icon: FiCheckCircle,
      value: statOrFallback('deliveredToday', rows.filter(QUICK.deliveredToday).length),
    },
    {
      id: 'cancelled',
      label: 'Cancelled',
      icon: FiXCircle,
      value: statOrFallback('cancelledOrders', rows.filter(QUICK.cancelled).length),
    },
    {
      id: 'failed',
      label: 'Failed Deliveries',
      icon: FiAlertTriangle,
      value: statOrFallback('failedDeliveries', rows.filter(QUICK.failed).length),
    },
    {
      id: 'returned',
      label: 'Returned Orders',
      icon: FiRotateCcw,
      value: statOrFallback('returnedOrders', rows.filter(QUICK.returned).length),
    },
    {
      id: 'cod',
      label: 'COD Pending',
      icon: FiDollarSign,
      value: formatCurrency(
        statOrFallback(
          'codPendingAmount',
          rows.filter(QUICK.cod).reduce((s, r) => s + r.cod, 0),
        ),
      ),
    },
  ];

  /* ----- filtering / sorting / paging ----- */
  const setFilter = (key) => (value) =>
    setFilters((prev) => ({ ...prev, [key]: value }));

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = rows.filter((r) => {
      if (!inOrderTab(r) || !QUICK[quick](r)) return false;
      if (filters.channel && r.channel !== filters.channel) return false;
      if (filters.orderStatus && r.orderStatus !== filters.orderStatus) return false;
      if (filters.delivery && r.deliveryStatus !== filters.delivery) return false;
      if (filters.payment && r.paymentMethod !== filters.payment) return false;
      if (filters.courier && r.courier !== filters.courier) return false;
      if (filters.district && r.district !== filters.district) return false;
      if (filters.staff && r.staff !== filters.staff) return false;
      if (filters.from && r.day < filters.from) return false;
      if (filters.to && r.day > filters.to) return false;
      return !q || r.haystack.includes(q);
    });
    const valueOf = (r) => {
      switch (sort.key) {
        case 'id':
          return String(r.displayId);
        case 'customer':
          return String(r.order.customerName || '').toLowerCase();
        case 'items':
          return r.copies;
        case 'amount':
          return r.payable;
        case 'netProfit':
          return r.netProfit;
        default:
          return r.ts;
      }
    };
    return [...list].sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) {
        return a.pinned ? -1 : 1;
      }
      const x = valueOf(a);
      const y = valueOf(b);
      const res = x < y ? -1 : x > y ? 1 : 0;
      return sort.dir === 'asc' ? res : -res;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, quick, orderTab, filters, search, sort, today]);

  useEffect(() => setPage(1), [quick, orderTab, filters, search, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * pageSize;
  const pageRows = filtered.slice(start, start + pageSize);
  const cols = COLUMNS;

  const activeFilterCount = [
    filters.orderStatus,
    filters.delivery,
    filters.payment,
  ].filter(Boolean).length;
  const hasFilters = Boolean(
    search || quick !== 'all' || Object.values(filters).some(Boolean),
  );
  const clearAll = () => {
    setSearch('');
    setQuick('all');
    setFilters(EMPTY_FILTERS);
  };

  // Hidden rows must not stay selected for bulk actions
  const changeOrderTab = (id) => {
    setOrderTab(id);
    setSelected(new Set());
  };

  const toggleSort = (key) =>
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: key === 'date' || key === 'amount' ? 'desc' : 'asc' },
    );

  /* ----- selection ----- */
  const selectedRows = rows.filter((r) => selected.has(r.id));
  const pageAllSelected =
    pageRows.length > 0 && pageRows.every((r) => selected.has(r.id));
  const toggleRow = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const togglePage = () =>
    setSelected((prev) => {
      const next = new Set(prev);
      pageRows.forEach((r) =>
        pageAllSelected ? next.delete(r.id) : next.add(r.id),
      );
      return next;
    });

  /* ----- bulk definitions ----- */
  const notCancelled = (r) =>
    r.orderStatus === 'cancelled' ? 'Order is cancelled' : null;
  const BULK = [
    {
      id: 'approve',
      label: 'Mark orders pending',
      check: (r) => canOrderMove(r, 'pending'),
      apply: async (r) => {
        try {
          await ordersApi.updateOrderStatus(r.id, {
            status: 'PENDING',
            deliveryStatus: 'READY_TO_SHIP',
          });
          return { ok: true };
        } catch (err) {
          return { ok: false, message: err?.message || 'Failed' };
        }
      },
    },
    {
      id: 'shipping',
      label: 'Move to Shipping',
      check: (r) => canOrderMove(r, 'processing'),
      apply: async (r) => {
        try {
          await ordersApi.updateOrderStatus(r.id, {
            status: 'PROCESSING',
            deliveryStatus: 'IN_TRANSIT',
            note: 'Handed over to courier',
          });
          return { ok: true };
        } catch (err) {
          return { ok: false, message: err?.message || 'Failed' };
        }
      },
    },
    {
      id: 'delivered',
      label: 'Mark Delivered',
      check: (r) => canOrderMove(r, 'completed'),
      apply: async (r) => {
        try {
          await ordersApi.updateOrderStatus(r.id, {
            status: 'COMPLETED',
            deliveryStatus: 'DELIVERED',
          });
          return { ok: true };
        } catch (err) {
          return { ok: false, message: err?.message || 'Failed' };
        }
      },
    },
    {
      id: 'staff',
      label: 'Assign staff',
      value: 'staff',
      check: (r) => notCancelled(r),
      apply: async (r, v) => {
        try {
          await ordersApi.assignOrderStaff(r.id, { staffId: v });
          return { ok: true };
        } catch (err) {
          return { ok: false, message: err?.message || 'Failed' };
        }
      },
    },
    {
      id: 'courier',
      label: 'Assign courier',
      value: 'courier',
      check: (r) => notCancelled(r),
      apply: async (r, v) => {
        try {
          await ordersApi.updateOrderCourier(r.id, {
            courierId: v,
            trackingNo: r.tracking || '',
          });
          return { ok: true };
        } catch (err) {
          return { ok: false, message: err?.message || 'Failed' };
        }
      },
    },
    {
      id: 'cancel',
      label: 'Cancel orders',
      danger: true,
      check: (r) => canOrderMove(r, 'cancelled'),
      apply: async (r, v, note) => {
        try {
          await ordersApi.updateOrderStatus(r.id, {
            status: 'CANCELLED',
            ...(note ? { note } : {}),
          });
          return { ok: true };
        } catch (err) {
          return { ok: false, message: err?.message || 'Failed' };
        }
      },
    },
  ];

  const runBulk = (def) => {
    setBulkMenu(false);
    if (selectedRows.length === 0) {
      toast.error('Select at least one order');
      return;
    }
    setBulkDef(def);
  };

  const detailRow = rows.find((r) => r.id === detailId) ?? null;

  const togglePin = (row) => {
    const next = new Set(pinnedIds);
    const willPin = !next.has(row.id);
    if (willPin) next.add(row.id);
    else next.delete(row.id);
    saveIdSet(PIN_STORAGE_KEY, next);
    setPinnedIds(next);
    toast.success(willPin ? 'Order pinned' : 'Order unpinned');
  };

  /* ----- Issues handlers ----- */
  const handleSaveIssue = async (e) => {
    e.preventDefault();
    if (!editingIssue) return;
    setSavingIssue(true);
    try {
      await ordersApi.updateOrderIssue(editingIssue.id, {
        status: issueForm.status,
        resolution: issueForm.resolution,
      });
      toast.success('Order issue updated');
      setEditingIssue(null);
      await refreshIssues();
    } catch (err) {
      toast.error(err?.message || 'Failed to update issue');
    } finally {
      setSavingIssue(false);
    }
  };

  /* ----- Couriers handlers ----- */
  const openCourierModal = (courier = null) => {
    setEditingCourier(courier);
    setCourierDraft(
      courier
        ? {
            name: courier.name || '',
            phone: courier.phone || '',
            isActive: courier.isActive !== false,
          }
        : { name: '', phone: '', isActive: true },
    );
    setCourierModalOpen(true);
  };

  const handleSaveCourierEntity = async (e) => {
    e.preventDefault();
    if (!courierDraft.name.trim()) {
      toast.error('Courier name is required');
      return;
    }
    setSavingCourier(true);
    try {
      if (editingCourier) {
        await ordersApi.updateCourier(editingCourier.id, courierDraft);
        toast.success('Courier updated');
      } else {
        await ordersApi.createCourier(courierDraft);
        toast.success('Courier added');
      }
      setCourierModalOpen(false);
      await refreshCouriers();
    } catch (err) {
      toast.error(err?.message || 'Failed to save courier');
    } finally {
      setSavingCourier(false);
    }
  };

  const handleDeleteCourierEntity = (courier) => {
    setConfirm({
      title: `Delete courier "${courier.name}"?`,
      body: 'This will remove the courier partner from active selection.',
      confirmLabel: 'Delete',
      danger: true,
      onConfirm: async () => {
        try {
          await ordersApi.deleteCourier(courier.id);
          toast.success('Courier deleted');
          await refreshCouriers();
        } catch (err) {
          toast.error(err?.message || 'Failed to delete courier');
        }
      },
    });
  };

  /* ----- cell rendering ----- */
  const renderCell = (id, r) => {
    switch (id) {
      case 'id':
        return (
          <span className="whitespace-nowrap font-semibold text-slate-800">
            {r.displayId}
          </span>
        );
      case 'customer':
        return (
          <span className="block max-w-[180px] truncate whitespace-nowrap font-medium text-slate-800">
            {r.order.customerName}
          </span>
        );
      case 'phone':
        return (
          <span className="inline-flex items-center gap-2 whitespace-nowrap text-slate-600">
            {toEnglishDigits(r.order.phone) || '—'}
          </span>
        );
      case 'items':
        return (
          <span className="whitespace-nowrap text-slate-600">
            {r.uniqueBooks} books · {r.copies} copies
          </span>
        );
      case 'amount':
        return (
          <span className="whitespace-nowrap font-semibold text-slate-900">
            {formatCurrency(r.payable)}
          </span>
        );
      case 'charge':
        return (
          <span className="whitespace-nowrap text-slate-600">
            {formatCurrency(r.charge)}
          </span>
        );
      case 'netProfit':
        return (
          <span
            className={`whitespace-nowrap font-semibold ${
              r.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
            }`}
          >
            {formatCurrency(r.netProfit)}
          </span>
        );
      case 'payment':
        return <Pill list={PAYMENT_METHODS} value={r.paymentMethod} />;
      case 'orderStatus':
        return <OrderStatusPill row={r} />;
      case 'date':
        return (
          <span className="whitespace-nowrap text-slate-600">
            {fmtDate(r.order.date)}
          </span>
        );
      default:
        return null;
    }
  };

  const openIssuesCount = issues.filter(
    (i) => String(i.status || 'OPEN').toUpperCase() === 'OPEN',
  ).length;

  return (
    <div data-no-translate="true" className="space-y-4">
      <PageHeader
        title="Online Orders"
        description="Manage website orders, invoices, printing, courier dispatch, and customer issues."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
              <button
                type="button"
                onClick={() => setMainSection('orders')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  mainSection === 'orders'
                    ? 'bg-primary text-dark'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Orders ({rows.length})
              </button>
              <button
                type="button"
                onClick={() => setMainSection('issues')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  mainSection === 'issues'
                    ? 'bg-primary text-dark'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>Issues ({issues.length})</span>
                {openIssuesCount > 0 && (
                  <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {openIssuesCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setMainSection('couriers')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  mainSection === 'couriers'
                    ? 'bg-primary text-dark'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Couriers ({couriers.length})
              </button>
            </div>
            <button
              type="button"
              onClick={syncCourierParcels}
              disabled={syncingCouriers}
              className={btnOutline}
              title="Pull the latest status of open Steadfast / Pathao parcels"
            >
              <FiTruck size={14} className={syncingCouriers ? 'animate-pulse' : ''} />
              <span>{syncingCouriers ? 'Syncing…' : 'Sync Courier'}</span>
            </button>
            <button
              type="button"
              onClick={loadAll}
              disabled={loading}
              className={btnOutline}
            >
              <FiRefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
          </div>
        }
      />

      {mainSection === 'orders' && (
        <>
          {/* Summary cards */}
          <div className="mb-5 grid grid-cols-[repeat(auto-fill,minmax(130px,150px))] gap-2">
            {cards.map((card, idx) => {
              const Icon = card.icon;
              const tone = getKpiTone(idx);
              const trendDays = card.trendDays ?? 7;
              const t = card.trend ? trend(card.id, trendDays) : null;
              const pct =
                t && t.prev > 0
                  ? Math.round(((t.cur - t.prev) / t.prev) * 100)
                  : null;
              const isPreOrderCard = card.id === 'preOrder';
              const active = isPreOrderCard
                ? orderTab === 'preOrder'
                : quick === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => {
                    if (isPreOrderCard) {
                      setQuick('all');
                      changeOrderTab(active ? 'all' : 'preOrder');
                      return;
                    }
                    if (card.id === 'all') changeOrderTab('all');
                    setQuick(active && card.id !== 'all' ? 'all' : card.id);
                  }}
                  aria-pressed={active}
                  className={`flex min-h-[72px] w-full items-center gap-2 rounded-lg border p-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 ${tone.card} ${
                    active
                      ? 'ring-2 ring-white/80 ring-offset-2'
                      : 'hover:brightness-110'
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${tone.icon}`}
                  >
                    <Icon size={13} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={`truncate text-[11px] font-medium leading-tight ${tone.label}`}>
                      {card.label}
                    </p>
                    <p className={`truncate text-base font-bold leading-tight ${tone.value}`}>
                      {loading ? '...' : card.value}
                    </p>
                    {t && (
                      <div className={`mt-0.5 flex items-center justify-between gap-1 text-[9px] leading-tight ${tone.muted}`}>
                        <span className="truncate">
                          {t.cur} in last {trendDays} days
                        </span>
                        {pct !== null && (
                          <span
                            className={`shrink-0 ${
                              pct >= 0 ? 'text-emerald-200' : 'text-rose-200'
                            }`}
                          >
                            {`${pct >= 0 ? '+' : ''}${pct}%`}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <section className="overflow-visible rounded-2xl border border-slate-200 bg-white shadow-xs">
            {/* <div className="border-b border-slate-100 p-4 sm:p-5">
              <h2 className="font-heading text-base font-bold text-slate-900 sm:text-lg">
                Delivery Activities
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Track orders from placement to delivery, courier dispatch, and payment verification
              </p>
            </div> */}

            <div
              role="tablist"
              aria-label="Order type"
              className="flex gap-1 overflow-x-auto border-b border-slate-200 px-4 sm:px-5"
            >
              {ORDER_TABS.map((tab) => {
                const active = orderTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => changeOrderTab(tab.id)}
                    className={`whitespace-nowrap border-b-2 px-3 py-3 text-xs font-bold transition ${
                      active
                        ? 'border-primary text-dark'
                        : 'border-transparent text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    {tab.label} ({rows.filter(tab.test).length})
                  </button>
                );
              })}
            </div>

            {/* Toolbar */}
            <div className="space-y-3 p-4 sm:p-5">
              <div className="flex flex-wrap items-end gap-2">
                <div className="relative min-w-[180px] flex-1 sm:max-w-[260px]">
                  <FiSearch
                    size={15}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Order ID, customer, phone, tracking or courier..."
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-blue-500"
                  />
                </div>
                <label className="block">
                  <span className="mb-1 block text-[11px] font-medium text-slate-500">
                    From
                  </span>
                  <input
                    type="date"
                    value={filters.from}
                    max={filters.to || undefined}
                    onChange={(e) => setFilter('from')(e.target.value)}
                    className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500"
                  />
                </label>
                <span className="pb-2 text-sm text-slate-400">to</span>
                <label className="block">
                  <span className="mb-1 block text-[11px] font-medium text-slate-500">
                    To
                  </span>
                  <input
                    type="date"
                    value={filters.to}
                    min={filters.from || undefined}
                    onChange={(e) => setFilter('to')(e.target.value)}
                    className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500"
                  />
                </label>
                {[
                  ['Today', today, today],
                  ['Last 7 days', shiftDay(today, -6), today],
                  ['Last 30 days', shiftDay(today, -29), today],
                ].map(([label, from, to]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setFilters((prev) => ({ ...prev, from, to }))}
                    className={`h-9 rounded-lg px-3 text-xs font-semibold transition ${
                      filters.from === from && filters.to === to
                        ? 'bg-blue-600 text-white'
                        : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setFilterMenu((o) => !o)}
                    className={`${btnOutline} !py-1.5`}
                  >
                    <FiSliders size={14} />
                    {activeFilterCount > 0 && (
                      <span className="rounded-full bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {activeFilterCount}
                      </span>
                    )}
                  </button>
                  {filterMenu && (
                    <>
                      <div
                        className="fixed inset-0 z-20"
                        onClick={() => setFilterMenu(false)}
                      />
                      <div className="absolute right-0 z-30 mt-1 w-64 space-y-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-lg">
                        <Field label="Order Status">
                          <FilterSelect
                            label="Order Status"
                            value={filters.orderStatus}
                            onChange={setFilter('orderStatus')}
                            options={ORDER_STATUSES}
                          />
                        </Field>
                        <Field label="Delivery Status">
                          <FilterSelect
                            label="Delivery Status"
                            value={filters.delivery}
                            onChange={setFilter('delivery')}
                            options={DELIVERY_STATUSES}
                          />
                        </Field>
                        <Field label="Payment">
                          <FilterSelect
                            label="Payment"
                            value={filters.payment}
                            onChange={setFilter('payment')}
                            options={PAYMENT_METHODS}
                          />
                        </Field>
                        {activeFilterCount > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setFilters((prev) => ({
                                ...prev,
                                orderStatus: '',
                                delivery: '',
                                payment: '',
                              }));
                              setFilterMenu(false);
                            }}
                            className="w-full rounded-lg border border-slate-200 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                          >
                            Reset Filters
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    openPrint(
                      reportHtml(
                        filtered,
                        hasFilters ? 'Filtered view' : 'All orders',
                      ),
                      'Orders report',
                    )
                  }
                  className={`${btnOutline} !py-1.5`}
                >
                  <FiPrinter size={14} />
                </button>
                {hasFilters && (
                  <button
                    type="button"
                    onClick={clearAll}
                    className="inline-flex h-9 items-center gap-1 rounded-lg px-3 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    <FiX size={13} /> Clear all
                  </button>
                )}
              </div>

              {selectedRows.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-100 bg-blue-50/60 px-4 py-2.5 text-sm text-slate-700">
                  <span>
                    <b>{selectedRows.length}</b> selected
                    {pageAllSelected &&
                      filtered.length > pageRows.length &&
                      selectedRows.length < filtered.length && (
                        <button
                          type="button"
                          onClick={() =>
                            setSelected(new Set(filtered.map((r) => r.id)))
                          }
                          className="ml-2 font-semibold text-blue-700 underline"
                        >
                          Select all {filtered.length}
                        </button>
                      )}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setBulkMenu((o) => !o)}
                        className={`${btnPrimary} !py-1.5`}
                      >
                        Bulk actions{' '}
                        {bulkMenu ? (
                          <FiChevronUp size={14} />
                        ) : (
                          <FiChevronDown size={14} />
                        )}
                      </button>
                      {bulkMenu && (
                        <>
                          <div
                            className="fixed inset-0 z-20"
                            onClick={() => setBulkMenu(false)}
                          />
                          <div className="absolute right-0 z-30 mt-1 w-64 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                            {BULK.map((def) => (
                              <button
                                key={def.id}
                                type="button"
                                onClick={() => runBulk(def)}
                                className={`block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-50 ${
                                  def.danger ? 'text-red-600' : 'text-slate-700'
                                }`}
                              >
                                {def.label}
                              </button>
                            ))}
                            <div className="my-1 border-t border-slate-100" />
                            <button
                              type="button"
                              onClick={() => {
                                setBulkMenu(false);
                                setBulkCourierOpen(true);
                              }}
                              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold text-blue-700 hover:bg-blue-50"
                            >
                              <FiTruck size={14} /> Send to courier (API)
                            </button>
                            <div className="my-1 border-t border-slate-100" />
                            <button
                              type="button"
                              onClick={() => {
                                setBulkMenu(false);
                                api.printInvoices(selectedRows);
                              }}
                              className="block w-full rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                            >
                              Print invoices
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setBulkMenu(false);
                                api.printLabels(selectedRows);
                              }}
                              className="block w-full rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                            >
                              Print shipping labels
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelected(new Set())}
                      className={`${btnOutline} !py-1.5`}
                    >
                      Clear selection
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px] text-left">
                <thead>
                  <tr className="border-y border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="w-8 px-2 py-2">
                      <input
                        type="checkbox"
                        aria-label="Select page"
                        checked={pageAllSelected}
                        onChange={togglePage}
                      />
                    </th>
                    {cols.map((c) => (
                      <th
                        key={c.id}
                        className={`whitespace-nowrap px-2 py-2 ${
                          c.align === 'center'
                            ? 'text-center'
                            : c.align === 'right'
                              ? 'text-right'
                              : 'text-left'
                        }`}
                      >
                        {c.sort ? (
                          <button
                            type="button"
                            onClick={() => toggleSort(c.sort)}
                            className={`inline-flex items-center gap-1 hover:text-slate-800 ${
                              c.align === 'center' ? 'justify-center' : ''
                            }`}
                          >
                            {c.label}
                            <span className="flex flex-col leading-none">
                              <FiChevronUp
                                size={10}
                                className={
                                  sort.key === c.sort && sort.dir === 'asc'
                                    ? 'text-slate-800'
                                    : 'text-slate-300'
                                }
                              />
                              <FiChevronDown
                                size={10}
                                className={
                                  sort.key === c.sort && sort.dir === 'desc'
                                    ? 'text-slate-800'
                                    : 'text-slate-300'
                                }
                              />
                            </span>
                          </button>
                        ) : (
                          c.label
                        )}
                      </th>
                    ))}
                    <th className="whitespace-nowrap px-2 py-2 text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading && pageRows.length === 0 ? (
                    <TableSkeletonRows rows={6} columns={cols.length + 2} />
                  ) : (
                    pageRows.map((r) => (
                    <tr
                      key={r.id}
                      onClick={() => setDetailId(r.id)}
                      className={`cursor-pointer text-sm transition ${
                        r.pinned
                          ? 'bg-amber-50/85 hover:bg-amber-100/75'
                          : 'bg-white hover:bg-slate-50/70'
                      }`}
                    >
                      <td
                        className={`whitespace-nowrap px-2 py-2 ${
                          r.pinned ? 'border-l-4 border-l-amber-400' : ''
                        }`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          aria-label={`Select ${r.displayId}`}
                          checked={selected.has(r.id)}
                          onChange={() => toggleRow(r.id)}
                        />
                      </td>
                      {cols.map((c) => (
                        <td
                          key={c.id}
                          className={`whitespace-nowrap px-2 py-2 ${
                            c.align === 'center'
                              ? 'text-center'
                              : c.align === 'right'
                                ? 'text-right'
                                : 'text-left'
                          }`}
                        >
                          {renderCell(c.id, r)}
                        </td>
                      ))}
                      <td
                        className="whitespace-nowrap px-2 py-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1 whitespace-nowrap">
                          <button
                            type="button"
                            title={r.pinned ? 'Unpin order' : 'Pin order'}
                            aria-label={r.pinned ? 'Unpin order' : 'Pin order'}
                            onClick={() => togglePin(r)}
                            className={`rounded-lg p-1.5 transition ${
                              r.pinned
                                ? 'text-amber-600 hover:bg-amber-200/60'
                                : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
                            }`}
                          >
                            <FiBookmark
                              size={14}
                              className={r.pinned ? 'fill-current' : ''}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDetailId(r.id)}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200"
                          >
                            <FiEye size={13} /> View
                          </button>
                          <button
                            type="button"
                            title={
                              r.printed
                                ? 'Printed — Click to print again'
                                : 'Unprinted — Print invoice'
                            }
                            aria-label="Print invoice"
                            onClick={() => api.printInvoices([r])}
                            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition ${
                              r.printed
                                ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-700'
                            }`}
                          >
                            <FiPrinter size={13} />
                            <span>{r.printed ? 'Printed' : 'Print'}</span>
                          </button>
                          <button
                            type="button"
                            title="Print shipping label"
                            aria-label="Print shipping label"
                            onClick={() => api.printLabels([r])}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          >
                            <FiTag size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                  )}
                </tbody>
              </table>
              {!loading && pageRows.length === 0 && (
                <p className="py-12 text-center text-sm text-slate-400">
                  {rows.length === 0
                    ? 'No orders yet.'
                    : 'No orders match the current filters.'}
                </p>
              )}
            </div>

            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={filtered.length}
              pageSize={pageSize}
              pageSizeOptions={PAGE_SIZES}
              itemLabel="orders"
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          </section>
        </>
      )}

      {mainSection === 'issues' && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 p-4 sm:p-5">
            <div>
              <h2 className="font-heading text-base font-bold text-slate-900">
                Customer Order Issues
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Review reported order issues and submit resolution updates
              </p>
            </div>
            <button
              type="button"
              onClick={refreshIssues}
              disabled={issuesLoading}
              className={btnOutline}
            >
              <FiRefreshCw size={14} className={issuesLoading ? 'animate-spin' : ''} />
              <span>Reload Issues</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            {issuesLoading ? (
              <table className="w-full min-w-[780px] text-left text-sm">
                <tbody>
                  <TableSkeletonRows rows={5} columns={6} />
                </tbody>
              </table>
            ) : issues.length === 0 ? (
              <p className="py-12 text-center text-sm text-slate-400">
                No order issues reported yet.
              </p>
            ) : (
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Subject &amp; Details</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Resolution</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {issues.map((issue) => {
                    const statusVal = String(issue.status || 'OPEN').toUpperCase();
                    return (
                      <tr key={issue.id} className="hover:bg-slate-50/60">
                        <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-800">
                          {issue.order?.orderNumber || issue.orderId || '—'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                          {issue.user?.name || issue.customerName || 'Customer'}
                        </td>
                        <td className="max-w-xs px-4 py-3">
                          <p className="font-semibold text-slate-900">
                            {issue.subject}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {issue.details}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <Pill list={ISSUE_STATUSES} value={statusVal} />
                        </td>
                        <td className="max-w-xs truncate px-4 py-3 text-xs text-slate-600">
                          {issue.resolution || issue.resolutionNote || '—'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                          {fmtDate(issue.createdAt)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingIssue(issue);
                              setIssueForm({
                                status: statusVal === 'OPEN' ? 'RESOLVED' : statusVal,
                                resolution: issue.resolution || issue.resolutionNote || '',
                              });
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-200"
                          >
                            <FiEdit2 size={12} /> Resolve / Update
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </section>
      )}

      {mainSection === 'couriers' && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 p-4 sm:p-5">
            <div>
              <h2 className="font-heading text-base font-bold text-slate-900">
                Courier Partners
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Manage delivery couriers used when dispatching online orders
              </p>
            </div>
            <button
              type="button"
              onClick={() => openCourierModal(null)}
              className={btnPrimary}
            >
              <FiPlus size={14} /> Add Courier
            </button>
          </div>

          <div className="overflow-x-auto">
            {couriers.length === 0 ? (
              <p className="py-12 text-center text-sm text-slate-400">
                No couriers configured yet.
              </p>
            ) : (
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="px-4 py-3">Courier Name</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {couriers.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {c.name}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {toEnglishDigits(c.phone) || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            c.isActive !== false
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {c.isActive !== false ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openCourierModal(c)}
                            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                            title="Edit courier"
                          >
                            <FiEdit2 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCourierEntity(c)}
                            className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                            title="Delete courier"
                          >
                            <FiTrash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      )}

      {detailRow && (
        <OrderDetailsModal
          row={detailRow}
          rows={rows}
          books={books}
          couriers={couriers}
          staffOptions={staffOptions}
          api={api}
          isAdmin={canLoadStaff}
          onClose={() => setDetailId(null)}
        />
      )}

      {bulkCourierOpen && (
        <BulkCourierDialog
          rows={selectedRows}
          onClose={() => setBulkCourierOpen(false)}
          onDone={() => {
            setBulkCourierOpen(false);
            setSelected(new Set());
            refreshCouriers();
            loadAll();
          }}
        />
      )}

      {bulkDef && (
        <BulkDialog
          def={bulkDef}
          selected={selectedRows}
          staffOptions={staffOptions}
          couriers={couriers}
          onCancel={() => setBulkDef(null)}
          onDone={() => {
            setBulkDef(null);
            setSelected(new Set());
            loadAll();
          }}
        />
      )}

      {editingIssue && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-dark/70 px-4 py-6 backdrop-blur-sm"
          onClick={() => setEditingIssue(null)}
        >
          <form
            onSubmit={handleSaveIssue}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-xl bg-white p-5 shadow-2xl"
          >
            <h3 className="font-heading text-lg font-bold text-dark">
              Update Order Issue
            </h3>
            <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
              <p className="font-semibold text-slate-900">{editingIssue.subject}</p>
              <p className="mt-1">{editingIssue.details}</p>
            </div>
            <Field label="Status">
              <select
                value={issueForm.status}
                onChange={(e) =>
                  setIssueForm((p) => ({ ...p, status: e.target.value }))
                }
                className={inputCls}
              >
                {ISSUE_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Resolution Note">
              <textarea
                rows={3}
                value={issueForm.resolution}
                onChange={(e) =>
                  setIssueForm((p) => ({ ...p, resolution: e.target.value }))
                }
                placeholder="Write resolution details sent or recorded..."
                className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-700 outline-none focus:border-blue-500"
              />
            </Field>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingIssue(null)}
                className={btnOutline}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingIssue}
                className={btnPrimary}
              >
                {savingIssue ? 'Saving...' : 'Save Resolution'}
              </button>
            </div>
          </form>
        </div>
      )}

      {courierModalOpen && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-dark/70 px-4 py-6 backdrop-blur-sm"
          onClick={() => setCourierModalOpen(false)}
        >
          <form
            onSubmit={handleSaveCourierEntity}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-xl bg-white p-5 shadow-2xl"
          >
            <h3 className="font-heading text-lg font-bold text-dark">
              {editingCourier ? 'Edit Courier' : 'Add Courier'}
            </h3>
            <TextInput
              label="Courier Name *"
              value={courierDraft.name}
              onChange={(v) => setCourierDraft((p) => ({ ...p, name: v }))}
              placeholder="e.g. Pathao, Steadfast"
            />
            <TextInput
              label="Phone"
              value={courierDraft.phone}
              onChange={(v) => setCourierDraft((p) => ({ ...p, phone: v }))}
              placeholder="01XXXXXXXXX"
            />
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={courierDraft.isActive}
                onChange={(e) =>
                  setCourierDraft((p) => ({ ...p, isActive: e.target.checked }))
                }
              />
              <span>Active for dispatch</span>
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCourierModalOpen(false)}
                className={btnOutline}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingCourier}
                className={btnPrimary}
              >
                {savingCourier ? 'Saving...' : 'Save Courier'}
              </button>
            </div>
          </form>
        </div>
      )}

      {confirm && (
        <ConfirmDialog
          title={confirm.title}
          confirmLabel={confirm.confirmLabel}
          danger={confirm.danger}
          withNote={confirm.withNote}
          onCancel={() => setConfirm(null)}
          onConfirm={(note) => {
            const action = confirm.onConfirm;
            setConfirm(null);
            action(note);
          }}
        >
          <p>{confirm.body}</p>
        </ConfirmDialog>
      )}
    </div>
  );
}

export default Orders;
