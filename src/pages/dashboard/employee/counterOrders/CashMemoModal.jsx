import { FiPrinter, FiX } from 'react-icons/fi'
import InvoiceWatermark from '../../../../components/common/InvoiceWatermark'
import { getOrderDay, getOrderItems, PUBLISHER } from './invoiceUtils'

export default function CashMemoModal({ order, onClose }) {
  if (!order) return null

  const items = getOrderItems(order)
  const subtotal = Number(
    order.subtotal ??
      items.reduce(
        (sum, item) =>
          sum + Number(item.unitPrice ?? item.price ?? 0) * Number(item.quantity ?? 1),
        0,
      ),
  )
  const commission = Number(order.commissionAmount ?? 0)
  const discount = Number(order.discountAmount ?? 0)
  const total = Number(
    order.totalAmount ??
      order.total ??
      order.netAmount ??
      Math.max(0, subtotal - commission - discount),
  )
  const paid = Number(order.paidAmount ?? order.amountPaid ?? 0)
  const due = Number(order.dueAmount ?? Math.max(0, total - paid))
  // Only known right after the sale; a reprint shows this order alone.
  const previousDue = Number(order.previousDue ?? 0)
  const received = Number(order.receivedAmount ?? paid)
  const totalDue = Number(order.totalDue ?? due)

  const shopName =
    order.shop?.name || order.shopName || order.customerName || '—'
  // const repName =
  //   order.repName || order.representative || order.shop?.ownerName || ''
  const phone = order.shop?.phone || order.phone || '—'
  const address =
    order.shop?.address || order.address || 'Showroom Counter'
  const formattedDate = getOrderDay(order) || '—'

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
        <div className="invoice-watermark relative isolate mx-auto max-w-[190mm] p-6 text-[12px] text-gray-900 print:p-0">
          <InvoiceWatermark />
          <div className="text-center">
            {PUBLISHER.logo && (
              <img
                src={PUBLISHER.logo}
                alt=""
                className="mx-auto mb-2 h-14 object-contain"
              />
            )}
            <h1 className="font-heading text-[30px] font-black leading-none tracking-tight text-gray-900">
              {PUBLISHER.name}
            </h1>
            <p className="mt-2 text-[11px] text-gray-700">
              {PUBLISHER.address}
            </p>
            <p className="mt-0.5 text-[11px] text-gray-700">
              Mobile: {PUBLISHER.phone} / {PUBLISHER.phoneSecondary}
            </p>
          </div>

          <div className="mt-2">
            <div className="border-b border-black py-2 text-center text-[15px] font-bold">
              Invoice
            </div>

            <div className="grid grid-cols-[1fr_auto] gap-6 py-3">
              <div className="leading-5">
                <p className="font-bold">
                  {order.orderNo || order.orderNumber || order.id}
                </p>
                <p className="font-bold">{shopName}</p>
                <p className="font-bold">Phone: {phone}</p>
                <p className="font-bold">{address}</p>
              </div>
              <div className="text-right font-bold leading-5">
                {formattedDate}
                <p className="mt-2">Merchant ID: {PUBLISHER.merchantId}</p>
              </div>
            </div>

            <table className="w-full border-collapse text-[12px]">
              <thead>
                <tr className="border-b border-black font-bold">
                  <th className="px-1 py-2 text-left">Sl</th>
                  <th className="px-1 py-2 text-left">Product</th>
                  <th className="px-1 py-2 text-right">Qty</th>
                  <th className="px-1 py-2 text-right">Unit Price</th>
                  <th className="px-1 py-2 text-right">Dis. Price</th>
                  <th className="px-1 py-2 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, index) => {
                  const title = item.title;
                  const price = Number(
                    item.unitPrice ?? item.price ?? item.book?.price ?? 0,
                  );
                  const qty = Number(item.quantity ?? item.qty ?? 1);
                  const lineTotal = Number(
                    item.lineTotal ?? item.total ?? price * qty,
                  );
                  const netPrice = Number(
                    item.netPrice ?? item.disPrice ?? item.salePrice ?? price,
                  );
                  return (
                    <tr key={item.id || index} className="border-b border-dotted border-gray-500">
                      <td className="px-1 py-2">{index + 1}</td>
                      <td className="px-1 py-2">{title}</td>
                      <td className="px-1 py-2 text-right">{qty}</td>
                      <td className="px-1 py-2 text-right">{price}</td>
                      <td className="px-1 py-2 text-right">{netPrice}</td>
                      <td className="px-1 py-2 text-right font-bold">{lineTotal}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <div className="ml-auto w-64 pt-2 text-[12px]">
              <div className="flex justify-between py-1">
                <span>Subtotal:</span>
                <span>৳{subtotal}</span>
              </div>
              {commission > 0 && (
                <div className="flex justify-between py-1">
                  <span>Commission:</span>
                  <span>- ৳{commission}</span>
                </div>
              )}
              {discount > 0 && (
                <div className="flex justify-between py-1">
                  <span>Extra Discount:</span>
                  <span>- ৳{discount}</span>
                </div>
              )}
              <div className="flex justify-between border-b border-dashed border-gray-500 py-2 text-[14px] font-bold">
                <span>Total:</span>
                <span>৳{total}</span>
              </div>
            </div>

            <div className="mt-2 grid grid-cols-3 border-b border-dotted border-gray-500 pb-2 text-center">
              <div>
                <span>Previous Due:</span>
                <b className="block">৳{previousDue}</b>
              </div>
              <div>
                <span>Total Bill:</span>
                <b className="block">৳{Math.round((previousDue + total) * 100) / 100}</b>
              </div>
              <div>
                <span>Paid ({order.paymentMethod || 'CASH'}):</span>
                <b className="block">৳{received}</b>
              </div>
            </div>
            <div className="ml-auto w-64 border-b border-dashed border-gray-500 py-2 text-[14px] font-bold">
              <div className="flex justify-between">
                <span>Total Due:</span>
                <span>৳{totalDue}</span>
              </div>
            </div>

            <p className="mt-3 text-center text-[11px]">
              পণ্য হাতে পেয়ে যাচাই করে নিন। বিক্রি করা পণ্য ফেরত নেওয়া হবে না।
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
