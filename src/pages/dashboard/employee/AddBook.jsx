import { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  FiArrowLeft,
  FiCalendar,
  FiFileText,
  FiMinus,
  FiPlus,
  FiTrash2,
  FiX,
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
import { formatIsbn, normalizeIsbn } from '../../../utils/isbn';
import { useAuth } from '../../../features/auth/useAuth';
import { adminApi } from '../../../features/dashboard/admin/adminApi';
import { createBookCost } from '../../../features/dashboard/admin/costsApi';
import { authorApi } from '../../../features/dashboard/author/authorApi';
import {
  BOOK_AVAILABILITY_OPTIONS,
  booksApi,
  flattenCategories,
  getBookAvailability,
} from '../../../features/dashboard/books/booksApi';
import {
  getUploadedFileUrl,
  uploadsApi,
} from '../../../features/uploads/uploadsApi';
import Skeleton from '../../../components/common/Skeleton';
import {
  normalizeRichHtmlInput,
  sanitizeRichHtml,
  stripRichHtml,
} from '../../../utils/richText';

const QUILL_MODULES = {
  toolbar: [
    [{ header: [2, 3, false] }],
    ['bold', 'italic', 'underline'],
    [{ list: 'ordered' }, { list: 'bullet' }],
    ['link', 'clean'],
  ],
};

const formatNice = d =>
  d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

const formatDay = d =>
  d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

const inputCls =
  'h-10 w-full rounded-lg border border-dark/15 bg-white px-3 text-sm text-dark placeholder:text-dark/40 focus:border-primary focus:outline-none transition';
const labelCls = 'block text-xs font-semibold text-dark/80 mb-1.5';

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

function QuickCategoryModal({ parentOptions, onClose, onCreated }) {
  const [nameBn, setNameBn] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [parentId, setParentId] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async e => {
    e.preventDefault();
    if (!nameBn.trim() && !nameEn.trim()) {
      toast.error('Please enter a category name.');
      return;
    }
    setSaving(true);
    try {
      const res = await booksApi.createCategory({
        nameBn: nameBn.trim() || nameEn.trim(),
        nameEn: nameEn.trim() || nameBn.trim(),
        parentId: parentId || undefined,
      });
      toast.success('Category created successfully!');
      onCreated(res?.data || null);
      onClose();
    } catch (err) {
      toast.error(err?.message || 'Failed to create category.');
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
        <div className="mb-4 flex items-center justify-between border-b border-dark/10 pb-3">
          <h3 className="font-heading text-base font-bold text-dark">
            Add New Category
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-dark/50 hover:bg-cream hover:text-dark"
            aria-label="Close"
          >
            <FiX size={16} />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className={labelCls}>
              Bengali Name (nameBn) <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={nameBn}
              onChange={e => setNameBn(e.target.value)}
              placeholder="e.g. কবিতা"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>
              English Name (nameEn) <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={nameEn}
              onChange={e => setNameEn(e.target.value)}
              placeholder="e.g. Poetry"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Parent Category (Optional)</label>
            <select
              value={parentId}
              onChange={e => setParentId(e.target.value)}
              className={inputCls}
            >
              <option value="">None (Top-level Category)</option>
              {parentOptions.map(cat => (
                <option key={cat.id} value={cat.id}>
                  {cat.nameBn}
                  {cat.nameEn && cat.nameEn !== cat.nameBn
                    ? ` (${cat.nameEn})`
                    : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-dark/15 bg-white px-4 py-2 text-xs font-semibold text-dark hover:bg-cream"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-primary px-4 py-2 text-xs font-bold text-dark hover:bg-primary-hover disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Create Category'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function AddBook() {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const { id: editBookId } = useParams();
  const [searchParams] = useSearchParams();
  const urlPublisher = searchParams.get('publisher');
  const isEditRequest = searchParams.get('mode') === 'request';

  const isAuthor = currentUser?.role === 'author';
  const isPendingAuthor = isAuthor && currentUser?.status === 'pending';
  const backRoute = isAuthor ? '/dashboard/my-books' : '/dashboard/books';

  const isEditMode = Boolean(editBookId);

  const pdfInputRef = useRef(null);

  // Remote lookup lists
  const [categoriesTree, setCategoriesTree] = useState([]);
  const [publishersList, setPublishersList] = useState([]);
  const [authorsList, setAuthorsList] = useState([]);
  const [authorProfileId, setAuthorProfileId] = useState('');
  const [loadingLookups, setLoadingLookups] = useState(true);
  const [loadingBook, setLoadingBook] = useState(isEditMode);
  const [bookLoadError, setBookLoadError] = useState('');
  const [existingBook, setExistingBook] = useState(null);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);

  const [availability, setAvailability] = useState('IN_STOCK');
  const isPreOrder = availability === 'PRE_ORDER';
  const mode = isPreOrder ? 'preorder' : 'book';
  const [releaseDate, setReleaseDate] = useState(() => {
    const d = new Date(Date.now() + 10 * 86400000);
    d.setHours(0, 0, 0, 0);
    return d;
  });

  // Description section
  const [productName, setProductName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subCategoryId, setSubCategoryId] = useState('');
  const [publisherId, setPublisherId] = useState('');
  const [authorId, setAuthorId] = useState('');
  const [authorName, setAuthorName] = useState(() =>
    currentUser?.role === 'author' ? currentUser?.name || '' : '',
  );
  const [translatorName, setTranslatorName] = useState('');
  const [isbn, setIsbn] = useState('');
  const [totalPages, setTotalPages] = useState('150');
  const [coverType, setCoverType] = useState('PAPERBACK');
  const [publishingYear, setPublishingYear] = useState(() =>
    String(new Date().getFullYear()),
  );
  const [description, setDescription] = useState('');

  // Pricing & inventory section
  const [price, setPrice] = useState('350');
  const [discount, setDiscount] = useState('0');
  const [wholesalePrice, setWholesalePrice] = useState('0');
  const [royaltyRate, setRoyaltyRate] = useState('10');
  const [stockQuantity, setStockQuantity] = useState(10);
  const [initialStockCost, setInitialStockCost] = useState('');
  const [alertLimit, setAlertLimit] = useState(5);

  // Images / PDF / schedule
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [coverImageFile, setCoverImageFile] = useState(null);
  const coverInputRef = useRef(null);
  const [imageUrlsInput, setImageUrlsInput] = useState('');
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

  const flatCategories = useMemo(
    () => flattenCategories(categoriesTree),
    [categoriesTree],
  );

  const topLevelCategories = useMemo(() => {
    const roots = flatCategories.filter(cat => !cat.parentId);
    return roots.length > 0 ? roots : flatCategories;
  }, [flatCategories]);

  const subCategories = useMemo(() => {
    if (!categoryId) return [];
    return flatCategories.filter(
      cat => String(cat.parentId || '') === String(categoryId),
    );
  }, [categoryId, flatCategories]);

  const loadLookups = useCallback(async () => {
    setLoadingLookups(true);
    try {
      const authorLookup = isAuthor
        ? authorApi.getMyAuthorProfile()
        : adminApi.getAuthors({ page: 1, limit: 100 });
      const [catRes, pubRes, authorRes] = await Promise.allSettled([
        booksApi.getCategories(),
        booksApi.getPublishers({ page: 1, limit: 100 }),
        authorLookup,
      ]);

      if (catRes.status === 'fulfilled') {
        const tree = catRes.value?.data || [];
        setCategoriesTree(tree);
        const flat = flattenCategories(tree);
        const firstRoot = flat.find(c => !c.parentId) || flat[0];
        if (!isEditMode && firstRoot) {
          setCategoryId(prev => prev || firstRoot.id);
        }
      }

      if (pubRes.status === 'fulfilled') {
        const pubs = pubRes.value?.data || [];
        setPublishersList(pubs);
        if (!isEditMode && pubs.length > 0) {
          const matchedUrlPub = urlPublisher
            ? pubs.find(
                p =>
                  String(p.id) === String(urlPublisher) ||
                  p.nameBn === urlPublisher ||
                  p.nameEn === urlPublisher,
              )
            : null;
          setPublisherId(prev => prev || matchedUrlPub?.id || pubs[0].id);
        }
      }

      if (authorRes.status === 'fulfilled' && isAuthor) {
        const profile = authorRes.value?.data || null;
        setAuthorProfileId(String(profile?.id || ''));
      } else if (authorRes.status === 'fulfilled') {
        const authors = Array.isArray(authorRes.value?.data)
          ? authorRes.value.data
          : [];
        setAuthorsList(authors);
      }
    } finally {
      setLoadingLookups(false);
    }
  }, [currentUser?.id, isAuthor, isEditMode, urlPublisher]);

  useEffect(() => {
    loadLookups();
  }, [loadLookups]);

  // Fetch existing book in edit mode
  useEffect(() => {
    if (!isEditMode || !editBookId) {
      setLoadingBook(false);
      return;
    }
    let active = true;
    setLoadingBook(true);
    setBookLoadError('');
    const loadBook = async () => {
      if (isAuthor) {
        const response = await authorApi.getMyBookSubmissions({
          page: 1,
          limit: 100,
        });
        const submission = response.data.find(
          item =>
            String(item.id) === String(editBookId) ||
            String(item.bookId || '') === String(editBookId),
        );
        if (!submission) {
          throw new Error(
            isEditRequest
              ? 'No editable submission is linked to this published book.'
              : 'Book submission not found in your account.',
          );
        }
        return {
          ...submission,
          submissionId: String(submission.id),
        };
      }
      const response = await booksApi.getBookById(editBookId);
      return response?.data || null;
    };
    loadBook()
      .then(book => {
        if (!active) return;
        if (!book) {
          setBookLoadError('Book not found.');
          return;
        }
        setExistingBook(book);
        setProductName(book.title || '');
        setPublisherId(book.publisherId || '');
        setAuthorId(book.authorId || '');
        setAuthorName(book.authorName || book.author || '');
        setTranslatorName(book.translatorName || '');
        setIsbn(book.isbn ? formatIsbn(book.isbn) : '');
        setTotalPages(String(book.totalPages ?? book.pages ?? 150));
        setCoverType(
          String(book.coverType || 'PAPERBACK').toUpperCase() === 'HARDCOVER'
            ? 'HARDCOVER'
            : 'PAPERBACK',
        );
        setPublishingYear(
          String(book.publishYear ?? book.publishedYear ?? new Date().getFullYear()),
        );
        setDescription(normalizeRichHtmlInput(book.description || ''));
        setPrice(String(book.price ?? 0));
        setDiscount(String(book.discountPercent ?? 0));
        setWholesalePrice(String(book.wholesalePrice ?? 0));
        setRoyaltyRate(String(book.royaltyRate ?? 10));
        setStockQuantity(Number(book.stock ?? 0));
        setAlertLimit(Number(book.alertLimit ?? 5));
        const loadedAvailability = getBookAvailability(book);
        setAvailability(loadedAvailability);
        if (book.preOrderReleaseDate) {
          const parsedReleaseDate = new Date(book.preOrderReleaseDate);
          if (!Number.isNaN(parsedReleaseDate.getTime())) {
            setReleaseDate(parsedReleaseDate);
          }
        }
        setCoverImageUrl(book.coverImageUrl || '');
        setImageUrlsInput(
          Array.isArray(book.imageUrls) ? book.imageUrls.join('\n') : '',
        );
        setSamplePdfUrl(book.samplePdfUrl || '');
        if (book.samplePdfUrl) {
          setSamplePdfName('Existing Sample PDF');
        }
        if (
          String(book.status || '').toUpperCase() === 'SCHEDULED' ||
          book.scheduledAt
        ) {
          setIsScheduled(true);
          if (book.scheduledAt) {
            const parsed = new Date(book.scheduledAt);
            if (!Number.isNaN(parsed.getTime())) setScheduleAt(parsed);
          }
        }
      })
      .catch(err => {
        if (!active) return;
        setBookLoadError(err?.message || 'Failed to load book details.');
      })
      .finally(() => {
        if (active) setLoadingBook(false);
      });

    return () => {
      active = false;
    };
  }, [editBookId, isAuthor, isEditMode, isEditRequest]);

  // Resolve parent/sub category when both book and categories are loaded
  useEffect(() => {
    if (!existingBook?.categoryId || flatCategories.length === 0) return;
    const matched = flatCategories.find(
      c => String(c.id) === String(existingBook.categoryId),
    );
    if (matched?.parentId) {
      setCategoryId(matched.parentId);
      setSubCategoryId(matched.id);
    } else {
      setCategoryId(existingBook.categoryId);
      setSubCategoryId('');
    }
  }, [existingBook?.categoryId, flatCategories]);

  const authorOwnerUserId =
    existingBook?.author?.user?.id ||
    existingBook?.authorObj?.user?.id ||
    existingBook?.submittedBy?.id;
  const authorOwnerProfileId =
    existingBook?.author?.id ||
    existingBook?.authorObj?.id ||
    existingBook?.authorId;
  const isUnauthorizedAuthorEdit =
    isAuthor &&
    isEditMode &&
    !loadingBook &&
    existingBook &&
    ((authorOwnerUserId &&
      String(authorOwnerUserId) !== String(currentUser?.id)) ||
      (!authorOwnerUserId &&
        authorProfileId &&
        authorOwnerProfileId &&
        String(authorOwnerProfileId) !== String(authorProfileId) &&
        String(authorOwnerProfileId) !== String(currentUser?.id)));

  const sellingPrice = useMemo(() => {
    const p = parseFloat(price) || 0;
    const d = parseFloat(discount) || 0;
    if (p <= 0) return '0.00';
    return Math.max(0, p * (1 - d / 100)).toFixed(2);
  }, [price, discount]);

  // ---------- Uploads ----------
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
    setSamplePdfUrl('');
    toast.success(`PDF selected: ${file.name}`);
  };

  const processCoverImage = file => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Image file size must be 10MB or less.');
      return;
    }
    setCoverImageFile(file);
    toast.success(`Cover image selected: ${file.name}`);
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
    if (!categoryId && !subCategoryId)
      errs.categoryId = 'Please select a category';
    if (!publisherId) errs.publisherId = 'Please select a publisher';
    if (!authorName.trim()) errs.authorName = 'Author name is required';
    // Staff must enter the ISBN; authors submit without it (the publisher assigns it).
    if (!isAuthor) {
      if (!isbn.trim()) errs.isbn = 'ISBN is required';
      else if (!normalizeIsbn(isbn))
        errs.isbn = 'Not a valid ISBN-10 / ISBN-13. Check the digits.';
    }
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

  const handleAuthorSelect = selectedId => {
    setAuthorId(selectedId);
    if (selectedId) {
      const found = authorsList.find(a => String(a.id) === String(selectedId));
      const resolvedName = found?.user?.name || found?.name || '';
      if (resolvedName) {
        setAuthorName(resolvedName);
        if (errors.authorName) setErrors(prev => ({ ...prev, authorName: null }));
      }
    }
  };

  // ---------- Submit ----------
  const handleSave = async targetStatus => {
    if (isPendingAuthor) return;
    if (targetStatus !== 'draft' && !validateForm()) {
      toast.error('Please fill in the required fields highlighted in red');
      return;
    }
    if (
      !isAuthor &&
      !isEditMode &&
      initialStockCost.trim() &&
      (!Number.isFinite(Number(initialStockCost)) ||
        Number(initialStockCost) <= 0)
    ) {
      setErrors(prev => ({
        ...prev,
        initialStockCost: 'Enter a total cost greater than 0',
      }));
      toast.error('Please enter a valid initial stock cost.');
      return;
    }

    const effectiveCategoryId = subCategoryId || categoryId;
    if (!effectiveCategoryId) {
      setErrors(prev => ({ ...prev, categoryId: 'Please select a category' }));
      toast.error('Please select a category');
      return;
    }
    if (!publisherId) {
      setErrors(prev => ({
        ...prev,
        publisherId: 'Please select a publisher',
      }));
      toast.error('Please select a publisher');
      return;
    }
    if (coverImageUrl.trim().length > 2048) {
      toast.error(
        'Cover image URL must be 2048 characters or fewer. Use a public image URL; local image uploads are not supported.',
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const uploadedCoverUrl = coverImageFile
        ? getUploadedFileUrl(await uploadsApi.uploadImage(coverImageFile))
        : coverImageUrl.trim();
      const uploadedPdfUrl = samplePdfFile
        ? getUploadedFileUrl(await uploadsApi.uploadPdf(samplePdfFile))
        : samplePdfUrl.trim();
      const finalStatus =
        targetStatus === 'draft'
          ? 'DRAFT'
          : isAuthor
            ? 'PENDING'
            : !isPreOrder && isScheduled
              ? 'SCHEDULED'
              : 'PUBLISHED';

      const cleanDescription =
        stripRichHtml(description) === '' ? '' : sanitizeRichHtml(description);

      const parsedImageUrls = imageUrlsInput
        .split(/[\n,]+/)
        .map(item => item.trim())
        .filter(Boolean);

      const baseBody = {
        title: productName.trim() || 'Untitled Book',
        categoryId: effectiveCategoryId,
        publisherId,
        authorName:
          authorName.trim() ||
          (isAuthor ? currentUser?.name : '') ||
          'Unknown Author',
        ...(authorId ? { authorId } : {}),
        translatorName: translatorName.trim() || null,
        ...(isbn.trim() ? { isbn: normalizeIsbn(isbn) || isbn.trim() } : {}),
        // The API requires at least 1 page when set; send null when left blank.
        totalPages: parseInt(totalPages, 10) > 0 ? parseInt(totalPages, 10) : null,
        coverType: coverType === 'HARDCOVER' ? 'HARDCOVER' : 'PAPERBACK',
        publishYear: parseInt(publishingYear, 10) || new Date().getFullYear(),
        description: cleanDescription,
        price: parseFloat(price) || 0,
        discountPercent: parseFloat(discount) || 0,
        wholesalePrice: parseFloat(wholesalePrice) || 0,
        royaltyRate: parseFloat(royaltyRate) || 0,
        alertLimit: parseInt(alertLimit, 10) || 5,
        availability,
        preOrderReleaseDate: isPreOrder ? releaseDate.toISOString() : null,
        coverImageUrl: uploadedCoverUrl,
        imageUrls: parsedImageUrls,
        samplePdfUrl: uploadedPdfUrl,
        salePrice: parseFloat(sellingPrice) || 0,
      };
      const authorSubmissionBody = {
        title: baseBody.title,
        categoryId: baseBody.categoryId,
        publisherId: baseBody.publisherId,
        authorName: baseBody.authorName,
        translatorName: baseBody.translatorName,
        coverType: baseBody.coverType,
        price: baseBody.price,
        discountPercent: baseBody.discountPercent,
        coverImageUrl: baseBody.coverImageUrl,
        samplePdfUrl: baseBody.samplePdfUrl,
        description: baseBody.description,
        totalPages: baseBody.totalPages,
        publishYear: baseBody.publishYear,
        imageUrls: baseBody.imageUrls,
      };

      if (isEditMode) {
        if (isAuthor) {
          await authorApi.updateBookSubmission(
            existingBook?.submissionId || existingBook?.id || editBookId,
            authorSubmissionBody,
          );
        } else {
          await booksApi.updateBook(editBookId, baseBody);
        }

        const prevStatus = String(existingBook?.status || '').toUpperCase();
        const nextScheduledIso =
          finalStatus === 'SCHEDULED' ? scheduleAt.toISOString() : null;
        const prevScheduledIso = existingBook?.scheduledAt
          ? new Date(existingBook.scheduledAt).toISOString()
          : null;

        if (
          !isAuthor &&
          finalStatus !== prevStatus ||
          (!isAuthor &&
            finalStatus === 'SCHEDULED' &&
            nextScheduledIso !== prevScheduledIso)
        ) {
          await booksApi.updateBookStatus(editBookId, {
            status: finalStatus,
            ...(nextScheduledIso ? { scheduledAt: nextScheduledIso } : {}),
          });
        }

        toast.success(
          isAuthor && finalStatus === 'PENDING'
            ? `Book "${baseBody.title}" updated and submitted for editorial review!`
            : `Book "${baseBody.title}" updated successfully!`,
        );
      } else {
        const createPayload = {
          ...baseBody,
          stock: parseInt(stockQuantity, 10) || 0,
          status: finalStatus,
          ...(finalStatus === 'SCHEDULED'
            ? { scheduledAt: scheduleAt.toISOString() }
            : {}),
        };
        let initialCostError = null;

        if (isAuthor) {
          await authorApi.createBookSubmission(authorSubmissionBody);
        } else {
          const createdBook = await booksApi.createBook(createPayload);
          if (initialStockCost.trim()) {
            const createdBookId = createdBook?.data?.id;
            if (!createdBookId) {
              initialCostError = new Error(
                'The book was created, but its ID was not returned.',
              );
            } else {
              try {
                await createBookCost({
                  bookId: createdBookId,
                  productionType: 'FULL',
                  amount: Number(initialStockCost),
                  date: new Date().toLocaleDateString('en-CA'),
                  note: `Initial stock: ${createPayload.stock} copies`,
                });
              } catch (err) {
                initialCostError = err;
              }
            }
          }
        }

        if (initialCostError) {
          toast.error(
            `Book and stock were saved, but the cost was not: ${initialCostError?.message || 'Unable to add cost.'}`,
          );
        } else if (finalStatus === 'PENDING') {
          toast.success('Book submitted for editorial review!');
        } else if (finalStatus === 'PUBLISHED' && isPreOrder) {
          toast.success(
            `Pre-order opened — releases on ${formatDay(releaseDate)}!`,
          );
        } else if (finalStatus === 'SCHEDULED') {
          toast.success(`Book scheduled for ${formatNice(scheduleAt)}!`);
        } else if (finalStatus === 'DRAFT') {
          toast.success('Book saved as draft successfully!');
        } else {
          toast.success('Book published to catalog successfully!');
        }
      }

      navigate(backRoute);
    } catch (err) {
      console.error(err);
      toast.error(err?.message || 'Failed to save book. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loadingBook) {
    return (
      <div aria-hidden="true" className="mx-auto max-w-5xl space-y-6">
        <Skeleton className="h-9 w-40 bg-slate-200/80" />
        <div className="grid gap-6 rounded-2xl border border-slate-200 bg-white p-6 md:grid-cols-[240px_1fr]">
          <Skeleton className="aspect-[3/4] w-full rounded-xl bg-slate-200/80" />
          <div className="space-y-4">
            <Skeleton className="h-6 w-2/3 bg-slate-200/80" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Skeleton className="h-11 w-full bg-slate-200/80" />
              <Skeleton className="h-11 w-full bg-slate-200/80" />
            </div>
            <Skeleton className="h-11 w-full bg-slate-200/80" />
            <Skeleton className="h-32 w-full bg-slate-200/80" />
          </div>
        </div>
      </div>
    );
  }

  if (isEditMode && bookLoadError) {
    return (
      <div className="mx-auto max-w-2xl rounded-xl border border-red-200 bg-red-50 p-8 text-center">
        <p className="text-sm font-semibold text-red-700">{bookLoadError}</p>
        <Link
          to={backRoute}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-dark hover:bg-red-100/40"
        >
          <FiArrowLeft size={14} /> Back to Books
        </Link>
      </div>
    );
  }

  if (isUnauthorizedAuthorEdit) {
    return (
      <div className="mx-auto max-w-2xl rounded-xl border border-red-200 bg-red-50 p-8 text-center">
        <p className="text-sm font-semibold text-red-700">
          This book was not found or you do not have permission to edit it.
        </p>
        <Link
          to="/dashboard/my-books"
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-dark hover:bg-red-100/40"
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

  return (
    <div className="mx-auto max-w-5xl space-y-4 pb-12 font-sans">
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
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-dark/60 transition hover:text-dark"
          >
            <FiArrowLeft size={15} /> Back to Books
          </Link>
          <h1 className="mt-1 font-heading text-md font-bold tracking-tight text-dark sm:text-xl">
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
            {isSubmitting ? 'Saving...' : 'Save Draft'}
          </button>
          <button
            type="button"
            disabled={isSubmitting || isPendingAuthor}
            onClick={() => handleSave('publish')}
            className="rounded-lg bg-primary px-5 py-2 text-xs font-bold text-dark transition hover:bg-primary-hover disabled:opacity-50"
          >
            {isSubmitting ? 'Saving...' : publishLabel}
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
            onClick={() =>
              setAvailability(key === 'preorder' ? 'PRE_ORDER' : 'IN_STOCK')
            }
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
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-dark/80">
                    Category <span className="text-red-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsCategoryModalOpen(true)}
                    className="text-[11px] font-semibold text-primary-hover hover:underline"
                  >
                    + New
                  </button>
                </div>
                <select
                  value={categoryId}
                  onChange={e => {
                    setCategoryId(e.target.value);
                    setSubCategoryId('');
                    if (errors.categoryId)
                      setErrors({ ...errors, categoryId: null });
                  }}
                  className={`${inputCls} ${errors.categoryId ? 'border-red-500' : ''}`}
                >
                  <option key={loadingLookups ? 'loading' : 'ready'} value="">
                    {loadingLookups ? 'Loading...' : 'Select category'}
                  </option>
                  {topLevelCategories.map(cat => (
                    <option key={cat.id} value={cat.id}>
                      {cat.nameBn}
                      {cat.nameEn && cat.nameEn !== cat.nameBn
                        ? ` (${cat.nameEn})`
                        : ''}
                    </option>
                  ))}
                </select>
                {errors.categoryId && (
                  <span className="mt-1 block text-xs text-red-500">
                    {errors.categoryId}
                  </span>
                )}
              </div>

              <div>
                <label className={labelCls}>Sub Category</label>
                <select
                  value={subCategoryId}
                  onChange={e => setSubCategoryId(e.target.value)}
                  disabled={subCategories.length === 0}
                  className={`${inputCls} disabled:cursor-not-allowed disabled:bg-cream/50`}
                >
                  <option value="">
                    {subCategories.length > 0
                      ? 'Optional sub-category'
                      : 'No sub-categories'}
                  </option>
                  {subCategories.map(sub => (
                    <option key={sub.id} value={sub.id}>
                      {sub.nameBn}
                      {sub.nameEn && sub.nameEn !== sub.nameBn
                        ? ` (${sub.nameEn})`
                        : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Publisher | Author Account | Author Name | Translator */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className={labelCls}>
                Publisher <span className="text-red-500">*</span>
              </label>
              <select
                value={publisherId}
                onChange={e => {
                  setPublisherId(e.target.value);
                  if (errors.publisherId)
                    setErrors({ ...errors, publisherId: null });
                }}
                className={`${inputCls} ${errors.publisherId ? 'border-red-500' : ''}`}
              >
                <option key={loadingLookups ? 'loading' : 'ready'} value="">
                  {loadingLookups ? 'Loading...' : 'Select publisher'}
                </option>
                {publishersList.map(pub => (
                  <option key={pub.id} value={pub.id}>
                    {pub.nameBn || pub.nameEn || pub.name}
                    {pub.code ? ` (${pub.code})` : ''}
                  </option>
                ))}
              </select>
              {errors.publisherId && (
                <span className="mt-1 block text-xs text-red-500">
                  {errors.publisherId}
                </span>
              )}
            </div>

            <div>
              <label className={labelCls}>Registered Author (Optional)</label>
              <select
                value={authorId}
                onChange={e => handleAuthorSelect(e.target.value)}
                disabled={isAuthor && Boolean(authorId)}
                className={`${inputCls} disabled:cursor-not-allowed disabled:bg-cream/50`}
              >
                <option value="">Not linked / External author</option>
                {authorsList.map(a => (
                  <option key={a.id} value={a.id}>
                    {a.user?.name || a.name || a.id}
                  </option>
                ))}
              </select>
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
              <label className={labelCls} htmlFor="book-translator">
                Translator (অনুবাদক)
              </label>
              <input
                id="book-translator"
                type="text"
                placeholder="For translated books"
                value={translatorName}
                onChange={e => setTranslatorName(e.target.value)}
                maxLength={200}
                className={inputCls}
              />
            </div>
          </div>

          {!isAuthor && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={labelCls} htmlFor="book-isbn">
                  ISBN <span className="text-red-500">*</span>
                </label>
                <input
                  id="book-isbn"
                  type="text"
                  inputMode="numeric"
                  placeholder="978-984-XXXXX-X-X"
                  value={isbn}
                  onChange={e => {
                    setIsbn(e.target.value);
                    if (errors.isbn) setErrors({ ...errors, isbn: null });
                  }}
                  onBlur={() => {
                    const normalized = normalizeIsbn(isbn);
                    if (normalized) setIsbn(formatIsbn(normalized));
                  }}
                  maxLength={24}
                  className={`${inputCls} ${errors.isbn ? 'border-red-500 focus:border-red-500' : ''}`}
                />
                {errors.isbn ? (
                  <span className="mt-1 block text-xs text-red-500">
                    {errors.isbn}
                  </span>
                ) : (
                  <span className="mt-1 block text-xs text-dark/50">
                    International Standard Book Number from the book&apos;s back cover. A book
                    can&apos;t be saved without it; it is also used for the barcode / QR code.
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Pages | Cover | Year | Royalty Rate */}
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
                <option value="PAPERBACK">পেপারব্যাক (Paperback)</option>
                <option value="HARDCOVER">হার্ডকভার (Hardcover)</option>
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
              <label className={labelCls}>Royalty Rate (%)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="100"
                placeholder="10"
                value={royaltyRate}
                onChange={e => setRoyaltyRate(e.target.value)}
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

      {/* ============ Pricing & Inventory ============ */}
      <Section title="Pricing & Inventory">
        <div
          className={`grid grid-cols-1 gap-4 sm:grid-cols-3 ${
            isAuthor ? 'lg:grid-cols-6' : 'lg:grid-cols-8'
          }`}
        >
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
              onChange={e => {
                setPrice(e.target.value);
                if (errors.price) setErrors({ ...errors, price: null });
              }}
              className={`${inputCls} ${errors.price ? 'border-red-500' : ''}`}
            />
            {errors.price && (
              <span className="mt-1 block text-xs text-red-500">
                {errors.price}
              </span>
            )}
          </div>

          <div>
            <label className={labelCls}>Discount (%)</label>
            <input
              type="number"
              min="0"
              max="100"
              placeholder="0"
              value={discount}
              onChange={e => setDiscount(e.target.value)}
              className={inputCls}
            />
          </div>

          <div>
            <label className={labelCls}>Sale Price</label>
            <input
              type="text"
              readOnly
              value={sellingPrice}
              className="h-10 w-full cursor-default rounded-lg border border-dark/10 bg-cream/50 px-3 text-sm font-semibold text-dark focus:outline-none"
            />
          </div>

          <div>
            <label className={labelCls}>Wholesale Price</label>
            <input
              type="number"
              step="0.01"
              min="0"
              placeholder="0.00"
              value={wholesalePrice}
              onChange={e => setWholesalePrice(e.target.value)}
              className={inputCls}
            />
          </div>

          {!isAuthor && (
            <div>
              <label className={labelCls}>Availability</label>
              <select
                value={availability}
                onChange={e => setAvailability(e.target.value)}
                className={inputCls}
              >
                {BOOK_AVAILABILITY_OPTIONS.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className={labelCls}>
              Stock Quantity{isEditMode ? ' (Read-only)' : ''}
            </label>
            <div className="flex h-10 w-full items-center overflow-hidden rounded-lg border border-dark/15 bg-white">
              <button
                type="button"
                disabled={isEditMode}
                onClick={handleDecrementStock}
                className="flex h-full w-9 shrink-0 items-center justify-center border-r border-dark/10 text-dark/70 transition hover:bg-cream disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Decrease quantity"
              >
                <FiMinus size={14} />
              </button>
              <input
                type="number"
                min="0"
                disabled={isEditMode}
                value={stockQuantity}
                onChange={e =>
                  setStockQuantity(
                    Math.max(0, parseInt(e.target.value, 10) || 0),
                  )
                }
                className="h-full w-full min-w-0 bg-transparent text-center text-sm font-semibold text-dark focus:outline-none disabled:cursor-not-allowed disabled:text-dark/50"
              />
              <button
                type="button"
                disabled={isEditMode}
                onClick={handleIncrementStock}
                className="flex h-full w-9 shrink-0 items-center justify-center border-l border-dark/10 text-dark/70 transition hover:bg-cream disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Increase quantity"
              >
                <FiPlus size={14} />
              </button>
            </div>
          </div>

          {!isAuthor && !isEditMode && (
            <div>
              <label className={labelCls}>Initial Stock Total Cost (৳)</label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={initialStockCost}
                onChange={event => {
                  setInitialStockCost(event.target.value);
                  if (errors.initialStockCost) {
                    setErrors(prev => ({ ...prev, initialStockCost: null }));
                  }
                }}
                placeholder="Optional total cost for initial stock"
                className={`${inputCls} ${errors.initialStockCost ? 'border-red-500' : ''}`}
              />
              {errors.initialStockCost && (
                <span className="mt-1 block text-xs text-red-500">
                  {errors.initialStockCost}
                </span>
              )}
              <span className="mt-1 block text-xs font-normal text-dark/60">
                Entire batch total, not per-copy cost.
              </span>
            </div>
          )}

          <div>
            <label className={labelCls}>Low Stock Alert</label>
            <input
              type="number"
              min="0"
              placeholder="5"
              value={alertLimit}
              onChange={e =>
                setAlertLimit(Math.max(0, parseInt(e.target.value, 10) || 0))
              }
              className={inputCls}
            />
          </div>
        </div>
      </Section>

      {/* ============ Products Images (left) + Sample PDF (right) ============ */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Product image */}
        <Section title="Products Image">
          {coverImageUrl && (
            <div className="flex h-44 items-center gap-4 rounded-xl border border-dark/15 bg-cream/20 p-3">
              <img
                src={coverImageUrl}
                alt="Book cover preview"
                className="h-full w-28 shrink-0 rounded-lg border border-dark/10 object-cover"
              />
              <div className="flex-1 space-y-2">
                <p className="text-sm font-bold text-dark">Cover preview</p>
                <button
                  type="button"
                  onClick={() => {
                    setCoverImageUrl('');
                    setCoverImageFile(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-100"
                >
                  <FiTrash2 size={13} /> Remove
                </button>
              </div>
            </div>
          )}

          <div className="mt-3 space-y-2.5">
            <input
              type="file"
              ref={coverInputRef}
              accept="image/*"
              onChange={event => processCoverImage(event.target.files?.[0])}
              className="hidden"
            />
            <div>
              <label className={labelCls}>Cover Image</label>
              <button
                type="button"
                onClick={() => coverInputRef.current?.click()}
                className="w-full rounded-lg border border-dark/15 bg-white px-3 py-2 text-left text-xs font-medium text-dark transition hover:border-primary"
              >
                {coverImageFile?.name || 'Choose an image to upload'}
              </button>
              <p className="mt-1 text-xs text-dark/50">
                Upload a cover image (maximum 10MB).
              </p>
            </div>
            <div>
              <label className={labelCls}>Or Cover Image URL</label>
              <input
                type="url"
                placeholder="https://example.com/cover.jpg"
                maxLength={2048}
                value={coverImageUrl}
                onChange={e => {
                  setCoverImageUrl(e.target.value);
                  setCoverImageFile(null);
                }}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>
                Additional Gallery Image URLs (optional, one per line)
              </label>
              <textarea
                rows={2}
                placeholder="https://example.com/page-1.jpg"
                value={imageUrlsInput}
                onChange={e => setImageUrlsInput(e.target.value)}
                className="w-full rounded-lg border border-dark/15 bg-white p-2.5 text-xs text-dark placeholder:text-dark/40 focus:border-primary focus:outline-none"
              />
            </div>
          </div>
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
              className="flex h-44 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-dark/20 bg-cream/20 p-4 text-center transition hover:border-primary hover:bg-cream/50"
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
            <div className="flex h-44 flex-col items-center justify-center gap-3 rounded-xl border border-dark/15 bg-emerald-50/60 p-4 text-center">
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

          <div className="mt-3">
            <label className={labelCls}>Sample PDF URL</label>
            <input
              type="url"
              placeholder="https://example.com/sample.pdf"
              value={samplePdfUrl}
              onChange={e => {
                setSamplePdfUrl(e.target.value);
                setSamplePdfFile(null);
                if (e.target.value && !samplePdfName) {
                  setSamplePdfName('Sample Preview PDF');
                }
              }}
              className={inputCls}
            />
          </div>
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
                    minDate={startOfToday}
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
          {isSubmitting ? 'Saving...' : 'Save Draft'}
        </button>
        <button
          type="button"
          disabled={isSubmitting || isPendingAuthor}
          onClick={() => handleSave('publish')}
          className="rounded-lg bg-primary px-6 py-2 text-sm font-bold text-dark transition hover:bg-primary-hover disabled:opacity-50"
        >
          {isSubmitting ? 'Saving...' : publishLabel}
        </button>
      </div>

      {isCategoryModalOpen && (
        <QuickCategoryModal
          parentOptions={topLevelCategories}
          onClose={() => setIsCategoryModalOpen(false)}
          onCreated={created => {
            loadLookups();
            if (created?.id) {
              if (created.parentId) {
                setCategoryId(created.parentId);
                setSubCategoryId(created.id);
              } else {
                setCategoryId(created.id);
                setSubCategoryId('');
              }
            }
          }}
        />
      )}
    </div>
  );
}
