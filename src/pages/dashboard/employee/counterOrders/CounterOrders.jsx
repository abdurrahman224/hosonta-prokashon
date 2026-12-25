import { useCallback, useEffect, useMemo, useState } from 'react';
import { FiCalendar, FiEye, FiPlus, FiPrinter, FiShoppingBag, FiX } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import Pagination from '../../../../components/common/Pagination';
import AddShopModal from '../../../../components/dashboard/AddShopModal';
import DataTable from '../../../../components/dashboard/DataTable';
import { counterSalesApi } from '../../../../features/dashboard/counterSales/counterSalesApi';
import { formatCurrency, toEnglishDigits } from '../../../../utils/format';
import { getKpiTone } from '../../../../utils/statCardTones';
import ShopManagement from '../../admin/ShopManagement';
import CashMemoModal from './CashMemoModal';
import OrderDetailsModal from './OrderDetailsModal';

const TODAY_DATE = new Date().toISOString().slice(0, 10);

const orderDay = order =>
  String(order.createdAt || order.date || order.orderDate || '').slice(0, 10);

const shiftDay = (day, delta) => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
};

const formatDay = day =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

export default function CounterOrders() {
  const [activeMainTab, setActiveMainTab] = useState('orders'); // 'orders' | 'shops'
  const [isAddShopOpen, setIsAddShopOpen] = useState(false);

  const [orders, setOrders] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [statusFilter, setStatusFilter] = useState('all'); // 'all', 'today', 'paid', 'due'
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [selectedDetailsOrder, setSelectedDetailsOrder] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [selectedInvoiceOrder, setSelectedInvoiceOrder] = useState(null);

  const todayStr = TODAY_DATE;

  const refreshOrders = useCallback(
    async (targetPage = page, targetLimit = limit, targetTab = statusFilter) => {
      setLoading(true);
      setError('');
      try {
        const res = await counterSalesApi.getCounterOrders({
          page: targetPage,
          limit: targetLimit,
          tab: targetTab,
        });
        setOrders(Array.isArray(res?.data) ? res.data : []);
        setMeta(res?.meta || null);
      } catch (err) {
        setError(err?.message || 'Failed to load counter orders.');
      } finally {
        setLoading(false);
      }
    },
    [limit, page, statusFilter],
  );

  useEffect(() => {
    let active = true;
    counterSalesApi
      .getCounterOrders({ page, limit, tab: statusFilter })
      .then(res => {
        if (!active) return;
        setOrders(Array.isArray(res?.data) ? res.data : []);
        setMeta(res?.meta || null);
        setError('');
      })
      .catch(err => {
        if (!active) return;
        setError(err?.message || 'Failed to load counter orders.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [limit, page, statusFilter]);

  const openOrderModal = useCallback(async (order, mode = 'details') => {
    if (mode === 'invoice') {
      setSelectedInvoiceOrder(order);
    } else {
      setSelectedDetailsOrder(order);
      setDetailsLoading(true);
    }

    try {
      const res = await counterSalesApi.getCounterOrderById(order.id);
      if (res?.data) {
        if (mode === 'invoice') {
          setSelectedInvoiceOrder(res.data);
        } else {
          setSelectedDetailsOrder(res.data);
        }
      }
    } catch {
      // Keep list row data if detail request fails
    } finally {
      if (mode === 'details') {
        setDetailsLoading(false);
      }
    }
  }, []);

  const hasRange = Boolean(dateFrom || dateTo);
  const rangeLabel = !hasRange
    ? ''
    : dateFrom && dateTo
      ? dateFrom === dateTo
        ? formatDay(dateFrom)
        : `${formatDay(dateFrom)} – ${formatDay(dateTo)}`
      : dateFrom
        ? `From ${formatDay(dateFrom)}`
        : `Up to ${formatDay(dateTo)}`;

  // Filter current page rows by date picker if active
  const dateOrders = useMemo(
    () =>
      hasRange
        ? orders.filter(o => {
            const day = orderDay(o);
            if (!day) return false;
            if (dateFrom && day < dateFrom) return false;
            if (dateTo && day > dateTo) return false;
            return true;
          })
        : orders,
    [dateFrom, dateTo, hasRange, orders],
  );

  // KPI stats directly from GET /counter-orders meta.stats
  const apiStats = meta?.stats || {};
  const todaySales = Number(apiStats.todaySales ?? 0);
  const memosToday = Number(apiStats.memosToday ?? 0);
  const todayCommission = Number(apiStats.todayCommission ?? 0);
  const totalCounterOrders = Number(
    apiStats.totalCounterOrders ?? meta?.total ?? orders.length,
  );

  const tabs = useMemo(
    () => [
      {
        id: 'all',
        label: 'All Orders',
        count: statusFilter === 'all' ? (meta?.total ?? dateOrders.length) : undefined,
      },
      {
        id: 'today',
        label: 'Today',
        count: statusFilter === 'today' ? (meta?.total ?? dateOrders.length) : undefined,
      },
      {
        id: 'paid',
        label: 'Paid',
        count: statusFilter === 'paid' ? (meta?.total ?? dateOrders.length) : undefined,
      },
      {
        id: 'due',
        label: 'Due',
        count: statusFilter === 'due' ? (meta?.total ?? dateOrders.length) : undefined,
      },
    ],
    [dateOrders.length, meta?.total, statusFilter],
  );

  const dateSummary = useMemo(() => {
    if (!hasRange) return null;
    return {
      count: dateOrders.length,
      sales: dateOrders.reduce(
        (sum, o) => sum + Number(o.totalAmount ?? o.total ?? o.netAmount ?? 0),
        0,
      ),
    };
  }, [dateOrders, hasRange]);

  const setRange = (from, to) => {
    setDateFrom(from);
    setDateTo(to);
    if (statusFilter === 'today') {
      setLoading(true);
      setStatusFilter('all');
      setPage(1);
    }
  };

  const changeFrom = value => {
    setRange(value, value && dateTo && value > dateTo ? value : dateTo);
  };

  const changeTo = value => {
    setRange(value && dateFrom && value < dateFrom ? value : dateFrom, value);
  };

  const presets = [
    { id: 'today', label: 'Today', from: todayStr, to: todayStr },
    {
      id: '7d',
      label: 'Last 7 days',
      from: shiftDay(todayStr, -6),
      to: todayStr,
    },
    {
      id: '30d',
      label: 'Last 30 days',
      from: shiftDay(todayStr, -29),
      to: todayStr,
    },
    {
      id: 'month',
      label: 'This month',
      from: `${todayStr.slice(0, 8)}01`,
      to: todayStr,
    },
  ];

  const columns = useMemo(
    () => [
      {
        key: 'shopName',
        header: 'Wholesale Name',
        sortable: true,
        sortValue: order =>
          order.shop?.name || order.shopName || order.customerName || '',
        render: order => {
          const shopName =
            order.shop?.name || order.shopName || order.customerName || '—';
          // Receiver / representative name is not needed for counter sales.
          return (
            <div>
              <span className="block font-semibold text-slate-800">
                {shopName}
              </span>
              {/* Receiver / representative name is not needed for counter sales.
              {repName && (
                <span className="mt-0.5 block text-[11px] text-slate-400">
                  Rep: {repName}
                </span>
              )}
              */}
            </div>
          );
        },
      },
      {
        key: 'id',
        header: 'Order ID',
        sortable: true,
        sortValue: order => order.orderNo || order.orderNumber || order.id,
        render: order => (
          <span className="whitespace-nowrap font-medium text-slate-600">
            {order.orderNo || order.orderNumber || order.id}
          </span>
        ),
      },
      {
        key: 'phone',
        header: 'Phone',
        render: order => (
          <span className="whitespace-nowrap font-normal text-slate-600">
            {toEnglishDigits(order.shop?.phone || order.phone) || '—'}
          </span>
        ),
      },
      {
        key: 'commission',
        header: 'Commission',
        align: 'center',
        sortable: true,
        sortValue: order =>
          Number(order.commissionRate ?? order.commission ?? 0),
        render: order => {
          const commissionPct = Number(
            order.commissionRate ?? order.commission ?? 0,
          );
          return (
            <span className="inline-block whitespace-nowrap rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
              {commissionPct}%
            </span>
          );
        },
      },
      {
        key: 'total',
        header: 'Total Amount',
        align: 'center',
        sortable: true,
        sortValue: order =>
          Number(order.totalAmount ?? order.total ?? order.netAmount ?? 0),
        render: order => (
          <span className="whitespace-nowrap text-sm font-semibold text-slate-900">
            {formatCurrency(
              Number(order.totalAmount ?? order.total ?? order.netAmount ?? 0),
            )}
          </span>
        ),
      },
      {
        key: 'paymentStatus',
        header: 'Payment Status',
        align: 'center',
        render: order => {
          const total = Number(
            order.totalAmount ?? order.total ?? order.netAmount ?? 0,
          );
          const paid = Number(order.paidAmount ?? order.amountPaid ?? 0);
          const due = Number(order.dueAmount ?? Math.max(0, total - paid));
          const rawStatus = String(order.paymentStatus || '').toUpperCase();
          const status =
            rawStatus === 'PAID' || rawStatus === 'DUE' || rawStatus === 'PARTIAL'
              ? rawStatus
              : due <= 0
                ? 'PAID'
                : paid > 0
                  ? 'PARTIAL'
                  : 'DUE';

          return (
            <span
              className={`inline-block rounded-full px-3 py-0.5 text-xs font-medium ${
                status === 'PAID'
                  ? 'bg-emerald-50 text-emerald-600'
                  : status === 'DUE'
                    ? 'bg-rose-50 text-rose-600'
                    : 'bg-amber-50 text-amber-600'
              }`}
            >
              {status === 'PAID'
                ? 'Paid'
                : status === 'DUE'
                  ? 'Due'
                  : 'Partial'}
            </span>
          );
        },
      },
      {
        key: 'actions',
        header: 'Actions',
        align: 'center',
        render: order => (
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                openOrderModal(order, 'details');
              }}
              className="p-1 text-slate-500 transition hover:text-dark"
              title="View details"
              aria-label="View details"
            >
              <FiEye size={16} />
            </button>

            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                openOrderModal(order, 'invoice');
              }}
              className="p-1 text-slate-600 transition hover:text-dark"
              title="Print memo"
              aria-label="Print memo"
            >
              <FiPrinter size={15} />
            </button>
          </div>
        ),
      },
    ],
    [openOrderModal],
  );

  return (
    <div className="space-y-6">
      {/* Top Header with Action Buttons */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold text-slate-900">
            Counter Sales & POS
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Showroom orders, retail shop invoices and POS management
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsAddShopOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-dark transition hover:border-slate-300"
          >
            <FiShoppingBag size={15} className="text-slate-700" />
            <span>Add Wholesale</span>
          </button>

          <Link
            to="/dashboard/counter-orders/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-dark shadow-xs transition hover:bg-primary-hover"
          >
            <FiPlus size={16} />
            <span>New Counter Order</span>
          </Link>
        </div>
      </div>

      {/* Main View Tabs */}
      <div className="flex rounded-xl border-b border-dark/10 bg-white px-3 shadow-2xs">
        <button
          type="button"
          onClick={() => setActiveMainTab('orders')}
          className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-bold transition ${
            activeMainTab === 'orders'
              ? 'border-primary text-dark'
              : 'border-transparent text-dark/60 hover:text-dark'
          }`}
        >
          <FiCalendar size={14} /> Counter Sales Invoices
        </button>
        <button
          type="button"
          onClick={() => setActiveMainTab('shops')}
          className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-bold transition ${
            activeMainTab === 'shops'
              ? 'border-primary text-dark'
              : 'border-transparent text-dark/60 hover:text-dark'
          }`}
        >
          <FiShoppingBag size={14} /> Wholesale Profiles
        </button>
      </div>

      {activeMainTab === 'shops' ? (
        <div className="pt-2">
          <ShopManagement embedded={true} />
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className={`rounded-2xl border p-4 ${getKpiTone(0).card}`}>
              <span className={`block text-xs font-medium ${getKpiTone(0).label}`}>
                Today's Sales
              </span>
              <div className="mt-1 flex items-baseline justify-between">
                <span className={`font-heading text-xl font-bold ${getKpiTone(0).value}`}>
                  {formatCurrency(todaySales)}
                </span>
                <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-white">
                  {memosToday} memos
                </span>
              </div>
            </div>

            <div className={`rounded-2xl border p-4 ${getKpiTone(1).card}`}>
              <span className={`block text-xs font-medium ${getKpiTone(1).label}`}>
                Today's Commission
              </span>
              <div className="mt-1">
                <span className={`font-heading text-xl font-bold ${getKpiTone(1).value}`}>
                  {formatCurrency(todayCommission)}
                </span>
              </div>
            </div>

            <div className={`rounded-2xl border p-4 ${getKpiTone(2).card}`}>
              <span className={`block text-xs font-medium ${getKpiTone(2).label}`}>
                Total Counter Orders
              </span>
              <div className="mt-1">
                <span className={`font-heading text-xl font-bold ${getKpiTone(2).value}`}>
                  {totalCounterOrders}
                </span>
              </div>
            </div>

            <div className={`rounded-2xl border p-4 ${getKpiTone(3).card}`}>
              <span className={`block text-xs font-medium ${getKpiTone(3).label}`}>
                POS Desk
              </span>
              <div className="mt-1 flex items-center justify-between">
                <span className="text-xs font-semibold text-emerald-200">
                  ● Active
                </span>
                <Link
                  to="/dashboard/counter-orders/new"
                  className="text-xs font-semibold text-white hover:underline"
                >
                  + Create Entry
                </Link>
              </div>
            </div>
          </div>

          {error && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => refreshOrders(page, limit, statusFilter)}
                className="rounded-lg bg-white px-3 py-1.5 font-semibold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100/50"
              >
                Retry
              </button>
            </div>
          )}

          {/* Delivery Activities heading + date range */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="font-heading text-lg font-bold text-slate-900">
                Delivery Activities
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Track your counter shipments and POS activities
              </p>
            </div>

            <div className="flex flex-wrap items-end gap-2">
              <label className="block">
                <span className="mb-1 block text-[11px] font-medium text-slate-500">
                  From
                </span>
                <span className="relative block">
                  <FiCalendar
                    size={14}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="date"
                    value={dateFrom}
                    max={dateTo || todayStr}
                    onChange={e => changeFrom(e.target.value)}
                    className="h-9 rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-blue-500"
                  />
                </span>
              </label>

              <span className="pb-2 text-sm text-slate-400">to</span>

              <label className="block">
                <span className="mb-1 block text-[11px] font-medium text-slate-500">
                  To
                </span>
                <span className="relative block">
                  <FiCalendar
                    size={14}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="date"
                    value={dateTo}
                    min={dateFrom || undefined}
                    max={todayStr}
                    onChange={e => changeTo(e.target.value)}
                    className="h-9 rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-blue-500"
                  />
                </span>
              </label>

              <div className="flex flex-wrap items-center gap-2">
                {presets.map(preset => {
                  const active = dateFrom === preset.from && dateTo === preset.to;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setRange(preset.from, preset.to)}
                      className={`h-9 rounded-lg px-3 text-xs font-semibold transition ${
                        active
                          ? 'bg-blue-600 text-white'
                          : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}

                {hasRange && (
                  <button
                    type="button"
                    onClick={() => setRange('', '')}
                    className="inline-flex h-9 items-center gap-1 rounded-lg px-3 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
                  >
                    <FiX size={13} /> Clear
                  </button>
                )}
              </div>
            </div>
          </div>

          {dateSummary && (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 rounded-xl border border-blue-100 bg-blue-50/60 px-4 py-2.5 text-sm text-slate-700">
              <span className="font-semibold text-slate-900">
                {rangeLabel}
                {dateFrom === todayStr && dateTo === todayStr && ' (Today)'}
              </span>
              <span>{dateSummary.count} orders</span>
              <span>
                Sales:{' '}
                <span className="font-semibold">
                  {formatCurrency(dateSummary.sales)}
                </span>
              </span>
            </div>
          )}

          {/* Reusable Clean Table Component */}
          <div className="space-y-2">
            <DataTable
              columns={columns}
              data={dateOrders}
              loading={loading}
              pagination={false}
              searchKeys={[
                'id',
                'orderNo',
                'orderNumber',
                'shop',
                'shopName',
                'customerName',
                'repName',
                'representative',
                'phone',
              ]}
              searchPlaceholder="Search shop, order ID, or phone..."
              tabs={tabs}
              activeTab={statusFilter}
              onTabChange={nextTab => {
                setLoading(true);
                setStatusFilter(nextTab);
                setPage(1);
              }}
              emptyMessage={
                hasRange
                  ? `No counter orders for ${rangeLabel}.`
                  : 'No counter orders found.'
              }
              onRowClick={order => openOrderModal(order, 'details')}
            />

            {meta && (
              <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                <Pagination
                  currentPage={meta.page || page}
                  totalPages={meta.totalPages || 1}
                  totalItems={meta.total ?? dateOrders.length}
                  pageSize={meta.limit || limit}
                  onPageChange={nextPage => {
                    setLoading(true);
                    setPage(nextPage);
                  }}
                  onPageSizeChange={nextLimit => {
                    setLoading(true);
                    setLimit(nextLimit);
                    setPage(1);
                  }}
                  itemLabel="orders"
                />
              </div>
            )}
          </div>
        </>
      )}

      {/* Modals */}
      {selectedDetailsOrder && (
        <OrderDetailsModal
          order={selectedDetailsOrder}
          loading={detailsLoading}
          onClose={() => setSelectedDetailsOrder(null)}
          onPrint={() => setSelectedInvoiceOrder(selectedDetailsOrder)}
          onPaymentAdded={async orderId => {
            try {
              const res = await counterSalesApi.getCounterOrderById(orderId);
              if (res?.data) {
                setSelectedDetailsOrder(res.data);
              }
            } catch {
              // Ignore transient detail refresh error
            }
            await refreshOrders(page, limit, statusFilter);
          }}
        />
      )}

      {selectedInvoiceOrder && (
        <CashMemoModal
          order={selectedInvoiceOrder}
          onClose={() => setSelectedInvoiceOrder(null)}
        />
      )}

      {/* Add Shop Modal */}
      <AddShopModal
        isOpen={isAddShopOpen}
        onClose={() => setIsAddShopOpen(false)}
        onCreated={() => {
          setActiveMainTab('shops');
        }}
      />
    </div>
  );
}
