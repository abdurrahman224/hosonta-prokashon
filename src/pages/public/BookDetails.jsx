import { useEffect, useRef, useState } from 'react';
import {
  FiArrowLeft,
  FiBookOpen,
  FiHeart,
  FiMinus,
  FiPlus,
  FiShare2,
  FiShoppingBag,
  FiX,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import { Link, useLocation, useParams } from 'react-router-dom';
import BookRow from '../../components/books/BookRow';
import RichTextContent from '../../components/common/RichTextContent';
import { BookDetailsSkeleton } from '../../components/common/Skeleton';
import { getAuthorPath } from '../../utils/authorSlug';
import {
  getBookCategories,
  getBookPricing,
} from '../../utils/bookHelpers';
import BookPdfModal from '../../components/books/BookPdfModal';
import { useCart } from '../../features/cart/useCart';
import { useWishlist } from '../../features/wishlist/useWishlist';
import { useAuth } from '../../features/auth/useAuth';
import { storefrontApi } from '../../features/storefront/storefrontApi';
import RatingSummary from '../../components/reviews/RatingSummary';
import ReviewForm from '../../components/reviews/ReviewForm';
import ReviewList, {
  ReviewListSkeleton,
} from '../../components/reviews/ReviewList';
import useFormat from '../../hooks/useFormat';
import { track } from '../../pixel';

const TYPING_PROMPT = 'বইটি একটু পড়ুন';

const AVAILABILITY_STATUS = {
  IN_STOCK: {
    label: 'স্টকে আছে',
    className: 'bg-emerald-50 text-emerald-700',
  },
  LOW_STOCK: {
    label: 'স্টক সীমিত',
    className: 'bg-amber-50 text-amber-700',
  },
  OUT_OF_STOCK: {
    label: 'স্টকে নেই',
    className: 'bg-rose-50 text-rose-700',
  },
  PRE_ORDER: {
    label: 'প্রি-অর্ডার',
    className: 'bg-violet-50 text-violet-700',
  },
};

function TypingReadPrompt({ onClick }) {
  const [charCount, setCharCount] = useState(TYPING_PROMPT.length);

  useEffect(() => {
    let index = 0;
    let pausing = false;
    const interval = window.setInterval(() => {
      if (pausing) return;
      index += 1;
      if (index > TYPING_PROMPT.length) {
        pausing = true;
        window.setTimeout(() => {
          index = 0;
          pausing = false;
          setCharCount(0);
        }, 1600);
        return;
      }
      setCharCount(index);
    }, 95);
    return () => window.clearInterval(interval);
  }, []);

  return (
    <button
      type="button"
      onClick={onClick}
      className="mb-2 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-primary/40 bg-white px-3.5 py-2 text-xs font-bold text-dark shadow-2xs transition hover:border-primary hover:bg-primary/15 sm:text-sm"
    >
      <FiBookOpen className="shrink-0 text-primary-hover" />
      <span className="min-h-[1.25rem]">
        {TYPING_PROMPT.slice(0, charCount)}
        <span className="ml-0.5 inline-block h-3.5 w-[2px] animate-pulse bg-primary-hover align-middle" />
      </span>
    </button>
  );
}

function BookDetails() {
  const { slug } = useParams();
  const location = useLocation();
  const [quantity, setQuantity] = useState(1);
  const [apiState, setApiState] = useState({
    loadedSlug: '',
    book: null,
    reviews: [],
    summary: null,
  });
  const [reviewsLoadedSlug, setReviewsLoadedSlug] = useState('');
  const [editingReview, setEditingReview] = useState(null);
  const [bookSuggestions, setBookSuggestions] = useState({
    bookId: '',
    authorBooks: [],
    recommendationBooks: [],
    error: '',
  });
  const [selectedRating, setSelectedRating] = useState(0);
  const [isReviewFormOpen, setIsReviewFormOpen] = useState(false);
  const [expandedDescriptionSlug, setExpandedDescriptionSlug] = useState('');
  const [isPdfOpen, setIsPdfOpen] = useState(
    () => new URLSearchParams(location.search).get('read') === '1',
  );
  const [failedCoverUrl, setFailedCoverUrl] = useState('');
  const { currentUser, can } = useAuth();
  const { addToCart } = useCart();
  const { formatCurrency, formatNumber } = useFormat();
  const { isInWishlist, toggleWishlist } = useWishlist();
  const trackedBookId = useRef('');

  useEffect(() => {
    if (!slug) return undefined;
    let active = true;

    storefrontApi
      .getStoreBookBySlug(slug)
      .then(async res => {
        if (!active) return;
        const fetchedBook = res?.data || null;
        if (!fetchedBook) {
          setApiState({
            loadedSlug: slug,
            book: null,
            reviews: [],
            summary: null,
          });
          return;
        }

        setApiState({
          loadedSlug: slug,
          book: fetchedBook,
          reviews: [],
          summary: null,
        });

        const [reviewsRes, summaryRes] = await Promise.all([
          storefrontApi.getBookReviews(fetchedBook.id, { page: 1, limit: 20 }).catch(() => null),
          storefrontApi.getBookReviewsSummary(fetchedBook.id).catch(() => null),
        ]);

        if (!active) return;
        const summaryData = summaryRes?.data || null;
        setApiState(prev => {
          if (prev.loadedSlug !== slug) return prev;
          return {
            ...prev,
            reviews: Array.isArray(reviewsRes?.data) ? reviewsRes.data : [],
            summary: summaryData
              ? {
                  average: Number(summaryData.average ?? 0),
                  total: Number(summaryData.count ?? fetchedBook.rating?.reviewCount ?? 0),
                  distribution: summaryData.distribution || { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
                }
              : null,
          };
        });
        setReviewsLoadedSlug(slug);
      })
      .catch(() => {
        if (!active) return;
        setApiState({
          loadedSlug: slug,
          book: null,
          reviews: [],
          summary: null,
        });
      });

    return () => {
      active = false;
    };
  }, [slug]);

  const isLoading = Boolean(slug) && apiState.loadedSlug !== slug;
  const isReviewLoading = Boolean(slug) && reviewsLoadedSlug !== slug;
  const book = apiState.loadedSlug === slug ? apiState.book : null;

  useEffect(() => {
    if (!book?.id || trackedBookId.current === String(book.id)) return;
    trackedBookId.current = String(book.id);
    track('ViewContent', {
      content_ids: [String(book.id)],
      content_type: 'product',
      currency: 'BDT',
      value: Number(getBookPricing(book).sellingPrice),
    });
  }, [book]);

  useEffect(() => {
    if (!book?.id) return undefined;
    let active = true;
    storefrontApi
      .getStoreBooks({ page: 1, limit: 100, sort: 'newest' })
      .then(response => {
        if (!active) return;
        const books = Array.isArray(response?.data) ? response.data : [];
        setBookSuggestions({
          bookId: String(book.id),
          recommendationBooks: books.filter(
            item => String(item.id) !== String(book.id),
          ),
          authorBooks: book.authorId
            ? books.filter(
                item =>
                  String(item.authorId) === String(book.authorId) &&
                  String(item.id) !== String(book.id),
              )
            : [],
          error: '',
        });
      })
      .catch(error => {
        if (!active) return;
        setBookSuggestions({
          bookId: String(book.id),
          authorBooks: [],
          recommendationBooks: [],
          error: error.message || 'লেখকের বই লোড করা যায়নি।',
        });
      });
    return () => {
      active = false;
    };
  }, [book?.authorId, book?.id]);

  if (isLoading) {
    return <BookDetailsSkeleton />;
  }

  if (!book) {
    return <BookNotFound />;
  }

  const currentBookSuggestions =
    bookSuggestions.bookId === String(book.id) ? bookSuggestions : null;
  const authorBooks = currentBookSuggestions?.authorBooks || [];
  const recommendationBooks =
    currentBookSuggestions?.recommendationBooks || [];
  const authorBooksError = currentBookSuggestions?.error || '';
  const isDescriptionExpanded = expandedDescriptionSlug === slug;

  const ratingStats =
    apiState.loadedSlug === slug && apiState.summary
      ? apiState.summary
      : {
          average: Number(book.rating?.averageRating ?? 0),
          total: Number(book.rating?.reviewCount ?? 0),
          distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
        };

  const activeApiReviews =
    apiState.loadedSlug === slug && Array.isArray(apiState.reviews)
      ? apiState.reviews
      : [];

  const ownReview = activeApiReviews.find(
    review =>
      String(review.bookId) === String(book.id) &&
      review.userId === currentUser?.id,
  );
  const canWriteReview = Boolean(
    currentUser &&
    can('review:write') &&
    String(book.authorId) !== String(currentUser.id),
  );

  const stockedBook = book;
  const availabilityType = String(stockedBook.availability || '').toUpperCase();
  const isPreOrder = availabilityType === 'PRE_ORDER';
  const outOfStock = Number(stockedBook.stock ?? 0) <= 0;
  const availability =
    AVAILABILITY_STATUS[availabilityType] ||
    AVAILABILITY_STATUS.IN_STOCK;
  const releaseDate = stockedBook.preOrderReleaseDate
    ? new Date(stockedBook.preOrderReleaseDate)
    : null;
  const releaseDateLabel =
    releaseDate && !Number.isNaN(releaseDate.getTime())
      ? releaseDate.toLocaleDateString('bn-BD', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      : '';
  const cartButtonLabel = isPreOrder
    ? 'প্রি-অর্ডার করুন'
    : outOfStock
      ? 'স্টকে নেই'
      : 'কার্টে যোগ করুন';
  const bookCategories = getBookCategories(stockedBook);
  const { originalPrice, sellingPrice, discountPercent, hasDiscount } =
    getBookPricing(stockedBook);
  const relatedBooks = Array.isArray(stockedBook.relatedBooks)
    ? stockedBook.relatedBooks
    : [];
  const moreBooks = [...relatedBooks, ...recommendationBooks]
    .filter(
      (item, index, items) =>
        item?.id &&
        String(item.id) !== String(book.id) &&
        items.findIndex(candidate => String(candidate?.id) === String(item.id)) === index,
    )
    .slice(0, 4);

  const refreshBookReviews = async targetBook => {
    if (!targetBook?.id) return;
    const [reviewsRes, summaryRes] = await Promise.all([
      storefrontApi.getBookReviews(targetBook.id, { page: 1, limit: 20 }).catch(() => null),
      storefrontApi.getBookReviewsSummary(targetBook.id).catch(() => null),
    ]);
    const summaryData = summaryRes?.data || null;
    setApiState(prev => {
      if (prev.loadedSlug !== slug) return prev;
      return {
        ...prev,
        reviews: reviewsRes && Array.isArray(reviewsRes.data) ? reviewsRes.data : prev.reviews,
        summary: summaryData
          ? {
              average: Number(summaryData.average ?? 0),
              total: Number(summaryData.count ?? targetBook.rating?.reviewCount ?? 0),
              distribution: summaryData.distribution || { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
            }
          : prev.summary,
      };
    });
  };

  const handleCart = () => {
    const result = addToCart(stockedBook, quantity);
    if (result.success) toast.success('কার্টে যোগ হয়েছে।');
    else toast.error(result.message);
  };

  const handleWishlist = async () => {
    const result = await toggleWishlist(book.id, book);
    if (!result.success) toast.error(result.message);
    else
      toast.success(
        result.added ? 'উইশলিস্টে যোগ হয়েছে।' : 'উইশলিস্ট থেকে সরানো হয়েছে।',
      );
  };

  const handleShare = async () => {
    const url = window.location.href;
    const title = book.title?.bn || book.title;

    if (navigator.share) {
      try {
        await navigator.share({ title, text: title, url });
      } catch {
        return;
      }
      return;
    }

    try {
      await navigator.clipboard.writeText(url);
      toast.success('লিংক কপি হয়েছে।');
    } catch {
      toast.error('লিংক কপি করা যায়নি।');
    }
  };

  const categoryLink = stockedBook.categoryObj?.slug
    ? `/categories/${encodeURIComponent(stockedBook.categoryObj.slug)}`
    : null;
  const edition = book.edition || book.editionName || book.editionLabel || '';
  const subject = book.category || bookCategories[0] || '';
  const coverType = String(book.coverType || '').toUpperCase();
  const coverTypeLabel =
    coverType === 'PAPERBACK'
      ? 'পেপারব্যাক'
      : coverType === 'HARDCOVER'
        ? 'হার্ডকভার'
        : book.coverType || '';
  const bookMetadata = [
    book.totalPages
      ? { label: 'পৃষ্ঠা', value: formatNumber(book.totalPages) }
      : null,
    coverTypeLabel ? { label: 'কভার', value: coverTypeLabel } : null,
    edition ? { label: 'সংস্করণ', value: edition } : null,
    book.publishedYear
      ? { label: 'প্রকাশকাল', value: book.publishedYear }
      : null,
    book.language || book.languageName
      ? { label: 'ভাষা', value: book.language || book.languageName }
      : null,
  ].filter(Boolean);
  const hasLongDescription = String(book.description || '').length > 280;

  return (
    <div className="">
      <main className="mx-auto max-w-6xl px-4 py-4 pb-28 [overflow-wrap:anywhere] sm:pb-10 md:px-8 md:py-10 bg-white">
        <nav
          className="flex flex-wrap items-center gap-1.5 text-xs text-dark-muted sm:gap-2 sm:text-sm"
          aria-label="ব্রেডক্রাম্ব"
        >
          <Link to="/" className="transition hover:text-primary-hover">
            হোম
          </Link>
          <span>/</span>
          <Link to="/books" className="transition hover:text-primary-hover">
            বই
          </Link>
          <span>/</span>
          <span className="max-w-[13rem] truncate font-medium text-dark sm:max-w-[18rem]">
            {book.title?.bn || book.title}
          </span>
        </nav>

        <div
          className={`mt-4 grid gap-6 ${
            moreBooks.length ? 'lg:grid-cols-[minmax(0,1fr)_16rem]' : ''
          }`}
        >
          <section className="grid gap-5 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] lg:items-start lg:gap-8">
            <div className="mx-auto w-full min-w-0 max-w-[230px] sm:max-w-[270px] lg:max-w-[310px]">
              <TypingReadPrompt onClick={() => setIsPdfOpen(true)} />
              <div
                onClick={() => setIsPdfOpen(true)}
                role="button"
                tabIndex={0}
                onKeyDown={event => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    setIsPdfOpen(true);
                  }
                }}
                aria-label="বইটি একটু পড়ুন প্রিভিউ খুলুন"
                className="group relative aspect-[3/4] w-full cursor-pointer overflow-hidden rounded-lg border border-dark/10 bg-dark-gray shadow-lg"
              >
                {book.cover && failedCoverUrl !== book.cover ? (
                  <img
                    src={book.cover}
                    alt={book.title?.bn || book.title}
                    onError={() => setFailedCoverUrl(book.cover)}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div
                    role="img"
                    aria-label={`${book.title?.bn || book.title} - প্রচ্ছদ পাওয়া যায়নি`}
                    className="flex h-full w-full items-center justify-center bg-cream text-primary-hover"
                  >
                    <FiBookOpen aria-hidden="true" className="text-6xl" />
                  </div>
                )}
                {hasDiscount && (
                  <span className="absolute right-2.5 top-2.5 rounded-full bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-md sm:px-3 sm:text-xs">
                    {formatNumber(discountPercent)}% ডিসকাউন্ট
                  </span>
                )}
              </div>
            </div>

            <div className="flex min-w-0 flex-col">
              <div className="rounded-md bg-white  shadow-xs sm:p-5">
                <h1 className="font-heading text-lg font-bold leading-snug text-dark sm:text-xl md:text-2xl">
                  {book.title?.bn || book.title}
                </h1>
                <div className="mt-3 space-y-1.5 text-xs leading-relaxed text-dark-muted sm:text-sm">
                  <p>
                    লেখক:{' '}
                    <Link
                      to={getAuthorPath({
                        id: book.authorId,
                        name: book.authorName || book.author,
                      })}
                      className="font-semibold text-dark transition hover:text-primary-hover"
                    >
                      {book.authorName || book.author}
                    </Link>
                  </p>
                  {(book.publisher || book.publisherName) && (
                    <p>
                      প্রকাশনী:{' '}
                      <span className="font-semibold text-dark">
                        {book.publisher || book.publisherName}
                      </span>
                    </p>
                  )}
                  {book.translatorName && (
                    <p>
                      অনুবাদক:{' '}
                      <span className="font-semibold text-dark">
                        {book.translatorName}
                      </span>
                    </p>
                  )}
                  {subject && (
                    <p>
                      বিষয়:{' '}
                      {categoryLink ? (
                        <Link
                          to={categoryLink}
                          className="font-semibold text-dark transition hover:text-primary-hover"
                        >
                          {subject}
                        </Link>
                      ) : (
                        <span className="font-semibold text-dark">
                          {subject}
                        </span>
                      )}
                    </p>
                  )}
                </div>
                <dl className="mt-3 flex flex-wrap items-baseline gap-x-1 border-t border-dark/10 pt-3 text-[11px] leading-relaxed sm:text-xs">
                  {bookMetadata.map((item, index) => (
                    <div
                      key={item.label}
                      className="inline-flex items-baseline gap-1"
                    >
                      <dt className="text-dark-muted">{item.label}:</dt>
                      <dd className="font-semibold text-dark">{item.value}</dd>
                      {index < bookMetadata.length - 1 && (
                        <span aria-hidden="true">,</span>
                      )}
                    </div>
                  ))}
                </dl>
              </div>

              {/* <div className="mt-3 flex flex-wrap items-center gap-2.5">
              {ratingStats.total > 0 ? (
                <>
                  <span className="font-heading text-base font-bold text-dark sm:text-lg">
                    {formatNumber(ratingStats.average.toFixed(1))}
                  </span>
                  <StarRating value={ratingStats.average} />
                  <span className="text-xs text-dark-muted sm:text-sm">
                    ({ratingStats.total}টি রিভিউ)
                  </span>
                </>
              ) : (
                <span className="text-xs text-dark-muted sm:text-sm">
                  এখনো কোনো রেটিং নেই
                </span>
              )}
            </div> */}

              <div className="mt-3">
                <RichTextContent
                  content={book.description}
                  className={`max-w-2xl text-[13.5px] leading-7 text-dark-muted sm:text-sm ${
                    hasLongDescription && !isDescriptionExpanded
                      ? 'max-h-28 overflow-hidden'
                      : ''
                  }`}
                />
                {hasLongDescription && (
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedDescriptionSlug(
                        isDescriptionExpanded ? '' : slug,
                      )
                    }
                    aria-expanded={isDescriptionExpanded}
                    className="mt-1 text-xs font-semibold text-primary-hover transition hover:text-dark"
                  >
                    {isDescriptionExpanded ? 'সংক্ষিপ্ত করুন' : 'আরও পড়ুন'}
                  </button>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-baseline gap-2.5">
                <p className="font-heading text-xl font-bold text-dark sm:text-2xl">
                  {formatCurrency(sellingPrice)}
                </p>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${availability.className}`}
                >
                  {availability.label}
                </span>
                {hasDiscount && (
                  <>
                    <span className="text-sm font-medium text-dark-muted line-through">
                      {formatCurrency(originalPrice)}
                    </span>
                    <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                      {formatNumber(discountPercent)}% ডিসকাউন্ট
                    </span>
                  </>
                )}
              </div>

              {isPreOrder && releaseDateLabel && (
                <p className="mt-2 text-xs leading-relaxed text-black bg-[#FFEED4] p-2">
                  প্রি-অর্ডারের এই বইটি {releaseDateLabel} তারিখে প্রকাশ পেতে
                  পারে। তবে বিশেষ কোনো কারণে প্রকাশের তারিখ পরিবর্তিত হতে পারে।
                </p>
              )}

              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
                <div className="flex items-center justify-between gap-2 sm:contents">
                  <div className="flex items-center rounded-lg border border-dark/15 bg-white">
                    <button
                      type="button"
                      disabled={quantity <= 1}
                      onClick={() => setQuantity(value => value - 1)}
                      className="flex h-10 w-9 items-center justify-center text-dark disabled:opacity-30 sm:h-11 sm:w-10"
                      aria-label="সংখ্যা কমান"
                    >
                      <FiMinus size={14} />
                    </button>
                    <span className="min-w-8 text-center text-sm font-semibold">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      disabled={outOfStock || quantity >= stockedBook.stock}
                      onClick={() => setQuantity(value => value + 1)}
                      className="flex h-10 w-9 items-center justify-center text-dark disabled:opacity-30 sm:h-11 sm:w-10"
                      aria-label="সংখ্যা বাড়ান"
                    >
                      <FiPlus size={14} />
                    </button>
                  </div>

                  <div className="flex items-center gap-2 sm:order-4">
                    <button
                      type="button"
                      onClick={handleShare}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-dark/15 bg-white text-dark transition hover:border-primary hover:bg-primary/10 sm:h-11 sm:w-11"
                      aria-label="শেয়ার করুন"
                    >
                      <FiShare2 size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={handleWishlist}
                      className={`flex h-10 w-10 items-center justify-center rounded-lg border bg-white transition hover:border-primary sm:h-11 sm:w-11 ${isInWishlist(book.id) ? 'border-red-200 text-red-500' : 'border-dark/15 text-dark'}`}
                      aria-label="উইশলিস্টে যোগ করুন"
                    >
                      <FiHeart
                        size={15}
                        className={isInWishlist(book.id) ? 'fill-current' : ''}
                      />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:order-2 sm:flex sm:items-center">
                  <button
                    type="button"
                    onClick={handleCart}
                    disabled={outOfStock}
                    className="hidden h-11 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-bold text-dark shadow-xs transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-dark/15 disabled:text-dark-muted sm:inline-flex sm:px-6 sm:text-sm"
                  >
                    <FiShoppingBag /> {cartButtonLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPdfOpen(true)}
                    className="col-span-2 inline-flex h-11 items-center justify-center gap-1.5 rounded-lg bg-dark px-4 text-xs font-semibold text-white transition hover:bg-dark-gray sm:col-span-1 sm:px-5 sm:text-sm"
                  >
                    <FiBookOpen /> একটু পড়ুন
                  </button>
                </div>
              </div>
            </div>
          </section>
          {moreBooks.length > 0 && (
            <aside className="hidden lg:block" aria-label="আরও বই">
              <h2 className="mb-3 font-heading text-base font-semibold text-dark">
                আরও দেখুন...
              </h2>
              <MoreBooksList
                items={moreBooks}
                formatCurrency={formatCurrency}
                className="space-y-2"
              />
            </aside>
          )}
        </div>

        <section className="pt-6" id="reviews">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-heading text-base font-bold text-dark sm:text-lg">
              পাঠকের রিভিউ
            </h2>
            {ownReview?.status === 'pending' && (
              <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-semibold text-amber-800">
                আপনার রিভিউ অপেক্ষমাণ
              </span>
            )}
          </div>
          <div className="mt-2">
            <RatingSummary
              stats={ratingStats}
              selectedRating={selectedRating}
              onSelectRating={setSelectedRating}
              canWriteReview={canWriteReview}
              hasOwnReview={Boolean(ownReview)}
              isAuthenticated={Boolean(currentUser)}
              onWriteReview={() => setIsReviewFormOpen(true)}
            />
            {ownReview?.status === 'pending' && !isReviewFormOpen && (
              <p className="mt-4 text-sm text-dark-muted">
                আপনার রিভিউ অনুমোদনের অপেক্ষায় আছে।
              </p>
            )}
            <div className="mt-8">
              {isReviewLoading ? (
                <ReviewListSkeleton />
              ) : (
                <ReviewList
                  key={selectedRating}
                  bookId={book.id}
                  initialRating={selectedRating}
                  reviews={activeApiReviews}
                  onEdit={review => {
                    setEditingReview(review);
                    setIsReviewFormOpen(true);
                  }}
                  onDeleted={() => refreshBookReviews(book)}
                />
              )}
            </div>
          </div>
        </section>

        {moreBooks.length > 0 && (
          <section
            className="mt-5 border-t border-dark/10 pt-5 lg:hidden"
            aria-label="আরও বই"
          >
            <h2 className="font-heading text-base font-semibold text-dark">
              আরও দেখুন...
            </h2>
            <MoreBooksList
              items={moreBooks}
              formatCurrency={formatCurrency}
              className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2"
            />
          </section>
        )}

        {authorBooksError && (
          <p role="alert" className="pt-6 text-sm text-red-600">
            {authorBooksError}
          </p>
        )}
        {authorBooks.length > 0 && (
          <section className="border-t border-dark/10 pt-5 lg:hidden">
            <div className="flex items-center gap-3">
              <FiBookOpen className="text-xl text-primary-hover" />
              <h2 className="font-heading text-base font-semibold text-slate-950 md:text-xl">
                একই লেখকের আরও বই
              </h2>
            </div>
            <BookRow items={authorBooks} />
          </section>
        )}

        {relatedBooks.length > 0 && (
          <section className="mt-4 border-t border-dark/10 pt-4 lg:hidden">
            <h2 className="font-heading text-base font-semibold text-slate-950 md:text-xl">
              সম্পর্কিত বই
            </h2>
            <BookRow items={relatedBooks} />
          </section>
        )}
      </main>
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-dark/10 bg-white/95 px-3 py-2.5 pr-16 shadow-lg backdrop-blur sm:hidden">
        <div className="mx-auto flex max-w-lg items-center gap-3">
          <p className="shrink-0 font-heading text-base font-bold text-dark">
            {formatCurrency(sellingPrice)}
          </p>
          <button
            type="button"
            onClick={handleCart}
            disabled={outOfStock}
            className="h-11 min-w-0 flex-1 rounded-lg bg-primary px-3 text-xs font-bold text-dark shadow-xs transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-dark/15 disabled:text-dark-muted"
          >
            {cartButtonLabel}
          </button>
        </div>
      </div>
      {isReviewFormOpen && (canWriteReview || editingReview) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-dark/60 px-4 py-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-modal-title"
          onMouseDown={event => {
            if (event.target === event.currentTarget) {
              setEditingReview(null);
              setIsReviewFormOpen(false);
            }
          }}
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-cream shadow-2xl">
            <div className="flex items-center justify-between border-b border-dark/10 px-5 py-4">
              <h2
                id="review-modal-title"
                className="font-heading text-2xl font-bold text-dark"
              >
                {editingReview ? 'রিভিউ সম্পাদনা করুন' : 'আপনার রিভিউ লিখুন'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setEditingReview(null);
                  setIsReviewFormOpen(false);
                }}
                className="rounded-md p-2 text-dark-muted hover:bg-dark/5"
                aria-label="মডাল বন্ধ করুন"
              >
                <FiX />
              </button>
            </div>
            <ReviewForm
              key={editingReview?.id ?? 'new-review'}
              bookId={book.id}
              review={editingReview}
              onCancel={() => {
                setEditingReview(null);
                setIsReviewFormOpen(false);
              }}
              onSubmitted={() => {
                setEditingReview(null);
                setIsReviewFormOpen(false);
                refreshBookReviews(book);
              }}
            />
          </div>
        </div>
      )}
      {isPdfOpen && (
        <BookPdfModal book={stockedBook} onClose={() => setIsPdfOpen(false)} />
      )}
    </div>
  );
}

function MoreBooksList({ items, formatCurrency, className }) {
  return (
    <ul className={className}>
      {items.map(item => (
        <li key={item.id}>
          <Link
            to={item.slug ? `/books/${item.slug}` : '/books'}
            className="flex h-full gap-2.5 rounded-lg border border-dark/10 bg-white p-2 transition hover:border-primary/60 hover:shadow-xs"
          >
            <div className="h-20 w-14 shrink-0 overflow-hidden rounded-md bg-cream">
              {(item.cover || item.coverImageUrl || item.image) && (
                <img
                  src={item.cover || item.coverImageUrl || item.image}
                  alt=""
                  className="h-full w-full object-cover"
                />
              )}
            </div>
            <div className="min-w-0">
              <p className="line-clamp-2 text-xs font-semibold leading-5 text-dark">
                {item.title?.bn || item.title || 'বই'}
              </p>
              <p className="mt-0.5 line-clamp-1 text-[11px] text-dark-muted">
                {item.authorName || item.author || 'লেখক'}
              </p>
              <p className="mt-1 text-xs font-bold text-primary-hover">
                {formatCurrency(getBookPricing(item).sellingPrice)}
              </p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function BookNotFound() {
  return (
    <main className="flex min-h-[65vh] items-center justify-center bg-cream px-5 py-20 text-center">
      <div>
        <FiBookOpen className="mx-auto text-5xl text-primary-hover" />
        <h1 className="mt-5 font-heading text-4xl font-bold text-dark">
          বই পাওয়া যায়নি
        </h1>
        <p className="mt-3 text-lg text-dark-muted">
          বইটির লিংকটি সঠিক নয় অথবা বইটি আর প্রকাশিত নেই।
        </p>
        <Link
          to="/books"
          className="mt-7 inline-flex items-center gap-2 rounded-md bg-dark px-6 py-3 font-semibold text-white transition hover:bg-dark-gray"
        >
          <FiArrowLeft /> বইয়ের তালিকায় ফিরুন
        </Link>
      </div>
    </main>
  );
}

export default BookDetails;
