import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FiBookOpen,
  FiEdit2,
  FiExternalLink,
  FiEye,
  FiPlus,
  FiRefreshCw,
  FiSearch,
  FiTrash2,
  FiX,
} from 'react-icons/fi';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import PageHeader from '../../../components/dashboard/PageHeader';
import StatusBadge from '../../../components/dashboard/StatusBadge';
import ConfirmModal from '../../../components/dashboard/ConfirmModal';
import Pagination from '../../../components/common/Pagination';
import Skeleton, { TableSkeletonRows } from '../../../components/common/Skeleton';
import { publishersApi } from '../../../features/dashboard/publishers/publishersApi';
import { booksApi } from '../../../features/dashboard/books/booksApi';
import { getKpiTone } from '../../../utils/statCardTones';
import { useAuth } from '../../../features/auth/useAuth';
import { ROLES } from '../../../utils/roles';

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const formatTaka = value =>
  `৳${Number(value || 0).toLocaleString('en-BD', { maximumFractionDigits: 2 })}`;

const formatDate = value => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const FALLBACK_COVER =
  'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=400&q=80';

const DEFAULT_LOGOS = [
  'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=400&q=80',
  'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=400&q=80',
  'https://images.unsplash.com/photo-1532012197267-da84d127e765?auto=format&fit=crop&w=400&q=80',
  'https://images.unsplash.com/photo-1495446815901-a7297e633e8d?auto=format&fit=crop&w=400&q=80',
  'https://images.unsplash.com/photo-1543002588-bfa74002ed7e?auto=format&fit=crop&w=400&q=80',
];

const emptyPublisher = (logoUrl = DEFAULT_LOGOS[0]) => ({
  nameBn: '',
  nameEn: '',
  code: '',
  phone: '',
  email: '',
  website: '',
  address: '',
  description: '',
  logoUrl,
  status: 'ACTIVE',
});

const buildFormFromPublisher = pub => ({
  nameBn: pub?.nameBn || pub?.name || '',
  nameEn: pub?.nameEn || '',
  code: pub?.code || '',
  phone: pub?.phone || '',
  email: pub?.email || '',
  website: pub?.website || '',
  address: pub?.address || '',
  description: pub?.description || '',
  logoUrl: pub?.logoUrl || pub?.logo || DEFAULT_LOGOS[0],
  status:
    String(pub?.status || 'ACTIVE').toUpperCase() === 'INACTIVE'
      ? 'INACTIVE'
      : 'ACTIVE',
});

function safeExternalUrl(url) {
  const trimmed = String(url || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
      ? parsed.href
      : '';
  } catch {
    return '';
  }
}

const inputCls =
  'h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-primary focus:outline-none sm:h-10 sm:text-sm';
const labelCls = 'mb-1 block text-xs font-semibold text-slate-700';

const stockTone = stock =>
  stock === 0
    ? 'text-rose-600'
    : stock <= 5
      ? 'text-amber-600'
      : 'text-slate-800';

/* ------------------------------------------------------------------ */
/* Shared UI pieces                                                    */
/* ------------------------------------------------------------------ */

function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
      <span>{message}</span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100/50"
        >
          <FiRefreshCw size={12} />
          Retry
        </button>
      )}
    </div>
  );
}

function ModalShell({ title, subtitle, onClose, onSubmit, footer, children }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
      onMouseDown={e => e.target === e.currentTarget && onClose()}
    >
      <form
        onSubmit={onSubmit}
        role="dialog"
        aria-modal="true"
        className="flex max-h-[95vh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:max-h-[90vh] sm:rounded-2xl"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:px-6">
          <div className="min-w-0">
            <h3 className="font-heading text-lg font-bold text-slate-900">
              {title}
            </h3>
            {subtitle && (
              <p className="mt-0.5 truncate text-xs text-slate-500">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="shrink-0 rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <FiX className="text-lg" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6">
          {children}
        </div>

        <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50 px-4 py-4 sm:flex-row sm:justify-end sm:px-6">
          {footer}
        </div>
      </form>
    </div>
  );
}

const CancelBtn = ({ onClick, disabled }) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
  >
    Cancel
  </button>
);

const SubmitBtn = ({ children, disabled }) => (
  <button
    type="submit"
    disabled={disabled}
    className="rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-dark hover:bg-primary-hover disabled:opacity-50"
  >
    {children}
  </button>
);

/* ------------------------------------------------------------------ */
/* Modal: Add / Edit Publisher                                         */
/* ------------------------------------------------------------------ */

function PublisherModal({ initial, isEdit, saving, onClose, onSave }) {
  const [form, setForm] = useState(initial);
  const set = key => e => setForm(prev => ({ ...prev, [key]: e.target.value }));

  const submit = e => {
    e.preventDefault();
    if (!form.nameBn.trim() && !form.nameEn.trim()) {
      toast.error('Publisher name is required');
      return;
    }
    onSave(form);
  };

  return (
    <ModalShell
      title={isEdit ? 'Edit Publisher' : 'Add Publisher'}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <CancelBtn onClick={onClose} disabled={saving} />
          <SubmitBtn disabled={saving}>
            {saving
              ? 'Saving...'
              : isEdit
                ? 'Save Changes'
                : 'Save Publisher'}
          </SubmitBtn>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className={labelCls}>
            Bengali Name (nameBn) <span className="text-red-500">*</span>
          </label>
          <input
            required
            value={form.nameBn}
            onChange={set('nameBn')}
            placeholder="e.g. হসন্ত প্রকাশন"
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>English Name (nameEn)</label>
          <input
            value={form.nameEn}
            onChange={set('nameEn')}
            placeholder="Hosonta Prokashon"
            className={inputCls}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className={labelCls}>Code</label>
          <input
            value={form.code}
            onChange={set('code')}
            placeholder="HP"
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>Status</label>
          <select
            value={form.status}
            onChange={set('status')}
            className={inputCls}
          >
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className={labelCls}>Phone</label>
          <input
            type="tel"
            value={form.phone}
            onChange={set('phone')}
            placeholder="01712345678"
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>Email</label>
          <input
            type="email"
            value={form.email}
            onChange={set('email')}
            placeholder="publisher@example.com"
            className={inputCls}
          />
        </div>
      </div>

      <div>
        <label className={labelCls}>Address</label>
        <input
          value={form.address}
          onChange={set('address')}
          placeholder="Dhaka, Bangladesh"
          className={inputCls}
        />
      </div>

      <div>
        <label className={labelCls}>Website (optional)</label>
        <input
          type="url"
          value={form.website}
          onChange={set('website')}
          placeholder="https://example.com"
          className={inputCls}
        />
      </div>

      <div>
        <label className={labelCls}>Logo URL</label>
        <div className="flex items-center gap-3">
          <img
            src={form.logoUrl || DEFAULT_LOGOS[0]}
            alt="Logo"
            onError={e => {
              e.currentTarget.src = DEFAULT_LOGOS[0];
            }}
            className="h-11 w-11 shrink-0 rounded-lg border border-slate-200 object-cover"
          />
          <input
            type="url"
            value={form.logoUrl}
            onChange={set('logoUrl')}
            placeholder="https://example.com/logo.jpg"
            className={inputCls}
          />
        </div>
      </div>

      <div>
        <label className={labelCls}>Description</label>
        <textarea
          rows={3}
          value={form.description}
          onChange={set('description')}
          placeholder="Short publisher bio..."
          className="w-full rounded-xl border border-slate-200 p-3 text-base focus:border-primary focus:outline-none sm:text-sm"
        />
      </div>
    </ModalShell>
  );
}

/* ------------------------------------------------------------------ */
/* Main                                                                */
/* ------------------------------------------------------------------ */

export default function PublishersManagement() {
  // Employees can view publishers, but create/update/delete are ADMIN-only on the API.
  const { currentUser } = useAuth();
  const canManagePublishers = currentUser?.role === ROLES.ADMIN;

  // List state
  const [publishers, setPublishers] = useState([]);
  const [publishersMeta, setPublishersMeta] = useState(null);
  const [publishersPage, setPublishersPage] = useState(1);
  const [publishersLimit, setPublishersLimit] = useState(20);
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState('');

  // Summary state
  const [summary, setSummary] = useState({
    totalPublishers: 0,
    totalTitles: 0,
    totalCopies: 0,
  });

  // Active publisher detail + paginated books state
  const [selectedPublisherId, setSelectedPublisherId] = useState('');
  const [activeDetail, setActiveDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [booksPage, setBooksPage] = useState(1);
  const [booksLimit, setBooksLimit] = useState(20);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [bookSearch, setBookSearch] = useState('');
  const [bookStatus, setBookStatus] = useState('all');

  // Modals & action loading
  const [publisherModal, setPublisherModal] = useState(null); // { initial, editing }
  const [savingPublisher, setSavingPublisher] = useState(false);
  const [loadingEditId, setLoadingEditId] = useState(null);
  const [publisherToDelete, setPublisherToDelete] = useState(null);
  const [bookToDelete, setBookToDelete] = useState(null);

  const loadSummary = useCallback(async () => {
    try {
      const res = await publishersApi.getPublishersSummary();
      if (res?.data) {
        setSummary(res.data);
      }
    } catch {
      // Fallback metrics handled from list/detail state
    }
  }, []);

  const loadPublishers = useCallback(
    async (page = publishersPage, limit = publishersLimit) => {
      setLoadingList(true);
      setListError('');
      try {
        const res = await publishersApi.getPublishers({ page, limit });
        const list = res?.data || [];
        setPublishers(list);
        setPublishersMeta(res?.meta || null);
        setSelectedPublisherId(prev => {
          if (prev && list.some(p => String(p.id) === String(prev))) {
            return prev;
          }
          return list[0]?.id || '';
        });
      } catch (err) {
        setListError(err?.message || 'Failed to load publishers.');
      } finally {
        setLoadingList(false);
      }
    },
    [publishersLimit, publishersPage],
  );

  const loadPublisherDetail = useCallback(
    async (id, page = booksPage, limit = booksLimit) => {
      if (!id) {
        setActiveDetail(null);
        return;
      }
      setLoadingDetail(true);
      setDetailError('');
      try {
        const res = await publishersApi.getPublisherById(id, { page, limit });
        setActiveDetail(res?.data || null);
      } catch (err) {
        setDetailError(err?.message || 'Failed to load publisher details.');
      } finally {
        setLoadingDetail(false);
      }
    },
    [booksLimit, booksPage],
  );

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    loadPublishers(publishersPage, publishersLimit);
  }, [loadPublishers, publishersLimit, publishersPage]);

  useEffect(() => {
    if (!selectedPublisherId) {
      setActiveDetail(null);
      return;
    }
    loadPublisherDetail(selectedPublisherId, booksPage, booksLimit);
  }, [booksLimit, booksPage, loadPublisherDetail, selectedPublisherId]);

  const handleSelectPublisher = pubId => {
    if (String(pubId) === String(selectedPublisherId)) return;
    setSelectedPublisherId(pubId);
    setBooksPage(1);
    setBookSearch('');
    setBookStatus('all');
  };

  const activePublisherSummary = useMemo(
    () =>
      publishers.find(p => String(p.id) === String(selectedPublisherId)) ||
      null,
    [publishers, selectedPublisherId],
  );

  const activePublisher =
    activeDetail && String(activeDetail.id) === String(selectedPublisherId)
      ? activeDetail
      : activePublisherSummary;

  const filteredPublishers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return publishers;
    return publishers.filter(p =>
      [p.nameBn, p.nameEn, p.code, p.status].some(v =>
        String(v || '')
          .toLowerCase()
          .includes(q),
      ),
    );
  }, [publishers, searchQuery]);

  const activeBooks = useMemo(
    () =>
      activeDetail && String(activeDetail.id) === String(selectedPublisherId)
        ? activeDetail.books?.data || []
        : [],
    [activeDetail, selectedPublisherId],
  );

  const activeBooksMeta =
    activeDetail && String(activeDetail.id) === String(selectedPublisherId)
      ? activeDetail.books?.meta || null
      : null;

  const visibleBooks = useMemo(() => {
    const q = bookSearch.trim().toLowerCase();
    return activeBooks.filter(b => {
      if (
        bookStatus !== 'all' &&
        String(b.status || '').toUpperCase() !== bookStatus.toUpperCase()
      ) {
        return false;
      }
      if (!q) return true;
      return [b.title, b.authorName, b.sku, b.slug].some(v =>
        String(v || '')
          .toLowerCase()
          .includes(q),
      );
    });
  }, [activeBooks, bookSearch, bookStatus]);

  const activeStats =
    activeDetail && String(activeDetail.id) === String(selectedPublisherId)
      ? activeDetail.stats
      : {
          titles: activePublisherSummary?.bookCount ?? 0,
          copiesInStock: 0,
          stockValue: 0,
        };

  /* ---------- Publisher handlers ---------- */

  const openAddPublisher = () =>
    setPublisherModal({
      initial: emptyPublisher(
        DEFAULT_LOGOS[publishers.length % DEFAULT_LOGOS.length],
      ),
      editing: null,
    });

  const openEditPublisher = async (pub, e) => {
    e?.stopPropagation();
    if (!pub?.id) return;

    if (activeDetail && String(activeDetail.id) === String(pub.id)) {
      setPublisherModal({
        initial: buildFormFromPublisher(activeDetail),
        editing: activeDetail,
      });
      return;
    }

    setLoadingEditId(pub.id);
    try {
      const res = await publishersApi.getPublisherById(pub.id, {
        page: 1,
        limit: 1,
      });
      const detail = res?.data || pub;
      setPublisherModal({
        initial: buildFormFromPublisher(detail),
        editing: detail,
      });
    } catch (err) {
      toast.error(
        err?.message || 'Failed to load publisher details for editing.',
      );
    } finally {
      setLoadingEditId(null);
    }
  };

  const savePublisher = async form => {
    const editing = publisherModal?.editing;
    setSavingPublisher(true);
    try {
      if (editing) {
        await publishersApi.updatePublisher(editing.id, form);
        toast.success(`"${form.nameBn || form.nameEn}" updated`);
        setPublisherModal(null);
        await Promise.all([
          loadPublishers(publishersPage, publishersLimit),
          loadSummary(),
          String(selectedPublisherId) === String(editing.id)
            ? loadPublisherDetail(editing.id, booksPage, booksLimit)
            : Promise.resolve(),
        ]);
      } else {
        const res = await publishersApi.createPublisher(form);
        const created = res?.data;
        toast.success(`"${form.nameBn || form.nameEn}" added`);
        setPublisherModal(null);
        if (created?.id) {
          setSelectedPublisherId(created.id);
          setBooksPage(1);
        }
        await Promise.all([
          loadPublishers(1, publishersLimit),
          loadSummary(),
        ]);
        setPublishersPage(1);
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to save publisher.');
    } finally {
      setSavingPublisher(false);
    }
  };

  const confirmDeletePublisher = async () => {
    if (!publisherToDelete) return;
    const target = publisherToDelete;
    setPublisherToDelete(null);
    try {
      await publishersApi.deletePublisher(target.id);
      toast.success(`"${target.nameBn || target.name}" deleted`);
      if (String(selectedPublisherId) === String(target.id)) {
        const remaining = publishers.filter(
          p => String(p.id) !== String(target.id),
        );
        setSelectedPublisherId(remaining[0]?.id || '');
        setBooksPage(1);
      }
      await Promise.all([
        loadPublishers(publishersPage, publishersLimit),
        loadSummary(),
      ]);
    } catch (err) {
      toast.error(err?.message || 'Failed to delete publisher');
    }
  };

  /* ---------- Book delete handler ---------- */

  const confirmDeleteBook = async () => {
    if (!bookToDelete) return;
    const target = bookToDelete;
    setBookToDelete(null);
    try {
      await booksApi.deleteBook(target.id);
      toast.success(`"${target.title}" deleted`);
      await Promise.all([
        loadPublisherDetail(selectedPublisherId, booksPage, booksLimit),
        loadPublishers(publishersPage, publishersLimit),
        loadSummary(),
      ]);
    } catch (err) {
      toast.error(err?.message || 'Failed to delete book');
    }
  };

  const BookActions = ({ book }) => (
    <div className="flex items-center justify-end gap-1">
      <Link
        to={`/dashboard/books/${book.id}`}
        className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
        title="View Details"
        aria-label={`View ${book.title}`}
      >
        <FiEye size={15} />
      </Link>
      <Link
        to={`/dashboard/books/edit/${book.id}`}
        className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
        title="Edit"
        aria-label={`Edit ${book.title}`}
      >
        <FiEdit2 size={15} />
      </Link>
      <button
        type="button"
        onClick={() => setBookToDelete(book)}
        className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
        title="Delete"
        aria-label={`Delete ${book.title}`}
      >
        <FiTrash2 size={15} />
      </button>
    </div>
  );

  const safeWebsiteUrl = safeExternalUrl(activePublisher?.website);

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-16">
      <PageHeader
        title="Publishers"
        description="Manage publishers and their book catalogs."
      />

      {/* Overview from /publishers/summary */}
      <div className="grid grid-cols-3 gap-3">
        {[
          {
            label: 'Publishers',
            value:
              summary.totalPublishers ||
              publishersMeta?.total ||
              publishers.length,
          },
          { label: 'Books', value: summary.totalTitles },
          {
            label: 'Total Stock',
            value: Number(summary.totalCopies || 0).toLocaleString(),
          },
        ].map((s, idx) => {
          const tone = getKpiTone(idx);
          return (
            <div
              key={s.label}
              className={`min-w-0 rounded-xl border px-4 py-3.5 ${tone.card}`}
            >
              <p className={`truncate text-xs font-medium ${tone.label}`}>
                {s.label}
              </p>
              <p className={`mt-1 text-xl font-bold ${tone.value}`}>{s.value}</p>
            </div>
          );
        })}
      </div>

      {/* Publishers list */}
      <section className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-heading text-base font-bold text-slate-900">
            All Publishers ({publishersMeta?.total ?? publishers.length})
          </h2>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-60">
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search publisher..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-slate-500 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  aria-label="Clear"
                >
                  <FiX />
                </button>
              )}
            </div>
            {canManagePublishers && (
              <button
                type="button"
                onClick={openAddPublisher}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-bold text-dark transition hover:bg-primary-hover"
              >
                <FiPlus size={14} /> Add Publisher
              </button>
            )}
          </div>
        </div>

        <ErrorBanner
          message={listError}
          onRetry={() => loadPublishers(publishersPage, publishersLimit)}
        />

        {loadingList ? (
          <div aria-hidden="true" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 4 }, (_, idx) => (
              <div key={idx} className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-5 w-36 bg-slate-200/80" />
                  <Skeleton className="h-5 w-14 rounded-full bg-slate-200/80" />
                </div>
                <Skeleton className="h-4 w-3/4 bg-slate-200/80" />
                <Skeleton className="h-4 w-1/2 bg-slate-200/80" />
              </div>
            ))}
          </div>
        ) : filteredPublishers.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white py-10 text-center text-sm text-slate-400">
            No publishers found.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredPublishers.map(pub => {
              const isSelected =
                String(activePublisher?.id) === String(pub.id);
              const isEditingThis =
                String(loadingEditId) === String(pub.id);
              return (
                <div
                  key={pub.id}
                  onClick={() => handleSelectPublisher(pub.id)}
                  className={`cursor-pointer rounded-xl border bg-white p-3.5 transition ${
                    isSelected
                      ? 'border-slate-900 shadow-xs'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={pub.logoUrl || FALLBACK_COVER}
                      alt=""
                      onError={e => {
                        e.currentTarget.src = FALLBACK_COVER;
                      }}
                      className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <h3 className="truncate font-heading text-sm font-semibold text-slate-900">
                          {pub.nameBn}
                        </h3>
                      </div>
                      <p className="truncate text-xs text-slate-400">
                        {pub.bookCount} books
                        {pub.status === 'INACTIVE' ? ' · Inactive' : ''}
                      </p>
                    </div>
                    {canManagePublishers && (
                    <div
                      className="flex items-center gap-0.5"
                      onClick={e => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        disabled={isEditingThis}
                        onClick={e => openEditPublisher(pub, e)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50"
                        title="Edit"
                        aria-label={`Edit ${pub.nameBn}`}
                      >
                        <FiEdit2 size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          setPublisherToDelete(pub);
                        }}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Delete"
                        aria-label={`Delete ${pub.nameBn}`}
                      >
                        <FiTrash2 size={14} />
                      </button>
                    </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {publishersMeta && publishersMeta.total > 0 && (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <Pagination
              currentPage={publishersMeta.page ?? publishersPage}
              totalPages={publishersMeta.totalPages ?? 1}
              totalItems={publishersMeta.total ?? publishers.length}
              pageSize={publishersLimit}
              pageSizeOptions={[10, 20, 50]}
              itemLabel="publishers"
              onPageChange={setPublishersPage}
              onPageSizeChange={size => {
                setPublishersLimit(size);
                setPublishersPage(1);
              }}
            />
          </div>
        )}
      </section>

      {/* Selected publisher */}
      {activePublisher && (
        <section className="space-y-4">
          <ErrorBanner
            message={detailError}
            onRetry={() =>
              loadPublisherDetail(selectedPublisherId, booksPage, booksLimit)
            }
          />

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex min-w-0 items-center gap-3.5">
                <img
                  src={activePublisher.logoUrl || FALLBACK_COVER}
                  alt=""
                  onError={e => {
                    e.currentTarget.src = FALLBACK_COVER;
                  }}
                  className="h-12 w-12 shrink-0 rounded-lg border border-slate-200 object-cover"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-heading text-lg font-bold text-slate-900">
                      {activePublisher.nameBn}
                    </h2>
                    {activePublisher.nameEn &&
                      activePublisher.nameEn !== activePublisher.nameBn && (
                        <span className="text-xs font-medium text-slate-500">
                          {activePublisher.nameEn}
                        </span>
                      )}
                    {activePublisher.code && (
                      <span className="font-mono text-xs text-slate-400">
                        ({activePublisher.code})
                      </span>
                    )}
                    <StatusBadge status={activePublisher.status} />
                  </div>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                    <span>
                      {[
                        activePublisher.phone,
                        activePublisher.email,
                        activePublisher.address,
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'No contact details added'}
                    </span>
                    {safeWebsiteUrl && (
                      <a
                        href={safeWebsiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline"
                      >
                        Website <FiExternalLink size={11} />
                      </a>
                    )}
                  </p>
                  {activePublisher.description && (
                    <p className="mt-1.5 text-xs text-slate-600">
                      {activePublisher.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <Link
                  to={`/dashboard/books/new?publisher=${encodeURIComponent(activePublisher.id)}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-bold text-dark transition hover:bg-primary-hover"
                >
                  <FiPlus size={14} /> Add Book
                </Link>
                {canManagePublishers && (
                  <button
                    type="button"
                    disabled={loadingEditId === activePublisher.id}
                    onClick={e => openEditPublisher(activePublisher, e)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                  >
                    <FiEdit2 size={13} /> Edit
                  </button>
                )}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 divide-x divide-slate-100 border-t border-slate-100 pt-3.5 text-center">
              <div className="px-2">
                <p className="text-xs text-slate-500">Books</p>
                <p className="mt-0.5 text-base font-bold text-slate-900">
                  {activeStats.titles}
                </p>
              </div>
              <div className="px-2">
                <p className="text-xs text-slate-500">Stock</p>
                <p className="mt-0.5 text-base font-bold text-slate-900">
                  {Number(activeStats.copiesInStock || 0).toLocaleString()}
                </p>
              </div>
              <div className="px-2">
                <p className="text-xs text-slate-500">Stock Value</p>
                <p className="mt-0.5 text-base font-bold text-slate-900">
                  {formatTaka(activeStats.stockValue)}
                </p>
              </div>
            </div>
          </div>

          {/* Books table */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-3.5 lg:flex-row lg:items-center lg:justify-between">
              <h3 className="font-heading text-sm font-bold text-slate-900">
                Catalog ({activeBooksMeta?.total ?? activeBooks.length})
              </h3>

              {activeBooks.length > 0 && (
                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="relative sm:w-56">
                    <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={bookSearch}
                      onChange={e => setBookSearch(e.target.value)}
                      placeholder="Search title, SKU, author..."
                      className="h-9 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-xs focus:border-slate-500 focus:outline-none"
                    />
                  </div>
                  <select
                    value={bookStatus}
                    onChange={e => setBookStatus(e.target.value)}
                    className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-700 focus:border-slate-500 focus:outline-none"
                  >
                    <option value="all">All Status</option>
                    <option value="PUBLISHED">Published</option>
                    <option value="DRAFT">Draft</option>
                    <option value="SCHEDULED">Scheduled</option>
                    <option value="PENDING">Pending</option>
                    <option value="ARCHIVED">Archived</option>
                  </select>
                </div>
              )}
            </div>

            {loadingDetail ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <tbody>
                    <TableSkeletonRows rows={5} columns={5} />
                  </tbody>
                </table>
              </div>
            ) : activeBooks.length === 0 ? (
              <div className="px-4 py-12 text-center">
                <FiBookOpen className="mx-auto mb-2 text-2xl text-slate-300" />
                <p className="text-sm font-medium text-slate-600">
                  No books under this publisher
                </p>
                <Link
                  to={`/dashboard/books/new?publisher=${encodeURIComponent(activePublisher.id)}`}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-dark hover:bg-primary-hover"
                >
                  <FiPlus size={14} /> Add Book
                </Link>
              </div>
            ) : visibleBooks.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-400">
                No matching books found.
              </p>
            ) : (
              <>
                {/* Mobile cards */}
                <ul className="divide-y divide-slate-100 md:hidden">
                  {visibleBooks.map(book => {
                    const stock = Number(book.stock || 0);
                    return (
                      <li key={book.id} className="p-4">
                        <div className="flex gap-3">
                          <img
                            src={book.coverImageUrl || FALLBACK_COVER}
                            alt=""
                            onError={e => {
                              e.currentTarget.src = FALLBACK_COVER;
                            }}
                            className="h-14 w-10 shrink-0 rounded-md border border-slate-200 object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-slate-900">
                              {book.title}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                              {book.authorName}
                              {book.sku ? ` · ${book.sku}` : ''}
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs">
                              <span className="font-semibold text-slate-900">
                                {formatTaka(book.price)}
                              </span>
                              <span
                                className={`font-semibold ${stockTone(stock)}`}
                              >
                                Stock: {stock}
                              </span>
                              <StatusBadge status={book.status} />
                            </div>
                          </div>
                        </div>
                        <div className="mt-2 flex justify-end">
                          <BookActions book={book} />
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {/* Desktop table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[700px] text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                      <tr>
                        <th className="whitespace-nowrap px-5 py-3">Book</th>
                        <th className="whitespace-nowrap px-4 py-3">SKU</th>
                        <th className="whitespace-nowrap px-4 py-3">Price</th>
                        <th className="whitespace-nowrap px-4 py-3">Stock</th>
                        <th className="whitespace-nowrap px-4 py-3">
                          Published
                        </th>
                        <th className="whitespace-nowrap px-4 py-3">Status</th>
                        <th className="whitespace-nowrap px-5 py-3 text-right">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {visibleBooks.map(book => {
                        const stock = Number(book.stock || 0);
                        return (
                          <tr key={book.id} className="hover:bg-slate-50/50">
                            <td className="px-5 py-3">
                              <div className="flex min-w-[200px] items-center gap-3">
                                <img
                                  src={book.coverImageUrl || FALLBACK_COVER}
                                  alt=""
                                  onError={e => {
                                    e.currentTarget.src = FALLBACK_COVER;
                                  }}
                                  className="h-11 w-8 shrink-0 rounded border border-slate-200 object-cover"
                                />
                                <div className="min-w-0">
                                  <p className="truncate font-semibold text-slate-900">
                                    {book.title}
                                  </p>
                                  <p className="truncate text-xs text-slate-500">
                                    {book.authorName}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-600">
                              {book.sku || '—'}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900">
                              {formatTaka(book.price)}
                            </td>
                            <td
                              className={`whitespace-nowrap px-4 py-3 font-semibold ${stockTone(
                                stock,
                              )}`}
                            >
                              {stock}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                              {formatDate(book.publishedAt)}
                            </td>
                            <td className="px-4 py-3">
                              <StatusBadge status={book.status} />
                            </td>
                            <td className="px-5 py-3">
                              <BookActions book={book} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {activeBooksMeta && (
                  <Pagination
                    currentPage={activeBooksMeta.page ?? booksPage}
                    totalPages={activeBooksMeta.totalPages ?? 1}
                    totalItems={activeBooksMeta.total ?? activeBooks.length}
                    pageSize={booksLimit}
                    pageSizeOptions={[10, 20, 50]}
                    itemLabel="books"
                    onPageChange={setBooksPage}
                    onPageSizeChange={size => {
                      setBooksLimit(size);
                      setBooksPage(1);
                    }}
                  />
                )}
              </>
            )}
          </div>
        </section>
      )}

      {/* Modals */}
      {publisherModal && (
        <PublisherModal
          initial={publisherModal.initial}
          isEdit={Boolean(publisherModal.editing)}
          saving={savingPublisher}
          onClose={() => !savingPublisher && setPublisherModal(null)}
          onSave={savePublisher}
        />
      )}

      <ConfirmModal
        isOpen={Boolean(publisherToDelete)}
        title="Delete Publisher?"
        message={`Are you sure you want to delete "${publisherToDelete?.nameBn || publisherToDelete?.name}"?`}
        confirmLabel="Delete"
        onConfirm={confirmDeletePublisher}
        onCancel={() => setPublisherToDelete(null)}
      />

      <ConfirmModal
        isOpen={Boolean(bookToDelete)}
        title="Delete Book?"
        message={`Are you sure you want to delete "${bookToDelete?.title}"?`}
        confirmLabel="Delete"
        onConfirm={confirmDeleteBook}
        onCancel={() => setBookToDelete(null)}
      />
    </div>
  );
}
