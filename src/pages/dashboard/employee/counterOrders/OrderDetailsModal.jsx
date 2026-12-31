import { useState } from 'react'
import { FiPrinter, FiShoppingBag, FiX } from 'react-icons/fi'
import toast from 'react-hot-toast'
import { counterSalesApi } from '../../../../features/dashboard/counterSales/counterSalesApi'
import { formatCurrency } from '../../../../utils/format'
import { getOrderDay, getOrderItems } from './invoiceUtils'

const inputCls =
  'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs text-gray-800 focus:border-primary focus:outline-none'

export default function OrderDetailsModal({
  order,
  loading = false,
  onClose,
  onPrint,
  onPaymentAdded,
}) {
  const [payAmount, setPayAmount] = useState('')
  const [payMethod, setPayMethod] = useState('CASH')
  const [txnId, setTxnId] = useState('')
  const [paying, setPaying] = useState(false)

  if (!order) return null

  const items = getOrderItems(order)
  const totalCopies = items.reduce(
    (s, i) => s + Number(i.quantity ?? i.qty ?? 1),
    0,
  )
  const subtotal = Number(
    order.subtotal ??
      order.grossAmount ??
      items.reduce(
        (s, i) =>
          s +
          Number(i.unitPrice ?? i.price ?? i.book?.price ?? 0) *
            Number(i.quantity ?? i.qty ?? 1),
        0,
      ),
  )
  const commission = Number(order.commissionRate ?? order.commission ?? 0)
  const commissionDeduction = Number(
    order.commissionAmount ?? Math.round((subtotal * commission) / 100),
  )
  const discount = Number(order.discountAmount ?? 0)
  const total = Number(
    order.totalAmount ??
      order.total ??
      order.netAmount ??
      Math.max(0, subtotal - commissionDeduction - discount),
  )
  const paid = Number(order.paidAmount ?? order.amountPaid ?? 0)
  const due = Number(order.dueAmount ?? Math.max(0, total - paid))

  const shopName =
    order.shop?.name || order.shopName || order.customerName || '—'
  const phone = order.shop?.phone || order.phone || '—'
  const address =
    order.shop?.address || order.address || 'Showroom Counter'
  // const repName =
  //   order.repName || order.representative || order.shop?.ownerName || ''
  const formattedDate = getOrderDay(order) || '—'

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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
              <FiShoppingBag size={18} />
            </div>
            <div>
              <h3 className="font-heading text-lg font-bold text-gray-900">
                {shopName}
              </h3>
              <p className="font-mono text-xs text-gray-500">
                Memo: {order.orderNo || order.orderNumber || order.id}
                {loading ? ' • Loading...' : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
            aria-label="Close"
          >
            <FiX size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-5 p-6">
          <div className="grid grid-cols-2 gap-3 rounded-xl bg-gray-50 p-3.5 text-xs">
            <div>
              <span className="block text-gray-500">Phone Number:</span>
              <span className="font-semibold text-gray-900">{phone}</span>
            </div>
            <div>
              <span className="block text-gray-500">Date:</span>
              <span className="font-semibold text-gray-900">{formattedDate}</span>
            </div>
            {/* Receiver / representative name is not needed for counter sales.
            {repName && (
              <div>
                <span className="block text-gray-500">Representative:</span>
                <span className="font-semibold text-gray-900">{repName}</span>
              </div>
            )}
            */}
            <div>
              <span className="block text-gray-500">Address:</span>
              <span className="block truncate font-semibold text-gray-900">
                {address}
              </span>
            </div>
          </div>

          {/* Items Table */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                Purchased Books ({items.length} books, {totalCopies} copies)
              </h4>
            </div>

            <div className="overflow-hidden rounded-xl border border-gray-100">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50 font-semibold text-gray-600">
                    <th className="px-3 py-2.5">Book Name</th>
                    <th className="px-3 py-2.5 text-center">Quantity</th>
                    <th className="px-3 py-2.5 text-right">Unit Price</th>
                    <th className="px-3 py-2.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {items.map((item, index) => {
                    const title = item.title
                    const price = Number(
                      item.unitPrice ?? item.price ?? item.book?.price ?? 0,
                    )
                    const qty = Number(item.quantity ?? item.qty ?? 1)
                    const lineTotal = Number(
                      item.lineTotal ?? item.total ?? price * qty,
                    )
                    return (
                      <tr key={item.id || index} className="hover:bg-gray-50/50">
                        <td className="px-3 py-2.5 font-medium text-gray-900">
                          {title}
                        </td>
                        <td className="px-3 py-2.5 text-center font-bold text-gray-800">
                          {qty} copies
                        </td>
                        <td className="px-3 py-2.5 text-right text-gray-500">
                          ৳{price}
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold text-gray-900">
                          ৳{lineTotal}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Summary */}
          <div className="space-y-2 rounded-xl border border-gray-100 p-4 text-xs">
            <div className="flex justify-between text-gray-600">
              <span>Subtotal (Gross):</span>
              <span className="font-semibold text-gray-900">
                {formatCurrency(subtotal)}
              </span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>Commission Discount ({commission}%):</span>
              <span className="font-semibold text-rose-600">
                - {formatCurrency(commissionDeduction)}
              </span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-gray-600">
                <span>Extra Discount:</span>
                <span className="font-semibold text-rose-600">
                  - {formatCurrency(discount)}
                </span>
              </div>
            )}
            <div className="flex justify-between border-t border-gray-100 pt-2 text-sm font-bold text-gray-900">
              <span>Net Payable:</span>
              <span className="text-base text-amber-600">
                {formatCurrency(total)}
              </span>
            </div>
            <div className="flex justify-between pt-1 text-gray-600">
              <span>
                Paid Amount ({order.paymentMethod || 'CASH'}):
              </span>
              <span className="font-semibold text-emerald-700">
                {formatCurrency(paid)}
              </span>
            </div>
            {due > 0 && (
              <div className="flex justify-between font-bold text-rose-600">
                <span>Remaining Due:</span>
                <span>{formatCurrency(due)}</span>
              </div>
            )}
          </div>

          {/* Payment History */}
          {Array.isArray(order.payments) && order.payments.length > 0 && (
            <div className="rounded-xl border border-gray-100 p-3.5 text-xs">
              <h4 className="mb-2 font-bold uppercase tracking-wider text-gray-500">
                Payments
              </h4>
              <div className="divide-y divide-gray-100">
                {order.payments.map((p, idx) => (
                  <div
                    key={p.id || idx}
                    className="flex items-center justify-between py-1.5"
                  >
                    <span className="text-gray-600">
                      {p.method}
                      {p.transactionId ? ` (${p.transactionId})` : ''}
                    </span>
                    <span className="font-semibold text-emerald-700">
                      {formatCurrency(p.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Add Payment Form for Due Orders */}
          {due > 0 && (
            <form
              onSubmit={handleAddPayment}
              className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5"
            >
              <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-amber-900">
                Record Payment
              </h4>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <input
                  type="number"
                  min="0.01"
                  max={due}
                  step="0.01"
                  placeholder={`Amount (max ${due})`}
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
                  <option value="BANK">Bank</option>
                </select>
                <input
                  type="text"
                  placeholder="Transaction ID"
                  value={txnId}
                  onChange={(e) => setTxnId(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div className="mt-2.5 flex justify-end">
                <button
                  type="submit"
                  disabled={paying}
                  className="rounded-lg bg-primary px-3.5 py-1.5 text-xs font-bold text-dark transition hover:bg-primary-hover disabled:opacity-50"
                >
                  {paying ? 'Saving...' : 'Add Payment'}
                </button>
              </div>
            </form>
          )}

          {(order.note || order.notes) && (
            <p className="text-xs italic text-gray-500">
              <strong>Note:</strong> {order.note || order.notes}
            </p>
          )}

          {/* Actions */}
          <div className="flex items-center justify-between border-t border-gray-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-gray-200 px-4 py-2 text-xs font-semibold text-gray-700 transition hover:bg-gray-50"
            >
              Close
            </button>
            <button
              type="button"
              onClick={onPrint}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-dark shadow-xs transition hover:bg-primary-hover"
            >
              <FiPrinter size={14} />
              <span>Print Cash Memo</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
