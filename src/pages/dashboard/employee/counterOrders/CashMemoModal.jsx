import { createPortal } from 'react-dom';
import { FiPrinter, FiX } from 'react-icons/fi';
import InvoiceWatermark from '../../../../components/common/InvoiceWatermark';
import { getOrderDay, getOrderItems, PUBLISHER } from './invoiceUtils';

const money = value => {
  const text = Math.abs(value).toFixed(2);
  return value < 0 ? `(${text})` : text;
};

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];
const TENS = [
  '',
  '',
  'Twenty',
  'Thirty',
  'Forty',
  'Fifty',
  'Sixty',
  'Seventy',
  'Eighty',
  'Ninety',
];

// Crore / Lakh / Thousand grouping
const toWords = n => {
  if (n < 20) return ONES[n];
  if (n < 100)
    return [TENS[Math.floor(n / 10)], ONES[n % 10]].filter(Boolean).join(' ');
  const [size, name] = [
    [10000000, 'Crore'],
    [100000, 'Lakh'],
    [1000, 'Thousand'],
    [100, 'Hundred'],
  ].find(([s]) => n >= s);
  return [toWords(Math.floor(n / size)), name, toWords(n % size)]
    .filter(Boolean)
    .join(' ');
};

const amountInWords = value => {
  const [taka, paisa] = Math.abs(value).toFixed(2).split('.').map(Number);
  const paisaText = paisa ? ` and ${toWords(paisa)} Paisa` : '';
  return `${toWords(taka) || 'Zero'} Taka${paisaText} Only`;
};

// Prints only the memo from a separate hidden frame, so the app's layout can't blank it
const printMemo = () => {
  const sheet = document.querySelector(
    '#counter-sales-invoice-root .memo-sheet',
  );
  if (!sheet) return;

  const clone = sheet.cloneNode(true);
  clone.style.setProperty('display', 'flex', 'important');
  const styles = [...document.querySelectorAll('style, link[rel="stylesheet"]')]
    .map(node => node.outerHTML)
    .join('');

  const frame = document.createElement('iframe');
  frame.style.cssText =
    'position:fixed;left:-9999px;top:0;width:148mm;height:210mm;border:0';
  document.body.appendChild(frame);

  const win = frame.contentWindow;
  if (!win) {
    frame.remove();
    throw new Error('Unable to access the invoice print frame');
  }

  frame.onload = () => {
    win.onafterprint = () => frame.remove();
    win.focus();
    win.print();
  };

  win.document.open();
  win.document
    .write(`<!doctype html><html><head><base href="${window.location.origin}/">${styles}
    <style>
      html, body { margin: 0 !important; padding: 0 !important; height: auto !important; background: #fff !important; }
      @page { size: A5 portrait; margin: 8mm; }
      @media print {
        body, body * { visibility: visible !important; }
        html body > #counter-sales-invoice-root { display: block !important; position: static !important; opacity: 1 !important; }
        #counter-sales-invoice-root .memo-sheet { width: 100% !important; min-height: 188mm !important; padding: 0 !important; }
      }
    </style></head>
    <body><div id="counter-sales-invoice-root">${clone.outerHTML}</div></body></html>`);
  win.document.close();
};

export default function CashMemoModal({ order, onClose }) {
  if (!order) return null;

  const items = getOrderItems(order);
  const subtotal = Number(
    order.subtotal ??
      items.reduce(
        (sum, item) =>
          sum +
          Number(item.unitPrice ?? item.price ?? 0) *
            Number(item.quantity ?? 1),
        0,
      ),
  );
  const commission = Number(order.commissionAmount ?? 0);
  const discount = Number(order.discountAmount ?? 0);
  const total = Number(
    order.totalAmount ??
      order.total ??
      order.netAmount ??
      Math.max(0, subtotal - commission - discount),
  );
  const paid = Number(order.paidAmount ?? order.amountPaid ?? 0);
  const due = Number(order.dueAmount ?? Math.max(0, total - paid));
  const previousDue = Number(order.previousDue ?? 0);
  const received = Number(order.receivedAmount ?? paid);
  const totalDue = Number(order.totalDue ?? due);
  const totalBill = Math.round((previousDue + total) * 100) / 100;
  const totalQty = items.reduce(
    (sum, item) => sum + Number(item.quantity ?? item.qty ?? 1),
    0,
  );

  const shopName =
    order.shop?.name || order.shopName || order.customerName || '—';
  const phone = order.shop?.phone || order.phone || '—';
  const address = order.shop?.address || order.address || 'Showroom Counter';
  const formattedDate = getOrderDay(order) || '—';
  const orderNumber = order.orderNo || order.orderNumber || order.id || '—';

  const summary = [
    ['Commission', commission ? money(commission) : ''],
    ...(discount > 0 ? [['Extra Discount', money(discount)]] : []),
    ['Total', money(total), true],
    ['Previous Due', money(previousDue)],
    ['Total Bill', money(totalBill)],
    [`Paid (${order.paymentMethod || 'CASH'})`, money(received)],
    ['Total Due', money(totalDue), true],
  ];

  const cell = 'border-x border-black px-1.5 py-1 align-top';
  const head = 'border border-black px-1.5 py-1.5 font-bold';

  // Rendered directly in <body> so the page behind it takes no space when printing
  return createPortal(
    <>
      <style>{`
        @page { size: A5 portrait; margin: 8mm; }
        #counter-sales-invoice-root .memo-sheet {
          width: 148mm;
          min-height: 210mm;
          padding: 8mm;
        }
        @media print {
          body > *:not(#counter-sales-invoice-root) { display: none !important; }
          html, body {
            height: auto !important;
            min-height: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          #counter-sales-invoice-root,
          #counter-sales-invoice-root * { visibility: visible !important; }
          #counter-sales-invoice-root {
            position: static !important;
            display: block !important;
            padding: 0 !important;
            background: #fff !important;
          }
          #counter-sales-invoice-root .memo-card {
            max-width: none !important;
            max-height: none !important;
            overflow: visible !important;
            border: 0 !important;
            border-radius: 0 !important;
            box-shadow: none !important;
          }
          #counter-sales-invoice-root .memo-toolbar { display: none !important; }
          #counter-sales-invoice-root .memo-sheet {
            width: 100% !important;
            min-height: 188mm !important;
            padding: 0 !important;
          }
          #counter-sales-invoice-root tr,
          #counter-sales-invoice-root .memo-bottom { break-inside: avoid; }
        }
      `}</style>

      <div
        id="counter-sales-invoice-root"
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      >
        <div className="memo-card max-h-[92vh] max-w-full overflow-auto rounded-lg border border-gray-200 bg-white shadow-2xl">
          <div className="memo-toolbar sticky top-0 z-10 flex items-center justify-between border-b border-gray-200 bg-white px-5 py-3">
            <span className="text-sm font-semibold text-gray-800">
              Invoice Preview
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={printMemo}
                className="inline-flex items-center gap-2 rounded-md bg-gray-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-gray-700"
              >
                <FiPrinter size={15} />
                <span>Print</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-md p-2 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900"
                aria-label="Close"
              >
                <FiX size={18} />
              </button>
            </div>
          </div>

          <div className="memo-sheet invoice-watermark relative isolate mx-auto flex flex-col text-[12px] leading-snug text-black">
            <InvoiceWatermark />

            <header className="grid grid-cols-[22mm_1fr_56mm] items-start gap-2">
              <div>
                {PUBLISHER.logo && (
                  <img
                    src={PUBLISHER.logo}
                    alt=""
                    className="max-h-16 max-w-full object-contain"
                  />
                )}
              </div>
              <div className="text-center">
                <h1
                  className="leading-tight"
                  style={{ fontSize: '18px', fontWeight: 800 }}
                >
                  {PUBLISHER.name}
                </h1>
                <p className="mt-0.5">{PUBLISHER.address}</p>
                <p className="flex flex-wrap justify-center gap-x-4">
                  <span>{PUBLISHER.phone}</span>
                  <span>{PUBLISHER.phoneSecondary}</span>
                </p>
              </div>
              <div className="grid grid-cols-2 gap-1 pt-2 text-center text-[10px]">
                <div className="min-w-0">
                  <div>Invoice No</div>
                  <div className="mt-0.5 break-all text-[11px] font-bold">
                    {orderNumber}
                  </div>
                </div>
                <div className="min-w-0">
                  <div>Invoice Date</div>
                  <div className="mt-0.5 font-semibold">{formattedDate}</div>
                </div>
              </div>
            </header>

            <section className="mt-5 flex items-end justify-between gap-4">
              <div className="min-w-0 flex-1 space-y-0.5">
                {[
                  ['Customer', shopName],
                  ['Address', address],
                  ['Phone', phone],
                ].map(([label, value]) => (
                  <p key={label} style={{ display: 'flex', gap: '6px' }}>
                    <span style={{ width: '64px', flexShrink: 0 }}>
                      {label}
                    </span>
                    <span>:</span>
                    <span className="min-w-0 break-words font-semibold">
                      {value}
                    </span>
                  </p>
                ))}
              </div>
            </section>

            <table className="mt-2 w-full flex-1 table-fixed border-collapse border border-black">
              <colgroup>
                <col className="w-[8%]" />
                <col className="w-[40%]" />
                <col className="w-[9%]" />
                <col className="w-[13%]" />
                <col className="w-[13%]" />
                <col className="w-[17%]" />
              </colgroup>
              <thead>
                <tr>
                  <th className={`${head} text-center`}>#</th>
                  <th className={`${head} text-center`}>Product</th>
                  <th className={`${head} text-center`}>Qty</th>
                  <th className={`${head} text-center`}>Unit Price</th>
                  <th className={`${head} text-center`}>Net Price</th>
                  <th className={`${head} text-center`}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, index) => {
                  const price = Number(
                    item.unitPrice ?? item.price ?? item.book?.price ?? 0,
                  );
                  const quantity = Number(item.quantity ?? item.qty ?? 1);
                  const lineTotal = Number(
                    item.lineTotal ?? item.total ?? price * quantity,
                  );
                  const netPrice = Number(
                    item.netPrice ?? item.disPrice ?? item.salePrice ?? price,
                  );

                  return (
                    <tr key={item.id || index}>
                      <td className={`${cell} text-center`}>{index + 1}</td>
                      <td className={`${cell} break-words`}>{item.title}</td>
                      <td className={`${cell} text-center`}>{quantity}</td>
                      <td className={`${cell} text-center`}>{price}</td>
                      <td className={`${cell} text-center`}>{netPrice}</td>
                      <td className={`${cell} text-right`}>
                        {money(lineTotal)}
                      </td>
                    </tr>
                  );
                })}
                {/* Empty space that stretches the column lines down the page */}
                <tr aria-hidden="true" style={{ height: '100%' }}>
                  {Array.from({ length: 6 }, (_, i) => (
                    <td key={i} className={cell} />
                  ))}
                </tr>
                <tr className="font-bold">
                  <td className={`${head} text-right`} colSpan={2}>
                    Subtotal
                  </td>
                  <td className={`${head} text-center`}>{totalQty}</td>
                  <td className={`${head} text-right`} colSpan={3}>
                    {money(subtotal)}
                  </td>
                </tr>
              </tbody>
            </table>

            <div className="memo-bottom">
              <div className="flex items-start justify-between gap-3">
                <p className="flex-1 self-center">
                  In words: {amountInWords(total)}
                </p>
                <div className="w-[43%] border-x border-black">
                  {summary.map(([label, value, strong]) => (
                    <div
                      key={label}
                      className={`flex justify-between gap-2 border-b border-black px-1.5 py-0.5 ${strong ? 'font-bold' : ''}`}
                    >
                      <span>{label}</span>
                      <span>{value}</span>
                    </div>
                  ))}
                </div>
              </div>

              <footer className="mt-12 flex justify-between text-center">
                <div className="w-[34mm] border-t border-black pt-1">
                  Customer Signature
                </div>
                <div className="w-[34mm] border-t border-black pt-1">
                  Authorized Signature
                </div>
              </footer>
            </div>
          </div>
        </div>
      </div>
    </>,
    document.body,
  );
}
