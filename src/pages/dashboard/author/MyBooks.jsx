import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FiPlus,
  FiBook,
  FiAlertTriangle,
  FiSearch,
  FiEdit2,
  FiSend,
  FiDownload,
  FiLayers,
  FiX,
} from 'react-icons/fi';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import PageHeader from '../../../components/dashboard/PageHeader';
import StatusBadge from '../../../components/dashboard/StatusBadge';
import { useAuth } from '../../../features/auth/useAuth';
import { authorApi } from '../../../features/dashboard/author/authorApi';

const LOW_STOCK = 10;

const statusTabs = [
  { value: '', label: 'All Books' },
  { value: 'published', label: 'Published' },
  { value: 'pending', label: 'Pending' },
  { value: 'draft', label: 'Drafts' },
  { value: 'rejected', label: 'Rejected' },
];

const sortOptions = [
  { value: 'newest', label: 'Recently Updated' },
  { value: 'sold', label: 'Best Selling' },
  { value: 'stock', label: 'Lowest Stock' },
  { value: 'title', label: 'Title (A–Z)' },
];

const formatNum = n => Number(n || 0).toLocaleString('en-US');
const formatMoney = n => `৳${formatNum(n)}`;
const formatDate = d =>
  d
    ? new Date(d).toLocaleDateString('en-US', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '—';

const earned = b => Number(b.soldCopies || 0) * Number(b.royaltyPerCopy || 0);
const sellingPrice = b => Number(b.discountPrice || b.price || 0);
const discountPercent = b => {
  const printed = Number(b.price || 0);
  const selling = Number(b.discountPrice || 0);
  return printed && selling && selling < printed
    ? Math.round(((printed - selling) / printed) * 100)
    : 0;
};

function MyBooks() {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [books, setBooks] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sortBy, setSortBy] = useState('newest');

  const isPending = currentUser?.status === 'pending';

  const reloadBooks = useCallback(async () => {
    const [booksResponse, submissionsResponse] = await Promise.all([
      authorApi.getMyBooks(),
      authorApi.getMyBookSubmissions(),
    ]);
    const booksById = new Map(
      booksResponse.data.map(book => [
        String(book.id),
        { ...book, status: String(book.status || '').toLowerCase() },
      ]),
    );
    // Submissions don't store the created book's id, so match an approved
    // submission to its book by title to avoid listing the same book twice.
    const bookIdByTitle = new Map(
      booksResponse.data.map(book => [
        String(book.title || '').trim().toLowerCase(),
        String(book.id),
      ]),
    );
    submissionsResponse.data.forEach(submission => {
      const titleKey = String(submission.title || '').trim().toLowerCase();
      const bookId =
        submission.bookId ||
        submission.book?.id ||
        (submission.status === 'APPROVED' ? bookIdByTitle.get(titleKey) : '') ||
        '';
      const id = String(bookId || submission.id);
      if (!id || !submission.id) return;
      const existingBook = booksById.get(id);
      booksById.set(id, {
        ...(existingBook || {}),
        ...submission,
        id,
        bookId: bookId || '',
        submissionId: String(submission.id),
        author: submission.authorName || existingBook?.author || '',
        coverImage: submission.cover || existingBook?.coverImage || '',
        pages: Number(submission.totalPages ?? existingBook?.pages ?? 0),
        discountPrice: Number(
          submission.salePrice ?? submission.price ?? existingBook?.discountPrice ?? 0,
        ),
        soldCopies: Number(existingBook?.soldCopies || 0),
        royaltyPerCopy: Number(existingBook?.royaltyPerCopy || 0),
        status:
          existingBook?.status === 'published'
            ? existingBook.status
            : String(submission.status || existingBook?.status || 'PENDING').toLowerCase(),
      });
    });
    setBooks(Array.from(booksById.values()));
  }, []);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setLoadError('');
    reloadBooks()
      .catch(error => {
        if (active) setLoadError(error.message || 'Failed to load your books.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadBooks]);

  const myBooks = books;

  /* ---------- Summary Metrics ---------- */
  const stats = useMemo(() => {
    const sold = myBooks.reduce((s, b) => s + Number(b.soldCopies || 0), 0);
    const royalty = myBooks.reduce((s, b) => s + earned(b), 0);
    const low = myBooks.filter(
      b => b.status === 'published' && Number(b.stock || 0) <= LOW_STOCK,
    ).length;
    const count = s =>
      s ? myBooks.filter(b => b.status === s).length : myBooks.length;

    return { sold, royalty, low, count };
  }, [myBooks]);

  /* ---------- Filter & Sort ---------- */
  const visibleBooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = myBooks.filter(b => {
      const matchQ =
        !q ||
        [b.title, b.category, b.isbn, b.author].some(v =>
          String(v || '')
            .toLowerCase()
            .includes(q),
        );
      return (
        matchQ &&
        (!statusFilter || b.status === statusFilter) &&
        (!categoryFilter || b.category === categoryFilter)
      );
    });

    const sorters = {
      newest: (a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0),
      sold: (a, b) => Number(b.soldCopies || 0) - Number(a.soldCopies || 0),
      stock: (a, b) => Number(a.stock || 0) - Number(b.stock || 0),
      title: (a, b) => String(a.title).localeCompare(String(b.title)),
    };

    return [...list].sort(sorters[sortBy]);
  }, [myBooks, search, statusFilter, categoryFilter, sortBy]);

  /* ---------- Actions ---------- */
  const submitForReview = async book => {
    if (!book.submissionId || !['draft', 'rejected'].includes(book.status)) return;
    try {
      await authorApi.updateBookSubmission(book.submissionId, {
        title: book.title,
        categoryId: book.categoryId,
        publisherId: book.publisherId,
        coverType: book.coverType,
        price: Number(book.price || 0),
        discountPercent: Number(book.discountPercent || 0),
      });
      await reloadBooks();
      toast.success('Book submission updated.');
    } catch (error) {
      toast.error(error.message || 'Failed to submit the book for review.');
    }
  };

  const handleEdit = book => {
    if (!book.submissionId) {
      toast.error('This book has no editable submission in the API.');
      return;
    }
    const mode = book.status === 'published' ? '?mode=request' : '';
    navigate(`/dashboard/my-books/${encodeURIComponent(book.submissionId)}/edit${mode}`);
  };

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('');
    setCategoryFilter('');
    setSortBy('newest');
  };

  const downloadReport = () => {
    const head = [
      'Title',
      'ISBN',
      'Category',
      'Pages',
      'Printed Price',
      'Selling Price',
      'Sold Copies',
      'Royalty Earned',
      'Stock',
      'Rating',
      'Reviews',
      'Wishlist',
      'Views',
      'Status',
      'Last Updated',
    ];
    const rows = visibleBooks.map(b => [
      b.title,
      b.isbn || '',
      b.category || '',
      b.pages || '',
      b.price || 0,
      sellingPrice(b),
      b.soldCopies || 0,
      earned(b),
      b.stock || 0,
      b.rating || '',
      b.reviewCount || 0,
      b.wishlistCount || 0,
      b.views || 0,
      b.status,
      b.updatedAt || '',
    ]);
    const csv = [head, ...rows]
      .map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const url = URL.createObjectURL(
      new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = `my-books-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Report exported as CSV.');
  };

  const actions = {
    handleEdit,
    submitForReview,
  };

  const hasActiveFilters = search || statusFilter || categoryFilter;

  return (
    <div className="space-y-5 text-xs text-dark sm:text-[13px]">
      <PageHeader
        title="My Books"
        description="Manage your published catalog, monitor real-time sales, royalties, and inventory."
        action={
          isPending ? (
            <button
              type="button"
              disabled
              className="inline-flex cursor-not-allowed items-center gap-2 rounded-lg bg-slate-100 px-4 py-2.5 text-xs font-semibold text-slate-400 sm:text-sm"
            >
              <FiPlus className="text-base" /> Add New Book
            </button>
          ) : (
            <Link
              to="/dashboard/publishing-terms"
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-xs font-semibold text-dark shadow-sm transition-all hover:bg-primary-hover hover:shadow sm:text-sm"
            >
              <FiPlus className="text-base" /> Add New Book
            </Link>
          )
        }
      />

      {isPending && <PendingBanner />}
      {loadError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
        </div>
      )}

      {/* ---------- KPI Summary Cards (solid dark, label + number only) ---------- */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <SummaryCard
          label="Total Books"
          value={formatNum(myBooks.length)}
          color="bg-amber-700"
        />
        <SummaryCard
          label="Copies Sold"
          value={formatNum(stats.sold)}
          color="bg-emerald-700"
        />
        <SummaryCard
          label="Royalty Earned"
          value={formatMoney(stats.royalty)}
          color="bg-indigo-700"
        />
        <SummaryCard
          label="Low Stock"
          value={formatNum(stats.low)}
          color="bg-rose-700"
        />
      </div>

      {/* ---------- Main Catalog Container ---------- */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {/* Status Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 px-4 pt-2.5">
          {statusTabs.map(tab => {
            const active = statusFilter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => setStatusFilter(tab.value)}
                className={`flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border-slate-900 font-semibold text-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                <span>{tab.label}</span>
                <span className="text-[11px] tabular-nums text-slate-400">
                  {formatNum(stats.count(tab.value))}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search & Filter Toolbar */}
        <div className="flex flex-col gap-2.5 border-b border-slate-200 p-3.5 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <FiSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by book title, ISBN, author, or category..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-8 text-xs text-dark outline-none transition placeholder:text-slate-400 focus:border-slate-400 sm:text-[13px]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600"
              >
                <FiX />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select value={sortBy} onChange={setSortBy} options={sortOptions} />
            <button
              type="button"
              onClick={downloadReport}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <FiDownload className="text-slate-500" /> Export CSV
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="px-4 py-16 text-center text-sm text-slate-500">
            Loading your books...
          </div>
        ) : visibleBooks.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2.5 px-4 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-xl text-slate-400">
              <FiLayers />
            </div>
            <div>
              <p className="text-sm font-semibold text-dark">No books found</p>
              <p className="mt-0.5 text-xs text-slate-500">
                {hasActiveFilters
                  ? 'Try adjusting your search or filter criteria.'
                  : 'Get started by adding your first manuscript to the catalog.'}
              </p>
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <>
            {/* ---------- Desktop / Tablet Table (plain, monochrome) ---------- */}
            <div className="hidden max-h-[650px] overflow-auto md:block">
              <table className="w-full min-w-[1400px] border-collapse text-left text-[13px] tabular-nums text-slate-700">
                <thead className="sticky top-0 z-10 bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr className="border-b border-slate-200">
                    <Th className="sticky left-0 z-20 bg-slate-50">Book</Th>
                    <Th>Category</Th>
                    <Th align="right">Pages</Th>
                    <Th align="right">MRP</Th>
                    <Th align="right">Price</Th>
                    <Th align="right">Sold</Th>
                    <Th align="right">Royalty</Th>
                    <Th align="right">Stock</Th>
                    <Th align="right">Rating</Th>
                    <Th align="right">Wishlist</Th>
                    <Th>Status</Th>
                    <Th>Updated</Th>
                    <Th align="right">Actions</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {visibleBooks.map(book => (
                    <tr
                      key={book.id}
                      className="group align-middle transition-colors hover:bg-slate-50"
                    >
                      <td className="sticky left-0 z-[5] bg-white px-4 py-3 group-hover:bg-slate-50">
                        <div className="flex w-[260px] items-center gap-3">
                          <CoverThumb src={book.coverImage} alt={book.title} />
                          <div className="min-w-0 flex-1">
                            <p className="line-clamp-2 font-medium leading-snug text-slate-900">
                              {book.title}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {book.author}
                            </p>
                            {book.isbn && (
                              <p className="mt-0.5 text-[11px] text-slate-400">
                                ISBN {book.isbn}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3">{book.category || '—'}</td>

                      <td className="px-4 py-3 text-right">
                        {book.pages ? formatNum(book.pages) : '—'}
                      </td>

                      <td className="px-4 py-3 text-right">
                        {book.price ? formatMoney(book.price) : '—'}
                      </td>

                      <td className="px-4 py-3 text-right">
                        <span className="font-medium text-slate-900">
                          {sellingPrice(book)
                            ? formatMoney(sellingPrice(book))
                            : '—'}
                        </span>
                        {discountPercent(book) > 0 && (
                          <p className="text-[11px] text-slate-500">
                            {formatNum(discountPercent(book))}% off
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3 text-right">
                        {formatNum(book.soldCopies)}
                      </td>

                      <td className="px-4 py-3 text-right">
                        <span className="font-medium text-slate-900">
                          {formatMoney(earned(book))}
                        </span>
                        {book.royaltyPerCopy ? (
                          <p className="text-[11px] text-slate-500">
                            {formatMoney(book.royaltyPerCopy)} / copy
                          </p>
                        ) : null}
                      </td>

                      <td className="px-4 py-3 text-right">
                        <StockCell book={book} actions={actions} />
                      </td>

                      <td className="px-4 py-3 text-right">
                        {book.rating ? formatNum(book.rating) : '—'}
                      </td>

                      <td className="px-4 py-3 text-right">
                        {book.wishlistCount
                          ? formatNum(book.wishlistCount)
                          : '—'}
                      </td>

                      <td className="px-4 py-3">
                        <StatusCell book={book} />
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {formatDate(book.updatedAt)}
                      </td>

                      <td className="px-4 py-3">
                        <RowActions book={book} actions={actions} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* ---------- Mobile Card View ---------- */}
            <ul className="divide-y divide-slate-200 tabular-nums md:hidden">
              {visibleBooks.map(book => (
                <li key={book.id} className="p-4">
                  <div className="flex gap-3.5">
                    <CoverThumb src={book.coverImage} alt={book.title} large />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="line-clamp-2 text-[13px] font-medium leading-snug text-slate-900">
                          {book.title}
                        </p>
                        <StatusBadge status={book.status} />
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {book.author} · {book.category || 'Uncategorized'}
                      </p>

                      <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px]">
                        <Info
                          label="Pages"
                          value={book.pages ? formatNum(book.pages) : '—'}
                        />
                        <Info
                          label="MRP"
                          value={book.price ? formatMoney(book.price) : '—'}
                        />
                        <Info
                          label="Price"
                          value={
                            sellingPrice(book)
                              ? formatMoney(sellingPrice(book))
                              : '—'
                          }
                        />
                        <Info label="Sold" value={formatNum(book.soldCopies)} />
                        <Info
                          label="Royalty"
                          value={formatMoney(earned(book))}
                        />
                        <Info label="Stock" value={formatNum(book.stock)} />
                        <Info
                          label="Rating"
                          value={book.rating ? formatNum(book.rating) : '—'}
                        />
                        <Info
                          label="Updated"
                          value={formatDate(book.updatedAt)}
                        />
                      </div>
                    </div>
                  </div>

                  {(book.editRequest || book.reviewComment) && (
                    <StatusNotes book={book} />
                  )}

                  <div className="mt-3 border-t border-slate-200 pt-2.5">
                    <RowActions book={book} actions={actions} />
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

    </div>
  );
}

/* =================== Sub-Components =================== */

function Th({ children, className = '', align = 'left' }) {
  return (
    <th
      className={`whitespace-nowrap px-4 py-3 text-xs font-semibold text-slate-600 ${
        align === 'right' ? 'text-right' : 'text-left'
      } ${className}`}
    >
      {children}
    </th>
  );
}

function Select({ value, onChange, options, placeholder }) {
  return (
    <select
      value={value}
      onChange={e => onChange(e.target.value)}
      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none transition focus:border-slate-400"
    >
      {placeholder && <option value="">{placeholder}</option>}
      {options.map(o => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function Info({ label, value }) {
  return (
    <p className="flex justify-between gap-2">
      <span className="text-slate-400">{label}</span>
      <span className="font-medium text-slate-700">{value}</span>
    </p>
  );
}

/* Solid dark card: small label on top, large bold number below */
function SummaryCard({ label, value, color }) {
  return (
    <div className={`rounded-xl px-5 py-4 text-white ${color}`}>
      <p className="text-xs font-medium text-white/80">{label}</p>
      <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
        {value}
      </p>
    </div>
  );
}

function CoverThumb({ src, alt, large }) {
  const size = large ? 'h-24 w-16' : 'h-[64px] w-[44px]';
  return src ? (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      className={`${size} shrink-0 rounded object-cover ring-1 ring-slate-200`}
    />
  ) : (
    <div
      className={`${size} flex shrink-0 items-center justify-center rounded bg-slate-100 text-slate-400 ring-1 ring-slate-200`}
    >
      <FiBook className="text-base" />
    </div>
  );
}

function StockCell({ book }) {
  const n = Number(book.stock || 0);
  return (
    <div>
      <span className="font-medium text-slate-900">
        {n === 0 ? 'Out of stock' : formatNum(n)}
      </span>
    </div>
  );
}

function StatusNotes({ book }) {
  return (
    <div className="mt-1.5 space-y-1">
      {book.editRequest && (
        <p className="text-[11px] leading-snug text-slate-500">
          Edit request awaiting admin review
        </p>
      )}
      {(book.reviewNote || book.reviewComment) && (
        <p className="text-[11px] leading-snug text-slate-500">
          Admin note: {book.reviewNote || book.reviewComment}
        </p>
      )}
    </div>
  );
}

function StatusCell({ book }) {
  return (
    <div className="max-w-[200px]">
      <StatusBadge status={book.status} />
      <StatusNotes book={book} />
    </div>
  );
}

function IconButton({ onClick, label, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-sm text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
    >
      {children}
    </button>
  );
}

function RowActions({ book, actions }) {
  const { handleEdit, submitForReview } = actions;
  const hasSubmission = Boolean(book.submissionId);
  const canSubmit =
    hasSubmission && ['draft', 'rejected'].includes(book.status);

  return (
    <div className="flex justify-end gap-0.5">
      {hasSubmission && (
        <IconButton
          onClick={() => handleEdit(book)}
          label={book.status === 'draft' ? 'Edit Book' : 'Request Edit'}
        >
          <FiEdit2 />
        </IconButton>
      )}
      {canSubmit && (
        <IconButton
          onClick={() => submitForReview(book)}
          label="Update Submission"
        >
          <FiSend />
        </IconButton>
      )}
    </div>
  );
}

function PendingBanner() {
  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 sm:text-[13px]">
      <FiAlertTriangle className="shrink-0 text-base text-amber-600" />
      <p>
        Your author account is currently{' '}
        <span className="font-semibold">pending approval</span>. You will be
        able to add new books and submit manuscripts once verified.
      </p>
    </div>
  );
}

export default MyBooks;
