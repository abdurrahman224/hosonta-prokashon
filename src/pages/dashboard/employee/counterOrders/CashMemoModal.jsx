import { FiPrinter, FiX } from 'react-icons/fi'
import { PUBLISHER } from './invoiceUtils'

export default function CashMemoModal({ order, onClose }) {
  if (!order) return null

  const items = Array.isArray(order.items) ? order.items : []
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
  const total = Number(
    order.totalAmount ??
      order.total ??
      order.netAmount ??
      Math.max(0, subtotal - commissionDeduction),
  )
  const paid = Number(order.paidAmount ?? order.amountPaid ?? 0)
  const due = Number(order.dueAmount ?? Math.max(0, total - paid))

  const shopName =
    order.shop?.name || order.shopName || order.customerName || '—'
  // const repName =
  //   order.repName || order.representative || order.shop?.ownerName || ''
  const phone = order.shop?.phone || order.phone || '—'
  const address =
    order.shop?.address || order.address || 'Showroom Counter'
  const rawDate = order.createdAt || order.date
  const formattedDate = rawDate ? String(rawDate).slice(0, 10) : '—'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs print:static print:bg-white print:p-0">
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-xl print:max-h-none print:w-full print:rounded-none print:shadow-none">
        {/* Print Controls */}
        <div className="flex items-center justify-between border-b border-gray-100 p-4 print:hidden">
          <span className="text-[4px] font-bold text-gray-800">
            Cash Memo Preview
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-1.5 text-[4px] font-bold text-dark shadow-2xs transition hover:bg-primary-hover"
            >
              <FiPrinter size={14} />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100"
              aria-label="Close"
            >
              <FiX size={18} />
            </button>
          </div>
        </div>

        {/* Printable Receipt */}
        <div className="invoice-text-4 p-6 text-[4px] text-gray-800 md:p-8 print:p-4">
          <div className="border-b border-gray-300 pb-3 text-center">
            <h1 className="font-heading text-[4px] font-bold tracking-tight text-gray-900">
              {PUBLISHER.name}
            </h1>
            <p className="text-[4px] text-gray-500">
              {PUBLISHER.address} • Phone: {PUBLISHER.phone}
            </p>
            <span className="mt-1.5 inline-block rounded bg-gray-100 px-3 py-0.5 text-[4px] font-bold uppercase tracking-wider text-gray-700">
              Counter Cash Memo / Invoice
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 text-[4px]">
            <div>
              <p>
                <strong>Shop:</strong> {shopName}
              </p>
              {/* Receiver / representative name is not needed for counter sales.
              {repName && (
                <p>
                  <strong>Representative:</strong> {repName}
                </p>
              )}
              */}
              <p>
                <strong>Phone:</strong> {phone}
              </p>
              <p>
                <strong>Address:</strong> {address}
              </p>
            </div>
            <div className="text-right">
              <p>
                <strong>Memo No:</strong>{' '}
                {order.orderNo || order.orderNumber || order.id}
              </p>
              <p>
                <strong>Date:</strong> {formattedDate}
              </p>
              <p>
                <strong>Payment:</strong> {order.paymentMethod || 'CASH'}
              </p>
              {/* {order.servedBy && (
                <p>
                  <strong>Served By:</strong> {order.servedBy}
                </p>
              )} */}
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full border border-gray-200 text-left text-[4px]">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50 font-bold">
                  <th className="w-8 px-2 py-2 text-center">#</th>
                  <th className="px-2 py-2">Book Name</th>
                  <th className="px-2 py-2 text-center">Quantity</th>
                  <th className="px-2 py-2 text-right">Price (৳)</th>
                  <th className="px-2 py-2 text-right">Total (৳)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {items.map((item, index) => {
                  const title = item.book?.title || item.title || 'Book';
                  const price = Number(
                    item.unitPrice ?? item.price ?? item.book?.price ?? 0,
                  );
                  const qty = Number(item.quantity ?? item.qty ?? 1);
                  const lineTotal = Number(
                    item.lineTotal ?? item.total ?? price * qty,
                  );
                  return (
                    <tr key={item.id || index}>
                      <td className="px-2 py-2 text-center text-gray-400">
                        {index + 1}
                      </td>
                      <td className="px-2 py-2 font-medium">{title}</td>
                      <td className="px-2 py-2 text-center font-bold">{qty}</td>
                      <td className="px-2 py-2 text-right">{price}</td>
                      <td className="px-2 py-2 text-right font-semibold">
                        {lineTotal}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-3 flex justify-end text-[4px]">
            <div className="w-56 space-y-1">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal:</span>
                <span>৳{subtotal}</span>
              </div>
              <div className="flex justify-between text-rose-600">
                <span>Commission Discount ({commission}%):</span>
                <span>- ৳{commissionDeduction}</span>
              </div>
              <div className="flex justify-between border-t border-gray-300 pt-1 text-[4px] font-bold text-gray-900">
                <span>Grand Total:</span>
                <span>৳{total}</span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>Paid:</span>
                <span>৳{paid}</span>
              </div>
              {due > 0 && (
                <div className="flex justify-between font-bold text-rose-600">
                  <span>Due:</span>
                  <span>৳{due}</span>
                </div>
              )}
            </div>
          </div>

          <div className="mt-10 grid grid-cols-2 gap-4 text-center text-[4px] text-gray-400">
            <div className="border-t border-dashed border-gray-300 pt-1">
              Customer Signature
            </div>
            <div className="border-t border-dashed border-gray-300 pt-1">
              Authorized Signature
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
