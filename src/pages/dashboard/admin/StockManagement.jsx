import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  FiAlertTriangle,
  FiBell,
  FiBox,
  FiClock,
  FiDownload,
  FiEdit2,
  FiMinus,
  FiPlus,
  FiX,
  FiXCircle,
} from 'react-icons/fi';
import Pagination from '../../../components/common/Pagination';
import DataTable from '../../../components/dashboard/DataTable';
import PageHeader from '../../../components/dashboard/PageHeader';
import { createBookCost } from '../../../features/dashboard/admin/costsApi';
import { booksApi } from '../../../features/dashboard/books/booksApi';
import { stockApi } from '../../../features/dashboard/stock/stockApi';
import { getKpiTone } from '../../../utils/statCardTones';

/* ---------- helpers ---------- */

const STATUS_STYLE = {
  IN_STOCK: {
    label: 'In Stock',
    badge: 'bg-emerald-50 text-emerald-700',
    bar: 'bg-emerald-500',
  },
  LOW_STOCK: {
    label: 'Low Stock',
    badge: 'bg-amber-50 text-amber-700',
    bar: 'bg-amber-500',
  },
  OUT_OF_STOCK: {
    label: 'Out of Stock',
    badge: 'bg-rose-50 text-rose-700',
    bar: 'bg-rose-500',
  },
};

const MOVEMENT_TYPES_IN = [
  { value: 'PURCHASE', label: 'Purchase / New Shipment' },
  { value: 'RETURN', label: 'Customer Return' },
  { value: 'ADJUSTMENT', label: 'Stock Correction' },
];

const MOVEMENT_TYPES_OUT = [
  { value: 'ADJUSTMENT', label: 'Stock Correction' },
  { value: 'DAMAGE', label: 'Damaged / Lost' },
  { value: 'SALE', label: 'Manual Sale' },
];

const OUT_MOVEMENT_TYPES = new Set([
  'SALE',
  'COUNTER_SALE',
  'ONLINE_SALE',
  'DAMAGE',
  'OUT',
  'REMOVAL',
]);

const getItemStatus = item => {
  const raw = String(item?.status || '').toUpperCase();
  if (STATUS_STYLE[raw]) return raw;
  const stock = Number(item?.currentStock ?? 0);
  const limit = Number(item?.alertLimit ?? 0);
  if (stock <= 0) return 'OUT_OF_STOCK';
  if (stock <= limit) return 'LOW_STOCK';
  return 'IN_STOCK';
};

const isOutMovement = entry => {
  if (entry?.direction) {
    return String(entry.direction).toLowerCase() === 'out';
  }
  if (Number(entry?.quantity) < 0) return true;
  return OUT_MOVEMENT_TYPES.has(String(entry?.type || '').toUpperCase());
};

const getMovementBadge = type => {
  const upper = String(type || 'ADJUSTMENT').toUpperCase();
  if (upper === 'PURCHASE') return 'bg-emerald-50 text-emerald-700';
  if (upper === 'RETURN') return 'bg-sky-50 text-sky-700';
  if (upper === 'COUNTER_SALE') return 'bg-violet-50 text-violet-700';
  if (upper === 'ONLINE_SALE' || upper === 'SALE')
    return 'bg-sky-50 text-sky-700';
  if (upper === 'DAMAGE') return 'bg-rose-50 text-rose-700';
  return 'bg-slate-100 text-slate-600';
};

const money = value =>
  Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });

const formatDate = value => {
  if (!value) return 'N/A';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'N/A';
  return date.toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const downloadCsv = rows => {
  const header = [
    'Title',
    'Author',
    'Category',
    'SKU/ISBN',
    'Unit Price',
    'Current Stock',
    'Alert Limit',
    'Status',
    'Stock Value',
    'Last Updated',
  ];
  const escape = value => `"${String(value ?? '').replace(/"/g, '""')}"`;
  const lines = rows.map(item => {
    const statusKey = getItemStatus(item);
    return [
      item.book?.title || '',
      item.book?.author || '',
      item.category?.nameBn || item.category?.nameEn || '',
      item.sku || '',
      item.unitPrice ?? '',
      item.currentStock ?? 0,
      item.alertLimit ?? 0,
      STATUS_STYLE[statusKey]?.label || statusKey,
      item.stockValue ??
        Number(item.unitPrice || 0) * Number(item.currentStock || 0),
      item.lastUpdated ? formatDate(item.lastUpdated) : 'N/A',
    ]
      .map(escape)
      .join(',');
  });
  const blob = new Blob([[header.map(escape).join(','), ...lines].join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `stock-inventory-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
};

/* ---------- page ---------- */

function AdminStockManagement() {
  const [view, setView] = useState('inventory'); // 'inventory' | 'alerts' | 'history'

  // Stock list state (GET /stock)
  const [stockItems, setStockItems] = useState([]);
  const [stockMeta, setStockMeta] = useState(null);
  const [stockPage, setStockPage] = useState(1);
  const [stockLimit, setStockLimit] = useState(20);
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'in_stock' | 'low_stock' | 'out_of_stock'
  const [categoryId, setCategoryId] = useState('all');
  const [stockLoading, setStockLoading] = useState(true);
  const [stockError, setStockError] = useState('');

  // Summary state (GET /stock/summary)
  const [summary, setSummary] = useState({
    totalTitles: 0,
    totalUnits: 0,
    inventoryValue: '0',
    lowStock: 0,
    outOfStock: 0,
    tabCounts: {
      all: 0,
      in_stock: 0,
      low_stock: 0,
      out_of_stock: 0,
    },
  });

  // Alerts state (GET /stock/alerts)
  const [alerts, setAlerts] = useState({ lowStock: [], outOfStock: [] });
  const [alertsLoading, setAlertsLoading] = useState(false);

  // History state (GET /stock/history)
  const [historyItems, setHistoryItems] = useState([]);
  const [historyMeta, setHistoryMeta] = useState(null);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyLimit, setHistoryLimit] = useState(20);
  const [historyFilter, setHistoryFilter] = useState('all'); // 'all' | 'in' | 'out'
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');

  // Book ID fallback lookup map (sku/title -> bookId)
  const [booksLookup, setBooksLookup] = useState([]);

  // Modals & action loading
  const [selectedItem, setSelectedItem] = useState(null);
  const [alertTarget, setAlertTarget] = useState(null);
  const [historyTarget, setHistoryTarget] = useState(null);
  const [adjustingKey, setAdjustingKey] = useState('');

  const resolveBookId = useCallback(
    item => {
      if (!item) return '';
      if (item.bookId) return item.bookId;
      if (item.book?.id) return item.book.id;
      if (item.id) return item.id;
      const sku = String(item.sku || '').trim();
      const title = String(item.book?.title || '')
        .trim()
        .toLowerCase();
      const matched = booksLookup.find(
        b =>
          (sku && String(b.sku || '').trim() === sku) ||
          (title && String(b.title || '').trim().toLowerCase() === title),
      );
      return matched?.id || '';
    },
    [booksLookup],
  );

  // Initial lookup + summary + alerts fetch
  useEffect(() => {
    let active = true;
    Promise.all([
      stockApi.getStockSummary(),
      stockApi.getStockAlerts(),
      booksApi.getBooks({ page: 1, limit: 100 }).catch(() => null),
    ])
      .then(([summaryRes, alertsRes, booksRes]) => {
        if (!active) return;
        if (summaryRes?.data) setSummary(summaryRes.data);
        if (alertsRes?.data) {
          setAlerts({
            lowStock: Array.isArray(alertsRes.data.lowStock)
              ? alertsRes.data.lowStock
              : [],
            outOfStock: Array.isArray(alertsRes.data.outOfStock)
              ? alertsRes.data.outOfStock
              : [],
          });
        }
        if (Array.isArray(booksRes?.data)) {
          setBooksLookup(booksRes.data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Fetch stock list when page/limit/tab changes
  useEffect(() => {
    let active = true;
    stockApi
      .getStock({ page: stockPage, limit: stockLimit, tab: activeTab })
      .then(res => {
        if (!active) return;
        setStockItems(Array.isArray(res?.data) ? res.data : []);
        setStockMeta(res?.meta || null);
        setStockError('');
      })
      .catch(err => {
        if (!active) return;
        setStockError(err?.message || 'Failed to load stock inventory.');
      })
      .finally(() => {
        if (active) setStockLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeTab, stockLimit, stockPage]);

  // Fetch stock history when history page/limit changes or modal opens
  useEffect(() => {
    let active = true;
    stockApi
      .getStockHistory({ page: historyPage, limit: historyLimit })
      .then(res => {
        if (!active) return;
        setHistoryItems(Array.isArray(res?.data) ? res.data : []);
        setHistoryMeta(res?.meta || null);
        setHistoryError('');
      })
      .catch(err => {
        if (!active) return;
        setHistoryError(err?.message || 'Failed to load stock history.');
      })
      .finally(() => {
        if (active) setHistoryLoading(false);
      });
    return () => {
      active = false;
    };
  }, [historyLimit, historyPage]);

  const refreshAllStockData = useCallback(async () => {
    try {
      const [stockRes, summaryRes, alertsRes, historyRes] = await Promise.all([
        stockApi.getStock({ page: stockPage, limit: stockLimit, tab: activeTab }),
        stockApi.getStockSummary(),
        stockApi.getStockAlerts(),
        stockApi.getStockHistory({ page: historyPage, limit: historyLimit }),
      ]);
      setStockItems(Array.isArray(stockRes?.data) ? stockRes.data : []);
      setStockMeta(stockRes?.meta || null);
      if (summaryRes?.data) setSummary(summaryRes.data);
      if (alertsRes?.data) {
        setAlerts({
          lowStock: Array.isArray(alertsRes.data.lowStock)
            ? alertsRes.data.lowStock
            : [],
          outOfStock: Array.isArray(alertsRes.data.outOfStock)
            ? alertsRes.data.outOfStock
            : [],
        });
      }
      setHistoryItems(Array.isArray(historyRes?.data) ? historyRes.data : []);
      setHistoryMeta(historyRes?.meta || null);
    } catch {
      // Keep current state if background refresh fails
    }
  }, [activeTab, historyLimit, historyPage, stockLimit, stockPage]);

  const refreshAlerts = async () => {
    setAlertsLoading(true);
    try {
      const res = await stockApi.getStockAlerts();
      if (res?.data) {
        setAlerts({
          lowStock: Array.isArray(res.data.lowStock) ? res.data.lowStock : [],
          outOfStock: Array.isArray(res.data.outOfStock)
            ? res.data.outOfStock
            : [],
        });
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to refresh stock alerts.');
    } finally {
      setAlertsLoading(false);
    }
  };

  const quickAdjustStock = async (item, delta) => {
    const bookId = resolveBookId(item);
    if (!bookId) {
      toast.error('Book ID not found for this item.');
      return;
    }
    const key = item.sku || bookId;
    setAdjustingKey(key);
    try {
      await stockApi.createStockMovement(bookId, {
        type: delta > 0 ? 'PURCHASE' : 'ADJUSTMENT',
        quantity: Math.abs(delta),
        direction: delta > 0 ? 'in' : 'out',
        note:
          delta > 0
            ? `Quick stock increment (+${delta})`
            : `Quick stock decrement (${delta})`,
      });
      toast.success(
        `${item.book?.title || 'Book'}: stock ${delta > 0 ? 'increased' : 'decreased'} to ${Math.max(0, Number(item.currentStock || 0) + delta)}.`,
      );
      await refreshAllStockData();
    } catch (err) {
      toast.error(err?.message || 'Failed to update stock.');
    } finally {
      setAdjustingKey('');
    }
  };

  const handleModalAdjustStock = async ({
    type,
    quantity,
    direction,
    note,
    costAmount,
  }) => {
    const bookId = resolveBookId(selectedItem);
    if (!bookId) {
      toast.error('Book ID not found for this item.');
      return false;
    }
    try {
      await stockApi.createStockMovement(bookId, {
        type,
        quantity,
        direction,
        note,
      });
    } catch (err) {
      toast.error(err?.message || 'Failed to update stock.');
      return false;
    }

    setSelectedItem(null);
    if (costAmount) {
      try {
        await createBookCost({
          bookId,
          productionType: 'FULL',
          amount: Number(costAmount),
          date: new Date().toLocaleDateString('en-CA'),
          note,
        });
        toast.success('Stock and batch cost added successfully.');
      } catch (err) {
        toast.error(
          `Stock was updated, but its cost was not saved: ${err?.message || 'Unable to add cost.'}`,
        );
      }
    } else {
      toast.success('Stock updated successfully.');
    }

    await refreshAllStockData();
    return true;
  };

  const handleUpdateAlertLimit = async (item, nextLimit) => {
    const bookId = resolveBookId(item);
    if (!bookId) {
      toast.error('Book ID not found for this item.');
      return false;
    }
    try {
      await stockApi.updateStockAlertLimit(bookId, nextLimit);
      toast.success('Alert limit updated successfully.');
      setAlertTarget(null);
      await refreshAllStockData();
      return true;
    } catch (err) {
      toast.error(err?.message || 'Failed to update alert limit.');
      return false;
    }
  };

  const categories = useMemo(() => {
    const map = new Map();
    stockItems.forEach(item => {
      if (item.category?.id) {
        map.set(
          item.category.id,
          item.category.nameBn || item.category.nameEn || item.category.id,
        );
      }
    });
    return [...map.entries()].map(([id, label]) => ({ id, label }));
  }, [stockItems]);

  const displayedItems = useMemo(() => {
    if (categoryId === 'all') return stockItems;
    return stockItems.filter(item => item.category?.id === categoryId);
  }, [categoryId, stockItems]);

  const tabCounts = summary?.tabCounts || stockMeta?.tabCounts || {};
  const tabs = [
    {
      id: 'all',
      label: 'All Books',
      count: tabCounts.all ?? summary.totalTitles ?? 0,
    },
    {
      id: 'in_stock',
      label: 'In Stock',
      count: tabCounts.in_stock ?? 0,
    },
    {
      id: 'low_stock',
      label: 'Low Stock',
      count: tabCounts.low_stock ?? summary.lowStock ?? 0,
    },
    {
      id: 'out_of_stock',
      label: 'Out of Stock',
      count: tabCounts.out_of_stock ?? summary.outOfStock ?? 0,
    },
  ];

  const alertsTotalCount =
    (alerts.lowStock?.length || 0) + (alerts.outOfStock?.length || 0);

  const filteredHistory = useMemo(
    () =>
      historyItems.filter(entry => {
        if (historyFilter === 'in') return !isOutMovement(entry);
        if (historyFilter === 'out') return isOutMovement(entry);
        return true;
      }),
    [historyFilter, historyItems],
  );

  const selectedBookHistory = useMemo(() => {
    if (!historyTarget) return [];
    const targetBookId = resolveBookId(historyTarget);
    const targetSku = String(historyTarget.sku || '').trim();
    const targetTitle = String(historyTarget.book?.title || '')
      .trim()
      .toLowerCase();
    return historyItems.filter(entry => {
      if (targetBookId && String(entry.bookId) === String(targetBookId)) {
        return true;
      }
      if (targetSku && String(entry.book?.sku || '').trim() === targetSku) {
        return true;
      }
      if (
        targetTitle &&
        String(entry.book?.title || '')
          .trim()
          .toLowerCase() === targetTitle
      ) {
        return true;
      }
      return false;
    });
  }, [historyItems, historyTarget, resolveBookId]);

  const inventoryColumns = [
    {
      key: 'book',
      header: 'Book Details',
      cellClassName: 'whitespace-nowrap',
      render: item => (
        <div className="flex items-center gap-3 whitespace-nowrap">
          {item.book?.cover ? (
            <img
              src={item.book.cover}
              alt=""
              className="h-11 w-8 shrink-0 rounded-lg object-cover shadow-2xs"
            />
          ) : (
            <span className="flex h-11 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
              <FiBox size={14} />
            </span>
          )}
          <div className="min-w-0">
            <p className="whitespace-nowrap font-semibold leading-5 text-slate-800">
              {item.book?.title || 'Untitled Book'}
            </p>
            <p className="whitespace-nowrap text-xs leading-5 text-slate-400">
              {item.book?.author || 'Unknown Author'}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'sku',
      header: 'SKU / ISBN',
      align: 'center',
      cellClassName: 'whitespace-nowrap',
      render: item => (
        <span className="whitespace-nowrap text-xs text-slate-500">
          {item.sku || 'N/A'}
        </span>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      cellClassName: 'whitespace-nowrap',
      render: item => (
        <span className="whitespace-nowrap text-xs text-slate-600">
          {item.category?.nameBn || item.category?.nameEn || 'N/A'}
        </span>
      ),
    },
    {
      key: 'unitPrice',
      header: 'Unit Price',
      align: 'center',
      cellClassName: 'whitespace-nowrap',
      sortValue: item => Number(item.unitPrice || 0),
      render: item =>
        item.unitPrice !== undefined ? money(item.unitPrice) : 'N/A',
    },
    {
      key: 'currentStock',
      header: 'Current Stock',
      align: 'center',
      cellClassName: 'whitespace-nowrap',
      sortValue: item => Number(item.currentStock || 0),
      render: item => {
        const currentStock = Number(item.currentStock || 0);
        const statusKey = getItemStatus(item);
        const limit = Number(item.alertLimit || 0);
        const percent = Math.min(
          100,
          limit > 0
            ? (currentStock / (limit * 2)) * 100
            : currentStock > 0
              ? 100
              : 0,
        );
        const busy = adjustingKey === (item.sku || resolveBookId(item));

        return (
          <div
            className="mx-auto w-28 whitespace-nowrap"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-center gap-2">
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={currentStock <= 0 || busy}
                  onClick={() => quickAdjustStock(item, -1)}
                  aria-label={`Decrease stock for ${item.book?.title || 'book'}`}
                  title="Decrease stock by 1"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <FiMinus size={12} />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedItem(item)}
                  title="Click for custom stock adjustment"
                  className="min-w-[2ch] text-center font-semibold text-slate-800 hover:text-primary-hover"
                >
                  {currentStock}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setSelectedItem(item)}
                  aria-label={`Increase stock for ${item.book?.title || 'book'}`}
                  title="Add stock and optional batch cost"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <FiPlus size={12} />
                </button>
              </div>
            </div>
            <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100">
              <div
                className={`h-1.5 rounded-full ${STATUS_STYLE[statusKey].bar}`}
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: 'alertLimit',
      header: 'Alert Limit',
      align: 'center',
      cellClassName: 'whitespace-nowrap',
      sortValue: item => Number(item.alertLimit || 0),
      render: item => (
        <button
          type="button"
          onClick={e => {
            e.stopPropagation();
            setAlertTarget(item);
          }}
          title="Click to update alert limit"
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
        >
          <span>{item.alertLimit ?? 0}</span>
          <FiEdit2 size={11} className="text-slate-400" />
        </button>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      cellClassName: 'whitespace-nowrap',
      sortValue: item => Number(item.currentStock || 0),
      render: item => {
        const statusKey = getItemStatus(item);
        const style = STATUS_STYLE[statusKey];
        return (
          <span
            className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${style.badge}`}
          >
            {style.label}
          </span>
        );
      },
    },
    {
      key: 'stockValue',
      header: 'Stock Value',
      align: 'center',
      cellClassName: 'whitespace-nowrap',
      sortValue: item =>
        Number(
          item.stockValue ??
            Number(item.unitPrice || 0) * Number(item.currentStock || 0),
        ),
      render: item =>
        money(
          item.stockValue ??
            Number(item.unitPrice || 0) * Number(item.currentStock || 0),
        ),
    },
    {
      key: 'lastUpdated',
      header: 'Last Updated',
      cellClassName: 'whitespace-nowrap',
      render: item => (
        <span className="whitespace-nowrap text-xs text-slate-500">
          {formatDate(item.lastUpdated)}
        </span>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Stock Management"
        description="Monitor inventory levels, stock value and every stock movement in one place."
      />

      {/* Summary KPIs (always visible across inventory & alerts) */}
      {view !== 'history' && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <SummaryCard
            icon={FiBox}
            label="Total Titles"
            value={summary.totalTitles ?? 0}
            toneIndex={0}
          />
          <SummaryCard
            icon={FiBox}
            label="Total Units"
            value={summary.totalUnits ?? 0}
            toneIndex={1}
          />
          <SummaryCard
            icon={FiBox}
            label="Inventory Value"
            value={money(summary.inventoryValue ?? 0)}
            toneIndex={2}
          />
          <SummaryCard
            icon={FiAlertTriangle}
            label="Low Stock"
            value={summary.lowStock ?? 0}
            toneIndex={3}
            onClick={() => {
              setView('inventory');
              setStockLoading(true);
              setActiveTab('low_stock');
              setStockPage(1);
            }}
          />
          <SummaryCard
            icon={FiXCircle}
            label="Out of Stock"
            value={summary.outOfStock ?? 0}
            toneIndex={4}
            onClick={() => {
              setView('inventory');
              setStockLoading(true);
              setActiveTab('out_of_stock');
              setStockPage(1);
            }}
          />
        </div>
      )}

      {/* View switch */}
      <div className="mt-5 flex w-fit flex-wrap gap-1 rounded-xl bg-slate-100 p-1 text-sm font-semibold">
        {[
          { id: 'inventory', label: 'Stock Inventory' },
          {
            id: 'alerts',
            label: `Stock Alerts${alertsTotalCount > 0 ? ` (${alertsTotalCount})` : ''}`,
          },
          { id: 'history', label: 'History' },
        ].map(item => (
          <button
            key={item.id}
            type="button"
            onClick={() => setView(item.id)}
            className={`rounded-lg px-4 py-2 transition ${
              view === item.id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {view === 'inventory' && (
        <>
          {stockError && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
              <span>{stockError}</span>
              <button
                type="button"
                onClick={refreshAllStockData}
                className="rounded-lg bg-white px-3 py-1.5 font-semibold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100/50"
              >
                Retry
              </button>
            </div>
          )}

          {/* Filters */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              Category
              <select
                value={categoryId}
                onChange={event => setCategoryId(event.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-blue-500"
              >
                <option value="all">All categories</option>
                {categories.map(cat => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => downloadCsv(displayedItems)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <FiDownload /> Export CSV
            </button>
          </div>

          <div className="mt-3 space-y-2">
            <DataTable
              title="Stock Inventory"
              subtitle="Stock level, value and status for every book in your catalog"
              loading={stockLoading}
              pagination={false}
              tabs={tabs}
              activeTab={activeTab}
              onTabChange={nextTab => {
                setStockLoading(true);
                setActiveTab(nextTab);
                setStockPage(1);
              }}
              data={displayedItems}
              onRowClick={item => setSelectedItem(item)}
              searchKeys={['book', 'sku', 'category', 'status']}
              searchPlaceholder="Search by title, author, category or SKU..."
              columns={inventoryColumns}
              rowActions={item => [
                {
                  label: 'Adjust Stock',
                  onClick: () => setSelectedItem(item),
                },
                {
                  label: 'Update Alert Limit',
                  onClick: () => setAlertTarget(item),
                },
                {
                  label: 'View History',
                  onClick: () => setHistoryTarget(item),
                },
              ]}
              emptyMessage="No books match the current filters."
            />

            {stockMeta && (
              <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                <Pagination
                  currentPage={stockMeta.page || stockPage}
                  totalPages={stockMeta.totalPages || 1}
                  totalItems={stockMeta.total ?? displayedItems.length}
                  pageSize={stockMeta.limit || stockLimit}
                  onPageChange={nextPage => {
                    setStockLoading(true);
                    setStockPage(nextPage);
                  }}
                  onPageSizeChange={nextLimit => {
                    setStockLoading(true);
                    setStockLimit(nextLimit);
                    setStockPage(1);
                  }}
                  itemLabel="books"
                />
              </div>
            )}
          </div>
        </>
      )}

      {view === 'alerts' && (
        <div className="mt-6 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading text-lg font-bold text-slate-900">
                Stock Alerts
              </h2>
              <p className="text-xs text-slate-500">
                Books currently out of stock or at or below their alert limit
              </p>
            </div>
            <button
              type="button"
              onClick={refreshAlerts}
              disabled={alertsLoading}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {alertsLoading ? 'Refreshing...' : 'Refresh Alerts'}
            </button>
          </div>

          <AlertsSection
            title="Out of Stock"
            badgeClass="bg-rose-50 text-rose-700"
            emptyText="No books are currently out of stock."
            items={alerts.outOfStock}
            onAdjust={setSelectedItem}
            onEditLimit={setAlertTarget}
          />

          <AlertsSection
            title="Low Stock"
            badgeClass="bg-amber-50 text-amber-700"
            emptyText="No books are currently below their alert limit."
            items={alerts.lowStock}
            onAdjust={setSelectedItem}
            onEditLimit={setAlertTarget}
          />
        </div>
      )}

      {view === 'history' && (
        <div className="mt-6 space-y-3">
          {historyError && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
              <span>{historyError}</span>
              <button
                type="button"
                onClick={refreshAllStockData}
                className="rounded-lg bg-white px-3 py-1.5 font-semibold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100/50"
              >
                Retry
              </button>
            </div>
          )}

          <HistoryTable
            entries={filteredHistory}
            loading={historyLoading}
            activeFilter={historyFilter}
            onFilterChange={setHistoryFilter}
          />

          {historyMeta && (
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
              <Pagination
                currentPage={historyMeta.page || historyPage}
                totalPages={historyMeta.totalPages || 1}
                totalItems={historyMeta.total ?? filteredHistory.length}
                pageSize={historyMeta.limit || historyLimit}
                onPageChange={nextPage => {
                  setHistoryLoading(true);
                  setHistoryPage(nextPage);
                }}
                onPageSizeChange={nextLimit => {
                  setHistoryLoading(true);
                  setHistoryLimit(nextLimit);
                  setHistoryPage(1);
                }}
                itemLabel="movements"
              />
            </div>
          )}
        </div>
      )}

      {selectedItem && (
        <StockAdjustModal
          item={selectedItem}
          onClose={() => setSelectedItem(null)}
          onSubmit={handleModalAdjustStock}
        />
      )}

      {alertTarget && (
        <AlertLimitModal
          item={alertTarget}
          onClose={() => setAlertTarget(null)}
          onSubmit={nextLimit => handleUpdateAlertLimit(alertTarget, nextLimit)}
        />
      )}

      {historyTarget && (
        <BookHistoryModal
          item={historyTarget}
          entries={selectedBookHistory}
          onClose={() => setHistoryTarget(null)}
        />
      )}
    </>
  );
}

/* ---------- small components ---------- */

function SummaryCard({ icon: Icon, label, value, toneIndex = 0, onClick }) {
  const Wrapper = onClick ? 'button' : 'div';
  const kpiTone = getKpiTone(toneIndex);
  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition ${kpiTone.card} ${onClick ? 'hover:opacity-95' : ''}`}
    >
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${kpiTone.icon}`}
      >
        <Icon size={18} />
      </span>
      <span>
        <span className={`block text-xs font-medium ${kpiTone.label}`}>
          {label}
        </span>
        <span className={`block font-heading text-lg font-bold ${kpiTone.value}`}>
          {value}
        </span>
      </span>
    </Wrapper>
  );
}

function AlertsSection({
  title,
  badgeClass,
  emptyText,
  items = [],
  onAdjust,
  onEditLimit,
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <FiBell className="text-slate-500" size={16} />
          <h3 className="font-heading text-sm font-bold text-slate-900">
            {title}
          </h3>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badgeClass}`}
        >
          {items.length} books
        </span>
      </div>

      {items.length === 0 ? (
        <p className="px-5 py-6 text-center text-xs text-slate-400">
          {emptyText}
        </p>
      ) : (
        <div className="divide-y divide-slate-100">
          {items.map((item, idx) => (
            <div
              key={item.sku || item.book?.title || idx}
              className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
            >
              <div className="flex min-w-0 items-center gap-3">
                {item.book?.cover ? (
                  <img
                    src={item.book.cover}
                    alt=""
                    className="h-11 w-8 shrink-0 rounded-lg object-cover"
                  />
                ) : (
                  <span className="flex h-11 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
                    <FiBox size={14} />
                  </span>
                )}
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-800">
                    {item.book?.title || 'Untitled Book'}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {[
                      item.book?.author,
                      item.sku,
                      item.category?.nameBn || item.category?.nameEn,
                    ]
                      .filter(Boolean)
                      .join(' • ')}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="text-right text-xs">
                  <p className="font-bold text-slate-900">
                    Stock: {item.currentStock ?? 0}
                  </p>
                  <p className="text-slate-500">
                    Alert limit: {item.alertLimit ?? 0}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onEditLimit(item)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Alert Limit
                </button>
                <button
                  type="button"
                  onClick={() => onAdjust(item)}
                  className="rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-dark hover:bg-primary-hover"
                >
                  Restock
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function HistoryTable({ entries, loading, activeFilter, onFilterChange }) {
  const filterOptions = [
    { id: 'all', label: 'All' },
    { id: 'in', label: 'Stock In' },
    { id: 'out', label: 'Stock Out' },
  ];

  const columns = [
    {
      key: 'createdAt',
      header: 'Date & Time',
      cellClassName: 'whitespace-nowrap',
      sortable: true,
      render: entry => (
        <span className="whitespace-nowrap text-slate-600">
          {formatDate(entry.createdAt)}
        </span>
      ),
    },
    {
      key: 'book',
      header: 'Book',
      cellClassName: 'whitespace-nowrap',
      render: entry => (
        <div className="whitespace-nowrap">
          <p className="font-semibold text-slate-800">
            {entry.book?.title || 'N/A'}
          </p>
          {entry.book?.sku && (
            <p className="text-[11px] text-slate-400">{entry.book.sku}</p>
          )}
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      cellClassName: 'whitespace-nowrap',
      render: entry => (
        <span
          className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${getMovementBadge(entry.type)}`}
        >
          {entry.type || 'ADJUSTMENT'}
        </span>
      ),
    },
    {
      key: 'createdBy',
      header: 'Updated By',
      cellClassName: 'whitespace-nowrap',
      render: entry => (
        <span className="whitespace-nowrap font-medium text-slate-700">
          {entry.createdBy?.name || 'System'}
        </span>
      ),
    },
    {
      key: 'note',
      header: 'Note / Reference',
      cellClassName: 'whitespace-nowrap',
      render: entry => (
        <span className="whitespace-nowrap text-slate-600">
          {entry.note || (entry.orderId ? `Order #${entry.orderId}` : '—')}
        </span>
      ),
    },
    {
      key: 'quantity',
      header: 'Qty',
      align: 'right',
      cellClassName: 'whitespace-nowrap',
      sortable: true,
      render: entry => {
        const out = isOutMovement(entry);
        const absQty = Math.abs(Number(entry.quantity || 0));
        return (
          <span
            className={`whitespace-nowrap font-bold ${out ? 'text-rose-600' : 'text-emerald-600'}`}
          >
            {out ? `-${absQty}` : `+${absQty}`}
          </span>
        );
      },
    },
    {
      key: 'balanceAfter',
      header: 'Balance After',
      width: '130px',
      align: 'center',
      render: entry => (
        <span className="whitespace-nowrap font-semibold text-slate-700">
          {entry.balanceAfter ?? 'N/A'}
        </span>
      ),
    },
  ];

  return (
    <DataTable
      title="Stock Movement History"
      subtitle="Review stock adjustments, purchases and sales movements"
      loading={loading}
      pagination={false}
      tabs={filterOptions}
      activeTab={activeFilter}
      onTabChange={onFilterChange}
      data={entries}
      searchKeys={['book', 'type', 'note', 'createdBy']}
      searchPlaceholder="Search movement..."
      selectable={false}
      columns={columns}
      emptyMessage="No stock movements found for this filter."
    />
  );
}

function BookHistoryModal({ item, entries, onClose }) {
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-dark/70 px-4 backdrop-blur-sm">
      <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-slate-400">Stock history</p>
            <h2 className="mt-0.5 font-heading text-xl font-bold text-slate-900">
              {item.book?.title || 'Book'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 text-slate-400 hover:text-slate-700"
          >
            <FiX size={18} />
          </button>
        </div>

        {entries.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">
            No stock adjustments recorded yet.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {entries.map(entry => {
              const out = isOutMovement(entry);
              const absQty = Math.abs(Number(entry.quantity || 0));
              return (
                <div
                  key={entry.id}
                  className="flex flex-wrap justify-between gap-2 py-3 text-xs md:text-sm"
                >
                  <div>
                    <p className="flex flex-wrap items-center gap-2 text-slate-700">
                      <span>{entry.note || entry.type}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${getMovementBadge(entry.type)}`}
                      >
                        {entry.type}
                      </span>
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-400">
                      <FiClock size={11} />
                      {formatDate(entry.createdAt)}
                      {entry.createdBy?.name && ` · by ${entry.createdBy.name}`}
                      {entry.balanceAfter !== undefined &&
                        ` · Balance: ${entry.balanceAfter}`}
                    </p>
                  </div>
                  <strong
                    className={
                      out
                        ? 'font-semibold text-rose-600'
                        : 'font-semibold text-emerald-600'
                    }
                  >
                    {out ? `-${absQty}` : `+${absQty}`}
                  </strong>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

const MODES = [
  { id: 'add', label: 'Add stock', icon: FiPlus },
  { id: 'remove', label: 'Remove stock', icon: FiMinus },
  { id: 'set', label: 'Set exact count', icon: FiBox },
];

function StockAdjustModal({ item, onClose, onSubmit }) {
  const [mode, setMode] = useState('add');
  const [movementType, setMovementType] = useState('PURCHASE');
  const [amount, setAmount] = useState('1');
  const [costAmount, setCostAmount] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const current = Number(item.currentStock || 0);
  const quantityNum = amount.trim() ? Number(amount) : Number.NaN;
  const canPreviewStock =
    Number.isInteger(quantityNum) && quantityNum >= (mode === 'set' ? 0 : 1);

  const delta =
    mode === 'add'
      ? quantityNum
      : mode === 'remove'
        ? -quantityNum
        : quantityNum - current;
  const newStock = current + delta;

  const typeOptions =
    delta >= 0 && mode !== 'remove' ? MOVEMENT_TYPES_IN : MOVEMENT_TYPES_OUT;
  const canAddBatchCost = mode === 'add' && movementType === 'PURCHASE';

  const changeMode = next => {
    setMode(next);
    setAmount(next === 'set' ? String(current) : '1');
    setMovementType(next === 'add' ? 'PURCHASE' : 'ADJUSTMENT');
  };

  const submit = async () => {
    const direction =
      mode === 'remove' || (mode === 'set' && quantityNum < current)
        ? 'out'
        : 'in';
    const movementQuantity =
      mode === 'set' && quantityNum >= 0
        ? Math.abs(quantityNum - current)
        : quantityNum;
    setSaving(true);
    try {
      await onSubmit({
        type: movementType,
        quantity: movementQuantity,
        direction,
        note,
        ...(canAddBatchCost && costAmount.trim() ? { costAmount } : {}),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-dark/70 px-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-slate-400">
              Adjust Stock Quantity
            </p>
            <h2 className="mt-0.5 font-heading text-xl font-bold text-slate-900">
              {item.book?.title || 'Book'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 text-slate-400 hover:text-slate-700"
          >
            <FiX size={18} />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center text-xs text-slate-500">
          <div>
            <p>Current</p>
            <p className="mt-0.5 text-base font-bold text-slate-900">
              {current}
            </p>
          </div>
          <div>
            <p>Alert limit</p>
            <p className="mt-0.5 text-base font-bold text-slate-900">
              {item.alertLimit ?? 'N/A'}
            </p>
          </div>
          <div>
            <p>After update</p>
            <p
              className={`mt-0.5 text-base font-bold ${
                newStock < 0
                  ? 'text-rose-600'
                  : delta === 0
                    ? 'text-slate-900'
                    : 'text-blue-600'
              }`}
            >
              {canPreviewStock ? newStock : 'N/A'}
            </p>
          </div>
        </div>

        <div className="mt-4 flex gap-1 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
          {MODES.map(m => (
            <button
              key={m.id}
              type="button"
              onClick={() => changeMode(m.id)}
              className={`flex flex-1 items-center justify-center gap-1 rounded-lg px-2 py-1.5 ${
                mode === m.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500'
              }`}
            >
              <m.icon size={12} /> {m.label}
            </button>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <label className="block text-xs font-semibold text-slate-700">
            {mode === 'set' ? 'New stock count' : 'Quantity'}
            <input
              type="number"
              value={amount}
              onChange={event => setAmount(event.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-[#E5A316]"
            />
          </label>

          <label className="block text-xs font-semibold text-slate-700">
            Movement Type
            <select
              value={movementType}
              onChange={event => setMovementType(event.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#E5A316]"
            >
              {typeOptions.map(opt => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {canAddBatchCost && (
          <label className="mt-4 block text-xs font-semibold text-slate-700">
            Total batch cost (৳, optional)
            <input
              type="number"
              step="any"
              value={costAmount}
              onChange={event => setCostAmount(event.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-[#E5A316]"
              placeholder="Cost for this entire stock batch"
            />
            <span className="mt-1 block font-normal text-slate-500">
              Saved as a full book production cost.
            </span>
          </label>
        )}

        <div className="mt-4">
          <p className="text-xs font-semibold text-slate-700">Note</p>
          <textarea
            value={note}
            onChange={event => setNote(event.target.value)}
            rows="2"
            aria-label="Note"
            className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-[#E5A316]"
            placeholder="Write a note for this stock movement..."
          />
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-dark shadow-xs hover:bg-primary-hover disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save stock'}
          </button>
        </div>
      </div>
    </div>
  );
}

function AlertLimitModal({ item, onClose, onSubmit }) {
  const [limit, setLimit] = useState(String(item.alertLimit ?? 5));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const parsed = Number(limit);
    if (!Number.isInteger(parsed) || parsed < 0) {
      setError('Enter a valid non-negative whole number.');
      return;
    }
    setSaving(true);
    await onSubmit(parsed);
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-dark/70 px-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-slate-400">
              Update Alert Limit
            </p>
            <h2 className="mt-0.5 font-heading text-lg font-bold text-slate-900">
              {item.book?.title || 'Book'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 text-slate-400 hover:text-slate-700"
          >
            <FiX size={18} />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-center text-xs text-slate-500">
          <div>
            <p>Current Stock</p>
            <p className="mt-0.5 text-base font-bold text-slate-900">
              {item.currentStock ?? 0}
            </p>
          </div>
          <div>
            <p>Current Limit</p>
            <p className="mt-0.5 text-base font-bold text-slate-900">
              {item.alertLimit ?? 0}
            </p>
          </div>
        </div>

        <label className="mt-4 block text-xs font-semibold text-slate-700">
          New Alert Limit
          <input
            type="number"
            min="0"
            value={limit}
            onChange={e => {
              setLimit(e.target.value);
              setError('');
            }}
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-[#E5A316]"
          />
        </label>

        {error && <p className="mt-2 text-xs text-rose-600">{error}</p>}

        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={saving}
            className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-dark shadow-xs hover:bg-primary-hover disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Limit'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default AdminStockManagement;
