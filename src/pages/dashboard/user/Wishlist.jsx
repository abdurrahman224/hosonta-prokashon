import { useEffect, useMemo, useState } from 'react';
import { FiBookOpen, FiHeart, FiRefreshCw, FiSearch, FiX } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import BookCard from '../../../components/books/BookCard';
import Pagination, { paginateItems } from '../../../components/common/Pagination';
import Skeleton from '../../../components/common/Skeleton';
import { useAuth } from '../../../features/auth/useAuth';
import { useWishlist } from '../../../features/wishlist/useWishlist';
import { getAccessToken } from '../../../services/apiClient';
import { getLocalizedValue } from '../../../utils/i18n';

const itemsPerPage = 12;

function textValue(value) {
  return getLocalizedValue(value);
}

function Wishlist() {
  const { currentUser } = useAuth();
  const [query, setQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [loadError, setLoadError] = useState('');
  const { wishlistBooks, wishlistStatus, refreshWishlist } = useWishlist();

  useEffect(() => {
    if (!currentUser?.id || !getAccessToken()) return;
    let active = true;
    setLoadError('');
    refreshWishlist().catch(err => {
      if (active) {
        setLoadError(
          (typeof err === 'string' ? err : err?.message) ||
            'উইশলিস্ট লোড করা যায়নি।',
        );
      }
    });
    return () => {
      active = false;
    };
  }, [currentUser?.id, refreshWishlist]);

  const handleRetry = () => {
    setLoadError('');
    refreshWishlist().catch(err => {
      setLoadError(
        (typeof err === 'string' ? err : err?.message) ||
          'উইশলিস্ট লোড করা যায়নি।',
      );
    });
  };

  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return wishlistBooks;
    return wishlistBooks.filter(book =>
      `${textValue(book.title)} ${textValue(book.author)}`
        .toLowerCase()
        .includes(normalizedQuery),
    );
  }, [query, wishlistBooks]);

  const {
    items: visibleBooks,
    currentPage: safePage,
    totalPages,
  } = paginateItems(filtered, currentPage, itemsPerPage);

  const changePage = page => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isLoading = wishlistStatus === 'loading' && wishlistBooks.length === 0;

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-heading text-lg font-bold text-dark sm:text-xl">
              Wishlist
            </h1>
            {wishlistBooks.length > 0 && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                {wishlistBooks.length}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-dark-muted">
            Your saved books.
          </p>
        </div>

        {wishlistBooks.length > 0 && (
          <div className="flex w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 transition focus-within:border-primary sm:w-64">
            <FiSearch className="shrink-0 text-sm text-dark-muted" />
            <input
              type="text"
              value={query}
              onChange={e => {
                setQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search saved books..."
              aria-label="Search wishlist"
              className="min-w-0 flex-1 border-0 bg-transparent py-1.5 text-xs text-dark outline-none placeholder:text-dark-muted/60 sm:text-sm"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setCurrentPage(1);
                }}
                aria-label="Clear search"
                className="rounded-full p-0.5 text-dark-muted hover:bg-slate-100 hover:text-dark"
              >
                <FiX size={14} />
              </button>
            )}
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="aspect-[3/5] w-full rounded-xl" />
          ))}
        </div>
      ) : loadError && wishlistBooks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-rose-200 bg-white px-4 py-12 text-center">
          <p className="text-sm font-semibold text-rose-700">{loadError}</p>
          <button
            type="button"
            onClick={handleRetry}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-dark transition hover:bg-primary-hover"
          >
            <FiRefreshCw size={14} /> আবার চেষ্টা করুন
          </button>
        </div>
      ) : filtered.length ? (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {visibleBooks.map(book => (
              <BookCard key={book.id} book={book} compact />
            ))}
          </div>
          <Pagination
            variant="minimal"
            ariaLabel="Wishlist pages"
            currentPage={safePage}
            totalPages={totalPages}
            onPageChange={changePage}
          />
        </>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-12 text-center">
          <FiHeart className="mx-auto text-3xl text-primary-shade" />
          <h2 className="mt-3 font-heading text-base font-bold text-dark">
            {wishlistBooks.length ? 'No matching books' : 'Wishlist is empty'}
          </h2>
          <p className="mt-1 text-xs text-dark-muted">
            {wishlistBooks.length
              ? 'Try searching with another book title.'
              : 'Browse books and save your favorites here.'}
          </p>
          {!wishlistBooks.length && (
            <Link
              to="/books"
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-dark transition hover:bg-primary-hover"
            >
              <FiBookOpen size={14} /> Browse Books
            </Link>
          )}
        </div>
      )}
    </>
  );
}

export default Wishlist;
