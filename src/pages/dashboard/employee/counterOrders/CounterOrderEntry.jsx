import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import {
  FiAlertTriangle,
  FiArrowLeft,
  FiCheck,
  FiChevronRight,
  FiChevronUp,
  FiMinus,
  FiPlus,
  FiRotateCcw,
  FiSave,
  FiSearch,
  FiShoppingBag,
  FiTrash2,
  FiUserCheck,
} from 'react-icons/fi';
import { Link } from 'react-router-dom';
import AddShopModal from '../../../../components/dashboard/AddShopModal';
import { useAuth } from '../../../../features/auth/useAuth';
import { booksApi } from '../../../../features/dashboard/books/booksApi';
import { counterSalesApi } from '../../../../features/dashboard/counterSales/counterSalesApi';
import { formatCurrency } from '../../../../utils/format';
import CashMemoModal from './CashMemoModal';
import { PAYMENT_METHODS, paymentLabel } from './invoiceUtils';

const PRESET_COMMISSIONS = [0, 20, 25, 30, 35, 40, 45];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
const normalizeDigits = str =>
  String(str || '').replace(/[০-৯]/g, d => String(BN_DIGITS.indexOf(d)));
const normalizePhone = str => normalizeDigits(str).replace(/\D/g, '');
// Phone key: digits only, without a leading 88 country code (8801711... -> 01711...)
const phoneKey = str => {
  const n = normalizePhone(str);
  return n.length > 11 && n.startsWith('88') ? n.slice(2) : n;
};
const todayLocal = () => new Date().toLocaleDateString('en-CA');
const round2 = n => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const clampPct = n => Math.max(0, Math.min(100, Number.isFinite(n) ? n : 0));
const toNum = raw => {
  const v = parseFloat(normalizeDigits(raw));
  return Number.isFinite(v) ? v : 0;
};
const DRAFT_KEY = 'counterOrderDraft';
let paymentSeq = 1;
const newPayment = (method = 'cash') => ({
  id: paymentSeq++,
  method,
  amount: '',
  amountEdited: false,
  txnId: '',
});
const getAllCounterBooks = async () => {
  const limit = 100;
  const firstPage = await booksApi.getBooks({ page: 1, limit });
  const books = Array.isArray(firstPage?.data) ? [...firstPage.data] : [];
  const totalPages = Math.max(1, Number(firstPage?.meta?.totalPages) || 1);

  for (let page = 2; page <= totalPages; page += 1) {
    const response = await booksApi.getBooks({ page, limit });
    if (Array.isArray(response?.data)) books.push(...response.data);
  }

  return books;
};

/* ------------------------------------------------------------------ */
/* Small UI pieces (outside the page so inputs never remount)          */
/* ------------------------------------------------------------------ */
const inputCls =
  'h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-800 placeholder:text-gray-400 focus:border-[#465fff] focus:outline-none focus-visible:outline-none';
const iconInputCls = `${inputCls} pl-9`;
const cellInputCls =
  'h-8 w-full rounded-md border border-gray-300 bg-white px-2 text-xs text-gray-800 focus:border-[#465fff] focus:outline-none focus-visible:outline-none';
const labelCls = 'mb-1 block text-xs font-medium text-gray-600';
const cardCls = 'rounded-xl border border-gray-200 bg-white';
const btnPrimary =
  'inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#FDB82E] px-4 py-2 text-sm font-medium text-black transition hover:bg-[#FDB82E] disabled:cursor-not-allowed disabled:bg-[#FDB82E]/40';
const btnOutline =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-300 bg-[#FDB82E] px-3 py-2 text-xs font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50';

function IconField({ icon: Icon, children }) {
  return (
    <div className="relative">
      <Icon
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
        size={14}
      />
      {children}
    </div>
  );
}

function CardHeader({ title, desc, right, horizontal = false }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3">
      <div className={horizontal ? 'flex min-w-0 items-baseline gap-2' : ''}>
        <h3 className="text-sm font-semibold text-gray-800">{title}</h3>
        {desc && <p className={`text-xs text-gray-500 ${horizontal ? 'whitespace-nowrap' : ''}`}>{desc}</p>}
      </div>
      {right}
    </div>
  );
}

function Kbd({ children }) {
  return (
    <kbd className="rounded border border-gray-300 bg-gray-50 px-1 py-px text-[10px] font-semibold text-gray-500">
      {children}
    </kbd>
  );
}

function SumRow({ label, value, tone, strong }) {
  const toneCls =
    tone === 'minus'
      ? 'text-[#d92d20]'
      : tone === 'plus'
        ? 'text-gray-800'
        : 'text-gray-600';
  return (
    <div
      className={`flex items-center justify-between gap-3 py-0.5 text-[11px] ${
        strong ? 'font-semibold text-gray-900' : toneCls
      }`}
    >
      <span>{label}</span>
      <span className={strong ? 'font-bold' : 'font-medium'}>{value}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */
export default function CounterOrderEntry() {
  const { currentUser } = useAuth();

  // Remote options & catalog
  const [shopOptions, setShopOptions] = useState([]);
  const [shopExtra, setShopExtra] = useState({}); // id -> { phone, address, email } loaded in background
  const [apiBooks, setApiBooks] = useState([]);
  const [loadingInit, setLoadingInit] = useState(true);

  // Retailer
  const [selectedShopId, setSelectedShopId] = useState('');
  const [phone, setPhone] = useState('');
  const [shopName, setShopName] = useState('');
  const [address, setAddress] = useState('');
  const [email, setEmail] = useState('');
  const [representative, setRepresentative] = useState('');
  const [salesRep, setSalesRep] = useState('');
  const [orderDate, setOrderDate] = useState(todayLocal());
  const [retailer, setRetailer] = useState(null); // matched saved shop
  const [shopPreviousDue, setShopPreviousDue] = useState(0);
  const [isAddShopOpen, setIsAddShopOpen] = useState(false);
  const [shopSearch, setShopSearch] = useState('');
  const [shopSearchOpen, setShopSearchOpen] = useState(false);

  // Commission / discount / payment
  const [commissionInput, setCommissionInput] = useState('35');
  const [orderDiscountInput, setOrderDiscountInput] = useState('');
  const [payments, setPayments] = useState(() => [newPayment('cash')]);
  const [notes, setNotes] = useState('');

  // Books
  const [cartItems, setCartItems] = useState([]);
  const [bookQuery, setBookQuery] = useState('');
  const [bookOpen, setBookOpen] = useState(false);
  const [selectedRowId, setSelectedRowId] = useState(null);

  // UI
  const [submitting, setSubmitting] = useState(false);
  const [completedOrder, setCompletedOrder] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [hasDraft, setHasDraft] = useState(() => {
    try {
      return Boolean(localStorage.getItem(DRAFT_KEY));
    } catch {
      return false;
    }
  });

  const customerBoxRef = useRef(null);
  const bookBoxRef = useRef(null);
  const phoneInputRef = useRef(null);
  const bookInputRef = useRef(null);
  const paidInputRef = useRef(null);
  const composingRef = useRef(false);
  const submittingRef = useRef(false);
  const shortcutRef = useRef(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      counterSalesApi.getShopOptions(),
      getAllCounterBooks(),
    ])
      .then(([shopsRes, books]) => {
        if (!active) return;
        setShopOptions(Array.isArray(shopsRes?.data) ? shopsRes.data : []);
        setApiBooks(books);
      })
      .catch(err => {
        if (active) {
          toast.error(err?.message || 'Failed to load shops or books');
        }
      })
      .finally(() => {
        if (active) setLoadingInit(false);
      });
    return () => {
      active = false;
    };
  }, []);


  useEffect(() => {
    const missing = shopOptions.filter(s => s?.id && !s.phone);
    if (missing.length === 0) return undefined;
    let active = true;
    (async () => {
      const BATCH = 8;
      for (let i = 0; i < missing.length; i += BATCH) {
        const chunk = missing.slice(i, i + BATCH);
        const results = await Promise.allSettled(
          chunk.map(s => counterSalesApi.getShopById(s.id)),
        );
        if (!active) return;
        const patch = {};
        results.forEach((r, idx) => {
          if (r.status !== 'fulfilled') return;
          const d = r.value?.data;
          if (!d) return;
          patch[chunk[idx].id] = {
            phone: d.phone || '',
            address: d.address || '',
            email: d.email || '',
          };
        });
        if (Object.keys(patch).length > 0) {
          setShopExtra(prev => ({ ...prev, ...patch }));
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [shopOptions]);

  /* ----- Bengali IME-safe inputs ----- */
  const onCompStart = () => {
    composingRef.current = true;
  };
  const onCompEnd = (event, setValue) => {
    composingRef.current = false;
    setValue(event.currentTarget.value);
  };
  const onTextChange = (event, setValue) => {
    if (event.nativeEvent?.isComposing || composingRef.current) return;
    setValue(event.target.value);
  };

  useEffect(() => {
    const close = e => {
      if (customerBoxRef.current && !customerBoxRef.current.contains(e.target)) {
        setShopSearchOpen(false);
      }
      if (bookBoxRef.current && !bookBoxRef.current.contains(e.target)) {
        setBookOpen(false);
      }
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  /* ----- shop options & details ----- */
  const directory = useMemo(
    () =>
      shopOptions.map(s => {
        const extra = shopExtra[s.id] || {};
        return {
          id: s.id,
          shopName: s.name || '',
          name: s.name || '',
          ownerName: s.ownerName || '',
          representative: s.ownerName || '',
          phone: s.phone || extra.phone || '',
          address: s.address || extra.address || '',
          email: s.email || extra.email || '',
          commissionRate: s.commissionRate,
          commission: s.commissionRate,
        };
      }),
    [shopOptions, shopExtra],
  );

  const shopSearchResults = useMemo(() => {
    const query = shopSearch.trim().toLowerCase();
    const phoneQuery = phoneKey(shopSearch);
    if (!query) return directory.slice(0, 8);
    return directory
      .filter(shop => {
        const name = String(shop.shopName || '').toLowerCase();
        const owner = String(shop.ownerName || '').toLowerCase();
        const phone = phoneKey(shop.phone);
        return (
          name.includes(query) ||
          owner.includes(query) ||
          (phoneQuery && phone.includes(phoneQuery))
        );
      })
      .slice(0, 8);
  }, [directory, shopSearch]);

  const selectShopOption = async option => {
    if (!option?.id) return;
    setSelectedShopId(option.id);
    setShopName(option.name || option.shopName || '');
    setRepresentative(option.ownerName || option.representative || '');
    if (option.phone) setPhone(option.phone);
    if (option.address) setAddress(option.address);
    if (option.email) setEmail(option.email);
    const rate = option.commissionRate ?? option.commission;
    if (rate != null && rate !== '') {
      setCommissionInput(String(rate));
    }
    setRetailer(option);
    setShopPreviousDue(0);

    try {
      const res = await counterSalesApi.getShopById(option.id);
      const s = res?.data;
      if (!s) return;
      setRetailer(s);
      setShopName(s.name || option.name || '');
      if (s.ownerName) setRepresentative(s.ownerName);
      if (s.phone) setPhone(s.phone);
      const fullAddr = [s.address, s.area, s.district]
        .filter(Boolean)
        .join(', ');
      if (fullAddr) setAddress(fullAddr);
      if (s.email) setEmail(s.email);
      if (s.commissionRate != null && s.commissionRate !== '') {
        setCommissionInput(String(s.commissionRate));
      }
      setShopPreviousDue(Number(s.stats?.dueAmount ?? s.dueAmount ?? 0));
    } catch {
      // Keep basic option info if detail request fails
    }
  };

  const isNewRetailer =
    !selectedShopId &&
    phoneKey(phone).length >= 11 &&
    !directory.some(c => phoneKey(c.phone) === phoneKey(phone));

  /* ----- commission priority: book override > retailer default > global ----- */
  const globalCommission = useMemo(
    () => round2(clampPct(toNum(commissionInput))),
    [commissionInput],
  );
  const retailerRate = retailer?.commissionRate ?? retailer?.commission;
  const defaultCommission = globalCommission;

  /* ----- order lines & live bill ----- */
  const lines = useMemo(
    () =>
      cartItems.map(item => {
        const price = Number(item.price) || 0;
        const qty = Number(item.quantity) || 0;
        const custom = item.commission !== null;
        const pct = custom
          ? round2(clampPct(item.commission))
          : defaultCommission;
        const gross = round2(price * qty);
        // Whole numbers only, so the result matches the server to the poisha
        const commissionAmt =
          Math.round(
            (Math.round(gross * 100) * Math.round(pct * 100)) / 10000,
          ) / 100;
        const discount = Math.min(
          round2(gross - commissionAmt),
          round2(Math.max(0, Number(item.discount) || 0)),
        );
        const lineTotal = round2(gross - commissionAmt - discount);
        const netPrice =
          qty > 0 ? round2(lineTotal / qty) : round2(price * (1 - pct / 100));
        return {
          ...item,
          price,
          qty,
          pct,
          custom,
          gross,
          commissionAmt,
          discount,
          lineTotal,
          netPrice,
        };
      }),
    [cartItems, defaultCommission],
  );

  const totals = useMemo(() => {
    const copies = lines.reduce((s, l) => s + l.qty, 0);
    const gross = round2(lines.reduce((s, l) => s + l.gross, 0));
    const commissionAmount = round2(
      lines.reduce((s, l) => s + l.commissionAmt, 0),
    );
    const itemDiscount = round2(lines.reduce((s, l) => s + l.discount, 0));
    const afterItems = round2(gross - commissionAmount - itemDiscount);
    const orderDiscount = Math.min(
      afterItems,
      round2(Math.max(0, toNum(orderDiscountInput))),
    );
    const netBill = round2(Math.max(0, afterItems - orderDiscount));
    return {
      copies,
      gross,
      commissionAmount,
      itemDiscount,
      afterItems,
      orderDiscount,
      netBill,
    };
  }, [lines, orderDiscountInput]);

  const { netBill } = totals;

  // Always the recorded due of earlier orders; money above this bill settles it
  const previousDue = shopPreviousDue;

  const totalPayable = round2(previousDue + netBill);

  // Untouched payment rows = full payment of this bill (same as before)
  const paymentsTouched = payments.some(p => p.amount !== '');
  const paidAmount = paymentsTouched
    ? round2(payments.reduce((s, p) => s + Math.max(0, toNum(p.amount)), 0))
    : netBill;
  const dueAmount = round2(Math.max(0, netBill - paidAmount)); // this order's own due
  const totalDue = round2(Math.max(0, totalPayable - paidAmount)); // incl. previous due
  const creditLimit = Number(retailer?.creditLimit) || 0;
  const availableCredit = creditLimit
    ? Math.max(0, creditLimit - previousDue)
    : null;
  const overCredit = creditLimit > 0 && totalDue > creditLimit;

  const usedMethods = [
    ...new Set(
      (paymentsTouched
        ? payments.filter(p => toNum(p.amount) > 0)
        : payments
      ).map(p => paymentLabel(p.method)),
    ),
  ].join(' + ');

  /* ----- payments ----- */
  const patchPayment = (id, patch) =>
    setPayments(list => list.map(p => (p.id === id ? { ...p, ...patch } : p)));
  const removePayment = id =>
    setPayments(list =>
      list.length > 1 ? list.filter(p => p.id !== id) : list,
    );

  /* ----- books ----- */
  const availableBooks = useMemo(
    () =>
      apiBooks.filter(
        b =>
          String(b.status || '').toUpperCase() === 'PUBLISHED' ||
          Number(b.stock || 0) > 0,
      ),
    [apiBooks],
  );

  const bookResults = useMemo(() => {
    const q = bookQuery.trim().toLowerCase();
    const list = q
      ? availableBooks.filter(b =>
          [b.title, b.author, b.isbn, b.sku, b.barcode].some(v =>
            String(v ?? '')
              .toLowerCase()
              .includes(q),
          ),
        )
      : availableBooks;
    return list;
  }, [availableBooks, bookQuery]);

  const addBook = book => {
    const stock = Number(book.stock || 0);
    const existing = cartItems.find(i => String(i.bookId) === String(book.id));
    if ((Number(existing?.quantity) || 0) + 1 > stock) {
      toast.error(
        `"${book.title}" does not have enough stock (available: ${stock})`,
      );
      return;
    }
    if (existing) {
      setCartItems(
        cartItems.map(i =>
          i === existing ? { ...i, quantity: Number(i.quantity) + 1 } : i,
        ),
      );
    } else {
      setCartItems([
        ...cartItems,
        {
          bookId: book.id,
          title: book.title,
          author: book.author || '',
          cover: book.cover ?? book.coverImage ?? book.image ?? '',
          sku: book.sku || book.isbn || book.barcode || '',
          price: Number(book.price || book.offerPrice || 0),
          quantity: 1,
          stock,
          commission: null,
          discount: 0,
        },
      ]);
    }
    setSelectedRowId(book.id);
    setBookQuery('');
    setBookOpen(false);
  };

  // Barcode scanners type the code and press Enter
  const handleBookKeyDown = e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const q = bookQuery.trim().toLowerCase();
    if (!q) return;
    const exact = availableBooks.find(b =>
      [b.sku, b.isbn, b.barcode].some(v => String(v ?? '').toLowerCase() === q),
    );
    const target = exact || (bookResults.length === 1 ? bookResults[0] : null);
    if (target) addBook(target);
    else toast.error('Pick a book from the list');
  };

  const patchItem = (bookId, patch) =>
    setCartItems(list =>
      list.map(i =>
        String(i.bookId) === String(bookId) ? { ...i, ...patch } : i,
      ),
    );

  const setQuantity = (item, raw) => {
    if (raw === '') return patchItem(item.bookId, { quantity: '' });
    let q = Math.floor(Number(normalizeDigits(raw)));
    if (isNaN(q) || q < 0) q = 0;
    if (q > item.stock) {
      toast.error(`Maximum available stock: ${item.stock}`);
      q = item.stock;
    }
    patchItem(item.bookId, { quantity: q });
  };

  const stepQuantity = (item, delta) =>
    setQuantity(
      item,
      String(Math.max(1, (Number(item.quantity) || 0) + delta)),
    );

  const setItemCommission = (item, raw) => {
    if (raw === '') return patchItem(item.bookId, { commission: null });
    const v = parseFloat(normalizeDigits(raw));
    patchItem(item.bookId, { commission: isNaN(v) ? null : clampPct(v) });
  };

  const setItemDiscount = (item, raw) =>
    patchItem(item.bookId, { discount: Math.max(0, toNum(raw)) });

  // Editing the discount price back-calculates this book's commission
  const setDiscountPrice = (line, raw) => {
    if (raw === '') return patchItem(line.bookId, { commission: null });
    const v = parseFloat(normalizeDigits(raw));
    if (isNaN(v) || line.price <= 0) return;
    patchItem(line.bookId, {
      commission: round2(clampPct((1 - v / line.price) * 100)),
      discount: 0,
    });
  };

  const removeItem = bookId => {
    setCartItems(list => list.filter(i => String(i.bookId) !== String(bookId)));
    setSelectedRowId(null);
  };

  /* ----- draft ----- */
  const saveDraft = () => {
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          selectedShopId,
          phone,
          shopName,
          address,
          email,
          representative,
          salesRep,
          orderDate,
          commissionInput,
          orderDiscountInput,
          notes,
          cartItems,
        }),
      );
      setHasDraft(true);
      toast.success('Draft saved on this device');
    } catch {
      toast.error('Could not save the draft');
    }
  };

  const restoreDraft = () => {
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
      if (!d) return;
      if (d.selectedShopId) setSelectedShopId(d.selectedShopId);
      setPhone(d.phone || '');
      setShopName(d.shopName || '');
      setAddress(d.address || '');
      setEmail(d.email || '');
      setRepresentative(d.representative || '');
      setSalesRep(d.salesRep || '');
      setOrderDate(d.orderDate || todayLocal());
      setCommissionInput(d.commissionInput ?? '35');
      setOrderDiscountInput(d.orderDiscountInput || '');
      setShopPreviousDue(0);
      if (d.selectedShopId) {
        counterSalesApi
          .getShopById(d.selectedShopId)
          .then(res =>
            setShopPreviousDue(Number(res?.data?.stats?.dueAmount ?? 0)),
          )
          .catch(() => toast.error('Could not load the previous due'));
      }
      setNotes(d.notes || '');
      setCartItems(Array.isArray(d.cartItems) ? d.cartItems : []);
      toast.success('Draft restored');
    } catch {
      toast.error('Could not restore the draft');
    }
  };

  const discardDraft = () => {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      /* ignore */
    }
    setHasDraft(false);
  };

  /* ----- submit ----- */
  const resetForm = () => {
    setSelectedShopId('');
    setPhone('');
    setShopName('');
    setAddress('');
    setEmail('');
    setShopSearch('');
    setRepresentative('');
    setSalesRep('');
    setRetailer(null);
    setShopPreviousDue(0);
    setCartItems([]);
    setPayments([newPayment('cash')]);
    setOrderDiscountInput('');
    setNotes('');
    setOrderDate(todayLocal());
    setSelectedRowId(null);
  };

  const validate = () => {
    if (!selectedShopId)
      return 'Please select a registered shop (or click + New Shop)';
    if (!shopName.trim()) return 'Please enter the shop name';
    if (lines.length === 0) return 'Add at least one book to the order';
    if (lines.some(l => l.qty <= 0))
      return 'Each book quantity must be at least 1';
    if (lines.some(l => l.qty > l.stock))
      return 'A quantity is higher than the available stock';
    if (overCredit)
      return `Credit limit exceeded (limit ${formatCurrency(creditLimit)})`;
    if (
      payments.some(
        p =>
          !['cash', 'bkash', 'nagad', 'bank', 'due'].includes(
            String(p.method).toLowerCase(),
          ),
      )
    )
      return 'Select a payment method supported by the counter-order API';
    if (payments.some(p => p.method === 'due' && toNum(p.amount) > 0))
      return 'Due is not a payment method; enter 0 for the due row';
    if (paidAmount > totalPayable)
      return `Payment is more than the total payable (${formatCurrency(totalPayable)})`;
    return null;
  };

  const handleConfirm = async () => {
    if (submittingRef.current) return; // block double clicks
    const problem = validate();
    if (problem) return toast.error(problem);

    submittingRef.current = true;
    setSubmitting(true);

    const paymentEntries = paymentsTouched
      ? payments.filter(p => p.method !== 'due' && toNum(p.amount) > 0)
      : netBill > 0
        ? [{ method: 'cash', amount: netBill, txnId: '' }]
        : [];
    const firstPositivePayment = paymentEntries[0];
    const rawMethod =
      firstPositivePayment?.method || payments[0]?.method || 'cash';
    const paymentMethod =
      rawMethod === 'due' ? 'CASH' : String(rawMethod).toUpperCase();

    const payload = {
      shopId: selectedShopId,
      // Representative / receiver name is intentionally not submitted.
      // repName: (
      //   representative ||
      //   salesRep ||
      //   retailer?.ownerName ||
      //   shopName
      // ).trim(),
      items: lines.map(l => ({
        bookId: l.bookId,
        quantity: l.qty,
        ...(l.custom ? { commissionRate: l.pct } : {}),
        ...(l.discount > 0 ? { discount: l.discount } : {}),
      })),
      commissionRate: defaultCommission,
      discountAmount: totals.orderDiscount,
      expectedTotal: netBill,
      payments: paymentEntries.map(p => ({
        amount: round2(toNum(p.amount)),
        method: String(p.method).toUpperCase(),
        ...(String(p.txnId || '').trim()
          ? { transactionId: String(p.txnId).trim() }
          : {}),
      })),
      paymentMethod,
      ...(notes.trim() ? { note: notes.trim() } : {}),
    };

    const snapshotMemo = {
      shopName: shopName.trim(),
      phone: phone.trim(),
      address: address.trim(),
      createdAt: orderDate,
      subtotal: totals.gross,
      commissionRate: defaultCommission,
      commissionAmount: totals.commissionAmount,
      discountAmount: round2(totals.itemDiscount + totals.orderDiscount),
      totalAmount: netBill,
      paidAmount: Math.min(paidAmount, netBill),
      dueAmount,
      previousDue,
      receivedAmount: paidAmount,
      totalDue,
      paymentMethod,
      servedBy: currentUser?.name || 'Counter Staff',
      items: lines.map(l => ({
        title: l.title,
        price: l.price,
        quantity: l.qty,
        lineTotal: l.gross,
      })),
    };

    try {
      const res = await counterSalesApi.createCounterOrder(payload);
      const created = res?.data;
      if (!created?.id) {
        throw new Error(
          'The order was submitted but no order ID was returned. Refresh the orders list before retrying.',
        );
      }

      const memoOrder = {
        ...snapshotMemo,
        ...created,
        shop: created.shop || {
          name: snapshotMemo.shopName,
          phone: snapshotMemo.phone,
          address: snapshotMemo.address,
        },
      };

      toast.success('Counter order created successfully!');
      setCompletedOrder(memoOrder);
      discardDraft();
      resetForm();
      setMobileOpen(false);

      // Refresh book stock after sale
      getAllCounterBooks()
        .then(setApiBooks)
        .catch(() => {});
    } catch (err) {
      toast.error(err?.message || 'Could not create the order');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  /* ----- keyboard shortcuts ----- */
  useEffect(() => {
    shortcutRef.current = e => {
      const tag = e.target?.tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        bookInputRef.current?.focus();
      } else if (e.key === 'F2') {
        e.preventDefault();
        phoneInputRef.current?.focus();
      } else if (e.key === 'F4') {
        e.preventDefault();
        paidInputRef.current?.focus();
      } else if (e.key === 'F8') {
        e.preventDefault();
        handleConfirm();
      } else if (e.key === 'Escape') {
        setBookOpen(false);
        setMobileOpen(false);
      } else if (e.key === 'Delete' && !typing && selectedRowId != null) {
        removeItem(selectedRowId);
      }
    };
  });
  useEffect(() => {
    const handler = e => shortcutRef.current?.(e);
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  /* ----- render helpers ----- */
  const breakdown = (
    <div className="divide-y divide-gray-100">
      <div className="pb-1.5">
        <SumRow
          label={`Gross (MRP × ${totals.copies} copies)`}
          value={formatCurrency(totals.gross)}
        />
        <SumRow
          label="Retailer commission"
          value={`− ${formatCurrency(totals.commissionAmount)}`}
          tone="minus"
        />
        {totals.itemDiscount > 0 && (
          <SumRow
            label="Item discount"
            value={`− ${formatCurrency(totals.itemDiscount)}`}
            tone="minus"
          />
        )}
        {totals.orderDiscount > 0 && (
          <SumRow
            label="Order discount"
            value={`− ${formatCurrency(totals.orderDiscount)}`}
            tone="minus"
          />
        )}
        <SumRow label="Net Bill" value={formatCurrency(netBill)} strong />
      </div>
      <div className="py-1.5">
        <SumRow
          label="Previous due"
          value={`+ ${formatCurrency(previousDue)}`}
          tone="plus"
        />
        <SumRow
          label="Total payable"
          value={formatCurrency(totalPayable)}
          strong
        />
      </div>
      <div className="pt-1.5">
        <SumRow
          label={`Paid${usedMethods ? ` (${usedMethods})` : ''}`}
          value={`− ${formatCurrency(paidAmount)}`}
          tone="minus"
        />
        <div
          className={`mt-1 flex items-center justify-between rounded-md px-2.5 py-1.5 text-[4px] font-semibold ${
            totalDue > 0
              ? 'bg-[#fef3f2] text-[#d92d20]'
              : 'bg-[#ecfdf3] text-[#039855]'
          }`}
        >
          <span>Remaining due</span>
          <span>{formatCurrency(totalDue)}</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-3 pb-24 lg:pb-0">
      {/* Page header: title / memo / breadcrumb menu are commented out,
          the "New Shop" button takes their place */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* <div className="flex flex-row justify-between gap-2">
          <Link
            to="/dashboard/counter-orders"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-300 bg-white text-gray-600 transition hover:bg-gray-50"
            title="Back to list"
          >
            <FiArrowLeft size={15} />
          </Link>
         
          <button
            type="button"
            onClick={() => setIsAddShopOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#465fff] px-3 text-xs font-semibold text-white transition hover:bg-[#3641f5]"
          >
            <FiPlus size={14} /> New Shop
          </button>
          {retailer ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#ecfdf3] px-2 py-0.5 text-xs font-medium text-[#039855]">
              <FiUserCheck size={12} /> Saved shop
            </span>
          ) : isNewRetailer ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#eff4ff] px-2 py-0.5 text-xs font-medium text-[#465fff]">
              <FiPlus size={12} /> New shop
            </span>
          ) : null}
        </div> */}
      </div>

      {hasDraft && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#fedf89] bg-[#fffaeb] px-3 py-2 text-xs text-[#b54708]">
          <span>A saved draft is available on this device.</span>
          <span className="flex gap-3">
            <button
              type="button"
              onClick={restoreDraft}
              className="font-semibold underline"
            >
              Restore
            </button>
            <button
              type="button"
              onClick={discardDraft}
              className="font-semibold underline"
            >
              Discard
            </button>
          </span>
        </div>
      )}

      <div className="grid items-start gap-3">
        {/* ============ MAIN CONTENT ============ */}
        <div className="min-w-0 space-y-3">
          {/* 1. Shop information */}
          <div className={cardCls}>
            {/* <CardHeader
              title="1. Select Shop"
              desc={selectedShopId ? 'Shop selected successfully' : 'Choose a registered shop to continue'}
              right={
                selectedShopId ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#ecfdf3] px-2.5 py-1 text-[11px] font-semibold text-[#039855]">
                    <FiUserCheck size={12} /> Selected
                  </span>
                ) : (
                  <span className="rounded-full bg-gray-100 px-2.5 py-1 text-[11px] font-medium text-gray-500">
                    Required
                  </span>
                )
              }
            /> */}
            <div ref={customerBoxRef} className="border-t border-gray-100 p-4">
              {!selectedShopId ? (
                <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
                  <div className="relative">
                    <label className={labelCls}>
                      Registered Shop <span className="text-[#f04438]">*</span>
                    </label>
                    <IconField icon={FiSearch}>
                      <input
                        type="search"
                        value={shopSearch}
                        onFocus={() => setShopSearchOpen(true)}
                        onChange={e => {
                          setShopSearch(e.target.value);
                          setShopSearchOpen(true);
                        }}
                        onKeyDown={e => {
                          if (e.key === 'Enter' && shopSearchResults[0]) {
                            e.preventDefault();
                            const shop = shopSearchResults[0];
                            setShopSearch(shop.shopName);
                            setShopSearchOpen(false);
                            selectShopOption(shop);
                            setTimeout(() => {
                              document
                                .querySelector('[data-counter-books]')
                                ?.scrollIntoView({
                                  behavior: 'smooth',
                                  block: 'start',
                                });
                              bookInputRef.current?.focus();
                            }, 250);
                          }
                          if (e.key === 'Escape') setShopSearchOpen(false);
                        }}
                        placeholder={
                          loadingInit && shopOptions.length === 0
                            ? 'Loading registered shops...'
                            : 'Search by shop name or phone number'
                        }
                        className={`${iconInputCls} h-11 text-sm font-medium`}
                        disabled={loadingInit && shopOptions.length === 0}
                      />
                    </IconField>
                    {shopSearchOpen && (
                      <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-lg border border-gray-200 bg-white p-1 shadow-lg">
                        {shopSearchResults.length === 0 ? (
                          <div className="px-3 py-4 text-center">
                            <p className="text-xs font-medium text-gray-600">
                              No registered shop found
                            </p>
                            <button
                              type="button"
                              onClick={() => setIsAddShopOpen(true)}
                              className="mt-2 text-xs font-semibold text-[#465fff] hover:underline"
                            >
                              Register this shop
                            </button>
                          </div>
                        ) : (
                          shopSearchResults.map(shop => (
                            <button
                              key={shop.id}
                              type="button"
                              onMouseDown={e => e.preventDefault()}
                              onClick={() => {
                                setShopSearch(shop.shopName);
                                setShopSearchOpen(false);
                                selectShopOption(shop);
                                setTimeout(() => {
                                  document
                                    .querySelector('[data-counter-books]')
                                    ?.scrollIntoView({
                                      behavior: 'smooth',
                                      block: 'start',
                                    });
                                  bookInputRef.current?.focus();
                                }, 250);
                              }}
                              className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left transition hover:bg-gray-50"
                            >
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#eff4ff] text-[#465fff]">
                                {/* <FiShoppingBag size={15} /> */}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-semibold text-gray-800">
                                  {shop.shopName}
                                </span>
                                <span className="block truncate text-[11px] text-gray-500">
                                  {[shop.phone, shop.address]
                                    .filter(Boolean)
                                    .join(' • ') || 'No contact details'}
                                </span>
                              </span>
                              {shop.ownerName && (
                                <span className="hidden shrink-0 text-[11px] text-gray-500 sm:block">
                                  {shop.ownerName}
                                </span>
                              )}
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsAddShopOpen(true)}
                    className={`${btnOutline} h-11 whitespace-nowrap`}
                  >
                    <FiPlus size={14} /> Register New Shop
                  </button>
                </div>
              ) : (
                <div className="rounded-lg border border-gray-200 p-3">
                  <div className="grid gap-3 lg:grid-cols-2 lg:items-center xl:grid-cols-[minmax(240px,1.3fr)_minmax(300px,1.6fr)_minmax(150px,1fr)_minmax(150px,1fr)_auto]">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#eff4ff] text-[#465fff]">
                        <FiShoppingBag size={19} />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-gray-900">
                          {shopName}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-gray-500">
                          {[phone, address].filter(Boolean).join(' • ') ||
                            'Registered shop'}
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 rounded-lg bg-gray-50 px-3 py-2">
                      <div>
                        <p className="text-[10px] text-gray-500">
                          Previous due
                        </p>
                        <p
                          className={`text-xs font-semibold ${previousDue > 0 ? 'text-[#d92d20]' : 'text-gray-800'}`}
                        >
                          {formatCurrency(previousDue)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-gray-500">Commission</p>
                        <p className="text-xs font-semibold text-gray-800">
                          {retailerRate != null && retailerRate !== ''
                            ? `${retailerRate}%`
                            : `${globalCommission}%`}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-gray-500">
                          Credit limit
                        </p>
                        <p className="text-xs font-semibold text-gray-800">
                          {creditLimit
                            ? formatCurrency(availableCredit)
                            : 'Not set'}
                        </p>
                      </div>
                    </div>
                    <div>
                      <label className={labelCls}>Dat</label>
                      <input
                        type="date"
                        value={orderDate}
                        onChange={e => setOrderDate(e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Sales Rep.</label>
                      <input
                        type="text"
                        lang="bn"
                        dir="auto"
                        value={salesRep}
                        onCompositionStart={onCompStart}
                        onCompositionEnd={e => onCompEnd(e, setSalesRep)}
                        onChange={e => onTextChange(e, setSalesRep)}
                        placeholder="Optional"
                        className={inputCls}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedShopId('');
                        setRetailer(null);
                        setShopPreviousDue(0);
                        setPhone('');
                        setShopName('');
                        setAddress('');
                        setEmail('');
                        setShopSearch('');
                      }}
                      className={btnOutline}
                    >
                      Change Shop
                    </button>
                  </div>
                  {/* <div className="mt-3 flex justify-end border-t border-gray-100 pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        document.querySelector('[data-counter-books]')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        setTimeout(() => bookInputRef.current?.focus(), 250);
                      }}
                      className={`${btnPrimary} h-9`}
                    >
                      Add Books
                    </button>
                  </div> */}
                </div>
              )}
            </div>
          </div>

          {/* 2. Books (commission + order discount now sit in one slim row here) */}
          <div data-counter-books className={cardCls}>
            <CardHeader
              title="Add Books"
              desc={`${lines.length} books • ${totals.copies} copies`}
              horizontal
              right={
                lines.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCartItems([])}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#d92d20] transition hover:bg-[#fef3f2]"
                  >
                    <FiTrash2 size={13} /> Clear All
                  </button>
                )
              }
            />
            <div className="space-y-2 border-t border-gray-100 p-3">
              {/* Commission & order discount: book → retailer → general priority */}
              <div
                className="flex flex-wrap items-center gap-x-4 gap-y-2"
                title="Priority: book commission → retailer default → general commission"
              >
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-gray-600">
                    Commission
                  </span>
                  <div className="relative w-20">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      value={commissionInput}
                      onChange={e => setCommissionInput(e.target.value)}
                      className={`${cellInputCls} h-8 pr-6 text-center text-sm font-semibold`}
                      aria-label="General commission percentage"
                    />
                    <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs text-gray-500">
                      %
                    </span>
                  </div>
                  <div className="flex gap-1">
                    {PRESET_COMMISSIONS.map(pct => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setCommissionInput(String(pct))}
                        className={`rounded-md px-2 py-1 text-xs font-medium transition ${
                          globalCommission === pct
                            ? 'bg-[#465fff]/10 text-[#465fff]'
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>
                {/* <div className="ml-auto flex items-center gap-2">
                  <span className="text-xs font-medium text-gray-600">
                    Extra discount (৳)
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={orderDiscountInput}
                    onChange={e => setOrderDiscountInput(e.target.value)}
                    placeholder="0"
                    className={`${cellInputCls} h-9 w-24 text-center text-sm font-medium`}
                  />
                </div> */}
              </div>

              <div ref={bookBoxRef} className="relative">
                <IconField icon={FiSearch}>
                  <input
                    ref={bookInputRef}
                    type="text"
                    value={bookQuery}
                    onFocus={() => setBookOpen(true)}
                    onKeyDown={handleBookKeyDown}
                    onChange={e => {
                      setBookQuery(e.target.value);
                      setBookOpen(true);
                    }}
                    placeholder="Title, author, ISBN, SKU or scan barcode..."
                    className={iconInputCls}
                  />
                </IconField>
                {bookOpen && (
                  <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-lg border border-gray-200 bg-white p-1 shadow-lg">
                    {bookResults.length === 0 ? (
                      <p className="px-3 py-4 text-center text-xs text-gray-400">
                        No books found
                      </p>
                    ) : (
                      bookResults.map(book => {
                        const stock = Number(book.stock || 0);
                        const out = stock <= 0;
                        const cover =
                          book.cover ?? book.coverImage ?? book.image;
                        return (
                          <button
                            key={book.id}
                            type="button"
                            disabled={out}
                            onMouseDown={e => e.preventDefault()}
                            onClick={() => addBook(book)}
                            className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {cover ? (
                              <img
                                src={cover}
                                alt=""
                                className="h-10 w-7 shrink-0 rounded object-cover"
                              />
                            ) : (
                              <span className="flex h-10 w-7 shrink-0 items-center justify-center rounded bg-gray-100 text-gray-300">
                                <FiShoppingBag size={12} />
                              </span>
                            )}
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-xs font-medium text-gray-800">
                                {book.title}
                              </span>
                              <span className="block truncate text-[11px] text-gray-500">
                                {[
                                  book.author,
                                  book.category,
                                  book.sku || book.isbn,
                                ]
                                  .filter(Boolean)
                                  .join(' • ')}
                              </span>
                            </span>
                            <span className="shrink-0 text-right">
                              <span className="block text-xs font-medium text-gray-800">
                                ৳{book.price || book.offerPrice}
                              </span>
                              {out ? (
                                <span className="text-[11px] text-[#d92d20]">
                                  Out of stock
                                </span>
                              ) : (
                                <span
                                  className={`text-[11px] ${stock <= 5 ? 'text-[#b54708]' : 'text-gray-500'}`}
                                >
                                  Stock: {stock}
                                </span>
                              )}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              {lines.length === 0 ? (
                <div className="rounded-lg border border-dashed border-gray-300 py-6 text-center">
                  <span className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-gray-100 text-gray-400">
                    <FiShoppingBag size={16} />
                  </span>
                  <p className="text-xs font-medium text-gray-700">
                    No books have been added
                  </p>
                  {/* <p className="mt-0.5 text-[11px] text-gray-500">
                    Search above or scan a barcode. Press <Kbd>Ctrl K</Kbd> to
                    jump here.
                  </p> */}
                </div>
              ) : (
                <div className="overflow-hidden rounded-lg border border-gray-200">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[780px] text-left">
                      <thead className="border-b border-gray-200 bg-gray-50">
                        <tr className="text-[11px] font-medium text-gray-500">
                          <th className="px-2 py-1.5">Book</th>
                          <th className="px-2 py-1.5 text-right">MRP</th>
                          <th className="px-2 py-2 text-center">Qty</th>
                          <th className="px-2 py-1.5 text-center">Comm. %</th>
                          <th className="px-2 py-1.5 text-center">Comm. ৳</th>
                          <th className="px-2 py-1.5 text-center">
                            Discount ৳
                          </th>
                          <th className="px-2 py-1.5 text-center">
                            Payable / copy
                          </th>
                          <th className="px-2 py-1.5 text-center">Subtotal</th>
                          <th className="w-8 py-2 pr-2" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {lines.map(l => (
                          <tr
                            key={l.bookId}
                            onClick={() => setSelectedRowId(l.bookId)}
                            className={
                              String(selectedRowId) === String(l.bookId)
                                ? 'bg-[#465fff]/5'
                                : ''
                            }
                          >
                            <td className="px-3 py-2">
                              <div className="flex items-center gap-2">
                                {l.cover ? (
                                  <img
                                    src={l.cover}
                                    alt=""
                                    className="h-10 w-7 shrink-0 rounded border border-gray-100 object-cover"
                                  />
                                ) : (
                                  <span className="flex h-10 w-7 shrink-0 items-center justify-center rounded bg-gray-100 text-gray-300">
                                    <FiShoppingBag size={12} />
                                  </span>
                                )}
                                <span className="min-w-0">
                                  <span className="block text-xs font-medium text-gray-800">
                                    {l.title}
                                  </span>
                                  <span className="block text-[11px] text-gray-500">
                                    {l.author && `${l.author} • `}Stock: {l.stock}
                                  </span>
                                </span>
                              </div>
                             
                            </td>
                            <td className="px-2 py-2 text-right text-xs text-gray-600">
                              ৳{l.price}
                            </td>
                            <td className="px-2 py-2">
                              <div className="mx-auto flex w-24 items-center gap-1 md:w-32 lg:w-36">
                                <button
                                  type="button"
                                  onClick={() => stepQuantity(l, -1)}
                                  className="flex h-8 w-7 shrink-0 items-center justify-center rounded-md border border-gray-300 text-gray-600 hover:bg-gray-50"
                                  aria-label="Decrease quantity"
                                >
                                  <FiMinus size={12} />
                                </button>
                                <input
                                  type="number"
                                  min="1"
                                  max={l.stock}
                                  value={l.quantity}
                                  onChange={e => setQuantity(l, e.target.value)}
                                  className={`${cellInputCls} px-1 text-center font-medium`}
                                />
                                <button
                                  type="button"
                                  onClick={() => stepQuantity(l, 1)}
                                  className="flex h-8 w-7 shrink-0 items-center justify-center rounded-md border border-gray-300 text-gray-600 hover:bg-gray-50"
                                  aria-label="Increase quantity"
                                >
                                  <FiPlus size={12} />
                                </button>
                              </div>
                            </td>
                            <td className="px-2 py-2">
                              <div className="relative mx-auto w-20">
                                <input
                                  type="number"
                                  min="0"
                                  max="100"
                                  step="0.5"
                                  value={l.commission ?? defaultCommission}
                                  onChange={e =>
                                    setItemCommission(l, e.target.value)
                                  }
                                  className={`${cellInputCls} pr-6 text-right ${
                                    l.custom
                                      ? 'border-[#f79009] bg-[#fffaeb] font-semibold text-[#b54708]'
                                      : ''
                                  }`}
                                  title="Uses the selected general commission; change this for a book-specific rate."
                                />
                                <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-gray-400">
                                  %
                                </span>
                              </div>
                            </td>
                            <td className="px-2 py-2 text-center text-xs text-[#d92d20]">
                              {l.commissionAmt > 0
                                ? `− ${l.commissionAmt}`
                                : '0'}
                            </td>
                            <td className="px-2 py-2">
                              <div className="mx-auto w-20">
                                <input
                                  type="number"
                                  min="0"
                                  value={l.discount || ''}
                                  placeholder="0"
                                  onChange={e =>
                                    setItemDiscount(l, e.target.value)
                                  }
                                  className={`${cellInputCls} text-center`}
                                />
                              </div>
                            </td>
                            <td className="px-2 py-2">
                              <div className="relative mx-auto w-20">
                                <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[11px] text-gray-400">
                                  ৳
                                </span>
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={l.netPrice}
                                  onChange={e =>
                                    setDiscountPrice(l, e.target.value)
                                  }
                                  className={`${cellInputCls} pl-5 text-center font-medium`}
                                />
                              </div>
                            </td>
                            <td className="px-3 py-2 text-center text-xs font-medium text-gray-800">
                              {formatCurrency(l.lineTotal)}
                            </td>
                            <td className="py-2 pr-2 text-right">
                              <button
                                type="button"
                                onClick={() => removeItem(l.bookId)}
                                className="rounded-md p-1.5 text-gray-400 transition hover:bg-[#fef3f2] hover:text-[#d92d20]"
                                aria-label="Remove book"
                              >
                                <FiTrash2 size={14} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {lines.length > 0 && (
                <div className="flex justify-end gap-3 pr-6 text-xs font-semibold text-gray-800">
                  <span>Subtotal</span>
                  <span>{formatCurrency(totals.afterItems)}</span>
                </div>
              )}
             
            </div>
          </div>

          {/* 3. Payment */}
          <div className={cardCls}>
            {/* <CardHeader
              title="Payment"
              desc="Leave the amount blank for full payment. Add rows for split payments."
              right={
                <button
                  type="button"
                  onClick={() =>
                    setPayments(list => [...list, newPayment('cash')])
                  }
                  className={btnOutline}
                >
                  <FiPlus size={13} /> Add payment
                </button>
              }
            /> */}
            <div className="space-y-3 border-t border-gray-100 p-4">
              {payments.map((p, idx) => (
                <div
                  key={p.id}
                  className={`grid gap-2 rounded-lg border border-gray-200 p-2.5 ${
                    idx === 0
                      ? 'grid-cols-2 md:grid-cols-3 xl:grid-cols-[minmax(90px,1fr)_minmax(90px,1fr)_minmax(110px,1fr)_minmax(110px,1fr)_minmax(130px,1fr)_auto]'
                      : 'grid-cols-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]'
                  }`}
                >
                  <div>
                    <label className={labelCls}>Method</label>
                    <select
                      value={p.method}
                      onChange={e => {
                        const method = e.target.value;
                        patchPayment(p.id, {
                          method,
                          amount:
                            method === 'due'
                              ? '0'
                              : p.amount === '0'
                                ? ''
                                : p.amount,
                        });
                      }}
                      className={inputCls}
                    >
                      {PAYMENT_METHODS.map(pm => (
                        <option key={pm.id} value={pm.id}>
                          {pm.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Amount</label>
                    <input
                      ref={idx === 0 ? paidInputRef : undefined}
                      type="number"
                      min="0"
                      value={
                        p.amount !== ''
                          ? p.amount
                          : idx === 0 && !p.amountEdited && lines.length > 0
                            ? String(totals.afterItems)
                            : ''
                      }
                      onChange={e =>
                        patchPayment(p.id, {
                          amount: e.target.value,
                          amountEdited: true,
                        })
                      }
                      placeholder={idx === 0 ? String(netBill) : '0'}
                      className={`${inputCls} font-medium`}
                    />
                  </div>
                  {idx === 0 && (
                    <>
                      <div>
                        <label className={labelCls}>Previous due</label>
                        <input
                          type="text"
                          readOnly
                          value={previousDue}
                          className={`${inputCls} bg-gray-50 font-medium ${previousDue > 0 ? 'border-[#fda29b] text-[#d92d20]' : ''}`}
                        />
                        <p className="mt-0.5 text-[11px] text-gray-500">
                          {previousDue > 0
                            ? 'Enter a higher amount to pay this due too'
                            : 'No due on earlier orders'}
                        </p>
                      </div>
                      <div>
                        <label className={labelCls}>Current bill due</label>
                        <input
                          type="text"
                          readOnly
                          value={totalDue}
                          className={`${inputCls} bg-gray-50 font-medium ${totalDue > 0 ? 'border-[#fda29b] text-[#d92d20]' : ''}`}
                        />
                        <p className="mt-0.5 text-[11px] text-gray-500">
                          Total remaining after payment
                        </p>
                      </div>
                      <div>
                        <label className={labelCls}>Received by</label>
                        <div className="flex h-9 items-center rounded-lg bg-gray-50 px-3 text-sm text-gray-700">
                          {currentUser?.name || 'Counter Staff'}
                        </div>
                      </div>
                    </>
                  )}
                  {/* <div>
                    <label className={labelCls}>Transaction ID</label>
                    <input
                      type="text"
                      value={p.txnId}
                      onChange={e =>
                        patchPayment(p.id, { txnId: e.target.value })
                      }
                      placeholder="bKash / bank TrxID"
                      className={inputCls}
                    />
                  </div> */}
                  <div className="flex items-end">
                    <button
                      type="button"
                      disabled={payments.length === 1}
                      onClick={() => removePayment(p.id)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 transition hover:bg-[#fef3f2] hover:text-[#d92d20] disabled:opacity-30"
                      aria-label="Remove payment"
                    >
                      <FiTrash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}

              {/* <div>
                  <label className={labelCls}>Payment date</label>
                  <IconField icon={FiCalendar}>
                    <input
                      type="date"
                      value={paymentDate}
                      onChange={e => setPaymentDate(e.target.value)}
                      className={iconInputCls}
                    />
                  </IconField>
                </div>
                <div>
                  <label className={labelCls}>Reference</label>
                  <input
                    type="text"
                    value={paymentRef}
                    onChange={e => setPaymentRef(e.target.value)}
                    placeholder="Optional"
                    className={inputCls}
                  />
                </div> */}

              {/* <div>
                <label className={labelCls}>Note</label>
                <input
                  type="text"
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="Example: Banglabazar invoice"
                  className={inputCls}
                />
              </div> */}

              {overCredit && (
                <p className="flex items-center gap-2 rounded-lg bg-[#fef3f2] px-3 py-1.5 text-xs text-[#d92d20]">
                  <FiAlertTriangle size={13} /> Total due is above the retailer
                  credit limit of {formatCurrency(creditLimit)}.
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button type="button" onClick={saveDraft} className={btnOutline}>
              <FiSave size={14} /> Save Draft
            </button>
            <button type="button" onClick={resetForm} className={btnOutline}>
              <FiRotateCcw size={14} /> Clear Form
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={submitting}
              className={`${btnPrimary} hidden lg:inline-flex`}
            >
              <FiCheck size={15} />{' '}
              {submitting ? 'Creating Order...' : 'Confirm Order'}{' '}
              <Kbd>F8</Kbd>
            </button>
          </div>
        </div>

        {/* Bill Summary preview is disabled; the final memo appears after confirmation. */}
        {/* <aside className="min-w-0">
          <div className={cardCls}>
            <CardHeader
              title="Bill Summary"
              right={
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    paymentStatus === 'paid'
                      ? 'bg-[#ecfdf3] text-[#039855]'
                      : paymentStatus === 'partial'
                        ? 'bg-[#fffaeb] text-[#b54708]'
                        : 'bg-[#fef3f2] text-[#d92d20]'
                  }`}
                >
                  {paymentStatus === 'paid'
                    ? 'Paid'
                    : paymentStatus === 'partial'
                      ? 'Partial'
                      : 'Due'}
                </span>
              }
            />
            <div className="border-t border-gray-100 p-4">
              <div className="border-b border-black pb-2 text-center">
                {PUBLISHER.logo && (
                  <img
                    src={PUBLISHER.logo}
                    alt=""
                    className="mx-auto mb-1.5 h-8 object-contain"
                  />
                )}
                <h3 className="text-[22px] font-black leading-none text-gray-900">
                  {PUBLISHER.name}
                </h3>
                <p className="mt-1 text-[10px] text-gray-600">
                  {PUBLISHER.address}
                </p>
                <p className="text-[10px] text-gray-600">
                  Mobile: {PUBLISHER.phone} / {PUBLISHER.phoneSecondary}
                </p>
              </div>

              <dl className="space-y-0.5 py-2 text-[11px]">
                {[
                  ['Memo', orderNumber],
                  ['Date', orderDate],
                  ['Shop', shopName],
                  ['Phone', phone],
                  ['Address', address],
                  ['Merchant ID', PUBLISHER.merchantId],
                ].map(([k, v]) => (
                  <div key={k} className="flex gap-2">
                    <dt className="w-12 shrink-0 text-gray-500">{k}</dt>
                    <dd className="min-w-0 break-words font-bold text-gray-800">
                      {v || '—'}
                    </dd>
                  </div>
                ))}
              </dl>

              <div className="border-b border-black py-2 text-center text-[13px] font-bold">
                Invoice
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[300px] text-left text-[11px]">
                  <thead className="border-b border-black">
                    <tr className="font-semibold text-gray-700">
                      <th className="px-1.5 py-1.5">Sl</th>
                      <th className="px-1.5 py-1.5">Book</th>
                      <th className="px-1.5 py-1.5 text-right">Qty</th>
                      <th className="px-1.5 py-1.5 text-right">MRP</th>
                      <th className="px-1.5 py-1.5 text-right">Dis.</th>
                      <th className="px-1.5 py-1.5 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {lines.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-2 py-4 text-center text-gray-400"
                        >
                          No books added
                        </td>
                      </tr>
                    ) : (
                      lines.map((l, i) => (
                        <tr key={l.bookId}>
                          <td className="px-1.5 py-1.5 text-gray-500">
                            {i + 1}
                          </td>
                          <td className="px-1.5 py-1.5 font-medium text-gray-800">
                            {l.title}
                          </td>
                          <td className="px-1.5 py-1.5 text-right">{l.qty}</td>
                          <td className="px-1.5 py-1.5 text-right">
                            {l.price}
                          </td>
                          <td className="px-1.5 py-1.5 text-right">
                            {l.netPrice}
                          </td>
                          <td className="px-1.5 py-1.5 text-right font-medium">
                            {l.lineTotal}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="mt-3 text-[11px]">{breakdown}</div>

              <div className="mt-4 grid grid-cols-2 gap-6 pt-4 text-center text-[10px] text-gray-500">
                <div className="border-t border-gray-400 pt-1">
                  Customer acknowledgment
                </div>
                <div className="border-t border-gray-400 pt-1">
                  Authorized signature
                </div>
              </div>
              <p className="mt-2 text-[10px] leading-4 text-gray-400">
                Terms: Sold books are not returnable without a valid memo. Dues
                must be cleared within the agreed period.
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={saveDraft}
                  className={btnOutline}
                >
                  <FiSave size={14} /> Save Draft
                </button>
                <button
                  type="button"
                  onClick={resetForm}
                  className={btnOutline}
                >
                  <FiRotateCcw size={14} /> Clear Form
                </button>
              </div>

              <div className="mt-2">
                <button
                  type="button"
                  onClick={handleConfirm}
                  disabled={submitting}
                  className={`${btnPrimary} w-full`}
                >
                  <FiCheck size={15} />{' '}
                  {submitting ? 'Creating Order...' : 'Confirm Order'}{' '}
                  <Kbd>F8</Kbd>
                </button>
              </div>
            </div>
          </div>
        </aside> */}
      </div>

      {/* Mobile bottom bill bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white shadow-[0_-4px_12px_rgba(0,0,0,0.06)] lg:hidden">
        {mobileOpen && (
          <div className="max-h-[50vh] overflow-y-auto px-4 pt-3">
            {breakdown}
          </div>
        )}
        <div className="flex items-center gap-3 px-4 py-2.5">
          <button
            type="button"
            onClick={() => setMobileOpen(o => !o)}
            className="min-w-0 flex-1 text-left"
          >
            <span className="flex items-center gap-1 text-[11px] text-gray-500">
              Net bill · Due {formatCurrency(totalDue)}
              <FiChevronUp
                size={12}
                className={mobileOpen ? 'rotate-180' : ''}
              />
            </span>
            <span className="block truncate text-base font-semibold text-gray-900">
              {formatCurrency(netBill)}
            </span>
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={submitting}
            className={btnPrimary}
          >
            <FiCheck size={15} /> {submitting ? 'Saving...' : 'Confirm'}
          </button>
        </div>
      </div>

      {/* After confirming, the memo opens and goes straight to print */}
      {completedOrder &&
        createPortal(
          <div id="print-memo-root">
            {/* Print: hide the whole app, show only the memo/invoice */}
            <style>{`
              @page { size: A4; margin: 8mm; }
              @media print {
                body > *:not(#print-memo-root) { display: none !important; }
                html, body { height: auto !important; overflow: visible !important; background: #fff !important; }
                #print-memo-root, #print-memo-root * {
                  max-height: none !important;
                  overflow: visible !important;
                }
                #print-memo-root [class*="fixed"],
                #print-memo-root [class*="absolute"] {
                  position: static !important;
                  inset: auto !important;
                  background: transparent !important;
                  box-shadow: none !important;
                  backdrop-filter: none !important;
                }
                #print-memo-root button { display: none !important; }
              }
            `}</style>
            <CashMemoModal
              order={completedOrder}
              autoPrint
              onClose={() => setCompletedOrder(null)}
            />
          </div>,
          document.body,
        )}

      <AddShopModal
        isOpen={isAddShopOpen}
        onClose={() => setIsAddShopOpen(false)}
        onCreated={async createdShop => {
          try {
            const res = await counterSalesApi.getShopOptions();
            const list = Array.isArray(res?.data) ? res.data : [];
            setShopOptions(list);
            const matched =
              (createdShop?.id &&
                list.find(s => String(s.id) === String(createdShop.id))) ||
              list.find(
                s =>
                  createdShop?.name &&
                  String(s.name).toLowerCase() ===
                    String(createdShop.name).toLowerCase(),
              ) ||
              createdShop;
            if (matched?.id) {
              selectShopOption(matched);
            }
          } catch {
            if (createdShop?.id) {
              setShopOptions(prev => [createdShop, ...prev]);
              selectShopOption(createdShop);
            }
          }
        }}
      />
    </div>
  );
}
