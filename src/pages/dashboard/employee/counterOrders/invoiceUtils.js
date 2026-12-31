import {
  INVOICE_WATERMARK_CSS,
  INVOICE_WATERMARK_HTML,
} from '../../../../utils/invoiceWatermark'

export const esc = s =>
  String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[c]);

export const PUBLISHER = {
  name: 'Hosonta Prokashon',
  address: '38/2 Mannan Market  (2nd Floor), Banglabazar, Dhaka-1100',
  phone: '01628-037591',
  phoneSecondary: '01990000334',
  merchantId: 'SAUYGXNC',
};

export const PAYMENT_METHODS = [
  { id: 'cash', label: 'Cash' },
  { id: 'bkash', label: 'bKash' },
  { id: 'nagad', label: 'Nagad' },
  { id: 'bank', label: 'Bank' },
  { id: 'due', label: 'Due' },
];

// The API sends orderItems / titleSnapshot / placedAt.
export const getOrderItems = order => {
  const list = order?.items ?? order?.orderItems;
  return (Array.isArray(list) ? list : []).map(item => ({
    ...item,
    title: item.titleSnapshot || item.book?.title || item.title || 'Book',
  }));
};

export const getOrderDay = order => {
  const raw = order?.placedAt || order?.createdAt || order?.date || '';
  if (!String(raw).includes('T')) return String(raw).slice(0, 10);
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-CA');
};

export const paymentLabel = id =>
  PAYMENT_METHODS.find(p => p.id === id)?.label || id;

export function buildInvoiceHtml(d) {
  const rows = d.items
    .map(
      (it, i) => `<tr>
        <td>${i + 1}</td><td>${esc(it.title)}</td>
        <td class="r">${it.quantity}</td><td class="r">${it.price}</td>
        <td class="r">${it.netPrice}</td><td class="r">${it.lineTotal}</td></tr>`,
    )
    .join('');

  return `<!doctype html><html lang="bn"><head><meta charset="utf-8">
<title>Invoice - ${esc(d.shopName)}</title>
<style>
 ${INVOICE_WATERMARK_CSS}
 @page{size:A4 portrait;margin:12mm}
 body{font-family:'Noto Sans Bengali','Hind Siliguri',Arial,sans-serif;color:#111;margin:0;padding:18mm 14mm;font-size:12px}
 .sheet{max-width:180mm;margin:auto}
 .pub{text-align:center;padding-bottom:10px}
 .pub h1{margin:0;font-size:30px;line-height:1;font-weight:900;letter-spacing:-1px}
 .pub p{margin:5px 0 0;font-size:11px}
 .invoice-title{border-bottom:1.5px solid #111;text-align:center;padding:12px 0 7px;font-size:15px;font-weight:800}
 .order-meta{display:flex;justify-content:space-between;gap:18px;padding:10px 0 12px}
 .order-meta b{font-size:12px}
 .shop-lines{max-width:55%;line-height:1.55}
 .shop-lines p{margin:0;font-weight:700}
 .date{font-weight:700}
 .date{text-align:right;white-space:nowrap}
 table{width:100%;border-collapse:collapse}
 th,td{border-bottom:1px dotted #777;padding:7px 5px;text-align:left}
 th{font-size:12px;font-weight:800}
 tbody td{font-size:12px}
 thead tr:last-child th{border-bottom:1px solid #111}
 tbody tr:last-child td{border-bottom:1px solid #111}
 .r{text-align:right}
 .summary-row{display:flex;justify-content:flex-end}
 .summary{width:220px;padding-top:7px}
 .summary div{display:flex;justify-content:flex-end;gap:18px;padding:3px 0}
 .summary div span:first-child{width:100px;text-align:right}
 .summary div span:last-child{text-align:right;min-width:68px}
 .summary .grand{border-bottom:1px dashed #777;font-weight:800;font-size:14px;padding:7px 0}
 .foot{display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;border-bottom:1px dotted #777;padding:10px 0}
 .foot div{text-align:center}
 .foot div:first-child{text-align:left}.foot div:last-child{text-align:right}
 .foot span{display:block;font-size:11px}.foot b{display:block;font-size:12px;margin-top:3px}
 .note{text-align:center;font-size:11px;margin:12px 0 0}
 .brand{position:fixed;bottom:14mm;left:14mm;right:14mm;display:flex;justify-content:space-between;color:#777;font-size:10px}
 @media print{body{padding:0}}
</style></head><body>
<div class="sheet invoice-watermark">${INVOICE_WATERMARK_HTML}
<div class="pub"><h1>${esc(PUBLISHER.name)}</h1><p>${esc(PUBLISHER.address)}</p><p>Mobile: ${esc(PUBLISHER.phone)} / ${esc(PUBLISHER.phoneSecondary)}</p></div>
<div class="invoice-title">Invoice</div>
<div class="order-meta">
 <div class="shop-lines"><b>${esc(d.orderNumber)}</b><p>${esc(d.shopName)}</p><p>Phone: ${esc(d.phone)}</p><p>${esc(d.address)}</p><p>Merchant ID: ${esc(PUBLISHER.merchantId)}</p></div>
 <div class="date">${esc(d.orderDate)}</div>
</div>
<table><thead><tr><th>Sl</th><th>Product</th><th class="r">Qty</th><th class="r">Unit Price</th><th class="r">Dis. Price</th><th class="r">Subtotal</th></tr></thead><tbody>${rows}</tbody></table>
<div class="summary-row"><div class="summary">
 <div><span>Round Off:</span><span>৳0</span></div>
 <div class="grand"><span>Total:</span><span>৳${d.netPayable}</span></div>
</div></div>
<div class="foot">
 <div><span>Previous Due:</span><b>৳${d.previousDue}</b></div>
 <div><span>Total Bill:</span><b>৳${d.previousDue + d.netPayable}</b></div>
 <div><span>Paid (${esc(d.paymentLabel)}):</span><b>৳${d.paidAmount}</b></div>
</div>
<div class="summary-row"><div class="summary"><div class="grand"><span>Total Due:</span><span>৳${d.totalDue}</span></div></div></div>
${d.notes ? `<p class="note">${esc(d.notes)}</p>` : '<p class="note">পণ্য হাতে পেয়ে যাচাই করে নিন। বিক্রি করা পণ্য ফেরত নেওয়া হবে না।</p>'}
</div>
<div class="brand"><span>hosontoprokashon.com</span><span>1/1</span></div>
</body></html>`;
}

/** সংরক্ষিত অর্ডার থেকে ইনভয়েসের ডাটা বানায় */
export function orderToInvoiceData(o = {}) {
  const items = (o.items || []).map(it => {
    const price = Number(it.price) || 0;
    const quantity = Number(it.quantity) || 0;
    const netPrice =
      it.netPrice !== undefined ? Number(it.netPrice) : price;
    const lineTotal =
      it.lineTotal !== undefined
        ? Number(it.lineTotal)
        : Math.round(netPrice * quantity);
    return { title: it.title, price, quantity, netPrice, lineTotal };
  });
  const totalCopies = items.reduce((s, i) => s + i.quantity, 0);
  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const disTotal =
    Math.round(
      items.reduce((s, i) => s + i.netPrice * i.quantity, 0) * 100,
    ) / 100;
  const netPayable =
    o.total !== undefined
      ? Number(o.total)
      : items.reduce((s, i) => s + i.lineTotal, 0);
  const previousDue = Number(o.previousDue || 0);
  const paidAmount =
    o.amountPaid !== undefined ? Number(o.amountPaid) : netPayable;
  const totalDue =
    o.totalDue !== undefined
      ? Number(o.totalDue)
      : Math.max(0, previousDue + netPayable - paidAmount);
  const rawDate = o.orderDate || o.createdAt || o.date;

  return {
    orderNumber: o.orderNo || o.orderNumber || o.orderId || o.id || '',
    orderDate: rawDate ? String(rawDate).slice(0, 10) : '',
    shopName: o.shopName || o.customerName || '—',
    phone: o.phone || '',
    address: o.address || '',
    email: o.email || '',
    representative: (o.representative || '').trim(),
    notes: o.notes || '',
    items,
    totalCopies,
    subtotal,
    disTotal,
    commissionAmount:
      o.commissionAmount !== undefined
        ? Number(o.commissionAmount)
        : Math.max(0, subtotal - netPayable),
    netPayable,
    previousDue,
    paidAmount,
    totalDue,
    paymentLabel: paymentLabel(o.paymentMethod),
  };
}
