import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  FiAlertTriangle,
  FiArrowLeft,
  FiBookOpen,
  FiCheckCircle,
  FiCreditCard,
  FiDollarSign,
  FiEdit2,
  FiEye,
  FiMapPin,
  FiPhone,
  FiPlus,
  FiPrinter,
  FiRefreshCw,
  FiSearch,
  FiShoppingBag,
  FiTrash2,
  FiTrendingUp,
  FiUserCheck,
  FiX,
} from 'react-icons/fi'
import { FaWhatsapp } from 'react-icons/fa'
import toast from 'react-hot-toast'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Pagination from '../../../components/common/Pagination'
import InvoiceWatermark from '../../../components/common/InvoiceWatermark'
import Skeleton, { TableSkeletonRows } from '../../../components/common/Skeleton'
import AddShopModal from '../../../components/dashboard/AddShopModal'
import ConfirmModal from '../../../components/dashboard/ConfirmModal'
import PageHeader from '../../../components/dashboard/PageHeader'
import StatusBadge from '../../../components/dashboard/StatusBadge'
import { useAuth } from '../../../features/auth/useAuth'
import { counterSalesApi } from '../../../features/dashboard/counterSales/counterSalesApi'
import { ROLES } from '../../../utils/roles'
import { getKpiTone } from '../../../utils/statCardTones'

const COMPANY = {
  name: 'Hosonta Prokashon',
  address: '38/2 Mannan Market (2nd Floor), Banglabazar, Dhaka-1100',
  hotline: '01628-037591',
  email: 'support@hosontoprokashon.com',
}

const FALLBACK_COVER =
  'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=400&q=80'

const inputCls =
  'w-full rounded-lg border border-dark/15 px-3 py-2 text-sm text-dark focus:border-primary focus:outline-none'

const toEnDigits = (value) => {
  const bnDigits = '০১২৩৪৫৬৭৮৯'
  return String(value ?? '').replace(/[০-৯]/g, (d) =>
    String(bnDigits.indexOf(d)),
  )
}

const formatCurrency = (value) => {
  const num = Number(value || 0)
  return `৳${num.toLocaleString('en-US', { maximumFractionDigits: 2 })}`
}

const formatDate = (isoString) => {
  if (!isoString) return '—'
  const d = new Date(isoString)
  if (Number.isNaN(d.getTime())) return String(isoString)
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

const paymentLabel = (m) => {
  const key = String(m || 'CASH').toUpperCase()
  if (key === 'CASH') return 'Cash'
  if (key === 'BKASH') return 'bKash'
  if (key === 'BANK') return 'Bank Transfer'
  if (key === 'NAGAD') return 'Nagad'
  if (key === 'ROCKET') return 'Rocket'
  return m || 'Cash'
}

const toShopSlug = (name = '') =>
  encodeURIComponent(String(name).trim().replace(/\s+/g, '-'))

function getOrderFigures(order = {}) {
  const items = Array.isArray(order.items) ? order.items : []
  const copies = items.reduce(
    (sum, item) => sum + Number(item.quantity ?? item.qty ?? 1),
    0,
  )
  const subtotal = Number(
    order.subtotal ??
      order.grossAmount ??
      items.reduce(
        (sum, i) =>
          sum +
          Number(i.unitPrice ?? i.price ?? i.book?.price ?? 0) *
            Number(i.quantity ?? i.qty ?? 1),
        0,
      ),
  )
  const commission = Number(order.commissionRate ?? order.commission ?? 0)
  const commissionAmount = Number(
    order.commissionAmount ?? Math.round((subtotal * commission) / 100),
  )
  const total = Number(
    order.totalAmount ??
      order.total ??
      order.netAmount ??
      Math.max(0, subtotal - commissionAmount),
  )
  const paid = Number(order.paidAmount ?? order.amountPaid ?? 0)
  const due = Number(order.dueAmount ?? Math.max(0, total - paid))
  return {
    items,
    copies,
    subtotal,
    commission,
    commissionAmount,
    total,
    paid,
    due,
  }
}

function ModalShell({ children, maxW = 'max-w-lg' }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center sm:p-4">
      <div
        className={`flex max-h-[95vh] w-full ${maxW} flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:max-h-[90vh] sm:rounded-2xl`}
      >
        {children}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Modal: Counter Order Invoice + Inline Payment                       */
/* ------------------------------------------------------------------ */
function CounterOrderInvoiceModal({
  order,
  shop,
  loading,
  onClose,
  onPaymentAdded,
}) {
  const [activeTab, setActiveTab] = useState('details')
  const [payAmount, setPayAmount] = useState('')
  const [payMethod, setPayMethod] = useState('CASH')
  const [txnId, setTxnId] = useState('')
  const [paying, setPaying] = useState(false)

  if (!order) return null

  const f = getOrderFigures(order)
  const shopName = order.shop?.name || order.shopName || shop?.name || 'Counter Sale'
  const repName = order.repName || order.representative || order.shop?.ownerName || shop?.ownerName || 'Owner'
  const phone = order.shop?.phone || order.phone || shop?.phone || '—'
  const address = order.shop?.address || order.address || shop?.address || 'Banglabazar, Dhaka'
  const orderDate = order.createdAt || order.date
  const paymentMethod = order.paymentMethod || order.payments?.[0]?.method || 'CASH'

  const handleAddPayment = async (e) => {
    e.preventDefault()
    const amount = Number(payAmount)
    if (!amount || amount <= 0) {
      toast.error('Enter a valid payment amount')
      return
    }
    setPaying(true)
    try {
      await counterSalesApi.addCounterOrderPayment(order.id, {
        amount,
        method: payMethod,
        transactionId: txnId,
      })
      toast.success('Payment recorded successfully!')
      setPayAmount('')
      setTxnId('')
      await onPaymentAdded?.(order.id)
    } catch (err) {
      toast.error(err?.message || 'Failed to record payment')
    } finally {
      setPaying(false)
    }
  }

  const tabBtn = (key, label, icon) => (
    <button
      type="button"
      onClick={() => setActiveTab(key)}
      className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition sm:flex-none ${
        activeTab === key
          ? 'bg-white text-dark shadow-xs'
          : 'text-dark/60 hover:text-dark'
      }`}
    >
      {icon}
      {label}
    </button>
  )

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center sm:p-4 print:static print:bg-white print:p-0">
      <div className="flex max-h-[95vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:max-h-[92vh] sm:rounded-2xl print:max-h-none print:w-full print:overflow-visible print:rounded-none print:shadow-none">
        {/* Header */}
        <div className="flex flex-col gap-3 border-b border-dark/10 px-4 py-3 sm:px-5 sm:py-4 lg:flex-row lg:items-center lg:justify-between print:hidden">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/20 text-dark">
                <FiShoppingBag className="text-xl" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <h3 className="font-heading text-base font-bold text-dark sm:text-lg">
                    Counter Invoice: {order.orderNumber || order.id}
                  </h3>
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      f.due > 0
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {f.due > 0 ? `Due: ${formatCurrency(f.due)}` : 'Fully Paid'}
                  </span>
                  {loading && (
                    <span className="text-xs text-slate-400">Loading...</span>
                  )}
                </div>
                <p className="truncate text-xs text-dark/60">
                  Shop: {shopName} • Date: {formatDate(orderDate)}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="shrink-0 rounded-lg p-2 text-dark/50 transition hover:bg-dark/5 hover:text-dark lg:hidden"
              aria-label="Close modal"
            >
              <FiX className="text-lg" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex w-full rounded-lg bg-dark/5 p-1 sm:w-auto">
              {tabBtn('details', 'Invoice Details')}
              {tabBtn('invoice', 'Cash Memo', <FiPrinter className="text-xs" />)}
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-bold text-dark shadow-2xs transition hover:bg-primary-hover sm:flex-none"
            >
              <FiPrinter className="text-sm" /> Print Invoice
            </button>

            <button
              type="button"
              onClick={onClose}
              className="hidden rounded-lg p-2 text-dark/50 transition hover:bg-dark/5 hover:text-dark lg:block"
              aria-label="Close modal"
            >
              <FiX className="text-lg" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-6 print:overflow-visible print:p-0">
          {activeTab === 'details' && (
            <div className="space-y-5 print:hidden sm:space-y-6">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
                <div className="min-w-0 rounded-xl border border-dark/10 bg-cream/50 p-3.5">
                  <span className="text-xs font-semibold text-dark/60">
                    Shop Name
                  </span>
                  <p className="mt-1 break-words font-heading text-base font-bold text-dark">
                    {shopName}
                  </p>
                  <p className="text-xs text-dark/60">{repName}</p>
                </div>

                <div className="min-w-0 rounded-xl border border-dark/10 bg-cream/50 p-3.5">
                  <span className="text-xs font-semibold text-dark/60">
                    Contact Number
                  </span>
                  <p className="mt-1 break-words font-mono text-sm font-bold text-dark">
                    {toEnDigits(phone)}
                  </p>
                  <p className="break-words text-xs text-dark/60">{address}</p>
                </div>

                <div className="min-w-0 rounded-xl border border-dark/10 bg-cream/50 p-3.5">
                  <span className="text-xs font-semibold text-dark/60">
                    Payment Method
                  </span>
                  <p className="mt-1 font-heading text-sm font-bold text-dark">
                    {paymentLabel(paymentMethod)}
                  </p>
                  <p className="text-xs text-dark/60">
                    Paid: {formatCurrency(f.paid)}
                  </p>
                </div>

                <div className="min-w-0 rounded-xl border border-dark/10 bg-cream/50 p-3.5">
                  <span className="text-xs font-semibold text-dark/60">
                    Total Invoice Value
                  </span>
                  <p className="mt-1 font-heading text-base font-bold text-emerald-700">
                    {formatCurrency(f.total)}
                  </p>
                  <p className="text-xs font-semibold text-dark/60">
                    Commission: {f.commission}% ({formatCurrency(f.commissionAmount)})
                  </p>
                </div>
              </div>

              {/* Items */}
              <div className="rounded-xl border border-dark/10 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dark/10 bg-dark/2 px-3 py-3 sm:px-4">
                  <h4 className="flex items-center gap-2 font-heading text-sm font-bold text-dark">
                    <FiBookOpen className="text-base text-primary" />
                    Ordered Books ({f.items.length}{' '}
                    {f.items.length === 1 ? 'Title' : 'Titles'})
                  </h4>
                  <span className="text-xs font-medium text-dark/60">
                    Total Copies: <strong className="text-dark">{f.copies}</strong>
                  </span>
                </div>

                <div className="divide-y divide-dark/5">
                  {f.items.length === 0 ? (
                    <p className="p-4 text-center text-xs text-dark/50">
                      No item breakdown available.
                    </p>
                  ) : (
                    f.items.map((item, idx) => {
                      const title = item.book?.title || item.title || 'Book Title'
                      const author =
                        item.book?.authorName || item.author || 'Author'
                      const cover =
                        item.book?.coverImageUrl ||
                        item.cover ||
                        FALLBACK_COVER
                      const unitPrice = Number(
                        item.unitPrice ?? item.price ?? item.book?.price ?? 0,
                      )
                      const qty = Number(item.quantity ?? item.qty ?? 1)
                      const lineTotal = Number(
                        item.lineTotal ?? item.total ?? unitPrice * qty,
                      )
                      return (
                        <div
                          key={item.id || idx}
                          className="flex items-start justify-between gap-3 p-3 sm:items-center sm:p-3.5"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <img
                              src={cover}
                              alt={title}
                              className="h-14 w-10 shrink-0 rounded border border-dark/10 object-cover shadow-2xs"
                              onError={(e) => {
                                e.currentTarget.src = FALLBACK_COVER
                              }}
                            />
                            <div className="min-w-0">
                              <h5 className="break-words font-heading text-sm font-bold text-dark">
                                {title}
                              </h5>
                              <p className="text-xs text-dark/60">{author}</p>
                              <span className="text-xs text-dark/70">
                                {formatCurrency(unitPrice)} ×{' '}
                                <strong className="text-dark">
                                  {qty} {qty === 1 ? 'copy' : 'copies'}
                                </strong>
                              </span>
                            </div>
                          </div>
                          <span className="shrink-0 font-heading text-sm font-bold text-dark">
                            {formatCurrency(lineTotal)}
                          </span>
                        </div>
                      )
                    })
                  )}
                </div>

                <div className="border-t border-dark/10 bg-cream/40 p-3 sm:p-4">
                  <div className="space-y-1.5 text-xs sm:ml-auto sm:max-w-xs">
                    <div className="flex justify-between gap-3 text-dark/70">
                      <span>Subtotal:</span>
                      <span className="font-mono">{formatCurrency(f.subtotal)}</span>
                    </div>
                    <div className="flex justify-between gap-3 text-emerald-700">
                      <span>Commission ({f.commission}%):</span>
                      <span className="font-mono">
                        -{formatCurrency(f.commissionAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3 border-t border-dark/10 pt-1.5 font-heading text-sm font-bold text-dark">
                      <span>Grand Total:</span>
                      <span className="text-emerald-700">
                        {formatCurrency(f.total)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3 text-dark/70">
                      <span>Paid:</span>
                      <span className="font-mono font-bold text-dark">
                        {formatCurrency(f.paid)}
                      </span>
                    </div>
                    <div
                      className={`flex justify-between gap-3 font-bold ${
                        f.due > 0 ? 'text-amber-800' : 'text-emerald-700'
                      }`}
                    >
                      <span>Due:</span>
                      <span>{f.due > 0 ? formatCurrency(f.due) : 'Paid'}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Payment History */}
              {Array.isArray(order.payments) && order.payments.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                    Payment History
                  </h4>
                  <div className="divide-y divide-slate-100 text-xs">
                    {order.payments.map((p, idx) => (
                      <div
                        key={p.id || idx}
                        className="flex flex-wrap items-center justify-between gap-2 py-2"
                      >
                        <div>
                          <span className="font-semibold text-slate-800">
                            {paymentLabel(p.method)}
                          </span>
                          {p.transactionId && (
                            <span className="ml-2 font-mono text-slate-500">
                              Trx: {p.transactionId}
                            </span>
                          )}
                          <span className="ml-2 text-slate-400">
                            {formatDate(p.createdAt || p.paidAt)}
                          </span>
                        </div>
                        <span className="font-bold text-emerald-700">
                          {formatCurrency(p.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Record Due Payment */}
              {f.due > 0 && (
                <form
                  onSubmit={handleAddPayment}
                  className="rounded-xl border border-amber-200 bg-amber-50/40 p-4"
                >
                  <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-amber-900">
                    Record Due Payment (Remaining: {formatCurrency(f.due)})
                  </h4>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      placeholder={`Amount (max ${f.due})`}
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                      className={inputCls}
                      required
                    />
                    <select
                      value={payMethod}
                      onChange={(e) => setPayMethod(e.target.value)}
                      className={inputCls}
                    >
                      <option value="CASH">Cash</option>
                      <option value="BKASH">bKash</option>
                      <option value="NAGAD">Nagad</option>
                      <option value="ROCKET">Rocket</option>
                      <option value="BANK">Bank</option>
                    </select>
                    <input
                      type="text"
                      placeholder="Transaction ID (optional)"
                      value={txnId}
                      onChange={(e) => setTxnId(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div className="mt-3 flex justify-end">
                    <button
                      type="submit"
                      disabled={paying}
                      className="rounded-lg bg-primary px-4 py-2 text-xs font-bold text-dark transition hover:bg-primary-hover disabled:opacity-50"
                    >
                      {paying ? 'Recording...' : 'Record Payment'}
                    </button>
                  </div>
                </form>
              )}

              {(order.note || order.notes) && (
                <div className="rounded-xl border border-dark/10 bg-amber-50/50 p-3.5 text-xs text-dark/80">
                  <span className="font-bold text-dark">Note:</span>{' '}
                  {order.note || order.notes}
                </div>
              )}
            </div>
          )}

          {/* Printable Cash Memo */}
          <div
            className={`invoice-watermark relative isolate rounded-2xl border border-dark/15 bg-white p-4 text-dark shadow-xs sm:p-8 print:border-none print:p-0 ${
              activeTab === 'invoice' ? 'block' : 'hidden print:block'
            }`}
          >
            <InvoiceWatermark />
            <div className="border-b-2 border-dark/80 pb-4 text-center">
              <h2 className="font-heading text-xl font-bold tracking-tight text-dark sm:text-3xl">
                {COMPANY.name}
              </h2>
              <p className="mt-1 text-[11px] text-dark/70 sm:text-xs">
                {COMPANY.address} • Hotline: {COMPANY.hotline} • {COMPANY.email}
              </p>
              <div className="mt-2 inline-block rounded-md bg-dark px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white sm:text-xs">
                WHOLESALE CASH MEMO / COUNTER INVOICE
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2 print:grid-cols-2">
              <div>
                <h4 className="font-heading text-sm font-bold text-dark">
                  {shopName}
                </h4>
                <p className="text-dark/80">Rep: {repName}</p>
                <p className="text-dark/80">Address: {address}</p>
                <p className="text-dark/80">Phone: {toEnDigits(phone)}</p>
              </div>
              <div className="sm:text-right print:text-right">
                <p className="font-bold text-dark">
                  Invoice No: <span className="font-mono">{order.orderNumber || order.id}</span>
                </p>
                <p className="text-dark/80">Date: {formatDate(orderDate)}</p>
                <p className="text-dark/80">
                  Method: {paymentLabel(paymentMethod)}
                </p>
              </div>
            </div>

            <div className="mt-5 overflow-x-auto rounded-lg border border-dark/20">
              <table className="w-full min-w-[460px] text-left text-xs print:min-w-0">
                <thead className="border-b border-dark/20 bg-dark/5 font-bold text-dark">
                  <tr>
                    <th className="w-10 px-3 py-2.5 text-center">#</th>
                    <th className="px-3 py-2.5">Book Title</th>
                    <th className="px-3 py-2.5 text-center">Qty</th>
                    <th className="px-3 py-2.5 text-right">Cover Price</th>
                    <th className="px-3 py-2.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-dark/10">
                  {f.items.map((item, index) => {
                    const price = Number(
                      item.unitPrice ?? item.price ?? item.book?.price ?? 0,
                    )
                    const qty = Number(item.quantity ?? item.qty ?? 1)
                    return (
                      <tr key={item.id || index}>
                        <td className="px-3 py-2 text-center text-dark/60">
                          {index + 1}
                        </td>
                        <td className="px-3 py-2 font-semibold text-dark">
                          {item.book?.title || item.title || 'Book'}
                        </td>
                        <td className="px-3 py-2 text-center font-bold">{qty}</td>
                        <td className="px-3 py-2 text-right font-mono">
                          {formatCurrency(price)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold">
                          {formatCurrency(price * qty)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex justify-end text-xs">
              <div className="w-64 space-y-1.5 border-t border-dark/10 pt-2">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span className="font-mono">{formatCurrency(f.subtotal)}</span>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <span>Commission ({f.commission}%):</span>
                  <span className="font-mono">
                    -{formatCurrency(f.commissionAmount)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-dark/20 pt-1 font-heading text-sm font-bold">
                  <span>Net Payable:</span>
                  <span>{formatCurrency(f.total)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Paid:</span>
                  <span className="font-mono">{formatCurrency(f.paid)}</span>
                </div>
                <div className="flex justify-between font-bold text-amber-800">
                  <span>Due:</span>
                  <span className="font-mono">
                    {f.due > 0 ? formatCurrency(f.due) : 'Fully Paid'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Modal: Collect Due Payment via POST /counter-orders/:id/payments    */
/* ------------------------------------------------------------------ */
function RecordPaymentModal({
  isOpen,
  shop,
  dueOrders = [],
  onClose,
  onPaymentSuccess,
}) {
  const [orderId, setOrderId] = useState(dueOrders[0]?.id || '')
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState('CASH')
  const [transactionId, setTransactionId] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (!isOpen || !shop) return null

  const activeOrderId = orderId || dueOrders[0]?.id || ''
  const selectedOrder = dueOrders.find(
    (o) => String(o.id) === String(activeOrderId),
  )
  const orderDue = selectedOrder
    ? getOrderFigures(selectedOrder).due
    : Number(shop.stats?.dueAmount ?? shop.dueAmount ?? 0)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!activeOrderId) {
      toast.error('No due counter order found for this shop')
      return
    }
    const payNum = Number(amount)
    if (!payNum || payNum <= 0) {
      toast.error('Please enter a valid payment amount')
      return
    }

    setSubmitting(true)
    try {
      await counterSalesApi.addCounterOrderPayment(activeOrderId, {
        amount: payNum,
        method,
        transactionId,
      })
      toast.success(`${formatCurrency(payNum)} payment recorded.`)
      setAmount('')
      setTransactionId('')
      await onPaymentSuccess?.()
      onClose()
    } catch (err) {
      toast.error(err?.message || 'Failed to record payment')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <ModalShell maxW="max-w-md">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-5 sm:py-4">
        <div className="flex min-w-0 items-center gap-2">
          <FiDollarSign className="text-lg text-emerald-700" />
          <div className="min-w-0">
            <h3 className="font-heading text-base font-bold text-dark">
              Collect Due Payment
            </h3>
            <p className="truncate text-xs text-slate-500">{shop.name}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 p-1 text-slate-400 hover:text-dark"
          aria-label="Close"
        >
          <FiX size={18} />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-3.5">
            <span className="text-xs font-semibold text-slate-600">
              Due Balance:
            </span>
            <span className="font-heading text-base font-bold text-rose-600">
              {formatCurrency(orderDue)}
            </span>
          </div>

          {dueOrders.length > 0 && (
            <div>
              <label className="mb-1 block text-xs font-bold text-dark">
                Counter Order <span className="text-red-500">*</span>
              </label>
              <select
                value={activeOrderId}
                onChange={(e) => setOrderId(e.target.value)}
                className={inputCls}
              >
                {dueOrders.map((ord) => {
                  const f = getOrderFigures(ord)
                  return (
                    <option key={ord.id} value={ord.id}>
                      {ord.orderNumber || ord.id} — Due: {formatCurrency(f.due)}
                    </option>
                  )
                })}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-bold text-dark">
              Payment Amount (৳) <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              required
              min="1"
              step="0.01"
              placeholder={`e.g. ${orderDue}`}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={inputCls}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-dark">
              Payment Method
            </label>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className={inputCls}
            >
              <option value="CASH">Cash</option>
              <option value="BKASH">bKash</option>
              <option value="NAGAD">Nagad</option>
              <option value="ROCKET">Rocket</option>
              <option value="BANK">Bank Deposit</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-dark">
              Transaction ID / Slip No.
            </label>
            <input
              type="text"
              placeholder="Transaction ID (optional)"
              value={transactionId}
              onChange={(e) => setTransactionId(e.target.value)}
              className={inputCls}
            />
          </div>
        </div>

        <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-dark/10 bg-white p-4 sm:flex-row sm:justify-end sm:px-5">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg px-4 py-2.5 text-xs font-semibold text-dark/70 hover:bg-dark/5"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || dueOrders.length === 0}
            className="rounded-lg bg-primary px-5 py-2.5 text-xs font-bold text-dark shadow-2xs hover:bg-primary-hover disabled:opacity-50"
          >
            {submitting ? 'Saving...' : 'Confirm Payment'}
          </button>
        </div>
      </form>
    </ModalShell>
  )
}

/* ------------------------------------------------------------------ */
/* Shop Details View (GET /shops/:id)                                  */
/* ------------------------------------------------------------------ */
function ShopDetailsView({
  shop,
  loading,
  onBack,
  onEdit,
  onOpenOrderModal,
  onOpenPaymentModal,
}) {
  const [activeTab, setActiveTab] = useState('orders')
  const [searchOrder, setSearchOrder] = useState('')

  const shopOrders = useMemo(
    () => (Array.isArray(shop.orders) ? shop.orders : []),
    [shop.orders],
  )

  const stats = shop.stats || {
    totalOrders: shop.totalOrders ?? shopOrders.length,
    totalOrderValue: shop.totalOrderValue ?? 0,
    collectedAmount: 0,
    dueAmount: shop.dueAmount ?? 0,
  }

  const shopDue = Number(stats.dueAmount || 0)
  const dueOrders = useMemo(
    () => shopOrders.filter((o) => getOrderFigures(o).due > 0),
    [shopOrders],
  )

  const visibleOrders = useMemo(() => {
    if (!searchOrder.trim()) return shopOrders
    const q = searchOrder.trim().toLowerCase()
    return shopOrders.filter(
      (o) =>
        String(o.id || '').toLowerCase().includes(q) ||
        String(o.orderNumber || '').toLowerCase().includes(q) ||
        String(o.note || o.notes || '').toLowerCase().includes(q),
    )
  }, [shopOrders, searchOrder])

  const topBooks = useMemo(() => {
    const map = new Map()
    shopOrders.forEach((order) => {
      ;(order.items || []).forEach((item) => {
        const key = String(item.bookId || item.book?.id || item.title)
        const title = item.book?.title || item.title || 'Book Title'
        const author = item.book?.authorName || item.author || 'Author'
        const cover = item.book?.coverImageUrl || item.cover || FALLBACK_COVER
        const qty = Number(item.quantity ?? item.qty ?? 1)
        const price = Number(item.unitPrice ?? item.price ?? item.book?.price ?? 0)
        if (!map.has(key)) {
          map.set(key, { title, author, cover, totalQuantity: 0, totalSales: 0 })
        }
        const entry = map.get(key)
        entry.totalQuantity += qty
        entry.totalSales += Number(item.lineTotal ?? qty * price)
      })
    })
    return [...map.values()].sort((a, b) => b.totalQuantity - a.totalQuantity)
  }, [shopOrders])

  const tabCls = (key) =>
    `flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-xs font-bold transition sm:px-5 sm:text-sm ${
      activeTab === key
        ? 'border-primary text-dark'
        : 'border-transparent text-dark/60 hover:text-dark'
    }`

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-dark"
        >
          <FiArrowLeft className="text-base" /> Back to Wholesale
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(shop)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:border-slate-300"
            >
              <FiEdit2 size={14} /> Edit Shop
            </button>
          )}
          <Link
            to="/dashboard/counter-orders/new"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-dark hover:bg-primary-hover"
          >
            <FiPlus className="text-sm" /> New Counter Invoice
          </Link>
          {shopDue > 0 && dueOrders.length > 0 && (
            <button
              type="button"
              onClick={() => onOpenPaymentModal(shop, dueOrders)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:border-primary"
            >
              <FiDollarSign className="text-sm text-emerald-700" /> Collect Due
            </button>
          )}
        </div>
      </div>

      {/* Shop Profile Header */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
          <div className="flex min-w-0 items-start gap-3 sm:gap-4">
            <FiShoppingBag className="mt-1 shrink-0 text-2xl text-slate-700" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="break-words font-heading text-xl font-bold text-dark sm:text-2xl">
                  {shop.name}
                </h2>
                {shop.shopType && (
                  <span className="text-xs font-semibold text-slate-500">
                    {shop.shopType}
                  </span>
                )}
                <StatusBadge status={shop.status || 'ACTIVE'} />
                {loading && (
                  <span className="text-xs text-slate-400">Refreshing...</span>
                )}
              </div>

              <div className="mt-2 flex flex-col gap-y-2 text-xs text-dark/70 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-5">
                <span className="flex items-center gap-1.5">
                  <FiUserCheck className="shrink-0 text-sm text-primary" />
                  <strong>Owner:</strong> {shop.ownerName || '—'}
                </span>
                <span className="flex items-center gap-1.5">
                  <FiPhone className="shrink-0 text-sm text-primary" />
                  <a
                    href={`tel:${toEnDigits(shop.phone)}`}
                    className="font-mono hover:underline"
                  >
                    {toEnDigits(shop.phone)}
                  </a>
                  {(shop.whatsapp || shop.phone) && (
                    <a
                      href={`https://wa.me/88${toEnDigits(shop.whatsapp || shop.phone).replace(/\D/g, '')}`}
                      target="_blank"
                      rel="noreferrer"
                      className="ml-1 text-emerald-600 hover:text-emerald-700"
                      title="WhatsApp"
                    >
                      <FaWhatsapp size={14} />
                    </a>
                  )}
                </span>
                <span className="flex items-start gap-1.5 sm:items-center">
                  <FiMapPin className="mt-0.5 shrink-0 text-sm text-primary sm:mt-0" />
                  {[shop.address, shop.area, shop.district]
                    .filter(Boolean)
                    .join(', ') || '—'}
                </span>
              </div>
            </div>
          </div>

          <div className="w-full rounded-xl border border-slate-200 bg-white p-4 lg:w-auto lg:min-w-[200px] lg:text-right">
            <span className="block text-xs font-semibold text-slate-500">
              Due Balance
            </span>
            <span
              className={`mt-0.5 block font-heading text-xl font-bold ${
                shopDue > 0 ? 'text-rose-600' : 'text-emerald-700'
              }`}
            >
              {formatCurrency(shopDue)}
            </span>
            <span className="text-[11px] text-slate-400">
              {shopDue > 0 ? 'Pending due' : 'Settled'}
            </span>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-slate-200 pt-5 sm:mt-6 sm:grid-cols-4 sm:gap-4 sm:pt-6">
          <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
            <span className="text-xs font-semibold text-slate-500">
              Total Orders
            </span>
            <p className="mt-1 font-heading text-lg font-bold text-slate-900 sm:text-xl">
              {stats.totalOrders ?? shopOrders.length}
            </p>
          </div>

          <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
            <span className="text-xs font-semibold text-slate-500">
              Order Value
            </span>
            <p className="mt-1 break-words font-heading text-lg font-bold text-emerald-700 sm:text-xl">
              {formatCurrency(stats.totalOrderValue)}
            </p>
          </div>

          <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
            <span className="text-xs font-semibold text-slate-500">
              Collected
            </span>
            <p className="mt-1 break-words font-heading text-lg font-bold text-slate-900 sm:text-xl">
              {formatCurrency(stats.collectedAmount)}
            </p>
          </div>

          <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
            <span className="text-xs font-semibold text-slate-500">
              Due Amount
            </span>
            <p
              className={`mt-1 break-words font-heading text-lg font-bold sm:text-xl ${
                shopDue > 0 ? 'text-rose-600' : 'text-emerald-700'
              }`}
            >
              {formatCurrency(shopDue)}
            </p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto rounded-xl border-b border-dark/10 bg-white px-2 shadow-2xs sm:px-4">
        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          className={tabCls('orders')}
        >
          <FiShoppingBag /> Order History ({shopOrders.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('books')}
          className={tabCls('books')}
        >
          <FiBookOpen /> Top Ordered Books ({topBooks.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('ledger')}
          className={tabCls('ledger')}
        >
          <FiCreditCard /> Account Ledger &amp; Dues
        </button>
      </div>

      {/* Tab 1: Order History */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <h3 className="font-heading text-base font-bold text-dark sm:text-lg">
              Counter Invoices — {shop.name}
            </h3>
            <div className="relative w-full sm:max-w-xs">
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-dark/40" />
              <input
                type="text"
                placeholder="Search by invoice no. or note..."
                value={searchOrder}
                onChange={(e) => setSearchOrder(e.target.value)}
                className="w-full rounded-xl border border-dark/15 bg-white py-2.5 pl-9 pr-3 text-xs text-dark focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="border-b border-slate-200 bg-white text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  <tr className="whitespace-nowrap">
                    <th className="px-4 py-3">Invoice No. &amp; Date</th>
                    <th className="px-4 py-3">Book Details</th>
                    <th className="px-4 py-3 text-center">Commission</th>
                    <th className="px-4 py-3 text-right">Invoice Total</th>
                    <th className="px-4 py-3 text-right">Due</th>
                    <th className="px-4 py-3 text-center">Method</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-dark/5">
                  {visibleOrders.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-dark/50">
                        No invoices found.
                      </td>
                    </tr>
                  ) : (
                    visibleOrders.map((order) => {
                      const f = getOrderFigures(order)
                      return (
                        <tr
                          key={order.id}
                          onClick={() => onOpenOrderModal(order, shop)}
                          className="cursor-pointer transition hover:bg-cream/40"
                        >
                          <td className="px-4 py-3">
                            <span className="block font-mono font-bold text-dark">
                              {order.orderNumber || order.id}
                            </span>
                            <span className="text-[11px] text-dark/60">
                              {formatDate(order.createdAt || order.date)}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-semibold text-dark">
                            {f.copies} {f.copies === 1 ? 'copy' : 'copies'} (
                            {f.items.length}{' '}
                            {f.items.length === 1 ? 'title' : 'titles'})
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span className="inline-block rounded bg-emerald-50 px-2 py-0.5 font-bold text-emerald-800">
                              {f.commission}%
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-heading text-sm font-bold text-dark">
                            {formatCurrency(f.total)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {f.due > 0 ? (
                              <span className="inline-block rounded-full bg-amber-100 px-2.5 py-0.5 font-bold text-amber-800">
                                {formatCurrency(f.due)}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                                <FiCheckCircle size={12} /> Paid
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span className="rounded-md bg-dark/5 px-2 py-1 font-semibold text-dark/70">
                              {paymentLabel(order.paymentMethod)}
                            </span>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Top Ordered Books */}
      {activeTab === 'books' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
          {topBooks.length === 0 ? (
            <div className="col-span-full py-12 text-center text-dark/50">
              No book records found for this shop.
            </div>
          ) : (
            topBooks.map((book, idx) => (
              <div
                key={idx}
                className="flex items-center gap-3.5 rounded-2xl border border-dark/10 bg-white p-3.5 shadow-2xs"
              >
                <img
                  src={book.cover}
                  alt={book.title}
                  className="h-20 w-14 shrink-0 rounded-lg border border-dark/10 object-cover"
                  onError={(e) => {
                    e.currentTarget.src = FALLBACK_COVER
                  }}
                />
                <div className="min-w-0 flex-1">
                  <h4 className="truncate font-heading text-sm font-bold text-dark">
                    {book.title}
                  </h4>
                  <p className="truncate text-xs text-dark/60">{book.author}</p>
                  <div className="mt-2 flex items-center justify-between border-t border-dark/10 pt-2 text-xs">
                    <span className="text-dark/70">
                      Total: <strong className="text-dark">{book.totalQuantity} copies</strong>
                    </span>
                    <span className="font-heading font-bold text-emerald-700">
                      {formatCurrency(book.totalSales)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 3: Account Ledger */}
      {activeTab === 'ledger' && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="divide-y divide-dark/10">
            {shopOrders.length === 0 ? (
              <p className="py-6 text-center text-xs text-dark/50">
                No transactions found.
              </p>
            ) : (
              shopOrders.map((order) => {
                const f = getOrderFigures(order)
                return (
                  <div
                    key={order.id}
                    onClick={() => onOpenOrderModal(order, shop)}
                    className="flex cursor-pointer flex-col gap-3 py-3.5 hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-sm font-bold text-dark">
                        {order.orderNumber || order.id}
                      </span>
                      <span className="ml-2 text-xs text-dark/60">
                        ({formatDate(order.createdAt || order.date)})
                      </span>
                      <p className="mt-0.5 text-xs text-dark/70">
                        Method: {paymentLabel(order.paymentMethod)} •{' '}
                        {order.note || order.notes || 'Counter order'}
                      </p>
                    </div>
                    <div className="grid grid-cols-3 gap-3 text-xs sm:flex sm:items-center sm:gap-6 sm:text-right">
                      <div>
                        <span className="block text-dark/50">Total</span>
                        <span className="font-heading font-bold text-dark">
                          {formatCurrency(f.total)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-dark/50">Paid</span>
                        <span className="font-mono font-bold text-emerald-700">
                          {formatCurrency(f.paid)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-dark/50">Due</span>
                        <span
                          className={`font-mono font-bold ${
                            f.due > 0 ? 'text-amber-800' : 'text-dark/40'
                          }`}
                        >
                          {formatCurrency(f.due)}
                        </span>
                      </div>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Main Component: ShopManagement                                      */
/* ------------------------------------------------------------------ */
export default function ShopManagement({ embedded = false }) {
  const { currentUser } = useAuth()
  const isAdmin = currentUser?.role === ROLES.ADMIN
  const { shopName: routeShopName, id: routeShopId } = useParams()
  const navigate = useNavigate()

  const [shopsList, setShopsList] = useState([])
  const [meta, setMeta] = useState(null)
  const [summary, setSummary] = useState({
    registeredShops: 0,
    totalCounterSales: 0,
    collectedAmount: 0,
    totalDue: 0,
  })
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(20)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [selectedShopId, setSelectedShopId] = useState(null)
  const [shopDetail, setShopDetail] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)

  // Filters & Sorting
  const [search, setSearch] = useState('')
  const [dueFilter, setDueFilter] = useState('all')
  const [sortBy, setSortBy] = useState('value')

  // Modals
  const [activeInvoiceOrder, setActiveInvoiceOrder] = useState(null)
  const [invoiceLoading, setInvoiceLoading] = useState(false)
  const [isAddShopOpen, setIsAddShopOpen] = useState(false)
  const [editingShop, setEditingShop] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [paymentModalData, setPaymentModalData] = useState(null)

  const refreshShopsAndSummary = useCallback(
    async (targetPage = page, targetLimit = limit) => {
      setLoading(true)
      setError('')
      try {
        const [listRes, summaryRes] = await Promise.all([
          counterSalesApi.getShops({ page: targetPage, limit: targetLimit }),
          counterSalesApi.getShopsSummary(),
        ])
        setShopsList(Array.isArray(listRes?.data) ? listRes.data : [])
        setMeta(listRes?.meta || null)
        if (summaryRes?.data) setSummary(summaryRes.data)
      } catch (err) {
        setError(err?.message || 'Failed to load shops.')
      } finally {
        setLoading(false)
      }
    },
    [limit, page],
  )

  useEffect(() => {
    let active = true
    Promise.all([
      counterSalesApi.getShops({ page, limit }),
      counterSalesApi.getShopsSummary(),
    ])
      .then(([listRes, summaryRes]) => {
        if (!active) return
        setShopsList(Array.isArray(listRes?.data) ? listRes.data : [])
        setMeta(listRes?.meta || null)
        if (summaryRes?.data) setSummary(summaryRes.data)
        setError('')
      })
      .catch((err) => {
        if (!active) return
        setError(err?.message || 'Failed to load shops.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [limit, page])

  // Resolve active shop ID from local selection or route param
  const activeShop = useMemo(() => {
    if (selectedShopId) {
      const bySelectedId = shopsList.find(
        (s) => String(s.id) === String(selectedShopId),
      )
      if (bySelectedId) return bySelectedId
    }
    const rawParam = routeShopName ?? routeShopId
    if (!rawParam) return null
    const decoded = decodeURIComponent(rawParam).trim()
    const normalized = decoded.toLowerCase()
    return (
      shopsList.find(
        (s) =>
          String(s.id) === decoded ||
          String(s.name || '').trim().toLowerCase() === normalized ||
          String(s.name || '')
            .trim()
            .replace(/\s+/g, '-')
            .toLowerCase() === normalized,
      ) || null
    )
  }, [routeShopName, routeShopId, selectedShopId, shopsList])

  const targetShopId = activeShop?.id || selectedShopId || null

  const loadShopDetail = useCallback(async (id) => {
    if (!id) return
    setDetailLoading(true)
    try {
      const res = await counterSalesApi.getShopById(id)
      if (res?.data) setShopDetail(res.data)
    } catch {
      // Fallback to list shop item if detail fetch fails transiently
    } finally {
      setDetailLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!targetShopId) return
    let active = true
    counterSalesApi
      .getShopById(targetShopId)
      .then((res) => {
        if (active && res?.data) setShopDetail(res.data)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [targetShopId])

  const visibleShops = useMemo(() => {
    const q = search.trim().toLowerCase()
    return shopsList
      .filter((shop) => {
        const due = Number(shop.dueAmount || 0)
        if (dueFilter === 'due' && due <= 0) return false
        if (dueFilter === 'paid' && due > 0) return false
        if (
          dueFilter === 'dhaka' &&
          !String(shop.district || '').toLowerCase().includes('dhaka')
        )
          return false
        if (
          dueFilter === 'ctg' &&
          !['chattogram', 'chittagong'].some((d) =>
            String(shop.district || '').toLowerCase().includes(d),
          )
        )
          return false
        if (!q) return true
        return [
          shop.name,
          shop.ownerName,
          shop.phone,
          shop.district,
          shop.area,
          shop.shopType,
        ]
          .filter(Boolean)
          .some((val) => String(val).toLowerCase().includes(q))
      })
      .sort((a, b) => {
        if (sortBy === 'value')
          return Number(b.totalOrderValue || 0) - Number(a.totalOrderValue || 0)
        if (sortBy === 'due')
          return Number(b.dueAmount || 0) - Number(a.dueAmount || 0)
        if (sortBy === 'orders')
          return Number(b.totalOrders || 0) - Number(a.totalOrders || 0)
        return String(a.name || '').localeCompare(String(b.name || ''))
      })
  }, [shopsList, search, dueFilter, sortBy])

  const handleSelectShop = (shop) => {
    setSelectedShopId(shop.id)
    setShopDetail(shop)
    if (!embedded) {
      navigate(`/dashboard/all-users/shops/${toShopSlug(shop.name || shop.id)}`)
    }
  }

  const handleBackToList = () => {
    setSelectedShopId(null)
    setShopDetail(null)
    if (!embedded) {
      navigate('/dashboard/all-users/shops')
    }
  }

  const openOrderInvoice = async (order) => {
    setActiveInvoiceOrder(order)
    setInvoiceLoading(true)
    try {
      const res = await counterSalesApi.getCounterOrderById(order.id)
      if (res?.data) setActiveInvoiceOrder(res.data)
    } catch {
      // Keep summary order data if detail fetch fails
    } finally {
      setInvoiceLoading(false)
    }
  }

  const confirmDeleteShop = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await counterSalesApi.deleteShop(deleteTarget.id)
      toast.success('Wholesale account deleted.')
      if (String(selectedShopId) === String(deleteTarget.id)) {
        handleBackToList()
      }
      setDeleteTarget(null)
      refreshShopsAndSummary(page, limit)
    } catch (err) {
      toast.error(err?.message || 'Failed to delete shop.')
    } finally {
      setDeleting(false)
    }
  }

  // Detail View
  if (activeShop) {
    const displayedShop =
      shopDetail && String(shopDetail.id) === String(activeShop.id)
        ? shopDetail
        : activeShop

    return (
      <div className="space-y-5 sm:space-y-6">
        <ShopDetailsView
          shop={displayedShop}
          loading={detailLoading}
          onBack={handleBackToList}
          onEdit={isAdmin ? (s) => setEditingShop(s) : null}
          onOpenOrderModal={openOrderInvoice}
          onOpenPaymentModal={(shop, dueOrders) =>
            setPaymentModalData({ shop, dueOrders })
          }
        />

        {activeInvoiceOrder && (
          <CounterOrderInvoiceModal
            order={activeInvoiceOrder}
            shop={displayedShop}
            loading={invoiceLoading}
            onClose={() => setActiveInvoiceOrder(null)}
            onPaymentAdded={async (orderId) => {
              const res = await counterSalesApi.getCounterOrderById(orderId)
              if (res?.data) setActiveInvoiceOrder(res.data)
              await Promise.all([
                loadShopDetail(displayedShop.id),
                refreshShopsAndSummary(page, limit),
              ])
            }}
          />
        )}

        <RecordPaymentModal
          isOpen={Boolean(paymentModalData)}
          shop={paymentModalData?.shop}
          dueOrders={paymentModalData?.dueOrders || []}
          onClose={() => setPaymentModalData(null)}
          onPaymentSuccess={async () => {
            await Promise.all([
              loadShopDetail(displayedShop.id),
              refreshShopsAndSummary(page, limit),
            ])
          }}
        />

        <AddShopModal
          key={editingShop?.id || 'closed'}
          isOpen={Boolean(editingShop)}
          shop={editingShop}
          onClose={() => setEditingShop(null)}
          onCreated={() => {
            loadShopDetail(displayedShop.id)
            refreshShopsAndSummary(page, limit)
          }}
        />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {!embedded && <PageHeader title="Wholesale" />}

      {/* KPI Cards from GET /shops/summary */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className={`rounded-xl border p-4 ${getKpiTone(0).card}`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-semibold ${getKpiTone(0).label}`}>
              Wholesale
            </span>
            <FiShoppingBag className={`text-base ${getKpiTone(0).iconPlain}`} />
          </div>
          <p className={`mt-1.5 font-heading text-xl font-bold ${getKpiTone(0).value}`}>
            {summary.registeredShops ?? meta?.total ?? shopsList.length}
          </p>
        </div>

        <div className={`rounded-xl border p-4 ${getKpiTone(1).card}`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-semibold ${getKpiTone(1).label}`}>
              Total Sales
            </span>
            <FiTrendingUp className={`text-base ${getKpiTone(1).iconPlain}`} />
          </div>
          <p className={`mt-1.5 font-heading text-xl font-bold ${getKpiTone(1).value}`}>
            {formatCurrency(summary.totalCounterSales)}
          </p>
        </div>

        <div className={`rounded-xl border p-4 ${getKpiTone(2).card}`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-semibold ${getKpiTone(2).label}`}>
              Collected
            </span>
            <FiDollarSign className={`text-base ${getKpiTone(2).iconPlain}`} />
          </div>
          <p className={`mt-1.5 font-heading text-xl font-bold ${getKpiTone(2).value}`}>
            {formatCurrency(summary.collectedAmount)}
          </p>
        </div>

        <div className={`rounded-xl border p-4 ${getKpiTone(4).card}`}>
          <div className="flex items-center justify-between">
            <span className={`text-xs font-semibold ${getKpiTone(4).label}`}>
              Total Due
            </span>
            <FiAlertTriangle className={`text-base ${getKpiTone(4).iconPlain}`} />
          </div>
          <p className={`mt-1.5 font-heading text-xl font-bold ${getKpiTone(4).value}`}>
            {formatCurrency(summary.totalDue)}
          </p>
        </div>
      </div>

      {/* Filter, Search & Add Wholesale Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="relative flex-1">
            <FiSearch
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              size={14}
            />
            <input
              type="text"
              placeholder="Search wholesale..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-primary focus:outline-none sm:text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            <select
              value={dueFilter}
              onChange={(e) => setDueFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-primary focus:outline-none sm:w-auto"
            >
              <option value="all">
                All Wholesale ({meta?.total ?? shopsList.length})
              </option>
              <option value="due">Has Due Balance</option>
              <option value="paid">Paid (Zero Due)</option>
              <option value="dhaka">Dhaka Region</option>
              <option value="ctg">Chattogram Region</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-primary focus:outline-none sm:w-auto"
            >
              <option value="value">Highest Order Value</option>
              <option value="due">Highest Due</option>
              <option value="orders">Most Orders</option>
              <option value="name">Name (A-Z)</option>
            </select>

            <button
              type="button"
              onClick={() => refreshShopsAndSummary(page, limit)}
              disabled={loading}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <FiRefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>

            <button
              type="button"
              onClick={() => setIsAddShopOpen(true)}
              className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-dark hover:bg-primary-hover sm:col-auto"
            >
              <FiPlus className="text-sm" /> Add Wholesale
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => refreshShopsAndSummary(page, limit)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100/50"
          >
            <FiRefreshCw size={12} /> Retry
          </button>
        </div>
      )}

      {/* Mobile Cards */}
      <div className="space-y-3 lg:hidden">
        {loading ? (
          <div aria-hidden="true" className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {Array.from({ length: 4 }, (_, idx) => (
              <div key={idx} className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-5 w-40 bg-slate-200/80" />
                  <Skeleton className="h-4 w-16 bg-slate-200/80" />
                </div>
                <Skeleton className="h-3.5 w-52 bg-slate-200/80" />
                <Skeleton className="h-3.5 w-32 bg-slate-200/80" />
              </div>
            ))}
          </div>
        ) : visibleShops.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white py-10 text-center text-xs text-slate-500">
            No wholesale records found.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {visibleShops.map((shop) => {
              const due = Number(shop.dueAmount || 0)
              return (
                <div
                  key={shop.id}
                  onClick={() => handleSelectShop(shop)}
                  className="cursor-pointer rounded-xl border border-slate-200 bg-white p-4 transition hover:border-primary"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FiShoppingBag className="shrink-0 text-base text-slate-600" />
                      <div className="min-w-0">
                        <span className="block truncate text-sm font-bold text-slate-900">
                          {shop.name}
                        </span>
                        <span className="block truncate text-[11px] text-slate-500">
                          {[shop.ownerName, shop.area, shop.district]
                            .filter(Boolean)
                            .join(' • ')}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 text-xs font-bold ${
                        due > 0 ? 'text-rose-600' : 'text-emerald-700'
                      }`}
                    >
                      {due > 0 ? `${formatCurrency(due)} Due` : 'Paid'}
                    </span>
                  </div>

                  <div className="mt-2 flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span>{toEnDigits(shop.phone)}</span>
                    <div
                      className="flex items-center gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span>
                        {shop.totalOrders ?? 0} orders ·{' '}
                        {formatCurrency(shop.totalOrderValue)}
                      </span>
                      {isAdmin && (
                        <>
                          <button
                            type="button"
                            onClick={() => setEditingShop(shop)}
                            title="Edit Wholesale"
                            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-dark"
                          >
                            <FiEdit2 size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(shop)}
                            title="Delete Wholesale"
                            className="rounded p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <FiTrash2 size={13} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Desktop Table */}
      <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white lg:block">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-white text-xs font-semibold text-slate-500">
              <tr className="whitespace-nowrap">
                <th className="px-4 py-3">Wholesale Name</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3 text-center">Orders</th>
                <th className="px-4 py-3 text-right">Order Value</th>
                <th className="px-4 py-3 text-right">Due</th>
                <th className="px-4 py-3 text-center">Commission</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <TableSkeletonRows rows={6} columns={9} />
              ) : visibleShops.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-500">
                    No wholesale records found.
                  </td>
                </tr>
              ) : (
                visibleShops.map((shop) => {
                  const due = Number(shop.dueAmount || 0)
                  const waDigits = toEnDigits(shop.whatsapp || shop.phone).replace(
                    /\D/g,
                    '',
                  )
                  return (
                    <tr
                      key={shop.id}
                      onClick={() => handleSelectShop(shop)}
                      className="cursor-pointer transition hover:bg-slate-50/70"
                    >
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <FiShoppingBag className="shrink-0 text-base text-slate-600" />
                          <div>
                            <span className="block text-sm font-semibold text-slate-900">
                              {shop.name}
                            </span>
                            <span className="block text-[11px] text-slate-500">
                              {shop.ownerName || shop.shopType || 'Wholesale'}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs">
                            {toEnDigits(shop.phone)}
                          </span>
                          {waDigits && (
                            <a
                              href={`https://wa.me/88${waDigits}`}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="text-emerald-600 hover:text-emerald-700"
                              title="WhatsApp"
                              aria-label="WhatsApp"
                            >
                              <FaWhatsapp size={14} />
                            </a>
                          )}
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                        {[shop.area, shop.district].filter(Boolean).join(', ') ||
                          '—'}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-center font-semibold text-slate-700">
                        {shop.totalOrders ?? 0}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold text-emerald-700">
                        {formatCurrency(shop.totalOrderValue)}
                      </td>

                      <td
                        className={`whitespace-nowrap px-4 py-3.5 text-right font-semibold ${
                          due > 0 ? 'text-rose-600' : 'text-slate-500'
                        }`}
                      >
                        {due > 0 ? formatCurrency(due) : '0'}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-center font-medium text-slate-700">
                        {Number(shop.commissionRate ?? 0)}%
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-center">
                        <StatusBadge status={shop.status || 'ACTIVE'} />
                      </td>

                      <td
                        className="whitespace-nowrap px-4 py-3.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleSelectShop(shop)}
                            title="View Wholesale Profile"
                            aria-label="View Wholesale Profile"
                            className="p-1 text-slate-500 transition hover:text-dark"
                          >
                            <FiEye size={16} />
                          </button>
                          {isAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={() => setEditingShop(shop)}
                                title="Edit Wholesale"
                                aria-label="Edit Wholesale"
                                className="p-1 text-slate-500 transition hover:text-primary-hover"
                              >
                                <FiEdit2 size={15} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(shop)}
                                title="Delete Wholesale"
                                aria-label="Delete Wholesale"
                                className="p-1 text-slate-500 transition hover:text-rose-600"
                              >
                                <FiTrash2 size={15} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {meta && (
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
          <Pagination
            currentPage={meta.page ?? page}
            totalPages={meta.totalPages ?? 1}
            totalItems={meta.total ?? shopsList.length}
            pageSize={limit}
            pageSizeOptions={[10, 20, 50]}
            itemLabel="shops"
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setLimit(size)
              setPage(1)
            }}
          />
        </div>
      )}

      {/* Add / Edit Shop Modal */}
      <AddShopModal
        key={editingShop?.id || (isAddShopOpen ? 'new' : 'closed')}
        isOpen={isAddShopOpen || Boolean(editingShop)}
        shop={editingShop}
        onClose={() => {
          setIsAddShopOpen(false)
          setEditingShop(null)
        }}
        onCreated={() => {
          refreshShopsAndSummary(page, limit)
        }}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Wholesale?"
        message={`Are you sure you want to delete "${deleteTarget?.name}"?`}
        confirmLabel={deleting ? 'Deleting...' : 'Delete'}
        onConfirm={confirmDeleteShop}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />
    </div>
  )
}
