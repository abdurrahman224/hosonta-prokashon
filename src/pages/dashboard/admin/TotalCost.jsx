import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  FiBookOpen,
  FiBriefcase,
  FiCalendar,
  FiChevronDown,
  FiChevronLeft,
  FiChevronRight,
  FiDownload,
  FiEdit2,
  FiPlus,
  FiPrinter,
  FiTrash2,
  FiTrendingDown,
  FiTrendingUp,
} from 'react-icons/fi';
import Skeleton from '../../../components/common/Skeleton';
import ConfirmModal from '../../../components/dashboard/ConfirmModal';
import DataTable from '../../../components/dashboard/DataTable';
import PageHeader from '../../../components/dashboard/PageHeader';
import { useAuth } from '../../../features/auth/useAuth';
import {
  createBookCost,
  createMarketingCost,
  createSalaryCost,
  deleteCost,
  getAllCosts,
  getBookProductionCosts,
  getCostBooks,
  getCostEmployees,
  getCostsSummary,
  updateCost,
} from '../../../features/dashboard/admin/costsApi';
import {
  COST_TYPES,
  getPreviousMonthStr,
} from '../../../utils/costStorage';
import {
  getExpenseProfiles,
  removeSyncedCostFromProfile,
  resolveProfileIdFromCategory,
  syncCostToExpenseProfile,
} from '../../../utils/costProfilesStorage';
import { formatCurrency } from '../../../utils/format';
import { getKpiTone } from '../../../utils/statCardTones';

const PRODUCTION_TYPE_LABELS = {
  BINDING: 'Binding',
  DESIGN: 'Design',
  EDITING: 'Editing',
  PRINTING: 'Printing',
  PAPER: 'Paper',
  OTHER: 'Other',
};

function toProductionType(label) {
  if (label === 'Cover & Design') return 'DESIGN';
  const normalized = String(label || 'OTHER')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_');
  return ['PRINTING', 'PAPER', 'BINDING', 'DESIGN', 'EDITING', 'OTHER'].includes(
    normalized,
  )
    ? normalized
    : 'OTHER';
}

function normalizeCostRecord(record, books, employees) {
  const recordCategory = [
    record.category,
    record.type,
    record.costType,
    record.expenseType,
  ]
    .filter(Boolean)
    .join(' ')
    .toUpperCase();
  const bookId =
    record.bookId?.id ??
    record.bookId?._id ??
    record.bookId ??
    record.book?.id ??
    record.book?._id;
  const employeeId =
    record.employeeId?.id ??
    record.employeeId?._id ??
    record.employeeId ??
    record.employee?.id ??
    record.employee?._id;
  let recordType;

  if (employeeId || /SALARY|EMPLOYEE/.test(recordCategory)) {
    recordType = 'employee';
  } else if (record.authorId || /AUTHOR|COMMISSION|ROYALTY/.test(recordCategory)) {
    recordType = 'author';
  } else if (record.productionType || /BOOK|PRODUCTION/.test(recordCategory)) {
    recordType = 'book';
  } else if (record.title || /MARKETING/.test(recordCategory)) {
    recordType = 'marketing';
  } else if (bookId) {
    recordType = 'book';
  } else {
    return null;
  }

  const date = String(record.date || record.createdAt || '').slice(0, 10);
  const relatedBook = books.find(book => String(book.id) === String(bookId));
  const relatedEmployee = employees.find(
    employee => String(employee.id) === String(employeeId),
  );
  const base = {
    ...record,
    id: record.id ?? record._id,
    recordType,
    amount: Number(record.amount || 0),
    date,
    note: record.note || '',
    bookId,
    bookName:
      record.bookName ||
      record.book?.title ||
      relatedBook?.title ||
      '',
  };

  if (recordType === 'book') {
    const productionType = String(record.productionType || record.costType || 'OTHER')
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_');
    return {
      ...base,
      costType:
        PRODUCTION_TYPE_LABELS[productionType] ||
        productionType.toLowerCase().replace(/(^|_)([a-z])/g, (_, sep, char) =>
          `${sep ? ' ' : ''}${char.toUpperCase()}`,
        ),
    };
  }
  if (recordType === 'employee') {
    return {
      ...base,
      employeeId,
      employeeName:
        record.employeeName || record.employee?.name || relatedEmployee?.name || 'Employee',
      expenseType: 'Salary',
    };
  }
  if (recordType === 'author') {
    return {
      ...base,
      authorName: record.authorName || record.author?.name || 'Author',
      method: record.method || '',
    };
  }
  return {
    ...base,
    channel: record.title || record.channel || 'Marketing',
    bookName: record.bookName || '',
  };
}

function exportCostReportCsv(month, summary, costs) {
  const escapeCell = value =>
    `"${String(value ?? '').replace(/"/g, '""')}"`;
  const rows = [
    ['Hosonta Prokashon - Monthly Cost Report', month],
    ['Book production', summary.bookCostTotal],
    ['Author commission', summary.authorCommissionTotal],
    ['Employee salary', summary.employeeExpenseTotal],
    ['Marketing', summary.marketingCostTotal],
    ['Grand total', summary.grandTotal],
    [],
    ['Category', 'Name', 'Amount', 'Date', 'Note'],
    ...costs.map(item => [
      item.recordType,
      item.bookName || item.employeeName || item.authorName || item.channel || '',
      item.amount,
      item.date,
      item.note,
    ]),
  ];
  const csv = `\uFEFF${rows.map(row => row.map(escapeCell).join(',')).join('\n')}`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Hosonta_Total_Cost_${month}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function TotalCost() {
  const { currentUser } = useAuth();

  // Current month default in YYYY-MM
  const [currentMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);

  // Active tab: 'book' | 'employee' | 'marketing'
  const [activeTab, setActiveTab] = useState('book');

  // Book tab: expanded books & search
  const [expandedBooks, setExpandedBooks] = useState({});
  const [bookSearch, setBookSearch] = useState('');
  const toggleBook = key =>
    setExpandedBooks(prev => ({ ...prev, [key]: !prev[key] }));

  // Trigger to re-fetch when changes occur
  const [refreshKey, setRefreshKey] = useState(0);
  const [apiData, setApiData] = useState({
    books: [],
    costs: [],
    bookProductionCosts: [],
    employees: [],
    summary: null,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const triggerRefresh = () => {
    setIsLoading(true);
    setLoadError('');
    setRefreshKey(prev => prev + 1);
  };

  // Books and employee options
  const allBooks = useMemo(
    () =>
      apiData.books.map(book => ({
        ...book,
        id: book.id ?? book._id,
        title: book.title || book.name || '',
      })),
    [apiData.books],
  );
  const allEmployees = apiData.employees;

  useEffect(() => {
    let active = true;

    Promise.all([
      getCostBooks(),
      getAllCosts(),
      getBookProductionCosts(),
      getCostEmployees(),
      getCostsSummary(),
    ])
      .then(([books, costs, bookProductionCosts, employees, summary]) => {
        if (active) {
          setApiData({ books, costs, bookProductionCosts, employees, summary });
        }
      })
      .catch(error => {
        if (!active) return;
        const message = error.message || 'Unable to load cost records.';
        setLoadError(message);
        toast.error(message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refreshKey]);

  const normalizedCosts = useMemo(
    () => {
      const costs = apiData.costs
        .map(record => normalizeCostRecord(record, allBooks, allEmployees))
        .filter(Boolean);
      const bookProductionCosts = apiData.bookProductionCosts
        .map(record => normalizeCostRecord(record, allBooks, allEmployees))
        .filter(Boolean);

      return [
        ...costs.filter(item => item.recordType !== 'book'),
        ...bookProductionCosts,
      ];
    },
    [apiData.bookProductionCosts, apiData.costs, allBooks, allEmployees],
  );
  const bookCosts = useMemo(
    () =>
      normalizedCosts.filter(
        item => item.recordType === 'book' && item.date.slice(0, 7) === selectedMonth,
      ),
    [normalizedCosts, selectedMonth],
  );
  const employeeExpenses = useMemo(
    () =>
      normalizedCosts.filter(
        item => item.recordType === 'employee' && item.date.slice(0, 7) === selectedMonth,
      ),
    [normalizedCosts, selectedMonth],
  );
  const marketingCosts = useMemo(
    () =>
      normalizedCosts.filter(
        item => item.recordType === 'marketing' && item.date.slice(0, 7) === selectedMonth,
      ),
    [normalizedCosts, selectedMonth],
  );

  const summary = useMemo(() => {
    const total = records =>
      records.reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const currentRecords = normalizedCosts.filter(
      item => item.date.slice(0, 7) === selectedMonth,
    );
    const previousMonth = getPreviousMonthStr(selectedMonth);
    const previousRecords = normalizedCosts.filter(
      item => item.date.slice(0, 7) === previousMonth,
    );
    const bookCostTotal = total(currentRecords.filter(item => item.recordType === 'book'));
    const authorCommissionTotal = total(
      currentRecords.filter(item => item.recordType === 'author'),
    );
    const employeeExpenseTotal = total(
      currentRecords.filter(item => item.recordType === 'employee'),
    );
    const marketingCostTotal = total(
      currentRecords.filter(item => item.recordType === 'marketing'),
    );
    const grandTotal =
      bookCostTotal +
      authorCommissionTotal +
      employeeExpenseTotal +
      marketingCostTotal;
    const previousGrandTotal = total(previousRecords);

    if (selectedMonth === currentMonth && apiData.summary) {
      return {
        bookCostTotal: Number(apiData.summary.bookProduction || 0),
        authorCommissionTotal: Number(apiData.summary.authorCommission || 0),
        employeeExpenseTotal: Number(apiData.summary.employeeSalary || 0),
        marketingCostTotal: Number(apiData.summary.marketing || 0),
        grandTotal: Number(apiData.summary.grandTotal || 0),
        percentageChange: Number(
          apiData.summary.changePercentVsPreviousMonth || 0,
        ),
        bookCount: currentRecords.filter(item => item.recordType === 'book').length,
        commissionCount: currentRecords.filter(item => item.recordType === 'author').length,
        employeeCount: currentRecords.filter(item => item.recordType === 'employee').length,
        marketingCount: currentRecords.filter(item => item.recordType === 'marketing').length,
      };
    }

    const percentageChange = previousGrandTotal
      ? Math.round(((grandTotal - previousGrandTotal) / previousGrandTotal) * 100)
      : grandTotal
        ? 100
        : 0;
    return {
      bookCostTotal,
      authorCommissionTotal,
      employeeExpenseTotal,
      marketingCostTotal,
      grandTotal,
      previousGrandTotal,
      percentageChange,
      bookCount: currentRecords.filter(item => item.recordType === 'book').length,
      commissionCount: currentRecords.filter(item => item.recordType === 'author').length,
      employeeCount: currentRecords.filter(item => item.recordType === 'employee').length,
      marketingCount: currentRecords.filter(item => item.recordType === 'marketing').length,
    };
  }, [apiData.summary, currentMonth, normalizedCosts, selectedMonth]);

  // Modal states
  const [formModal, setFormModal] = useState(null); // { type: 'book' | 'author' | 'employee' | 'marketing', item: null | object }
  const [deleteConfirm, setDeleteConfirm] = useState(null); // { type: string, item: object }

  // Quick month navigation
  const handlePrevMonth = () => {
    setSelectedMonth(prev => getPreviousMonthStr(prev));
  };

  const handleNextMonth = () => {
    const [year, month] = selectedMonth.split('-').map(Number);
    const nextDate = new Date(year, month, 1);
    const nextYear = nextDate.getFullYear();
    const nextMonth = String(nextDate.getMonth() + 1).padStart(2, '0');
    setSelectedMonth(`${nextYear}-${nextMonth}`);
  };

  // Month label
  const monthDisplayLabel = useMemo(() => {
    const [year, month] = selectedMonth.split('-').map(Number);
    const d = new Date(year, month - 1, 1);
    return d.toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });
  }, [selectedMonth]);

  // Group all costs by book: one entry per book with its total & breakdown.
  // Adding a cost for a book that already exists lands in the same group.
  const bookGroups = useMemo(() => {
    const map = new Map();
    bookCosts.forEach(item => {
      const key = String(item.bookId || item.bookName);
      if (!map.has(key)) {
        map.set(key, {
          key,
          bookId: item.bookId,
          bookName: item.bookName,
          total: 0,
          byType: {},
          entries: [],
        });
      }
      const group = map.get(key);
      const amt = Number(item.amount || 0);
      group.total += amt;
      group.byType[item.costType] = (group.byType[item.costType] || 0) + amt;
      group.entries.push(item);
    });
    return [...map.values()].sort((a, b) => b.total - a.total);
  }, [bookCosts]);

  const filteredBookGroups = useMemo(() => {
    const q = bookSearch.trim().toLowerCase();
    if (!q) return bookGroups;
    return bookGroups.filter(g => g.bookName?.toLowerCase().includes(q));
  }, [bookGroups, bookSearch]);

  // Deletion execution
  const executeDelete = async () => {
    if (!deleteConfirm) return;
    const { item } = deleteConfirm;
    try {
      await deleteCost(item.id);
      removeSyncedCostFromProfile(item.id);
      setDeleteConfirm(null);
      triggerRefresh();
      toast.success('Record deleted.');
    } catch (error) {
      toast.error(error.message || 'Unable to delete cost record.');
    }
  };

  // Tabs definition
  const tabs = [
    {
      id: 'book',
      label: 'Book Production',
      icon: FiBookOpen,
      count: bookGroups.length,
    },
    {
      id: 'employee',
      label: 'Staff & Office',
      icon: FiBriefcase,
      count: employeeExpenses.length,
    },
    {
      id: 'marketing',
      label: 'Marketing',
      icon: FiTrendingUp,
      count: marketingCosts.length,
    },
  ];

  // Shared "Add" button for the table headers
  const addButton = (type, label) => (
    <button
      type="button"
      onClick={() => setFormModal({ type, item: null })}
      className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-bold text-dark transition hover:bg-primary-hover"
    >
      <FiPlus size={14} />
      <span>{label}</span>
    </button>
  );

  // Shared Edit / Delete column
  const actionsColumn = type => ({
    key: 'actions',
    header: 'Actions',
    align: 'right',
    render: item => (
      <div className="flex items-center justify-end gap-1">
        <button
          type="button"
          onClick={() => setFormModal({ type, item })}
          className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
          title="Edit"
          aria-label="Edit entry"
        >
          <FiEdit2 size={14} />
        </button>
        <button
          type="button"
          onClick={() => setDeleteConfirm({ type, item })}
          className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
          title="Delete"
          aria-label="Delete entry"
        >
          <FiTrash2 size={14} />
        </button>
      </div>
    ),
  });

  // Inactive tabs are hidden on screen but still shown when printing,
  // so Print / PDF keeps the full report.
  const panelClass = id =>
    `space-y-3 ${activeTab === id ? '' : 'hidden print:block'}`;

  return (
    <div className="space-y-6 print:space-y-4">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <PageHeader
          title="Total Cost"
          description="Monthly expenses for book production, royalties, staff, and marketing."
        />

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              exportCostReportCsv(
                selectedMonth,
                summary,
                normalizedCosts.filter(item => item.date.slice(0, 7) === selectedMonth),
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <FiDownload size={14} />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <FiPrinter size={14} />
            <span>Print</span>
          </button>
        </div>
      </div>

      {/* Month Filter Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between print:border-none print:p-0">
        <div className="flex items-center gap-2.5 text-sm text-slate-700">
          <FiCalendar size={16} className="text-slate-400" />
          <span className="font-semibold text-slate-900">
            {monthDisplayLabel}
          </span>
        </div>

        <div className="flex items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={handlePrevMonth}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50"
          >
            <FiChevronLeft size={14} />
            <span>Prev</span>
          </button>

          <input
            type="month"
            value={selectedMonth}
            onChange={e => e.target.value && setSelectedMonth(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-slate-500"
          />

          <button
            type="button"
            onClick={handleNextMonth}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50"
          >
            <span>Next</span>
            <FiChevronRight size={14} />
          </button>
        </div>
      </div>

      {!isLoading && loadError && (
        <p className="text-sm text-rose-600" role="alert">
          {loadError}
        </p>
      )}

      {/* Summary Cards Grid (Unified KPI Tones) */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className={`rounded-xl border p-4 ${getKpiTone(0).card}`}>
          <p className={`text-xs font-medium ${getKpiTone(0).label}`}>Book Production</p>
          {isLoading ? (
            <div className="mt-2 space-y-2">
              <Skeleton className="h-6 w-24 bg-slate-200/80" />
              <Skeleton className="h-3.5 w-16 bg-slate-200/80" />
            </div>
          ) : (
            <>
              <p className={`mt-1 font-heading text-xl font-bold ${getKpiTone(0).value}`}>
                {formatCurrency(summary.bookCostTotal)}
              </p>
              <p className={`mt-1 text-xs ${getKpiTone(0).muted}`}>
                {summary.bookCount} entries
              </p>
            </>
          )}
        </div>

        <div className={`rounded-xl border p-4 ${getKpiTone(1).card}`}>
          <p className={`text-xs font-medium ${getKpiTone(1).label}`}>Author Royalty</p>
          {isLoading ? (
            <div className="mt-2 space-y-2">
              <Skeleton className="h-6 w-24 bg-slate-200/80" />
              <Skeleton className="h-3.5 w-16 bg-slate-200/80" />
            </div>
          ) : (
            <>
              <p className={`mt-1 font-heading text-xl font-bold ${getKpiTone(1).value}`}>
                {formatCurrency(summary.authorCommissionTotal)}
              </p>
              <p className={`mt-1 text-xs ${getKpiTone(1).muted}`}>
                {summary.commissionCount} entries
              </p>
            </>
          )}
        </div>

        <div className={`rounded-xl border p-4 ${getKpiTone(2).card}`}>
          <p className={`text-xs font-medium ${getKpiTone(2).label}`}>Staff &amp; Office</p>
          {isLoading ? (
            <div className="mt-2 space-y-2">
              <Skeleton className="h-6 w-24 bg-slate-200/80" />
              <Skeleton className="h-3.5 w-16 bg-slate-200/80" />
            </div>
          ) : (
            <>
              <p className={`mt-1 font-heading text-xl font-bold ${getKpiTone(2).value}`}>
                {formatCurrency(summary.employeeExpenseTotal)}
              </p>
              <p className={`mt-1 text-xs ${getKpiTone(2).muted}`}>
                {summary.employeeCount} entries
              </p>
            </>
          )}
        </div>

        <div className={`rounded-xl border p-4 ${getKpiTone(3).card}`}>
          <p className={`text-xs font-medium ${getKpiTone(3).label}`}>Marketing</p>
          {isLoading ? (
            <div className="mt-2 space-y-2">
              <Skeleton className="h-6 w-24 bg-slate-200/80" />
              <Skeleton className="h-3.5 w-16 bg-slate-200/80" />
            </div>
          ) : (
            <>
              <p className={`mt-1 font-heading text-xl font-bold ${getKpiTone(3).value}`}>
                {formatCurrency(summary.marketingCostTotal)}
              </p>
              <p className={`mt-1 text-xs ${getKpiTone(3).muted}`}>
                {summary.marketingCount} entries
              </p>
            </>
          )}
        </div>

        <div className={`rounded-xl border p-4 ${getKpiTone(4).card}`}>
          <p className={`text-xs font-semibold ${getKpiTone(4).label}`}>Grand Total</p>
          {isLoading ? (
            <div className="mt-2 space-y-2">
              <Skeleton className="h-6 w-28 bg-slate-200/80" />
              <Skeleton className="h-3.5 w-24 bg-slate-200/80" />
            </div>
          ) : (
            <>
              <p className={`mt-1 font-heading text-xl font-bold ${getKpiTone(4).value}`}>
                {formatCurrency(summary.grandTotal)}
              </p>
              <p className={`mt-1 inline-flex items-center gap-1 text-xs ${getKpiTone(4).muted}`}>
                {summary.percentageChange > 0 ? (
                  <FiTrendingUp size={12} />
                ) : (
                  <FiTrendingDown size={12} />
                )}
                <span>
                  {summary.percentageChange > 0 ? '+' : ''}
                  {summary.percentageChange}% vs prev month
                </span>
              </p>
            </>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Cost Categories"
        className="flex gap-1 overflow-x-auto border-b border-slate-200 print:hidden"
      >
        {tabs.map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`cost-tab-${tab.id}`}
              aria-selected={isActive}
              aria-controls={`cost-panel-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`-mb-px inline-flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-xs font-semibold transition ${
                isActive
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon size={14} />
              <span>
                {tab.label} ({tab.count})
              </span>
            </button>
          );
        })}
      </div>

      {/* ==================== Tab 1: Book Production ==================== */}
      <section
        role="tabpanel"
        id="cost-panel-book"
        aria-labelledby="cost-tab-book"
        className={panelClass('book')}
      >
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-heading text-base font-bold text-slate-900">
              Book Production Costs
            </h2>
            <div className="flex flex-wrap items-center gap-2 print:hidden">
              <input
                type="search"
                value={bookSearch}
                onChange={e => setBookSearch(e.target.value)}
                placeholder="Search book..."
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 outline-none focus:border-slate-500 sm:w-52"
              />
              {addButton('book', 'Add Cost')}
            </div>
          </div>

          {filteredBookGroups.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-slate-400">
              {bookGroups.length === 0
                ? 'No book production costs recorded for this month.'
                : 'No matching books found.'}
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {filteredBookGroups.map(group => {
                const isOpen = Boolean(expandedBooks[group.key]);
                const presetBookId =
                  group.bookId ||
                  allBooks.find(b => b.title === group.bookName)?.id;

                return (
                  <li key={group.key}>
                    <div className="flex flex-wrap items-center gap-3 px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleBook(group.key)}
                        aria-expanded={isOpen}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <FiChevronDown
                          size={15}
                          className={`shrink-0 text-slate-400 transition-transform print:hidden ${
                            isOpen ? '' : '-rotate-90'
                          }`}
                        />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-slate-900">
                            {group.bookName}
                          </span>
                          <span className="text-xs text-slate-400">
                            {group.entries.length} entries
                          </span>
                        </span>
                      </button>

                      <div className="text-right">
                        <strong className="text-sm font-bold text-slate-900">
                          {formatCurrency(group.total)}
                        </strong>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setFormModal({
                            type: 'book',
                            item: null,
                            presetBookId,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 print:hidden"
                        title="Add cost to this book"
                      >
                        <FiPlus size={13} />
                        <span>Add</span>
                      </button>
                    </div>

                    <div
                      className={`overflow-x-auto bg-slate-50/50 px-4 pb-3 ${
                        isOpen ? '' : 'hidden print:block'
                      }`}
                    >
                      <table className="w-full min-w-[540px] text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-500">
                            <th className="whitespace-nowrap py-2 pr-3 font-medium">
                              Category
                            </th>
                            <th className="whitespace-nowrap py-2 pr-3 text-right font-medium">
                              Paid
                            </th>
                            <th className="whitespace-nowrap py-2 pr-3 font-medium">
                              Date
                            </th>
                            <th className="whitespace-nowrap py-2 pr-3 font-medium">
                              Note
                            </th>
                            <th className="whitespace-nowrap py-2 text-right font-medium print:hidden">
                              Actions
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {group.entries.map(item => (
                            <tr
                              key={item.id}
                              className="border-b border-slate-100 last:border-0"
                            >
                              <td className="py-2 pr-3 font-medium text-slate-700">
                                {item.costType}
                              </td>
                              <td className="whitespace-nowrap py-2 pr-3 text-right font-semibold text-slate-900">
                                {formatCurrency(item.amount)}
                              </td>
                              <td className="whitespace-nowrap py-2 pr-3 text-slate-600">
                                {item.date}
                              </td>
                              <td className="py-2 pr-3 text-slate-500">
                                {item.note || '—'}
                              </td>
                              <td className="py-2 text-right print:hidden">
                                <div className="flex items-center justify-end gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setFormModal({ type: 'book', item })
                                    }
                                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                                    title="Edit"
                                    aria-label="Edit entry"
                                  >
                                    <FiEdit2 size={13} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDeleteConfirm({ type: 'book', item })
                                    }
                                    className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                                    title="Delete"
                                    aria-label="Delete entry"
                                  >
                                    <FiTrash2 size={13} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {bookGroups.length > 0 && (
            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
              <span>{bookGroups.length} book(s) total</span>
              <strong className="text-sm font-bold text-slate-900">
                {formatCurrency(summary.bookCostTotal)}
              </strong>
            </div>
          )}
        </div>
      </section>

      {/* ==================== Tab 3: Staff & Office ==================== */}
      <section
        role="tabpanel"
        id="cost-panel-employee"
        aria-labelledby="cost-tab-employee"
        className={panelClass('employee')}
      >
        <DataTable
          title="Staff & Office Expense"
          data={employeeExpenses}
          selectable={false}
          searchKeys={['employeeName', 'expenseType', 'note']}
          searchPlaceholder="Search employee or expense type..."
          pageSize={6}
          headerActions={addButton('employee', 'Add Expense')}
          columns={[
            {
              key: 'employeeName',
              header: 'Employee',
              sortable: true,
              render: item => (
                <span className="font-semibold text-slate-800">
                  {item.employeeName}
                </span>
              ),
            },
            {
              key: 'expenseType',
              header: 'Type',
              sortable: true,
              render: item => (
                <span className="text-xs text-slate-600">
                  {item.expenseType}
                </span>
              ),
            },
            {
              key: 'amount',
              header: 'Amount',
              align: 'right',
              sortable: true,
              sortValue: item => Number(item.amount || 0),
              render: item => (
                <span className="whitespace-nowrap font-semibold text-slate-900">
                  {formatCurrency(item.amount)}
                </span>
              ),
            },
            {
              key: 'date',
              header: 'Date',
              sortable: true,
              render: item => (
                <span className="whitespace-nowrap text-slate-600">
                  {item.date}
                </span>
              ),
            },
            {
              key: 'note',
              header: 'Note',
              render: item => (
                <span className="line-clamp-1 text-xs text-slate-500">
                  {item.note || '—'}
                </span>
              ),
            },
            actionsColumn('employee'),
          ]}
          emptyMessage="No staff or office expenses for this month."
        />
      </section>

      {/* ==================== Tab 3: Marketing ==================== */}
      <section
        role="tabpanel"
        id="cost-panel-marketing"
        aria-labelledby="cost-tab-marketing"
        className={panelClass('marketing')}
      >
        <DataTable
          title="Marketing Expense"
          data={marketingCosts}
          selectable={false}
          searchKeys={['channel', 'note']}
          searchPlaceholder="Search marketing title..."
          pageSize={6}
          headerActions={addButton('marketing', 'Add Marketing')}
          columns={[
            {
              key: 'channel',
              header: 'Title',
              sortable: true,
              render: item => (
                <span className="font-medium text-slate-800">
                  {item.channel}
                </span>
              ),
            },
            {
              key: 'bookName',
              header: 'Book',
              sortable: true,
              render: item => (
                <span className="text-slate-600">
                  {item.bookName || 'General Branding'}
                </span>
              ),
            },
            {
              key: 'amount',
              header: 'Amount',
              align: 'right',
              sortable: true,
              sortValue: item => Number(item.amount || 0),
              render: item => (
                <span className="whitespace-nowrap font-semibold text-slate-900">
                  {formatCurrency(item.amount)}
                </span>
              ),
            },
            {
              key: 'date',
              header: 'Date',
              sortable: true,
              render: item => (
                <span className="whitespace-nowrap text-slate-600">
                  {item.date}
                </span>
              ),
            },
            {
              key: 'note',
              header: 'Note',
              render: item => (
                <span className="line-clamp-1 text-xs text-slate-500">
                  {item.note || '—'}
                </span>
              ),
            },
            actionsColumn('marketing'),
          ]}
          emptyMessage="No marketing expenses for this month."
        />
      </section>

      {/* Modal: Add / Edit for Cost Categories */}
      {formModal && (
        <CostFormModal
          type={formModal.type}
          initialItem={formModal.item}
          presetBookId={formModal.presetBookId}
          selectedMonth={selectedMonth}
          books={allBooks}
          employees={allEmployees}
          currentUser={currentUser}
          onClose={() => setFormModal(null)}
          onSaved={() => {
            setFormModal(null);
            triggerRefresh();
          }}
        />
      )}

      {/* Confirmation Modal for Deletion */}
      <ConfirmModal
        isOpen={Boolean(deleteConfirm)}
        title="Delete Cost Record?"
        message={`Are you sure you want to delete "${deleteConfirm?.item?.bookName || deleteConfirm?.item?.employeeName || deleteConfirm?.item?.channel || 'this cost'}"? This removes it from totals.`}
        confirmLabel="Delete"
        onConfirm={executeDelete}
        onCancel={() => setDeleteConfirm(null)}
      />
    </div>
  );
}

// ---------------- Multi-purpose Add/Edit Cost Form Modal ----------------
function CostFormModal({
  type,
  initialItem,
  presetBookId,
  selectedMonth,
  books,
  employees,
  currentUser,
  onClose,
  onSaved,
}) {
  const isEditing = Boolean(initialItem);
  const expenseProfiles = useMemo(() => getExpenseProfiles(), []);

  // Form Fields State
  const defaultDate = initialItem?.date || `${selectedMonth}-15`;

  const [bookId, setBookId] = useState(
    initialItem?.bookId
      ? String(initialItem.bookId)
      : presetBookId
        ? String(presetBookId)
        : books[0]?.id
          ? String(books[0].id)
          : '',
  );
  const [employeeId, setEmployeeId] = useState(
    initialItem?.employeeId || (employees[0]?.id ? String(employees[0].id) : ''),
  );
  const [costType, setCostType] = useState(
    initialItem?.costType || COST_TYPES[0],
  );
  const [channel, setChannel] = useState(
    initialItem?.channel || '',
  );
  const [expenseProfileId, setExpenseProfileId] = useState(() => {
    if (initialItem?.expenseProfileId) return initialItem.expenseProfileId;
    if (type === 'book') {
      return resolveProfileIdFromCategory(initialItem?.costType || COST_TYPES[0]);
    }
    if (type === 'employee') {
      return resolveProfileIdFromCategory('Salary');
    }
    return 'prof-other';
  });
  const [payeeName, setPayeeName] = useState(initialItem?.payeeName || '');
  const [amount, setAmount] = useState(initialItem?.amount || '');
  const [date, setDate] = useState(defaultDate);
  const [note, setNote] = useState(initialItem?.note || '');
  const [isSaving, setIsSaving] = useState(false);

  // Modal Titles
  const modalTitles = {
    book: isEditing ? 'Edit Book Production Cost' : 'Add Book Production Cost',
    employee: isEditing ? 'Edit Staff Expense' : 'Add Staff Expense',
    marketing: isEditing ? 'Edit Marketing Expense' : 'Add Marketing Expense',
  };

  const handleSubmit = async e => {
    e.preventDefault();
    if (isSaving) return;

    const selectedEmployeeId = employeeId || String(employees[0]?.id || '');
    const numAmount = Number(amount);
    if (!amount || isNaN(numAmount) || numAmount <= 0) {
      toast.error('Enter a valid amount greater than 0.');
      return;
    }
    if (!date) {
      toast.error('Please select a valid date.');
      return;
    }

    if (type === 'book' && !bookId) {
      toast.error('Select a book.');
      return;
    }
    if (type === 'employee' && !selectedEmployeeId) {
      toast.error('Select an employee.');
      return;
    }
    if (type === 'marketing' && !channel.trim()) {
      toast.error('Enter a marketing title.');
      return;
    }

    setIsSaving(true);
    try {
      let saved;
      let profileData;
      if (type === 'book') {
        const selectedBook = books.find(b => String(b.id) === String(bookId));
        const payload = {
          bookId,
          productionType: toProductionType(costType),
          amount: numAmount,
          date,
          note,
        };
        saved = isEditing
          ? await updateCost(initialItem.id, payload)
          : await createBookCost(payload);
        profileData = {
          category: costType,
          vendorName: payeeName.trim() || `${costType} (${selectedBook?.title || 'Book'})`,
          bookTitle: selectedBook?.title || '',
          description: note || `${costType} expense from Total Cost`,
        };
      } else if (type === 'employee') {
        const selectedEmployee = employees.find(
          employee => String(employee.id) === selectedEmployeeId,
        );
        const payload = {
          employeeId: selectedEmployeeId,
          amount: numAmount,
          date,
          note,
        };
        saved = isEditing
          ? await updateCost(initialItem.id, payload)
          : await createSalaryCost(payload);
        profileData = {
          category: 'Salary',
          vendorName: selectedEmployee?.name || 'Employee',
          bookTitle: '',
          description: note || 'Salary expense from Total Cost',
        };
      } else {
        const payload = { title: channel.trim(), amount: numAmount, date, note };
        saved = isEditing
          ? await updateCost(initialItem.id, payload)
          : await createMarketingCost(payload);
        profileData = {
          category: 'Other',
          vendorName: `${channel.trim()} Marketing`,
          bookTitle: '',
          description: note || `${channel.trim()} campaign cost`,
        };
      }

      const savedRecord = saved?.data ?? saved;
      const savedId = savedRecord?.id ?? savedRecord?._id;
      if (savedId) {
        syncCostToExpenseProfile({
          totalCostRefId: savedId,
          profileId: expenseProfileId,
          ...profileData,
          paidAmount: numAmount,
          dueAmount: 0,
          method: 'Cash',
          date,
          recordedById: currentUser?.id || 'admin',
          recordedByName: currentUser?.name || 'Admin',
          recordedByRole: currentUser?.role || 'admin',
        });
      }

      toast.success(isEditing ? 'Cost record updated.' : 'Cost record added.');
      onSaved();
    } catch (error) {
      toast.error(error.message || 'Unable to save cost record.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/45 px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-slate-100 pb-3.5">
          <div>
            <h3 className="font-heading text-base font-bold text-slate-900">
              {modalTitles[type]}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-50 hover:text-slate-900"
          >
            Close
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5 text-xs">
          {/* Book Cost Inputs */}
          {type === 'book' && (
            <>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Book *
                </label>
                <select
                  value={bookId}
                  onChange={e => setBookId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-800 outline-none focus:border-slate-500"
                  required
                >
                  {!books.length && <option value="">No books available</option>}
                  {books.map(b => (
                    <option key={b.id} value={b.id}>
                      {b.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Cost Type *
                </label>
                <select
                  value={costType}
                  onChange={e => {
                    const nextType = e.target.value;
                    setCostType(nextType);
                    if (!isEditing) {
                      setExpenseProfileId(resolveProfileIdFromCategory(nextType));
                    }
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-800 outline-none focus:border-slate-500"
                >
                  {COST_TYPES.map(t => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Vendor / Payee (Optional)
                </label>
                <input
                  type="text"
                  value={payeeName}
                  onChange={e => setPayeeName(e.target.value)}
                  placeholder="Bindery, Press, or Vendor name"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-800 outline-none focus:border-slate-500"
                />
              </div>
            </>
          )}

          {/* Employee Expense Inputs */}
          {type === 'employee' && (
            <>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Employee *
                </label>
                <select
                  value={employeeId || String(employees[0]?.id || '')}
                  onChange={e => setEmployeeId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-800 outline-none focus:border-slate-500"
                  required
                >
                  {!employees.length && <option value="">No employees available</option>}
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.email})
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {/* Marketing Cost Inputs */}
          {type === 'marketing' && (
            <>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Marketing Title *
                </label>
                <input
                  type="text"
                  value={channel}
                  onChange={e => setChannel(e.target.value)}
                  placeholder="Campaign or marketing title"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-800 outline-none focus:border-slate-500"
                  required
                />
              </div>
            </>
          )}

          {/* Sync Target Expense Profile */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Expense Profile (Auto-Sync)
            </label>
            <select
              value={expenseProfileId}
              onChange={e => setExpenseProfileId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-slate-500"
            >
              {expenseProfiles.map(prof => (
                <option key={prof.id} value={prof.id}>
                  {prof.name}
                </option>
              ))}
            </select>
          </div>

          <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Amount (৳) *
              </label>
              <input
                type="number"
                min="1"
                value={amount}
                onChange={e => setAmount(e.target.value)}
                placeholder="e.g. 15000"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-800 outline-none focus:border-slate-500"
                required
              />
          </div>

          {/* Common Date Field */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Date *
            </label>
            <input
              type="date"
              value={date}
              onChange={e => setDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-800 outline-none focus:border-slate-500"
              required
            />
          </div>

          {/* Common Note Field */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Note
            </label>
            <textarea
              value={note}
              onChange={e => setNote(e.target.value)}
              rows="2"
              placeholder="Optional note or voucher reference..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-800 outline-none focus:border-slate-500"
            />
          </div>

          {/* Buttons */}
          <div className="mt-5 flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-lg bg-primary px-5 py-2 text-xs font-bold text-dark hover:bg-primary-hover"
            >
              {isSaving ? 'Saving...' : isEditing ? 'Update' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
