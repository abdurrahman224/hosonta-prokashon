import { useState, useMemo, useRef, useEffect } from 'react';
import {
  FiArrowLeft,
  FiCalendar,
  FiFileText,
  FiMinus,
  FiPlus,
  FiTrash2,
  FiUploadCloud,
} from 'react-icons/fi';
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import toast from 'react-hot-toast';
import ReactQuill from 'react-quill-new';
import DatePicker from 'react-datepicker';
import 'react-quill-new/dist/quill.snow.css';
import 'react-datepicker/dist/react-datepicker.css';
import { useAuth } from '../../../features/auth/useAuth';
import { useData } from '../../../features/data/useData';

const DEFAULT_CATEGORIES = [
  'Novel',
  'Poetry',
  'Islamic Books',
  'Self-Development & Marriage',
  'Literature',
  'History & Research',
  'Philosophy & Thought',
  'Thriller & Mystery',
  'Short Stories',
  'Science Fiction',
  'Children & Young Adult',
  'Essays & Articles',
];

// Suggestions for the sub-category field (user can still type anything)
const SUB_CATEGORY_SUGGESTIONS = {
  Novel: ['Romance', 'Historical', 'Social', 'Detective'],
  Poetry: ['Modern', 'Classical', 'Ghazal'],
  'Islamic Books': ['Tafsir', 'Hadith', 'Seerah', 'Fiqh'],
  'Self-Development & Marriage': ['Motivation', 'Parenting', 'Marriage'],
  'History & Research': ['Bangladesh', 'World History', 'Biography'],
  'Philosophy & Thought': ['Western', 'Islamic', 'Contemporary'],
  'Thriller & Mystery': ['Crime', 'Suspense', 'Horror'],
  'Science Fiction': ['Space', 'Dystopian', 'Time Travel'],
  'Children & Young Adult': ['Picture Books', 'Adventure', 'Fairy Tales'],
};

const DEFAULT_PUBLISHERS = [
  'হসন্ত প্রকাশন',
  'সেরা পাবলিকেশন',
  'Hosonta Prokashon',
];

const QUILL_MODULES = {
  toolbar: [
    [{ header: [2, 3, false] }],
    ['bold', 'italic', 'underline'],
    [{ list: 'ordered' }, { list: 'bullet' }],
    ['link', 'clean'],
  ],
};

const pad = n => String(n).padStart(2, '0');
const toLocalIso = d =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}:00`;
const formatNice = d =>
  d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

const toDateOnly = d =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const formatDay = d =>
  d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

const inputCls =
  'h-10 w-full rounded-lg border border-dark/15 bg-white px-3 text-sm text-dark placeholder:text-dark/40 focus:border-primary focus:outline-none transition';
const labelCls = 'block text-xs font-semibold text-dark/80 mb-1.5';

/* Section wrapper: title sits OUTSIDE, fields sit INSIDE the card */
function Section({ title, children }) {
  return (
    <section>
      <h2 className="mb-2 px-1 font-heading text-base font-bold text-dark">
        {title}
      </h2>
      <div className="rounded-xl border border-dark/10 bg-white p-4 shadow-xs sm:p-5">
        {children}
      </div>
    </section>
  );
}

export default function AddBook() {
  const { currentUser } = useAuth();
  const { addBook, updateBook, books = [], publishers = [] } = useData();
  const navigate = useNavigate();
  const { id: editBookId } = useParams();
  const [searchParams] = useSearchParams();
  const urlPublisher = searchParams.get('publisher');

  const isAuthor = currentUser?.role === 'author';
  const isPendingAuthor = isAuthor && currentUser?.status === 'pending';
  const backRoute = isAuthor ? '/dashboard/my-books' : '/dashboard/books';

  const isEditMode = Boolean(editBookId);
  const existingBook = useMemo(() => {
    if (!editBookId) return null;
    return books.find(b => String(b.id) === String(editBookId)) || null;
  }, [books, editBookId]);

  const isUnauthorizedAuthorEdit =
    isAuthor &&
    isEditMode &&
    (!existingBook || String(existingBook.authorId) !== String(currentUser?.id));

  const categoryOptions = useMemo(() => {
    const set = new Set([
      ...DEFAULT_CATEGORIES,
      ...books.map(b => b.category).filter(Boolean),
    ]);
    if (existingBook?.category) set.add(existingBook.category);
    return Array.from(set);
  }, [books, existingBook]);

  const publisherOptions = useMemo(() => {
    const fromContext = (publishers || []).map(p => p.name);
    const set = new Set([
      ...fromContext,
      ...DEFAULT_PUBLISHERS,
      ...books.map(b => b.publisher).filter(Boolean),
    ]);
    if (existingBook?.publisher) set.add(existingBook.publisher);
    if (urlPublisher) set.add(urlPublisher);
    return Array.from(set);
  }, [publishers, books, existingBook, urlPublisher]);

  const fileInputRef = useRef(null);
  const pdfInputRef = useRef(null);

  // Tab: 'book' (normal) or 'preorder'
  const [mode, setMode] = useState('book');
  const isPreOrder = mode === 'preorder';
  const [releaseDate, setReleaseDate] = useState(() => {
    const d = new Date(Date.now() + 10 * 86400000);
    d.setHours(0, 0, 0, 0);
    return d;
  });

  // Description section
  const [productName, setProductName] = useState('');
  const [category, setCategory] = useState('Novel');
  const [customCategory, setCustomCategory] = useState('');
  const [subCategory, setSubCategory] = useState('');
  const [publisher, setPublisher] = useState(urlPublisher || 'হসন্ত প্রকাশন');
  const [customPublisher, setCustomPublisher] = useState('');
  const [authorName, setAuthorName] = useState(() =>
    currentUser?.role === 'author' ? currentUser?.name || '' : '',
  );
  const [translatorName, setTranslatorName] = useState('');
  const [totalPages, setTotalPages] = useState('150');
  const [coverType, setCoverType] = useState('Paperback');
  const [publishingYear, setPublishingYear] = useState('2026');
  const [isbn, setIsbn] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => {
    if (urlPublisher && !isEditMode) setPublisher(urlPublisher);
  }, [urlPublisher, isEditMode]);

  // Pricing section
  const [price, setPrice] = useState('350.00');
  const [discount, setDiscount] = useState('25');
  const [stockQuantity, setStockQuantity] = useState(25);
  const [availabilityStatus, setAvailabilityStatus] = useState('In Stock');

  // Images / PDF / schedule
  const [imagePreview, setImagePreview] = useState('');
  const [samplePdfFile, setSamplePdfFile] = useState(null);
  const [samplePdfUrl, setSamplePdfUrl] = useState('');
  const [samplePdfName, setSamplePdfName] = useState('');
  const [isScheduled, setIsScheduled] = useState(false);
  const [scheduleAt, setScheduleAt] = useState(() => {
    const d = new Date(Date.now() + 86400000);
    d.setHours(10, 0, 0, 0);
    return d;
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  // Pre-fill in edit mode
  useEffect(() => {
    if (!existingBook) return;
    setProductName(existingBook.title || '');
    const existingCats = Array.isArray(existingBook.categories)
      ? existingBook.categories
      : [existingBook.category].filter(Boolean);
    setCategory(existingCats[0] || 'Novel');
    setSubCategory(existingBook.subCategory || '');
    setPublisher(existingBook.publisher || 'Hosonta Prokashon');
    setAuthorName(existingBook.author || '');
    setTranslatorName(existingBook.translator || '');
    setTotalPages(String(existingBook.pages || '150'));
    setCoverType(existingBook.coverType || 'Paperback');
    setPublishingYear(String(existingBook.publishedYear || '2026'));
    setIsbn(existingBook.isbn || '');
    setDescription(existingBook.description || '');

    const regularPrice =
      existingBook.price ??
      existingBook.regularPrice ??
      existingBook.retailPrice ??
      '350.00';
    setPrice(String(regularPrice));
    setDiscount(String(existingBook.discount ?? existingBook.offer ?? '0'));
    setStockQuantity(Number(existingBook.stock ?? 25));
    setAvailabilityStatus(existingBook.availability || 'In Stock');

    setImagePreview(existingBook.cover || existingBook.image || '');
    setSamplePdfUrl(existingBook.samplePdfUrl || '');
    setSamplePdfName(existingBook.samplePdfName || '');

    if (existingBook.isPreOrder && existingBook.releaseDate) {
      setMode('preorder');
      setReleaseDate(new Date(`${existingBook.releaseDate}T00:00:00`));
    }

    if (existingBook.isScheduled && existingBook.scheduledAt) {
      setIsScheduled(true);
      setScheduleAt(new Date(existingBook.scheduledAt));
    }
  }, [existingBook]);

  const sellingPrice = useMemo(() => {
    const p = parseFloat(price) || 0;
    const d = parseFloat(discount) || 0;
    if (p <= 0) return '0.00';
    return Math.max(0, p * (1 - d / 100)).toFixed(2);
  }, [price, discount]);

  // ---------- Uploads ----------
  const processImageFile = file => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please upload an image file (PNG, JPG, SVG, WebP)');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image size must be less than 5MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setImagePreview(reader.result);
    reader.readAsDataURL(file);
  };

  const processPdfFile = file => {
    if (!file) return;
    if (file.type !== 'application/pdf') {
      toast.error('Please upload a PDF file');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      toast.error('PDF file size must be less than 25MB');
      return;
    }
    setSamplePdfFile(file);
    setSamplePdfName(file.name);
    if (file.size <= 2 * 1024 * 1024) {
      const reader = new FileReader();
      reader.onload = () => setSamplePdfUrl(String(reader.result || ''));
      reader.readAsDataURL(file);
    }
    toast.success(`PDF selected: ${file.name}`);
  };

  const removePdf = () => {
    setSamplePdfFile(null);
    setSamplePdfUrl('');
    setSamplePdfName('');
  };

  const hasPdf = Boolean(samplePdfFile || samplePdfUrl);

  // ---------- Stock stepper ----------
  const handleDecrementStock = () =>
    setStockQuantity(prev => Math.max(0, Number(prev || 0) - 1));
  const handleIncrementStock = () =>
    setStockQuantity(prev => Number(prev || 0) + 1);

  // ---------- Validation ----------
  const validateForm = () => {
    const errs = {};
    if (!productName.trim()) errs.productName = 'Product name is required';
    if (!authorName.trim()) errs.authorName = 'Author name is required';
    if (!price || parseFloat(price) <= 0)
      errs.price = 'Please enter a valid price';
    if (isPreOrder) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (releaseDate <= today)
        errs.releaseDate = 'Release date must be after today';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // ---------- Submit ----------
  const handleSave = async targetStatus => {
    if (isPendingAuthor) return;
    if (targetStatus !== 'draft' && !validateForm()) {
      toast.error('Please fill in the required fields highlighted in red');
      return;
    }

    setIsSubmitting(true);
    try {
      const selectedCategory =
        category === 'Other' && customCategory.trim()
          ? customCategory.trim()
          : category;

      const selectedPublisher =
        publisher === 'Other Publisher' && customPublisher.trim()
          ? customPublisher.trim()
          : publisher;

      const coverImg =
        imagePreview ||
        'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=700&q=80';

      const finalStatus =
        targetStatus === 'draft'
          ? 'draft'
          : isAuthor
            ? 'pending'
            : !isPreOrder && isScheduled
              ? 'scheduled'
              : 'published';

      // Quill returns "<p><br></p>" when empty
      const cleanDescription =
        description.replace(/<(.|\n)*?>/g, '').trim() === '' ? '' : description;

      const payload = {
        title: productName.trim() || 'Untitled Book',
        author:
          authorName.trim() ||
          (isAuthor ? currentUser?.name : '') ||
          'Unknown Author',
        ...(existingBook?.authorId !== undefined
          ? { authorId: existingBook.authorId }
          : isAuthor && currentUser?.id
            ? { authorId: currentUser.id }
            : {}),
        translator: translatorName.trim(),
        publisher: selectedPublisher,
        category: selectedCategory,
        categories: [selectedCategory],
        subCategory: subCategory.trim(),
        pages: parseInt(totalPages, 10) || 0,
        coverType,
        publishedYear: parseInt(publishingYear, 10) || new Date().getFullYear(),
        isbn: isbn.trim(),
        description: cleanDescription,
        price: parseFloat(price) || 0,
        regularPrice: parseFloat(price) || 0,
        discount: parseFloat(discount) || 0,
        offer: parseFloat(discount) || 0,
        salePrice: parseFloat(sellingPrice) || 0,
        offerPrice: parseFloat(sellingPrice) || 0,
        stock: parseInt(stockQuantity, 10) || 0,
        availability: isPreOrder ? 'Pre-Order' : availabilityStatus,
        status: finalStatus,
        isPreOrder,
        releaseDate: isPreOrder ? toDateOnly(releaseDate) : null,
        isScheduled: !isAuthor && !isPreOrder && Boolean(isScheduled),
        scheduledAt:
          !isAuthor && !isPreOrder && isScheduled
            ? toLocalIso(scheduleAt)
            : null,
        cover: coverImg,
        image: coverImg,
        samplePdfName: hasPdf ? samplePdfName || 'sample-preview.pdf' : null,
        samplePdfUrl: samplePdfUrl || null,
        isNew: true,
        featured: existingBook?.featured ?? false,
      };

      if (isEditMode) {
        if (typeof updateBook === 'function') updateBook(editBookId, payload);
        toast.success(
          isAuthor && finalStatus === 'pending'
            ? `Book "${payload.title}" updated and submitted for editorial review!`
            : `Book "${payload.title}" updated successfully!`,
        );
      } else {
        if (typeof addBook === 'function') addBook(payload);
        if (finalStatus === 'pending') {
          toast.success('Book submitted for editorial review!');
        } else if (finalStatus === 'published' && isPreOrder) {
          toast.success(
            `Pre-order opened — releases on ${formatDay(releaseDate)}!`,
          );
        } else if (finalStatus === 'scheduled') {
          toast.success(`Book scheduled for ${formatNice(scheduleAt)}!`);
        } else if (finalStatus === 'draft') {
          toast.success('Book saved as draft successfully!');
        } else {
          toast.success('Book published to catalog successfully!');
        }
      }

      navigate(backRoute);
    } catch (err) {
      console.error(err);
      toast.error('Failed to save book. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isUnauthorizedAuthorEdit) {
    return (
      <div className="mx-auto max-w-2xl rounded-xl border border-red-200 bg-red-50 p-8 text-center">
        <p className="text-sm font-semibold text-red-700">
          This book was not found or you do not have permission to edit it.
        </p>
        <Link
          to="/dashboard/my-books"
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-dark border border-red-200 hover:bg-red-100/40"
        >
          <FiArrowLeft size={14} /> Back to My Books
        </Link>
      </div>
    );
  }

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const tomorrow = new Date(startOfToday.getTime() + 86400000);
  const daysLeft = Math.round((releaseDate - startOfToday) / 86400000);

  const publishLabel = isAuthor
    ? isEditMode
      ? 'Update & Submit for Review'
      : 'Submit for Review'
    : isEditMode
      ? 'Update Book'
      : isPreOrder
        ? 'Open Pre-Order'
        : isScheduled
          ? 'Schedule Book'
          : 'Publish Product';

  const subCategoryHints = SUB_CATEGORY_SUGGESTIONS[category] || [];

  return (
    <div className="mx-auto max-w-5xl space-y-4 pb-12 font-sans">
      {/* Scoped styling for the editor and the calendar */}
      <style>{`
        .book-editor .ql-toolbar { border-radius: 0.5rem 0.5rem 0 0; border-color: rgb(0 0 0 / 0.15); background: #fafafa; }
        .book-editor .ql-container { border-radius: 0 0 0.5rem 0.5rem; border-color: rgb(0 0 0 / 0.15); font-size: 0.875rem; min-height: 140px; }
        .book-editor .ql-editor { min-height: 140px; }
        .book-input { height: 2.5rem; width: 100%; border-radius: 0.5rem; border: 1px solid rgb(0 0 0 / 0.15); background: #fff; padding: 0 0.75rem 0 2.25rem; font-size: 0.875rem; font-weight: 500; cursor: pointer; }
        .book-input:focus { outline: none; border-color: var(--color-primary, #f5c542); }
        .react-datepicker-popper { z-index: 50; }
        .react-datepicker { font-family: inherit; border: 1px solid rgb(0 0 0 / 0.1); border-radius: 0.75rem; box-shadow: 0 12px 32px rgb(0 0 0 / 0.14); overflow: hidden; }
        .react-datepicker__triangle { display: none; }
        .react-datepicker__header { background: #fff; border-bottom: 1px solid rgb(0 0 0 / 0.06); padding-top: 0.75rem; }
        .react-datepicker__current-month, .react-datepicker-time__header { font-size: 0.875rem; font-weight: 700; }
        .react-datepicker__day-name { color: rgb(0 0 0 / 0.45); font-size: 0.7rem; width: 2rem; margin: 0.1rem; }
        .react-datepicker__day { width: 2rem; line-height: 2rem; margin: 0.1rem; border-radius: 0.5rem; }
        .react-datepicker__day:hover { background: rgb(0 0 0 / 0.06); }
        .react-datepicker__day--today { font-weight: 700; }
        .react-datepicker__day--disabled { opacity: 0.3; }
        .react-datepicker__day--selected, .react-datepicker__day--keyboard-selected, .react-datepicker__time-list-item--selected { background-color: var(--color-primary, #f5c542) !important; color: var(--color-dark, #111) !important; font-weight: 700; }
        .react-datepicker__navigation-icon::before { border-color: rgb(0 0 0 / 0.5); }
        .react-datepicker__time-container { border-left: 1px solid rgb(0 0 0 / 0.08); width: 90px; }
        .react-datepicker__time-container .react-datepicker__time .react-datepicker__time-box { width: 100%; }
      `}</style>

      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            to={backRoute}
            className="sm:hidden inline-flex items-center gap-1.5 text-xs font-semibold text-dark/60 transition hover:text-dark"
          >
            <FiArrowLeft size={18} />
          </Link>
          <h1 className="mt-0.5 font-heading text-md font-bold tracking-tight text-dark sm:text-xl">
            {isEditMode
              ? `Edit Book: ${existingBook?.title || ''}`
              : 'Add New Book'}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isSubmitting || isPendingAuthor}
            onClick={() => handleSave('draft')}
            className="rounded-lg border border-dark/20 bg-white px-4 py-2 text-xs font-bold text-dark transition hover:bg-cream disabled:opacity-50"
          >
            Save Draft
          </button>
          <button
            type="button"
            disabled={isSubmitting || isPendingAuthor}
            onClick={() => handleSave('publish')}
            className="rounded-lg bg-primary px-5 py-2 text-xs font-bold text-dark transition hover:bg-primary-hover disabled:opacity-50"
          >
            {publishLabel}
          </button>
        </div>
      </div>

      {isPendingAuthor && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800">
          Your author account is pending verification. Adding or submitting books is disabled until approved.
        </div>
      )}

      {/* Tabs */}
      <div
        role="tablist"
        className="inline-flex rounded-xl border border-dark/10 bg-white p-1 shadow-sm"
      >
        {[
          ['book', 'Add Book'],
          ['preorder', 'Pre Order'],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={mode === key}
            onClick={() => setMode(key)}
            className={`rounded-lg px-5 py-1.5 text-sm font-semibold transition ${
              mode === key
                ? 'bg-primary text-dark'
                : 'text-dark/60 hover:text-dark'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ============ Products Description ============ */}
      <Section title="Products Description">
        <div className="space-y-4">
          {/* Name | Category + Sub category */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>
                Product Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                placeholder="Enter product name"
                value={productName}
                onChange={e => {
                  setProductName(e.target.value);
                  if (errors.productName)
                    setErrors({ ...errors, productName: null });
                }}
                className={`${inputCls} ${errors.productName ? 'border-red-500 focus:border-red-500' : ''}`}
              />
              {errors.productName && (
                <span className="mt-1 block text-xs text-red-500">
                  {errors.productName}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Category</label>
                <select
                  value={category}
                  onChange={e => {
                    setCategory(e.target.value);
                    setSubCategory('');
                  }}
                  className={inputCls}
                >
                  {categoryOptions.map(cat => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                  <option value="Other">Other Category...</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Sub Category</label>
                <input
                  type="text"
                  list="sub-category-list"
                  placeholder="Select or type"
                  value={subCategory}
                  onChange={e => setSubCategory(e.target.value)}
                  className={inputCls}
                />
                <datalist id="sub-category-list">
                  {subCategoryHints.map(s => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </div>
              {category === 'Other' && (
                <input
                  type="text"
                  placeholder="Enter custom category"
                  value={customCategory}
                  onChange={e => setCustomCategory(e.target.value)}
                  className={`${inputCls} col-span-2`}
                />
              )}
            </div>
          </div>

          {/* Publisher | Author | Translator */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className={labelCls}>Publisher</label>
              <select
                value={publisher}
                onChange={e => setPublisher(e.target.value)}
                className={inputCls}
              >
                {publisherOptions.map(pub => (
                  <option key={pub} value={pub}>
                    {pub}
                  </option>
                ))}
                <option value="Other Publisher">Other Publisher...</option>
              </select>
              {publisher === 'Other Publisher' && (
                <input
                  type="text"
                  placeholder="Enter publisher name"
                  value={customPublisher}
                  onChange={e => setCustomPublisher(e.target.value)}
                  className={`${inputCls} mt-2`}
                />
              )}
            </div>

            <div>
              <label className={labelCls}>
                Author Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                placeholder="Enter author name"
                value={authorName}
                onChange={e => {
                  setAuthorName(e.target.value);
                  if (errors.authorName)
                    setErrors({ ...errors, authorName: null });
                }}
                className={`${inputCls} ${errors.authorName ? 'border-red-500 focus:border-red-500' : ''}`}
              />
              {errors.authorName && (
                <span className="mt-1 block text-xs text-red-500">
                  {errors.authorName}
                </span>
              )}
            </div>

            <div>
              <label className={labelCls}>Translator Name</label>
              <input
                type="text"
                placeholder="If translated"
                value={translatorName}
                onChange={e => setTranslatorName(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          {/* Pages | Cover | Year | ISBN */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div>
              <label className={labelCls}>Total Pages</label>
              <input
                type="number"
                min="1"
                placeholder="150"
                value={totalPages}
                onChange={e => setTotalPages(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Cover Type</label>
              <select
                value={coverType}
                onChange={e => setCoverType(e.target.value)}
                className={inputCls}
              >
                <option value="Paperback">পেপারব্যাক</option>
                <option value="Hardcover">হার্ডকভার</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Publishing Year</label>
              <input
                type="number"
                min="1950"
                max="2035"
                placeholder="2026"
                value={publishingYear}
                onChange={e => setPublishingYear(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>ISBN</label>
              <input
                type="text"
                inputMode="numeric"
                placeholder="978-984-..."
                value={isbn}
                onChange={e =>
                  setIsbn(e.target.value.replace(/[^0-9Xx-]/g, ''))
                }
                className={inputCls}
              />
            </div>
          </div>

          {/* Rich text description */}
          <div>
            <label className={labelCls}>Description</label>
            <div className="book-editor">
              <ReactQuill
                theme="snow"
                value={description}
                onChange={setDescription}
                modules={QUILL_MODULES}
                placeholder="Write a description for readers..."
              />
            </div>
          </div>
        </div>
      </Section>

      {/* ============ Pricing & Availability ============ */}
      <Section title="Pricing & Availability">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          <div>
            <label className={labelCls}>
              Price <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              placeholder="0.00"
              value={price}
              onChange={e => setPrice(e.target.value)}
              className={`${inputCls} ${errors.price ? 'border-red-500' : ''}`}
            />
          </div>

          <div>
            <label className={labelCls}>Discount</label>
            <input
              type="text"
              placeholder="0%"
              value={discount ? `${discount}%` : ''}
              onChange={e =>
                setDiscount(e.target.value.replace(/%/g, '').trim())
              }
              className={inputCls}
            />
          </div>

          <div>
            <label className={labelCls}>Selling Price</label>
            <input
              type="text"
              readOnly
              value={sellingPrice}
              className="h-10 w-full cursor-default rounded-lg border border-dark/10 bg-cream/50 px-3 text-sm font-semibold text-dark focus:outline-none"
            />
          </div>

          <div>
            <label className={labelCls}>Stock Quantity</label>
            <div className="flex h-10 w-full items-center overflow-hidden rounded-lg border border-dark/15 bg-white">
              <button
                type="button"
                onClick={handleDecrementStock}
                className="flex h-full w-9 shrink-0 items-center justify-center border-r border-dark/10 text-dark/70 transition hover:bg-cream"
                aria-label="Decrease quantity"
              >
                <FiMinus size={14} />
              </button>
              <input
                type="number"
                min="0"
                value={stockQuantity}
                onChange={e =>
                  setStockQuantity(
                    Math.max(0, parseInt(e.target.value, 10) || 0),
                  )
                }
                className="h-full w-full min-w-0 bg-transparent text-center text-sm font-semibold text-dark focus:outline-none"
              />
              <button
                type="button"
                onClick={handleIncrementStock}
                className="flex h-full w-9 shrink-0 items-center justify-center border-l border-dark/10 text-dark/70 transition hover:bg-cream"
                aria-label="Increase quantity"
              >
                <FiPlus size={14} />
              </button>
            </div>
          </div>

          <div>
            <label className={labelCls}>Availability</label>
            <select
              value={isPreOrder ? 'Pre-Order' : availabilityStatus}
              onChange={e => setAvailabilityStatus(e.target.value)}
              disabled={isPreOrder}
              className={`${inputCls} disabled:cursor-not-allowed disabled:bg-cream/50`}
            >
              <option value="In Stock">In Stock</option>
              <option value="Out of Stock">Out of Stock</option>
              <option value="Pre-Order">Pre-Order</option>
              <option value="Upcoming">Upcoming</option>
            </select>
          </div>
        </div>
      </Section>

      {/* ============ Products Images (left) + Sample PDF (right) ============ */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Product image */}
        <Section title="Products Image">
          <input
            type="file"
            ref={fileInputRef}
            onChange={e => processImageFile(e.target.files?.[0])}
            accept="image/png, image/jpeg, image/jpg, image/svg+xml, image/gif, image/webp"
            className="hidden"
          />

          {!imagePreview ? (
            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={e => e.preventDefault()}
              onDrop={e => {
                e.preventDefault();
                processImageFile(e.dataTransfer.files?.[0]);
              }}
              className="flex h-52 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-dark/20 bg-cream/20 p-4 text-center transition hover:border-primary hover:bg-cream/50"
            >
              <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full border border-dark/10 bg-white text-dark/70">
                <FiUploadCloud size={20} />
              </div>
              <p className="text-sm font-semibold text-dark">
                Click to upload or drag and drop
              </p>
              <p className="mt-1 text-xs text-dark/50">
                PNG, JPG, SVG, WebP — max 5MB
              </p>
            </div>
          ) : (
            <div className="flex h-52 items-center gap-4 rounded-xl border border-dark/15 bg-cream/20 p-3">
              <img
                src={imagePreview}
                alt="Book cover preview"
                className="h-full w-32 shrink-0 rounded-lg border border-dark/10 object-cover"
              />
              <div className="flex-1 space-y-2">
                <p className="text-sm font-bold text-dark">Cover selected</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-lg border border-dark/20 bg-white px-3 py-1.5 text-xs font-semibold text-dark transition hover:bg-cream"
                  >
                    Change
                  </button>
                  <button
                    type="button"
                    onClick={() => setImagePreview('')}
                    className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-100"
                  >
                    <FiTrash2 size={13} /> Remove
                  </button>
                </div>
              </div>
            </div>
          )}
        </Section>

        {/* Sample PDF */}
        <Section title="Sample PDF">
          <input
            type="file"
            ref={pdfInputRef}
            onChange={e => processPdfFile(e.target.files?.[0])}
            accept="application/pdf"
            className="hidden"
          />

          {!hasPdf ? (
            <div
              onClick={() => pdfInputRef.current?.click()}
              onDragOver={e => e.preventDefault()}
              onDrop={e => {
                e.preventDefault();
                processPdfFile(e.dataTransfer.files?.[0]);
              }}
              className="flex h-52 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-dark/20 bg-cream/20 p-4 text-center transition hover:border-primary hover:bg-cream/50"
            >
              <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full border border-dark/10 bg-white text-dark/70">
                <FiFileText size={20} />
              </div>
              <p className="text-sm font-semibold text-dark">
                Upload a short preview PDF
              </p>
              <p className="mt-1 text-xs text-dark/50">
                Table of contents or first chapter — max 25MB
              </p>
            </div>
          ) : (
            <div className="flex h-52 flex-col items-center justify-center gap-3 rounded-xl border border-dark/15 bg-emerald-50/60 p-4 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800">
                <FiFileText size={22} />
              </div>
              <div>
                <p className="max-w-[16rem] truncate text-sm font-bold text-dark">
                  {samplePdfName || 'sample-preview.pdf'}
                </p>
                {samplePdfFile && (
                  <p className="text-xs text-emerald-700">
                    {(samplePdfFile.size / (1024 * 1024)).toFixed(2)} MB — ready
                  </p>
                )}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => pdfInputRef.current?.click()}
                  className="rounded-lg border border-dark/20 bg-white px-3 py-1.5 text-xs font-semibold text-dark transition hover:bg-cream"
                >
                  Change
                </button>
                <button
                  type="button"
                  onClick={removePdf}
                  className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-100"
                >
                  <FiTrash2 size={13} /> Remove
                </button>
              </div>
            </div>
          )}
        </Section>
      </div>

      {/* ============ Release Date (Pre Order tab) ============ */}
      {isPreOrder ? (
        <Section title="Release Date">
          <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Book releases on</label>
              <div className="relative">
                <FiCalendar
                  size={15}
                  className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-dark/50"
                />
                <DatePicker
                  selected={releaseDate}
                  onChange={d => d && setReleaseDate(d)}
                  minDate={tomorrow}
                  dateFormat="dd MMMM yyyy"
                  className="book-input"
                  wrapperClassName="w-full"
                  popperPlacement="bottom-start"
                  showPopperArrow={false}
                />
              </div>
              {errors.releaseDate && (
                <span className="mt-1 block text-xs text-red-500">
                  {errors.releaseDate}
                </span>
              )}
            </div>
            <p className="rounded-lg bg-primary/15 px-3 py-2.5 text-xs font-medium text-dark">
              {daysLeft > 0
                ? `Pre-orders open now — ${daysLeft} day${daysLeft > 1 ? 's' : ''} until release.`
                : 'Pick a date after today.'}
            </p>
          </div>
        </Section>
      ) : (
        <Section title="Schedule Post">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/20 text-dark">
                <FiCalendar size={17} />
              </span>
              <div>
                <p className="text-sm font-semibold text-dark">
                  Publish at a later time
                </p>
                <p className="text-xs text-dark/60">
                  The book stays hidden until the date you choose.
                </p>
              </div>
            </div>

            <label className="relative inline-flex cursor-pointer items-center">
              <input
                type="checkbox"
                checked={isScheduled}
                onChange={e => setIsScheduled(e.target.checked)}
                className="peer sr-only"
                aria-label="Schedule post"
              />
              <div className="peer h-6 w-11 rounded-full bg-dark/20 transition-all after:absolute after:left-[2px] after:top-[2px] after:h-5 after:w-5 after:rounded-full after:border after:border-gray-300 after:bg-white after:transition-all after:content-[''] peer-checked:bg-primary peer-checked:after:translate-x-full peer-checked:after:border-white peer-focus-visible:ring-2 peer-focus-visible:ring-primary/50" />
            </label>
          </div>

          {isScheduled && (
            <div className="mt-4 grid grid-cols-1 items-end gap-4 border-t border-dark/10 pt-4 sm:grid-cols-2">
              <div>
                <label className={labelCls}>Publish date &amp; time</label>
                <div className="relative">
                  <FiCalendar
                    size={15}
                    className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-dark/50"
                  />
                  <DatePicker
                    selected={scheduleAt}
                    onChange={d => d && setScheduleAt(d)}
                    minDate={new Date()}
                    showTimeSelect
                    timeIntervals={15}
                    timeCaption="Time"
                    dateFormat="dd MMM yyyy, h:mm aa"
                    className="book-input"
                    wrapperClassName="w-full"
                    popperPlacement="bottom-start"
                    showPopperArrow={false}
                  />
                </div>
              </div>
              <p className="rounded-lg bg-primary/15 px-3 py-2.5 text-xs font-medium text-dark">
                Goes live on <strong>{formatNice(scheduleAt)}</strong>
              </p>
            </div>
          )}
        </Section>
      )}

      {/* Bottom actions */}
      <div className="flex items-center justify-end gap-2 pt-1">
        <button
          type="button"
          disabled={isSubmitting || isPendingAuthor}
          onClick={() => handleSave('draft')}
          className="rounded-lg border border-dark/20 bg-white px-5 py-2 text-sm font-semibold text-dark transition hover:bg-cream disabled:opacity-50"
        >
          Save Draft
        </button>
        <button
          type="button"
          disabled={isSubmitting || isPendingAuthor}
          onClick={() => handleSave('publish')}
          className="rounded-lg bg-primary px-6 py-2 text-sm font-bold text-dark transition hover:bg-primary-hover disabled:opacity-50"
        >
          {publishLabel}
        </button>
      </div>
    </div>
  );
}
