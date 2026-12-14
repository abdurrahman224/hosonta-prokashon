import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FiEdit2,
  FiEye,
  FiFolderPlus,
  FiImage,
  FiRefreshCw,
  FiSliders,
  FiTrash2,
  FiX,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import DataTable from '../../../components/dashboard/DataTable';
import PageHeader from '../../../components/dashboard/PageHeader';
import StatusBadge from '../../../components/dashboard/StatusBadge';
import ConfirmModal from '../../../components/dashboard/ConfirmModal';
import ReviewModal from '../../../components/dashboard/ReviewModal';
import Pagination from '../../../components/common/Pagination';
import { TableSkeletonRows } from '../../../components/common/Skeleton';
import {
  booksApi,
  flattenCategories,
} from '../../../features/dashboard/books/booksApi';
import {
  getUploadedFileUrl,
  uploadsApi,
} from '../../../features/uploads/uploadsApi';
import { getKpiTone } from '../../../utils/statCardTones';

const FALLBACK_COVER =
  'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=200&q=60';

const formatTaka = value =>
  `৳${Number(value || 0).toLocaleString('en-BD', { maximumFractionDigits: 2 })}`;

const formatDateTime = value => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const getRetail = book => Number(book.price ?? book.retailPrice ?? 0);
const getOffer = book => Number(book.discountPercent ?? book.offer ?? 0);
const calcSale = (retail, offer) =>
  Math.round(Number(retail || 0) * (1 - Number(offer || 0) / 100));
const getSale = book =>
  book.salePrice != null
    ? Number(book.salePrice)
    : calcSale(getRetail(book), getOffer(book));

/* ---------- Small UI pieces ---------- */

function StatCard({ label, value, hint, toneIndex = 0 }) {
  const tone = getKpiTone(toneIndex);
  return (
    <div
      className={`min-w-0 rounded-xl border px-4 py-3 sm:px-5 sm:py-4 ${tone.card}`}
    >
      <p className={`text-xs font-medium ${tone.label}`}>{label}</p>
      <p
        className={`mt-1 break-words text-xl font-semibold tracking-tight sm:text-2xl ${tone.value}`}
      >
        {value}
      </p>
      {hint && <p className={`mt-0.5 text-xs ${tone.muted}`}>{hint}</p>}
    </div>
  );
}

function Tabs({ active, onChange, tabs }) {
  return (
    <div
      role="tablist"
      className="flex gap-4 overflow-x-auto border-b border-slate-200 [scrollbar-width:none] sm:gap-6 [&::-webkit-scrollbar]:hidden"
    >
      {tabs.map(tab => {
        const isActive = tab.id === active;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`-mb-px flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 pb-2.5 text-sm font-semibold transition-colors focus-visible:outline-none ${
              isActive
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {tab.label}
            {tab.count !== undefined && (
              <span className="text-xs font-medium text-slate-400">
                ({tab.count})
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function MarginBadge({ wholesale, sale }) {
  if (wholesale === null || wholesale === undefined) {
    return <span className="text-xs text-slate-400">N/A</span>;
  }
  const w = Number(wholesale || 0);
  const s = Number(sale || 0);
  if (!w || !s) return <span className="text-xs text-slate-400">N/A</span>;
  const profit = s - w;
  const percent = (profit / w) * 100;
  const positive = profit >= 0;
  return (
    <span
      className={`whitespace-nowrap text-xs font-semibold ${
        positive ? 'text-slate-700' : 'text-rose-600'
      }`}
    >
      {positive ? '+' : ''}
      {formatTaka(profit)} ({percent.toFixed(0)}%)
    </span>
  );
}

function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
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

/* ---------- Modals ---------- */

function CategoryFormModal({
  category,
  parentOptions,
  onClose,
  onSaved,
}) {
  const isEdit = Boolean(category?.id);
  const [nameBn, setNameBn] = useState(category?.nameBn || '');
  const [nameEn, setNameEn] = useState(category?.nameEn || '');
  const [parentId, setParentId] = useState(category?.parentId || '');
  const [imageUrl, setImageUrl] = useState(category?.imageUrl || '');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleImage = async e => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please choose an image file.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      toast.error('Image must be smaller than 4 MB.');
      return;
    }
    setUploading(true);
    try {
      setImageUrl(getUploadedFileUrl(await uploadsApi.uploadImage(file)));
    } catch (err) {
      toast.error(err?.message || 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const availableParents = useMemo(
    () =>
      parentOptions.filter(
        item => !category?.id || String(item.id) !== String(category.id),
      ),
    [parentOptions, category?.id],
  );

  const handleSubmit = async e => {
    e.preventDefault();
    if (!nameBn.trim() && !nameEn.trim()) {
      toast.error('Please enter a category name.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        nameBn: nameBn.trim() || nameEn.trim(),
        nameEn: nameEn.trim() || nameBn.trim(),
        parentId: parentId || undefined,
        imageUrl: imageUrl || undefined,
      };
      if (isEdit) {
        await booksApi.updateCategory(category.id, {
          ...payload,
          clearParent: Boolean(category.parentId && !parentId),
          // Send null only when an existing image was removed.
          imageUrl: imageUrl || (category.imageUrl ? null : undefined),
        });
        toast.success('Category updated successfully.');
      } else {
        await booksApi.createCategory(payload);
        toast.success('Category created successfully.');
      }
      onSaved();
      onClose();
    } catch (err) {
      toast.error(err?.message || 'Failed to save category.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onMouseDown={e => e.target === e.currentTarget && onClose()}
    >
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="font-heading text-base font-bold text-slate-900">
            {isEdit ? 'Edit Category' : 'Add New Category'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close"
          >
            <FiX size={16} />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Bengali Name (nameBn) <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={nameBn}
              onChange={e => setNameBn(e.target.value)}
              placeholder="e.g. কবিতা"
              className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              English Name (nameEn) <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={nameEn}
              onChange={e => setNameEn(e.target.value)}
              placeholder="e.g. Poetry"
              className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Parent Category (Optional)
            </label>
            <select
              value={parentId}
              onChange={e => setParentId(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-primary"
            >
              <option value="">None (Top-level Category)</option>
              {availableParents.map(cat => (
                <option key={cat.id} value={cat.id}>
                  {cat.depth > 0 ? '↳ ' : ''}
                  {cat.nameBn}
                  {cat.nameEn && cat.nameEn !== cat.nameBn
                    ? ` (${cat.nameEn})`
                    : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Category Image (Optional)
            </label>
            <div className="flex items-center gap-3">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-slate-300">
                {imageUrl ? (
                  <img src={imageUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <FiImage size={22} />
                )}
              </span>
              <div className="flex flex-col gap-1.5">
                <label
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 ${
                    uploading ? 'pointer-events-none opacity-60' : ''
                  }`}
                >
                  <FiImage size={13} />
                  {uploading ? 'Uploading…' : imageUrl ? 'Change image' : 'Upload image'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleImage}
                    disabled={uploading}
                    className="hidden"
                  />
                </label>
                {imageUrl && !uploading && (
                  <button
                    type="button"
                    onClick={() => setImageUrl('')}
                    className="text-left text-[11px] font-semibold text-rose-600 hover:underline"
                  >
                    Remove image
                  </button>
                )}
              </div>
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
              Square image works best (e.g. 400×400). JPG, PNG or WebP, up to 4 MB.
            </p>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || uploading}
            className="rounded-lg bg-primary px-4 py-2 text-xs font-bold text-dark hover:bg-primary-hover disabled:opacity-50"
          >
            {saving
              ? 'Saving...'
              : isEdit
                ? 'Update Category'
                : 'Create Category'}
          </button>
        </div>
      </form>
    </div>
  );
}

function BookStatusModal({ book, onClose, onUpdated }) {
  const [status, setStatus] = useState(
    String(book?.status || 'DRAFT').toUpperCase(),
  );
  const [scheduledAt, setScheduledAt] = useState(() => {
    if (book?.scheduledAt) {
      const parsed = new Date(book.scheduledAt);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    const d = new Date(Date.now() + 86400000);
    d.setHours(10, 0, 0, 0);
    return d;
  });
  const [saving, setSaving] = useState(false);

  const handleSubmit = async e => {
    e.preventDefault();
    setSaving(true);
    try {
      await booksApi.updateBookStatus(book.id, {
        status,
        ...(status === 'SCHEDULED'
          ? { scheduledAt: scheduledAt.toISOString() }
          : {}),
      });
      toast.success(`Status updated to ${status}.`);
      onUpdated();
      onClose();
    } catch (err) {
      toast.error(err?.message || 'Failed to update status.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onMouseDown={e => e.target === e.currentTarget && onClose()}
    >
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="font-heading text-base font-bold text-slate-900">
              Update Book Status
            </h3>
            <p className="mt-0.5 truncate text-xs text-slate-500">
              {book?.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close"
          >
            <FiX size={16} />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Status
            </label>
            <select
              value={status}
              onChange={e => setStatus(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 outline-none focus:border-primary"
            >
              <option value="DRAFT">DRAFT</option>
              <option value="PENDING">PENDING</option>
              <option value="PUBLISHED">PUBLISHED</option>
              <option value="SCHEDULED">SCHEDULED</option>
              <option value="ARCHIVED">ARCHIVED</option>
            </select>
          </div>

          {status === 'SCHEDULED' && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Schedule Publication Date &amp; Time
              </label>
              <DatePicker
                selected={scheduledAt}
                onChange={date => date && setScheduledAt(date)}
                showTimeSelect
                timeFormat="HH:mm"
                timeIntervals={15}
                dateFormat="dd MMM yyyy, h:mm aa"
                minDate={new Date()}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-primary"
                wrapperClassName="w-full"
              />
            </div>
          )}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-primary px-4 py-2 text-xs font-bold text-dark hover:bg-primary-hover disabled:opacity-50"
          >
            {saving ? 'Updating...' : 'Update Status'}
          </button>
        </div>
      </form>
    </div>
  );
}

const ACTION_STYLES = {
  created: 'bg-emerald-50 text-emerald-700',
  updated: 'bg-indigo-50 text-indigo-700',
  deleted: 'bg-rose-50 text-rose-700',
};

const ACTION_LABELS = {
  created: 'Added',
  updated: 'Edited',
  deleted: 'Deleted',
};

/* ---------- Main view ---------- */

function BooksView() {
  const [activeTab, setActiveTab] = useState('catalog');

  // Catalog state
  const [books, setBooks] = useState([]);
  const [booksMeta, setBooksMeta] = useState(null);
  const [booksPage, setBooksPage] = useState(1);
  const [booksLimit, setBooksLimit] = useState(20);
  const [loadingBooks, setLoadingBooks] = useState(true);
  const [booksError, setBooksError] = useState('');

  // Categories & publishers lookup
  const [categoriesTree, setCategoriesTree] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [categoriesError, setCategoriesError] = useState('');
  const [publishersList, setPublishersList] = useState([]);

  // History state
  const [history, setHistory] = useState([]);
  const [historyMeta, setHistoryMeta] = useState(null);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyLimit, setHistoryLimit] = useState(20);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState('');

  // Submissions state
  const [submissions, setSubmissions] = useState([]);
  const [submissionsMeta, setSubmissionsMeta] = useState(null);
  const [submissionsPage, setSubmissionsPage] = useState(1);
  const [submissionsLimit, setSubmissionsLimit] = useState(20);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [submissionsError, setSubmissionsError] = useState('');

  // Action modals state
  const [bookToDelete, setBookToDelete] = useState(null);
  const [bookForStatus, setBookForStatus] = useState(null);
  const [categoryModalTarget, setCategoryModalTarget] = useState(null);
  const [categoryToDelete, setCategoryToDelete] = useState(null);
  const [selectedSubmission, setSelectedSubmission] = useState(null);

  const flatCategories = useMemo(
    () => flattenCategories(categoriesTree),
    [categoriesTree],
  );

  const loadBooks = useCallback(async (page = booksPage, limit = booksLimit) => {
    setLoadingBooks(true);
    setBooksError('');
    try {
      const res = await booksApi.getBooks({ page, limit });
      setBooks(res?.data || []);
      setBooksMeta(res?.meta || null);
    } catch (err) {
      setBooksError(err?.message || 'Failed to load books catalog.');
    } finally {
      setLoadingBooks(false);
    }
  }, [booksLimit, booksPage]);

  const loadCategories = useCallback(async () => {
    setLoadingCategories(true);
    setCategoriesError('');
    try {
      const res = await booksApi.getCategories();
      setCategoriesTree(res?.data || []);
    } catch (err) {
      setCategoriesError(err?.message || 'Failed to load categories.');
    } finally {
      setLoadingCategories(false);
    }
  }, []);

  const loadPublishers = useCallback(async () => {
    try {
      const res = await booksApi.getPublishers({ page: 1, limit: 100 });
      setPublishersList(res?.data || []);
    } catch {
      // Optional filter lookup
    }
  }, []);

  const loadHistory = useCallback(
    async (page = historyPage, limit = historyLimit) => {
      setLoadingHistory(true);
      setHistoryError('');
      try {
        const res = await booksApi.getBooksHistory({ page, limit });
        setHistory(res?.data || []);
        setHistoryMeta(res?.meta || null);
      } catch (err) {
        setHistoryError(err?.message || 'Failed to load book edit history.');
      } finally {
        setLoadingHistory(false);
      }
    },
    [historyLimit, historyPage],
  );

  const loadSubmissions = useCallback(
    async (page = submissionsPage, limit = submissionsLimit) => {
      setLoadingSubmissions(true);
      setSubmissionsError('');
      try {
        const res = await booksApi.getBookSubmissions({ page, limit });
        setSubmissions(res?.data || []);
        setSubmissionsMeta(res?.meta || null);
      } catch (err) {
        setSubmissionsError(
          err?.message || 'Failed to load book submissions.',
        );
      } finally {
        setLoadingSubmissions(false);
      }
    },
    [submissionsLimit, submissionsPage],
  );

  useEffect(() => {
    loadBooks(booksPage, booksLimit);
  }, [booksPage, booksLimit, loadBooks]);

  useEffect(() => {
    loadCategories();
    loadPublishers();
  }, [loadCategories, loadPublishers]);

  useEffect(() => {
    loadHistory(historyPage, historyLimit);
  }, [historyPage, historyLimit, loadHistory]);

  useEffect(() => {
    if (activeTab === 'submissions') {
      loadSubmissions(submissionsPage, submissionsLimit);
    }
  }, [activeTab, submissionsPage, submissionsLimit, loadSubmissions]);

  const categoryFilterOptions = useMemo(() => {
    if (flatCategories.length > 0) {
      return flatCategories.map(cat => ({
        value: cat.id,
        label:
          cat.nameEn && cat.nameEn !== cat.nameBn
            ? `${cat.nameBn} (${cat.nameEn})`
            : cat.nameBn || cat.nameEn,
      }));
    }
    const uniqueNames = [...new Set(books.map(b => b.category).filter(Boolean))];
    return uniqueNames.map(name => ({ value: name, label: name }));
  }, [books, flatCategories]);

  const publisherOptions = useMemo(() => {
    const names = new Set();
    publishersList.forEach(p => {
      const label = p.nameBn || p.nameEn || p.name;
      if (label) names.add(label);
    });
    books.forEach(b => {
      if (b.publisher) names.add(b.publisher);
    });
    return Array.from(names).map(label => ({ value: label, label }));
  }, [books, publishersList]);

  const fallbackStats = useMemo(() => {
    const totalStock = books.reduce(
      (sum, book) => sum + Number(book.stock || 0),
      0,
    );
    const stockValue = books.reduce(
      (sum, book) =>
        sum + Number(book.stock || 0) * Number(book.wholesalePrice || 0),
      0,
    );
    const lowStock = books.filter(
      book =>
        book.availability === 'LOW_STOCK' ||
        book.availability === 'OUT_OF_STOCK' ||
        Number(book.stock || 0) <= Number(book.alertLimit ?? 5),
    ).length;
    return { totalStock, stockValue, lowStock };
  }, [books]);

  const totalTitles = booksMeta?.totalTitles ?? booksMeta?.total ?? books.length;
  const totalStock = booksMeta?.totalStock ?? fallbackStats.totalStock;
  const stockValue = booksMeta?.stockValue ?? fallbackStats.stockValue;
  const lowStockCount = booksMeta?.lowStockCount ?? fallbackStats.lowStock;

  const handleConfirmDeleteBook = async () => {
    if (!bookToDelete) return;
    try {
      await booksApi.deleteBook(bookToDelete.id);
      toast.success(`"${bookToDelete.title}" has been deleted.`);
      setBookToDelete(null);
      await Promise.all([
        loadBooks(booksPage, booksLimit),
        loadHistory(historyPage, historyLimit),
      ]);
    } catch (err) {
      toast.error(err?.message || 'Failed to delete book.');
      setBookToDelete(null);
    }
  };

  const handleConfirmDeleteCategory = async () => {
    if (!categoryToDelete) return;
    try {
      await booksApi.deleteCategory(categoryToDelete.id);
      toast.success(`Category "${categoryToDelete.nameBn}" deleted.`);
      setCategoryToDelete(null);
      await loadCategories();
    } catch (err) {
      toast.error(err?.message || 'Failed to delete category.');
      setCategoryToDelete(null);
    }
  };

  const handleReviewSubmission = async (submission, decision, comment) => {
    const statusMap = {
      approve: 'APPROVED',
      revision: 'REVISION_REQUESTED',
      reject: 'REJECTED',
    };
    const nextStatus = statusMap[decision];
    if (!nextStatus) return;

    try {
      await booksApi.reviewBookSubmission(submission.id, {
        status: nextStatus,
        reviewNote: comment,
      });
      toast.success(
        decision === 'approve'
          ? 'Submission approved.'
          : decision === 'revision'
            ? 'Revision requested from author.'
            : 'Submission rejected.',
      );
      setSelectedSubmission(null);
      await loadSubmissions(submissionsPage, submissionsLimit);
    } catch (err) {
      toast.error(err?.message || 'Failed to submit review decision.');
    }
  };

  return (
    <>
      <PageHeader title="All Books" />

      {/* Summary + primary action */}
      <div className="mb-5 flex flex-col gap-3 sm:mb-6 lg:flex-row lg:items-stretch">
        <div className="grid flex-1 grid-cols-2 gap-3 xl:grid-cols-4">
          <StatCard
            label="Total Titles"
            value={totalTitles}
            hint={`${flatCategories.length} categories`}
            toneIndex={0}
          />
          <StatCard
            label="Total Stock"
            value={Number(totalStock || 0).toLocaleString()}
            hint="Copies"
            toneIndex={1}
          />
          <StatCard
            label="Stock Value"
            value={formatTaka(stockValue)}
            hint="Wholesale"
            toneIndex={2}
          />
          <StatCard
            label="Low Stock"
            value={lowStockCount}
            hint="At or below alert limit"
            toneIndex={4}
          />
        </div>
        <Link
          to="/dashboard/books/new"
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-5 py-2.5 text-xs font-bold text-dark transition hover:bg-primary-hover lg:w-auto lg:self-start"
        >
          <span className="text-base leading-none">+</span>
          Add Book
        </Link>
      </div>

      <Tabs
        active={activeTab}
        onChange={setActiveTab}
        tabs={[
          {
            id: 'catalog',
            label: 'Catalog',
            count: booksMeta?.total ?? books.length,
          },
          {
            id: 'history',
            label: 'Edit History',
            count: historyMeta?.total ?? history.length,
          },
          {
            id: 'categories',
            label: 'Categories',
            count: flatCategories.length,
          },
          {
            id: 'submissions',
            label: 'Submissions',
            count: submissionsMeta?.total ?? (submissions.length || undefined),
          },
        ]}
      />

      <div className="mt-5 min-w-0">
        {activeTab === 'catalog' && (
          <>
            <ErrorBanner
              message={booksError}
              onRetry={() => loadBooks(booksPage, booksLimit)}
            />
            <div className="max-w-full overflow-x-auto">
              <DataTable
                title="Book Catalog"
                data={books}
                loading={loadingBooks}
                pagination={false}
                selectable={false}
                searchKeys={['title', 'authorName', 'sku', 'category', 'publisher']}
                searchPlaceholder="Search title, SKU, author, category..."
                filters={[
                  {
                    key: 'publisher',
                    label: 'All Publishers',
                    options: publisherOptions,
                    predicate: (book, selectedPublisher) =>
                      String(book.publisher || '') === String(selectedPublisher),
                  },
                  {
                    key: 'category',
                    label: 'All Categories',
                    options: categoryFilterOptions,
                    predicate: (book, selectedValue) =>
                      String(book.categoryId || '') === String(selectedValue) ||
                      String(book.category || '') === String(selectedValue),
                  },
                  {
                    key: 'status',
                    label: 'All Statuses',
                    options: [
                      { value: 'PUBLISHED', label: 'Published' },
                      { value: 'DRAFT', label: 'Draft' },
                      { value: 'SCHEDULED', label: 'Scheduled' },
                      { value: 'PENDING', label: 'Pending' },
                      { value: 'ARCHIVED', label: 'Archived' },
                    ],
                    predicate: (book, selectedStatus) =>
                      String(book.status || '').toUpperCase() ===
                      String(selectedStatus).toUpperCase(),
                  },
                ]}
                columns={[
                  {
                    key: 'title',
                    header: 'Book',
                    render: book => (
                      <div className="flex min-w-[200px] items-center gap-3">
                        <img
                          src={book.coverImageUrl || book.cover || FALLBACK_COVER}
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
                            {book.authorName || book.author}
                            {book.sku ? ` • ${book.sku}` : ''}
                          </p>
                        </div>
                      </div>
                    ),
                  },
                  {
                    key: 'category',
                    header: 'Category',
                    render: book => (
                      <span className="whitespace-nowrap text-xs text-slate-600">
                        {book.category || '—'}
                      </span>
                    ),
                  },
                  {
                    key: 'wholesalePrice',
                    header: 'Wholesale',
                    sortValue: book => Number(book.wholesalePrice ?? 0),
                    render: book => (
                      <span className="whitespace-nowrap text-slate-700">
                        {book.wholesalePrice != null
                          ? formatTaka(book.wholesalePrice)
                          : '—'}
                      </span>
                    ),
                  },
                  {
                    key: 'retailPrice',
                    header: 'Retail',
                    sortValue: book => getRetail(book),
                    render: book => (
                      <span
                        className={`whitespace-nowrap ${
                          getOffer(book)
                            ? 'text-slate-400 line-through'
                            : 'text-slate-700'
                        }`}
                      >
                        {formatTaka(getRetail(book))}
                      </span>
                    ),
                  },
                  {
                    key: 'offer',
                    header: 'Offer',
                    sortValue: book => getOffer(book),
                    render: book =>
                      getOffer(book) ? (
                        <span className="whitespace-nowrap text-xs font-medium text-slate-700">
                          {getOffer(book)}% OFF
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      ),
                  },
                  {
                    key: 'salePrice',
                    header: 'Sale Price',
                    sortValue: book => getSale(book),
                    render: book => (
                      <span className="whitespace-nowrap font-semibold text-slate-900">
                        {formatTaka(getSale(book))}
                      </span>
                    ),
                  },
                  {
                    key: 'profit',
                    header: 'Profit',
                    sortValue: book =>
                      book.wholesalePrice != null
                        ? getSale(book) - Number(book.wholesalePrice || 0)
                        : 0,
                    render: book => (
                      <MarginBadge
                        wholesale={book.wholesalePrice}
                        sale={getSale(book)}
                      />
                    ),
                  },
                  {
                    key: 'stock',
                    header: 'Stock',
                    sortValue: book => Number(book.stock || 0),
                    render: book => {
                      const stock = Number(book.stock || 0);
                      const limit = Number(book.alertLimit ?? 5);
                      return (
                        <span
                          className={`text-sm font-semibold ${
                            stock === 0
                              ? 'text-rose-600'
                              : stock <= limit
                                ? 'text-amber-600'
                                : 'text-slate-700'
                          }`}
                        >
                          {stock}
                        </span>
                      );
                    },
                  },
                  {
                    key: 'status',
                    header: 'Status',
                    render: book => <StatusBadge status={book.status} />,
                  },
                  {
                    key: 'actions',
                    header: 'Actions',
                    align: 'right',
                    render: book => (
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          to={`/dashboard/books/${book.id}`}
                          className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                          title="View Details"
                          aria-label={`View ${book.title}`}
                        >
                          <FiEye size={15} />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setBookForStatus(book)}
                          className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                          title="Change Status"
                          aria-label={`Change status for ${book.title}`}
                        >
                          <FiSliders size={15} />
                        </button>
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
                    ),
                  },
                ]}
                emptyMessage="No books found."
              />
            </div>

            {booksMeta && (
              <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
                <Pagination
                  currentPage={booksMeta.page ?? booksPage}
                  totalPages={booksMeta.totalPages ?? 1}
                  totalItems={booksMeta.total ?? books.length}
                  pageSize={booksLimit}
                  pageSizeOptions={[10, 20, 50, 100]}
                  itemLabel="books"
                  onPageChange={nextPage => setBooksPage(nextPage)}
                  onPageSizeChange={size => {
                    setBooksLimit(size);
                    setBooksPage(1);
                  }}
                />
              </div>
            )}
          </>
        )}

        {activeTab === 'history' && (
          <>
            <ErrorBanner
              message={historyError}
              onRetry={() => loadHistory(historyPage, historyLimit)}
            />
            <EditHistoryTable
              history={history}
              loading={loadingHistory}
              meta={historyMeta}
              page={historyPage}
              limit={historyLimit}
              onPageChange={setHistoryPage}
              onLimitChange={size => {
                setHistoryLimit(size);
                setHistoryPage(1);
              }}
            />
          </>
        )}

        {activeTab === 'categories' && (
          <>
            <ErrorBanner message={categoriesError} onRetry={loadCategories} />
            <CategoriesPanel
              categories={flatCategories}
              loading={loadingCategories}
              onAdd={() => setCategoryModalTarget({})}
              onEdit={cat => setCategoryModalTarget(cat)}
              onDelete={cat => setCategoryToDelete(cat)}
            />
          </>
        )}

        {activeTab === 'submissions' && (
          <>
            <ErrorBanner
              message={submissionsError}
              onRetry={() => loadSubmissions(submissionsPage, submissionsLimit)}
            />
            <div className="max-w-full overflow-x-auto">
              <DataTable
                title="Book Submissions"
                data={submissions}
                loading={loadingSubmissions}
                pagination={false}
                selectable={false}
                searchKeys={['title', 'authorName', 'category']}
                searchPlaceholder="Search submitted books or authors..."
                filters={[
                  {
                    key: 'status',
                    label: 'All Statuses',
                    options: [
                      { value: 'PENDING', label: 'Pending' },
                      { value: 'REVISION_REQUESTED', label: 'Revision Requested' },
                      { value: 'APPROVED', label: 'Approved' },
                      { value: 'REJECTED', label: 'Rejected' },
                    ],
                    predicate: (item, selectedStatus) =>
                      String(item.status || '').toUpperCase() ===
                      String(selectedStatus).toUpperCase(),
                  },
                ]}
                onRowClick={item => setSelectedSubmission(item)}
                columns={[
                  {
                    key: 'title',
                    header: 'Submission',
                    render: item => (
                      <div className="min-w-[180px]">
                        <p className="font-semibold text-slate-900">
                          {item.title}
                        </p>
                        {item.reviewNote && (
                          <p className="mt-0.5 truncate text-xs text-slate-500">
                            Note: {item.reviewNote}
                          </p>
                        )}
                      </div>
                    ),
                  },
                  {
                    key: 'authorName',
                    header: 'Author',
                    render: item => (
                      <span className="text-sm text-slate-700">
                        {item.authorName}
                      </span>
                    ),
                  },
                  {
                    key: 'category',
                    header: 'Category',
                    render: item => (
                      <span className="text-xs text-slate-600">
                        {item.category}
                      </span>
                    ),
                  },
                  {
                    key: 'submittedAt',
                    header: 'Submitted',
                    render: item => (
                      <span className="whitespace-nowrap text-xs text-slate-500">
                        {formatDateTime(item.submittedAt)}
                      </span>
                    ),
                  },
                  {
                    key: 'status',
                    header: 'Status',
                    render: item => <StatusBadge status={item.status} />,
                  },
                  {
                    key: 'actions',
                    header: 'Action',
                    align: 'right',
                    render: item => (
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          setSelectedSubmission(item);
                        }}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Review
                      </button>
                    ),
                  },
                ]}
                emptyMessage="No book submissions found."
              />
            </div>

            {submissionsMeta && (
              <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
                <Pagination
                  currentPage={submissionsMeta.page ?? submissionsPage}
                  totalPages={submissionsMeta.totalPages ?? 1}
                  totalItems={submissionsMeta.total ?? submissions.length}
                  pageSize={submissionsLimit}
                  pageSizeOptions={[10, 20, 50]}
                  itemLabel="submissions"
                  onPageChange={setSubmissionsPage}
                  onPageSizeChange={size => {
                    setSubmissionsLimit(size);
                    setSubmissionsPage(1);
                  }}
                />
              </div>
            )}
          </>
        )}
      </div>

      {/* Delete book confirmation */}
      <ConfirmModal
        isOpen={Boolean(bookToDelete)}
        title="Delete Book?"
        message={`Are you sure you want to delete "${bookToDelete?.title}"? This action will permanently remove the book from the catalog.`}
        confirmLabel="Delete Book"
        onConfirm={handleConfirmDeleteBook}
        onCancel={() => setBookToDelete(null)}
      />

      {/* Delete category confirmation */}
      <ConfirmModal
        isOpen={Boolean(categoryToDelete)}
        title="Delete Category?"
        message={`Are you sure you want to delete category "${categoryToDelete?.nameBn}"?`}
        confirmLabel="Delete Category"
        onConfirm={handleConfirmDeleteCategory}
        onCancel={() => setCategoryToDelete(null)}
      />

      {/* Category Create / Edit Modal */}
      {categoryModalTarget && (
        <CategoryFormModal
          category={categoryModalTarget?.id ? categoryModalTarget : null}
          parentOptions={flatCategories}
          onClose={() => setCategoryModalTarget(null)}
          onSaved={loadCategories}
        />
      )}

      {/* Book Status Update Modal */}
      {bookForStatus && (
        <BookStatusModal
          book={bookForStatus}
          onClose={() => setBookForStatus(null)}
          onUpdated={() => {
            loadBooks(booksPage, booksLimit);
            loadHistory(historyPage, historyLimit);
          }}
        />
      )}

      {/* Submission Review Modal */}
      {selectedSubmission && (
        <ReviewModal
          item={selectedSubmission}
          kind="book"
          onClose={() => setSelectedSubmission(null)}
          onDecision={(decision, comment) =>
            handleReviewSubmission(selectedSubmission, decision, comment)
          }
        />
      )}
    </>
  );
}

/* ---------- Categories Panel ---------- */

function CategoriesPanel({ categories, loading, onAdd, onEdit, onDelete }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Book Categories
          </h3>
          <p className="text-xs text-slate-500">
            Manage parent and child categories used across the catalog.
          </p>
        </div>
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-bold text-dark transition hover:bg-primary-hover"
        >
          <FiFolderPlus size={14} />
          Add Category
        </button>
      </div>

      {loading ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <tbody>
              <TableSkeletonRows rows={5} columns={6} />
            </tbody>
          </table>
        </div>
      ) : categories.length === 0 ? (
        <div className="px-5 py-12 text-center">
          <p className="text-sm font-medium text-slate-700">No categories yet</p>
          <p className="mt-1 text-xs text-slate-400">
            Create your first book category to organize the catalog.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-500">
              <tr>
                <th className="px-5 py-3">Bengali Name</th>
                <th className="px-5 py-3">English Name</th>
                <th className="px-5 py-3">Slug</th>
                <th className="px-5 py-3">Parent</th>
                <th className="px-5 py-3 text-center">Books</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {categories.map(cat => (
                <tr key={cat.id} className="hover:bg-slate-50/60">
                  <td className="px-5 py-3 font-medium text-slate-900">
                    <span className="inline-flex items-center gap-2">
                      {cat.depth > 0 && (
                        <span className="text-slate-400">↳</span>
                      )}
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100 text-slate-300">
                        {cat.imageUrl ? (
                          <img src={cat.imageUrl} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <FiImage size={14} />
                        )}
                      </span>
                      {cat.nameBn}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-slate-700">{cat.nameEn}</td>
                  <td className="px-5 py-3 font-mono text-xs text-slate-500">
                    {cat.slug || '—'}
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-600">
                    {cat.parentName || 'Top-level'}
                  </td>
                  <td className="px-5 py-3 text-center font-semibold text-slate-700">
                    {cat.bookCount}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEdit(cat)}
                        className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                        title="Edit category"
                        aria-label={`Edit ${cat.nameBn}`}
                      >
                        <FiEdit2 size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(cat)}
                        className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
                        title="Delete category"
                        aria-label={`Delete ${cat.nameBn}`}
                      >
                        <FiTrash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ---------- Edit history: cards on mobile, table on >= md ---------- */

function ChangeList({ changes }) {
  if (!changes?.length) {
    return <span className="text-xs text-slate-400">—</span>;
  }
  return (
    <ul className="space-y-0.5">
      {changes.map((change, i) => (
        <li key={i} className="text-xs">
          <span className="font-medium text-slate-700">{change.field}:</span>{' '}
          {change.from !== undefined &&
            change.from !== null &&
            change.from !== '—' && (
              <>
                <span className="text-slate-400 line-through">
                  {String(change.from)}
                </span>{' '}
              </>
            )}
          <span className="text-slate-800">{String(change.to ?? '—')}</span>
        </li>
      ))}
    </ul>
  );
}

function ActionBadge({ action }) {
  return (
    <span
      className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
        ACTION_STYLES[action] || 'bg-slate-100 text-slate-600'
      }`}
    >
      {ACTION_LABELS[action] || action}
    </span>
  );
}

function Avatar({ name }) {
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
      {(name || '?').slice(0, 1).toUpperCase()}
    </span>
  );
}

function EditHistoryTable({
  history,
  loading,
  meta,
  page,
  limit,
  onPageChange,
  onLimitChange,
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-100 px-4 py-3.5 sm:px-5">
        <h3 className="text-sm font-semibold text-slate-900">Edit History</h3>
      </div>

      {loading ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <tbody>
              <TableSkeletonRows rows={5} columns={5} />
            </tbody>
          </table>
        </div>
      ) : history.length === 0 ? (
        <div className="px-5 py-14 text-center">
          <p className="text-sm font-medium text-slate-700">No edits yet</p>
          <p className="mt-1 text-sm text-slate-400">
            When someone adds or edits a book, it will show up here.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile: cards */}
          <ul className="divide-y divide-slate-100 md:hidden">
            {history.map((entry, index) => (
              <li key={entry.id ?? index} className="space-y-3 px-4 py-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="break-words font-medium text-slate-900">
                      {entry.bookTitle}
                    </p>
                    {entry.bookSku && (
                      <p className="font-mono text-xs text-slate-400">
                        {entry.bookSku}
                      </p>
                    )}
                  </div>
                  <ActionBadge action={entry.action} />
                </div>

                <div className="flex items-center gap-2.5">
                  <Avatar name={entry.editedBy} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">
                      {entry.editedBy || 'Unknown'}
                      {entry.role && (
                        <span className="ml-1.5 text-xs font-normal text-slate-400">
                          {entry.role}
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatDateTime(entry.editedAt)}
                    </p>
                  </div>
                </div>

                {entry.changes?.length > 0 && (
                  <div className="rounded-lg bg-slate-50 px-3 py-2">
                    <ChangeList changes={entry.changes} />
                  </div>
                )}
              </li>
            ))}
          </ul>

          {/* Tablet / desktop: table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-500">
                <tr>
                  <th className="px-5 py-3">Date &amp; Time</th>
                  <th className="px-5 py-3">Edited By</th>
                  <th className="px-5 py-3">Book</th>
                  <th className="px-5 py-3">Action</th>
                  <th className="px-5 py-3">Changes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((entry, index) => (
                  <tr key={entry.id ?? index} className="hover:bg-slate-50/60">
                    <td className="whitespace-nowrap px-5 py-3.5 text-slate-600">
                      {formatDateTime(entry.editedAt)}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={entry.editedBy} />
                        <div>
                          <p className="font-medium text-slate-800">
                            {entry.editedBy || 'Unknown'}
                          </p>
                          {entry.role && (
                            <p className="text-xs text-slate-400">
                              {entry.role}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-800">
                        {entry.bookTitle}
                      </p>
                      {entry.bookSku && (
                        <p className="font-mono text-xs text-slate-400">
                          {entry.bookSku}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <ActionBadge action={entry.action} />
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      <ChangeList changes={entry.changes} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {meta && (
            <Pagination
              currentPage={meta.page ?? page}
              totalPages={meta.totalPages ?? 1}
              totalItems={meta.total ?? history.length}
              pageSize={limit}
              pageSizeOptions={[10, 20, 50]}
              itemLabel="history entries"
              onPageChange={onPageChange}
              onPageSizeChange={onLimitChange}
            />
          )}
        </>
      )}
    </div>
  );
}

export default BooksView;
