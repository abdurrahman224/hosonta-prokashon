import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import UnitCostFields, { useUnitCost } from '../../../components/dashboard/UnitCostFields';
import {
  FiArrowLeft,
  FiBookOpen,
  FiChevronRight,
  FiDollarSign,
  FiEdit2,
  FiFolder,
  FiLayers,
  FiPlus,
  FiPrinter,
  FiRefreshCw,
  FiSearch,
  FiTrash2,
  FiTrendingUp,
  FiTruck,
  FiUsers,
  FiX,
} from 'react-icons/fi';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { TableSkeletonRows } from '../../../components/common/Skeleton';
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
  getCostsSummary,
  updateCost,
} from '../../../features/dashboard/admin/costsApi';
import { ordersApi } from '../../../features/dashboard/employee/ordersApi';
import { formatCurrency } from '../../../utils/format';

const EXPENSE_PROFILES_META = [
  {
    id: 'prof-manuscript',
    slug: 'manuscript',
    name: 'Manuscript',
    color: 'indigo',
    costKind: 'book',
    productionType: 'EDITING', // backend ProductionCostType has no MANUSCRIPT
  },
  {
    id: 'prof-cover-design',
    slug: 'cover-design',
    name: 'Cover & Design',
    color: 'purple',
    costKind: 'book',
    productionType: 'DESIGN', // backend ProductionCostType has no COVER_DESIGN
  },
  {
    id: 'prof-binding',
    slug: 'binding',
    name: 'Binding',
    color: 'amber',
    costKind: 'book',
    productionType: 'BINDING',
  },
  {
    id: 'prof-transport',
    slug: 'transport',
    name: 'Transport',
    color: 'sky',
    costKind: 'book',
    productionType: 'TRANSPORT',
  },
  {
    id: 'prof-printing',
    slug: 'printing',
    name: 'Printing',
    color: 'emerald',
    costKind: 'book',
    productionType: 'PRINTING',
  },
  {
    id: 'prof-paper',
    slug: 'paper',
    name: 'Paper',
    color: 'indigo',
    costKind: 'book',
    productionType: 'PAPER',
  },
  {
    id: 'prof-other',
    slug: 'other-production',
    name: 'Other Production',
    color: 'slate',
    costKind: 'book',
    productionType: 'OTHER',
  },
  {
    id: 'prof-full-cost',
    slug: 'full-cost',
    name: 'Full Cost',
    color: 'amber',
    costKind: 'book',
    productionType: 'FULL', // one amount for the whole book
  },
  {
    id: 'prof-salary',
    slug: 'staff-salary',
    name: 'Staff & Salary',
    color: 'emerald',
    costKind: 'salary',
    productionType: null,
  },
  {
    id: 'prof-marketing',
    slug: 'marketing',
    name: 'Marketing',
    color: 'rose',
    costKind: 'marketing',
    productionType: null,
  },
];

const COLOR_ICON = {
  indigo: 'text-indigo-600',
  purple: 'text-purple-600',
  amber: 'text-amber-600',
  sky: 'text-sky-600',
  emerald: 'text-emerald-600',
  rose: 'text-rose-600',
  slate: 'text-slate-600',
};

function getProfileIcon(slug) {
  switch (slug) {
    case 'manuscript':
      return FiBookOpen;
    case 'cover-design':
      return FiLayers;
    case 'binding':
      return FiFolder;
    case 'transport':
      return FiTruck;
    case 'staff-salary':
      return FiUsers;
    case 'marketing':
      return FiTrendingUp;
    default:
      return FiDollarSign;
  }
}

function getTodayDateInput() {
  return new Date().toISOString().slice(0, 10);
}

function formatDateOnly(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function resolveProfileForCost(record) {
  const category = [
    record.category,
    record.type,
    record.costType,
    record.expenseType,
  ]
    .filter(Boolean)
    .join(' ')
    .toUpperCase();

  const employeeId =
    record.employeeId?.id ??
    record.employeeId?._id ??
    record.employeeId ??
    record.employee?.id;
  if (employeeId || /SALARY|EMPLOYEE/.test(category)) {
    return 'prof-salary';
  }

  if (record.productionType || /BOOK|PRODUCTION/.test(category)) {
    const pt = String(record.productionType || record.costType || 'OTHER')
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_');
    const found = EXPENSE_PROFILES_META.find(
      (p) => p.costKind === 'book' && p.productionType === pt,
    );
    return found ? found.id : 'prof-other';
  }

  if (record.title || /MARKETING/.test(category)) {
    return 'prof-marketing';
  }

  const bookId = record.bookId?.id ?? record.bookId ?? record.book?.id;
  if (bookId) return 'prof-other';

  return 'prof-other';
}

function isBookProductionCost(record) {
  if (!record || typeof record !== 'object') return false;
  return EXPENSE_PROFILES_META.some(
    (profile) =>
      profile.costKind === 'book' &&
      profile.id === resolveProfileForCost(record),
  );
}

function normalizeCostToEntry(record, books, staffList) {
  if (!record || typeof record !== 'object') return null;
  const id = record.id ?? record._id;
  const profileId = resolveProfileForCost(record);
  const profMeta =
    EXPENSE_PROFILES_META.find((p) => p.id === profileId) ||
    EXPENSE_PROFILES_META[6];

  const bookId =
    record.bookId?.id ??
    record.bookId?._id ??
    record.bookId ??
    record.book?.id ??
    '';
  const relatedBook = books.find((b) => String(b.id) === String(bookId));
  const bookTitle =
    record.bookName || record.book?.title || relatedBook?.title || '';

  const employeeId =
    record.employeeId?.id ??
    record.employeeId?._id ??
    record.employeeId ??
    record.employee?.id ??
    '';
  const relatedEmployee = staffList.find(
    (u) => String(u.id) === String(employeeId),
  );
  const employeeName =
    record.employeeName ||
    record.employee?.name ||
    relatedEmployee?.name ||
    '';

  const amount = Number(record.amount || 0);
  const dateStr = String(record.date || record.createdAt || '').slice(0, 10);

  let vendorName = profMeta.name;
  if (profMeta.costKind === 'salary') {
    vendorName = employeeName || 'Employee Salary';
  } else if (profMeta.costKind === 'marketing') {
    vendorName = record.title || record.channel || 'Marketing Campaign';
  } else if (bookTitle) {
    vendorName = bookTitle;
  }

  const shortRef = String(id || '').slice(-6).toUpperCase() || 'COST';

  return {
    id,
    refNo: `EXP-${shortRef}`,
    profileId,
    costKind: profMeta.costKind,
    productionType: profMeta.productionType,
    bookId: bookId ? String(bookId) : '',
    bookTitle,
    employeeId: employeeId ? String(employeeId) : '',
    title: record.title || record.channel || '',
    vendorName,
    description: record.note || '',
    billAmount: amount,
    paidAmount: amount,
    method: record.method || 'Cash',
    recordedByName:
      record.createdBy?.name ||
      record.recordedBy?.name ||
      record.user?.name ||
      'Staff',
    recordedByRole: String(
      record.createdBy?.role || record.user?.role || 'staff',
    ).toLowerCase(),
    createdAt: record.date || record.createdAt || dateStr,
    date: dateStr,
  };
}

function ExpenseMemoModal({ entry, profileName, onClose }) {
  if (!entry) return null;
  const due = Math.max(
    0,
    (Number(entry.billAmount) || 0) - (Number(entry.paidAmount) || 0),
  );

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/60 p-4 print:static print:bg-white print:p-0"
    >
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #expense-payment-memo, #expense-payment-memo * { visibility: visible !important; }
          #expense-payment-memo {
            position: absolute;
            left: 0;
            top: 0;
            width: 100% !important;
            padding: 12mm !important;
            background: white !important;
          }
          @page { margin: 10mm; size: A4 portrait; }
        }
      `}</style>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-xl bg-white shadow-xl print:rounded-none print:shadow-none"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 print:hidden">
          <span className="text-sm font-semibold text-slate-800">
            Payment Memo
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              title="Print Memo"
              aria-label="Print Memo"
              className="p-1.5 text-slate-700 transition hover:text-dark"
            >
              <FiPrinter size={18} />
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Close"
              aria-label="Close"
              className="p-1.5 text-slate-400 transition hover:text-dark"
            >
              <FiX size={18} />
            </button>
          </div>
        </div>

        <div
          id="expense-payment-memo"
          className="space-y-4 p-6 text-xs text-slate-800"
        >
          <div className="border-b border-slate-300 pb-3 text-center">
            <h2 className="font-heading text-xl font-bold text-slate-900">
              Hosonta Prokashon
            </h2>
            <p className="text-[11px] text-slate-500">
              38/2 Mannan Market, Banglabazar, Dhaka-1100 • Hotline: 01628-037591
            </p>
            <p className="mt-1.5 font-bold uppercase tracking-wider text-slate-800">
              Expense Payment Memo
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <p>
                <strong>Profile:</strong> {profileName || 'Expense'}
              </p>
              <p>
                <strong>Payee / Item:</strong> {entry.vendorName}
              </p>
              {entry.bookTitle && (
                <p>
                  <strong>Book:</strong> {entry.bookTitle}
                </p>
              )}
              {entry.description && (
                <p>
                  <strong>Note:</strong> {entry.description}
                </p>
              )}
            </div>
            <div className="space-y-1 text-right">
              <p>
                <strong>Memo No:</strong> {entry.refNo}
              </p>
              <p>
                <strong>Date:</strong> {formatDateOnly(entry.createdAt)}
              </p>
              <p>
                <strong>Method:</strong> {entry.method || 'Cash'}
              </p>
              <p>
                <strong>Recorded By:</strong> {entry.recordedByName}
              </p>
            </div>
          </div>

          <table className="w-full border border-slate-200 text-left">
            <thead className="border-b border-slate-200 bg-white">
              <tr>
                <th className="px-3 py-2 font-semibold">Description</th>
                <th className="px-3 py-2 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr>
                <td className="px-3 py-2 font-semibold">Paid Amount</td>
                <td className="px-3 py-2 text-right font-bold text-emerald-700">
                  {formatCurrency(entry.paidAmount)}
                </td>
              </tr>
              <tr>
                <td className="px-3 py-2">Remaining Due</td>
                <td className="px-3 py-2 text-right font-semibold text-slate-600">
                  {formatCurrency(due)}
                </td>
              </tr>
            </tbody>
          </table>

          <div className="grid grid-cols-2 gap-6 pt-8 text-center text-[11px] text-slate-500">
            <div className="border-t border-dashed border-slate-300 pt-1">
              Receiver Signature
            </div>
            <div className="border-t border-dashed border-slate-300 pt-1">
              Authorized Signature
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ExpenseProfiles() {
  const { profileSlug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser } = useAuth();
  const canLoadStaff = ['ADMIN', 'SUPER_ADMIN'].includes(
    String(currentUser?.rawRole || currentUser?.role || '').toUpperCase(),
  );

  const basePath = location.pathname.startsWith(
    '/dashboard/all-users/expense-profiles',
  )
    ? '/dashboard/all-users/expense-profiles'
    : '/dashboard/expense-profiles';

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);

  const [rawCosts, setRawCosts] = useState([]);
  const [books, setBooks] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [summaryData, setSummaryData] = useState(null);

  const [overviewTab, setOverviewTab] = useState('profiles'); // 'profiles' | 'history'
  const [detailTab, setDetailTab] = useState('history'); // 'history' | 'payees'

  const [profileSearch, setProfileSearch] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterProfileId, setFilterProfileId] = useState('all');
  const [filterStaffName, setFilterStaffName] = useState('all');

  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [formState, setFormState] = useState({
    profileId: 'prof-manuscript',
    bookId: '',
    employeeId: '',
    title: '',
    amount: '',
    date: getTodayDateInput(),
    description: '',
  });

  const unitCost = useUnitCost((amount) =>
    setFormState((prev) => ({ ...prev, amount })),
  );

  const [memoEntry, setMemoEntry] = useState(null);
  const [confirmState, setConfirmState] = useState(null);

  const loadExpenseData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [
        costsRes,
        bookProductionCostsRes,
        booksRes,
        summaryRes,
        staffRes,
      ] = await Promise.allSettled([
        getAllCosts(),
        getBookProductionCosts(),
        getCostBooks(),
        getCostsSummary(),
        canLoadStaff ? ordersApi.getStaffUsers() : Promise.resolve([]),
      ]);

      const nonBookCosts =
        costsRes.status === 'fulfilled' && Array.isArray(costsRes.value)
          ? costsRes.value.filter((cost) => !isBookProductionCost(cost))
          : [];
      const bookProductionCosts =
        bookProductionCostsRes.status === 'fulfilled' &&
        Array.isArray(bookProductionCostsRes.value)
          ? bookProductionCostsRes.value
          : [];
      setRawCosts([...nonBookCosts, ...bookProductionCosts]);

      if (costsRes.status === 'fulfilled') {
        if (bookProductionCostsRes.status === 'rejected') {
          setLoadError(
            bookProductionCostsRes.reason?.message ||
              'Unable to load book production expenses.',
          );
        }
      } else {
        setLoadError(costsRes.reason?.message || 'Unable to load expense records.');
      }

      if (booksRes.status === 'fulfilled') {
        setBooks(
          (Array.isArray(booksRes.value) ? booksRes.value : []).map((b) => ({
            ...b,
            id: String(b.id ?? b._id),
            title: b.title || b.name || '',
          })),
        );
      }

      if (summaryRes.status === 'fulfilled') {
        setSummaryData(summaryRes.value || null);
      }

      if (staffRes.status === 'fulfilled' && Array.isArray(staffRes.value) && staffRes.value.length > 0) {
        setStaffList(staffRes.value);
      } else {
        if (staffRes.status === 'rejected' && canLoadStaff) {
          setLoadError(staffRes.reason?.message || 'Unable to load staff users.');
        }
        if (!currentUser?.id) return;
        setStaffList([
          {
            id: currentUser.id,
            name: currentUser.name || currentUser.email,
            email: currentUser.email || '',
            role: currentUser.rawRole || currentUser.role || 'WORKER',
          },
        ]);
      }
    } finally {
      setLoading(false);
    }
  }, [canLoadStaff, currentUser]);

  useEffect(() => {
    loadExpenseData();
  }, [loadExpenseData]);

  const ledger = useMemo(
    () =>
      rawCosts
        .map((c) => normalizeCostToEntry(c, books, staffList))
        .filter(Boolean)
        .sort((a, b) =>
          String(b.createdAt || '').localeCompare(String(a.createdAt || '')),
        ),
    [rawCosts, books, staffList],
  );

  const enrichedProfiles = useMemo(() => {
    return EXPENSE_PROFILES_META.map((prof) => {
      const entries = ledger.filter((e) => e.profileId === prof.id);
      const totalPaid = entries.reduce((sum, e) => sum + Number(e.paidAmount || 0), 0);
      return {
        ...prof,
        entryCount: entries.length,
        totalPayable: totalPaid,
        totalPaid,
        totalDue: 0,
        latestEntry: entries[0] || null,
      };
    });
  }, [ledger]);

  const profileMap = useMemo(
    () => new Map(enrichedProfiles.map((p) => [p.id, p])),
    [enrichedProfiles],
  );

  const activeProfile = useMemo(
    () =>
      profileSlug
        ? enrichedProfiles.find((p) => p.slug === profileSlug) || null
        : null,
    [enrichedProfiles, profileSlug],
  );

  const filteredProfiles = useMemo(() => {
    const q = profileSearch.trim().toLowerCase();
    if (!q) return enrichedProfiles;
    return enrichedProfiles.filter((p) => p.name.toLowerCase().includes(q));
  }, [enrichedProfiles, profileSearch]);

  const activeProfilePayees = useMemo(() => {
    if (!activeProfile) return [];
    const map = new Map();
    ledger
      .filter((e) => e.profileId === activeProfile.id)
      .forEach((e) => {
        const key = e.vendorName || 'Other';
        if (!map.has(key)) {
          map.set(key, {
            id: key,
            name: key,
            bookId: e.bookId,
            employeeId: e.employeeId,
            entryCount: 0,
            totalPayable: 0,
            totalPaid: 0,
            totalDue: 0,
          });
        }
        const row = map.get(key);
        row.entryCount += 1;
        row.totalPayable += Number(e.paidAmount || 0);
        row.totalPaid += Number(e.paidAmount || 0);
      });
    return Array.from(map.values());
  }, [activeProfile, ledger]);

  const uniqueStaffNames = useMemo(() => {
    const set = new Set(ledger.map((item) => item.recordedByName).filter(Boolean));
    return Array.from(set);
  }, [ledger]);

  const filteredLedger = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ledger.filter((entry) => {
      if (activeProfile && entry.profileId !== activeProfile.id) return false;
      if (
        !activeProfile &&
        filterProfileId !== 'all' &&
        entry.profileId !== filterProfileId
      ) {
        return false;
      }
      if (
        filterStaffName !== 'all' &&
        entry.recordedByName !== filterStaffName
      ) {
        return false;
      }
      if (!q) return true;
      const profName = profileMap.get(entry.profileId)?.name || '';
      return [
        entry.refNo,
        entry.vendorName,
        entry.bookTitle,
        entry.description,
        entry.recordedByName,
        profName,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [
    ledger,
    activeProfile,
    filterProfileId,
    filterStaffName,
    searchQuery,
    profileMap,
  ]);

  function openQuickEntryModal({
    profileId = '',
    bookId = '',
    employeeId = '',
    entry = null,
  } = {}) {
    unitCost.reset();
    if (entry) {
      setEditingEntry(entry);
      setFormState({
        profileId: entry.profileId,
        bookId: entry.bookId || books[0]?.id || '',
        employeeId: entry.employeeId || staffList[0]?.id || '',
        title: entry.title || '',
        amount: String(entry.paidAmount || ''),
        date: entry.date || getTodayDateInput(),
        description: entry.description || '',
      });
      setEntryModalOpen(true);
      return;
    }

    const defaultPid =
      profileId || activeProfile?.id || EXPENSE_PROFILES_META[0].id;
    setEditingEntry(null);
    setFormState({
      profileId: defaultPid,
      bookId: bookId || books[0]?.id || '',
      employeeId: employeeId || staffList[0]?.id || '',
      title: '',
      amount: '',
      date: getTodayDateInput(),
      description: '',
    });
    setEntryModalOpen(true);
  }

  async function saveEntryRecord(printAfter = false) {
    const profMeta = EXPENSE_PROFILES_META.find(
      (p) => p.id === formState.profileId,
    );
    if (!profMeta) {
      toast.error('Please select an expense profile.');
      return;
    }

    const numAmount = Number(formState.amount);
    if (!numAmount || numAmount <= 0) {
      toast.error('Enter an amount greater than 0.');
      return;
    }

    if (!formState.date) {
      toast.error('Please select a date.');
      return;
    }

    if (profMeta.costKind === 'book' && !formState.bookId) {
      toast.error('Please select a book.');
      return;
    }

    if (profMeta.costKind === 'salary' && !formState.employeeId) {
      toast.error('Please select an employee.');
      return;
    }

    if (profMeta.costKind === 'marketing' && !formState.title.trim()) {
      toast.error('Please enter a marketing title.');
      return;
    }

    setSaving(true);
    try {
      let response;
      if (profMeta.costKind === 'book') {
        const payload = {
          bookId: formState.bookId,
          productionType: profMeta.productionType,
          amount: numAmount,
          date: formState.date,
          note: unitCost.withBreakdown(formState.description),
        };
        response = editingEntry
          ? await updateCost(editingEntry.id, payload)
          : await createBookCost(payload);
      } else if (profMeta.costKind === 'salary') {
        const payload = {
          employeeId: formState.employeeId,
          amount: numAmount,
          date: formState.date,
          note: formState.description.trim(),
        };
        response = editingEntry
          ? await updateCost(editingEntry.id, payload)
          : await createSalaryCost(payload);
      } else {
        const payload = {
          title: formState.title.trim(),
          amount: numAmount,
          date: formState.date,
          note: formState.description.trim(),
        };
        response = editingEntry
          ? await updateCost(editingEntry.id, payload)
          : await createMarketingCost(payload);
      }

      toast.success(
        editingEntry
          ? 'Expense record updated.'
          : `${profMeta.name} expense saved.`,
      );
      setEntryModalOpen(false);
      await loadExpenseData();

      const savedRecord = response?.data ?? response;
      if (printAfter && savedRecord) {
        const memoItem = normalizeCostToEntry(savedRecord, books, staffList);
        if (memoItem) setMemoEntry(memoItem);
      }
    } catch (err) {
      toast.error(err?.message || 'Unable to save expense entry.');
    } finally {
      setSaving(false);
    }
  }

  function handleSaveEntry(e) {
    e.preventDefault();
    saveEntryRecord(false);
  }

  async function executeConfirm() {
    if (!confirmState) return;
    try {
      await deleteCost(confirmState.id);
      toast.success(`Deleted ${confirmState.label}.`);
      setConfirmState(null);
      await loadExpenseData();
    } catch (err) {
      toast.error(err?.message || 'Failed to delete expense record.');
    }
  }

  if (profileSlug && !activeProfile) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <h2 className="text-base font-bold text-slate-900">Profile Not Found</h2>
        <Link
          to={basePath}
          className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          <FiArrowLeft />
          Back
        </Link>
      </div>
    );
  }

  const inputCls =
    'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-primary';

  const modalProfMeta =
    EXPENSE_PROFILES_META.find((p) => p.id === formState.profileId) ||
    EXPENSE_PROFILES_META[0];

  return (
    <div className="space-y-4">
      {activeProfile && (
        <div className="flex items-center justify-between">
          <Link
            to={basePath}
            title="Back to Expense Profiles"
            aria-label="Back to Expense Profiles"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-dark"
          >
            <FiArrowLeft size={16} />
          </Link>
        </div>
      )}

      <PageHeader
        title={activeProfile ? activeProfile.name : 'Expense Profiles'}
        description="Track book production, staff salary, and marketing expenses across profiles."
        action={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadExpenseData}
              disabled={loading}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <FiRefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() =>
                openQuickEntryModal({
                  profileId: activeProfile?.id || '',
                })
              }
              className="inline-flex items-center gap-1 rounded-lg bg-primary px-3.5 py-2 text-xs font-bold text-dark hover:bg-primary-hover"
            >
              <FiPlus size={14} />
              <span>Add Expense</span>
            </button>
          </div>
        }
      />

      {loadError && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={loadExpenseData}
            className="rounded-lg border border-rose-300 bg-white px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-100"
          >
            Retry
          </button>
        </div>
      )}

      {/* Monthly Summary Strip when on Overview */}
      {!activeProfile && summaryData && (
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-4">
          <div>
            <p className="text-xs text-slate-500">Book Production</p>
            <p className="mt-0.5 text-base font-bold text-slate-900">
              {formatCurrency(summaryData.bookProduction || 0)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Staff Salary</p>
            <p className="mt-0.5 text-base font-bold text-emerald-700">
              {formatCurrency(summaryData.employeeSalary || 0)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Marketing</p>
            <p className="mt-0.5 text-base font-bold text-slate-900">
              {formatCurrency(summaryData.marketing || 0)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Grand Total</p>
            <p className="mt-0.5 text-base font-bold text-slate-900">
              {formatCurrency(summaryData.grandTotal || 0)}
            </p>
          </div>
        </div>
      )}

      {/* Inside Profile: Clean Minimal Summary Row */}
      {activeProfile && (
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
          <div>
            <p className="text-xs text-slate-500">Total Paid</p>
            <p className="mt-0.5 text-base font-bold text-emerald-700">
              {formatCurrency(activeProfile.totalPaid)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Entries</p>
            <p className="mt-0.5 text-base font-bold text-slate-900">
              {activeProfile.entryCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Last Activity</p>
            <p className="mt-0.5 text-base font-bold text-slate-900">
              {activeProfile.latestEntry
                ? formatDateOnly(activeProfile.latestEntry.createdAt)
                : '—'}
            </p>
          </div>
        </div>
      )}

      {/* Navigation Tabs + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-2.5">
        {!activeProfile ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setOverviewTab('profiles')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                overviewTab === 'profiles'
                  ? 'border border-slate-300 bg-white text-slate-900'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Profiles ({enrichedProfiles.length})
            </button>
            <button
              type="button"
              onClick={() => setOverviewTab('history')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                overviewTab === 'history'
                  ? 'border border-slate-300 bg-white text-slate-900'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              All History ({ledger.length})
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDetailTab('history')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                detailTab === 'history'
                  ? 'border border-slate-300 bg-white text-slate-900'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              History ({filteredLedger.length})
            </button>
            <button
              type="button"
              onClick={() => setDetailTab('payees')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                detailTab === 'payees'
                  ? 'border border-slate-300 bg-white text-slate-900'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              Payees / Items ({activeProfilePayees.length})
            </button>
          </div>
        )}

        {!activeProfile && overviewTab === 'profiles' && (
          <div className="relative w-full sm:w-64">
            <FiSearch
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              size={14}
            />
            <input
              type="text"
              value={profileSearch}
              onChange={(e) => setProfileSearch(e.target.value)}
              placeholder="Search profile..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs text-slate-900 outline-none focus:border-primary"
            />
          </div>
        )}
      </div>

      {/* OVERVIEW: PROFILES TABLE */}
      {!activeProfile && overviewTab === 'profiles' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-white text-slate-500">
                <tr className="whitespace-nowrap">
                  <th className="px-4 py-3 font-semibold">Profile</th>
                  <th className="px-4 py-3 text-center font-semibold">Entries</th>
                  <th className="px-4 py-3 text-right font-semibold">Total Paid</th>
                  <th className="px-4 py-3 font-semibold">Last Date</th>
                  <th className="px-4 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProfiles.map((prof) => {
                  const Icon = getProfileIcon(prof.slug);
                  const iconColor = COLOR_ICON[prof.color] || 'text-slate-600';
                  return (
                    <tr
                      key={prof.id}
                      onClick={() => navigate(`${basePath}/${prof.slug}`)}
                      className="cursor-pointer transition hover:bg-slate-50/70"
                    >
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <Icon className={`shrink-0 text-base ${iconColor}`} />
                          <span className="text-sm font-semibold text-slate-900">
                            {prof.name}
                          </span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-center font-medium text-slate-600">
                        {loading ? '...' : prof.entryCount}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold text-emerald-700">
                        {loading ? '...' : formatCurrency(prof.totalPaid)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-500">
                        {prof.latestEntry
                          ? formatDateOnly(prof.latestEntry.createdAt)
                          : '—'}
                      </td>
                      <td
                        className="whitespace-nowrap px-4 py-3.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              openQuickEntryModal({
                                profileId: prof.id,
                              })
                            }
                            title="Add Expense"
                            aria-label="Add Expense"
                            className="p-1 text-emerald-600 transition hover:text-emerald-800"
                          >
                            <FiPlus size={16} />
                          </button>
                          <Link
                            to={`${basePath}/${prof.slug}`}
                            title="Open Profile"
                            aria-label="Open Profile"
                            className="p-1 text-slate-400 transition hover:text-dark"
                          >
                            <FiChevronRight size={16} />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* DETAIL VIEW -> PAYEES / ITEMS TABLE */}
      {activeProfile && detailTab === 'payees' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {activeProfilePayees.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">
              No entries in {activeProfile.name} yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-white text-slate-500">
                  <tr className="whitespace-nowrap">
                    <th className="px-4 py-3 font-semibold">Payee / Book / Item</th>
                    <th className="px-4 py-3 text-center font-semibold">Entries</th>
                    <th className="px-4 py-3 text-right font-semibold">Total Paid</th>
                    <th className="px-4 py-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeProfilePayees.map((v) => (
                    <tr key={v.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-slate-900">
                        {v.name}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-center text-slate-600">
                        {v.entryCount}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold text-emerald-700">
                        {formatCurrency(v.totalPaid)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            openQuickEntryModal({
                              profileId: activeProfile.id,
                              bookId: v.bookId,
                              employeeId: v.employeeId,
                            })
                          }
                          title="Add Payment"
                          aria-label="Add Payment"
                          className="p-1 text-emerald-600 transition hover:text-emerald-800"
                        >
                          <FiDollarSign size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* HISTORY TABLE */}
      {((!activeProfile && overviewTab === 'history') ||
        (activeProfile && detailTab === 'history')) && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="relative">
              <FiSearch
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                size={14}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search payee, book, note..."
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs text-slate-900 outline-none focus:border-primary"
              />
            </div>

            {!activeProfile && (
              <select
                value={filterProfileId}
                onChange={(e) => setFilterProfileId(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-primary"
              >
                <option value="all">All Profiles</option>
                {EXPENSE_PROFILES_META.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}

            <select
              value={filterStaffName}
              onChange={(e) => setFilterStaffName(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-primary"
            >
              <option value="all">By: Everyone</option>
              {uniqueStaffNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            {loading ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <tbody>
                    <TableSkeletonRows rows={5} columns={activeProfile ? 5 : 6} />
                  </tbody>
                </table>
              </div>
            ) : filteredLedger.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-500">
                No transactions found.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-white text-slate-500">
                    <tr className="whitespace-nowrap">
                      <th className="px-4 py-3 font-semibold">Date</th>
                      {!activeProfile && (
                        <th className="px-4 py-3 font-semibold">Profile</th>
                      )}
                      <th className="px-4 py-3 font-semibold">Payee / Item</th>
                      <th className="px-4 py-3 font-semibold">Note</th>
                      <th className="px-4 py-3 text-right font-semibold">Amount</th>
                      <th className="px-4 py-3 font-semibold">By</th>
                      <th className="px-4 py-3 text-right font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredLedger.map((entry) => {
                      const prof = profileMap.get(entry.profileId);
                      return (
                        <tr key={entry.id} className="hover:bg-slate-50/70">
                          <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                            {formatDateOnly(entry.createdAt)}
                          </td>
                          {!activeProfile && (
                            <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-800">
                              {prof ? (
                                <Link
                                  to={`${basePath}/${prof.slug}`}
                                  className="hover:underline"
                                >
                                  {prof.name}
                                </Link>
                              ) : (
                                '—'
                              )}
                            </td>
                          )}
                          <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900">
                            {entry.vendorName}
                          </td>
                          <td
                            className="max-w-xs truncate px-4 py-3 text-slate-500"
                            title={entry.description || entry.bookTitle}
                          >
                            {entry.description || entry.bookTitle || '—'}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-emerald-700">
                            {formatCurrency(entry.paidAmount)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                            {entry.recordedByName}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setMemoEntry(entry)}
                                title="Print Memo"
                                aria-label="Print Memo"
                                className="p-1 text-slate-600 transition hover:text-dark"
                              >
                                <FiPrinter size={15} />
                              </button>
                              <button
                                type="button"
                                onClick={() => openQuickEntryModal({ entry })}
                                title="Edit"
                                aria-label="Edit"
                                className="p-1 text-slate-600 transition hover:text-dark"
                              >
                                <FiEdit2 size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmState({
                                    id: entry.id,
                                    label: entry.refNo,
                                  })
                                }
                                title="Delete"
                                aria-label="Delete"
                                className="p-1 text-rose-500 transition hover:text-rose-700"
                              >
                                <FiTrash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: RECORD / EDIT EXPENSE */}
      {entryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-5 shadow-xl sm:p-6">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-base font-bold text-slate-900">
                {editingEntry
                  ? `Edit ${editingEntry.refNo}`
                  : 'Record Expense'}
              </h2>
              <button
                type="button"
                onClick={() => setEntryModalOpen(false)}
                title="Close"
                aria-label="Close"
                className="p-1 text-slate-400 hover:text-dark"
              >
                <FiX size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveEntry} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Expense Profile *
                  </label>
                  <select
                    value={formState.profileId}
                    disabled={Boolean(editingEntry)}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        profileId: e.target.value,
                      }))
                    }
                    className={inputCls}
                  >
                    {EXPENSE_PROFILES_META.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={formState.date}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        date: e.target.value,
                      }))
                    }
                    className={inputCls}
                  />
                </div>
              </div>

              {modalProfMeta.costKind === 'book' && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Book *
                  </label>
                  <select
                    required
                    value={formState.bookId}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        bookId: e.target.value,
                      }))
                    }
                    className={inputCls}
                  >
                    {!books.length && (
                      <option value="">No books available</option>
                    )}
                    {books.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {modalProfMeta.costKind === 'salary' && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Employee *
                  </label>
                  <select
                    required
                    value={formState.employeeId}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        employeeId: e.target.value,
                      }))
                    }
                    className={inputCls}
                  >
                    {!staffList.length && (
                      <option value="">No employees available</option>
                    )}
                    {staffList.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name}
                        {emp.email ? ` (${emp.email})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {modalProfMeta.costKind === 'marketing' && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Marketing Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.title}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        title: e.target.value,
                      }))
                    }
                    placeholder="e.g. Facebook Boost, Book Fair Banner"
                    className={inputCls}
                  />
                </div>
              )}

              {modalProfMeta.costKind === 'book' && (
                <UnitCostFields
                  unitCost={unitCost}
                  labelClassName="mb-1 block text-xs font-semibold text-slate-700"
                  inputClassName={inputCls}
                />
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Amount (৳) *
                </label>
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  required
                  value={formState.amount}
                  onChange={(e) => {
                    unitCost.reset();
                    setFormState((prev) => ({
                      ...prev,
                      amount: e.target.value,
                    }));
                  }}
                  placeholder="0"
                  className={inputCls}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Note
                </label>
                <input
                  type="text"
                  value={formState.description}
                  onChange={(e) =>
                    setFormState((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  placeholder="Optional note or vendor reference..."
                  className={inputCls}
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => setEntryModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => saveEntryRecord(true)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-800 hover:border-slate-400 disabled:opacity-60"
                >
                  Save &amp; Print Memo
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-primary px-4 py-2 text-xs font-bold text-dark hover:bg-primary-hover disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: PRINTABLE PAYMENT MEMO */}
      {memoEntry && (
        <ExpenseMemoModal
          entry={memoEntry}
          profileName={profileMap.get(memoEntry.profileId)?.name}
          onClose={() => setMemoEntry(null)}
        />
      )}

      {/* CONFIRM DELETE */}
      {confirmState && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">
              Confirm Delete
            </h3>
            <p className="mt-2 text-xs text-slate-600">
              Delete <strong>{confirmState.label}</strong>?
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmState(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeConfirm}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
