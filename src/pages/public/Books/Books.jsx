import { useCallback, useEffect, useMemo, useState } from 'react';
import { FiBookOpen, FiSearch } from 'react-icons/fi';
import { useSearchParams } from 'react-router-dom';
import BookRow from '../../../components/books/BookRow';
import Pagination, { paginateItems } from '../../../components/common/Pagination';
import { BookCardSkeleton } from '../../../components/common/Skeleton';
import FilterSidebar from '../../../components/filters/FilterSidebar';
import {
  ActiveFilterChips,
  FilterButton,
  FilterDrawer,
  FilterPanel,
} from '../../../components/filters/FilterComponents';
import {
  buildActiveChips,
  withCounts,
} from '../../../components/filters/FilterUtils';
import { storefrontApi } from '../../../features/storefront/storefrontApi';
import useFormat from '../../../hooks/useFormat';
import useSearch from '../../../hooks/useSearch';
import { bookHasCategory, getBookPricing } from '../../../utils/bookHelpers';
import { getLocalizedValue } from '../../../utils/i18n';

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

function setOrDelete(params, name, value) {
  if (value === '' || value === null || value === undefined) {
    params.delete(name);
  } else {
    params.set(name, String(value));
  }
}

function useUrlFilters(schema) {
  const [searchParams, setSearchParams] = useSearchParams();

  const values = useMemo(
    () =>
      Object.fromEntries(
        schema.map(item =>
          item.type === 'range'
            ? [
                item.key,
                [
                  clamp(
                    Number(searchParams.get(`${item.key}Min`)) || item.min,
                    item.min,
                    item.max,
                  ),
                  clamp(
                    Number(searchParams.get(`${item.key}Max`)) || item.max,
                    item.min,
                    item.max,
                  ),
                ],
              ]
            : [item.key, searchParams.get(item.key) ?? ''],
        ),
      ),
    [schema, searchParams],
  );

  const apply = useCallback(
    mutate => {
      const next = new URLSearchParams(searchParams);
      mutate(next);
      next.delete('page');
      setSearchParams(next);
    },
    [searchParams, setSearchParams],
  );

  const setValue = useCallback(
    (key, value) =>
      apply(next => {
        const item = schema.find(entry => entry.key === key);
        if (!item) return;
        if (item.type === 'range') {
          const [low, high] = value;
          setOrDelete(next, `${key}Min`, low > item.min ? low : '');
          setOrDelete(next, `${key}Max`, high < item.max ? high : '');
        } else {
          setOrDelete(next, key, value);
        }
      }),
    [apply, schema],
  );

  const clearValue = useCallback(
    key => {
      const item = schema.find(entry => entry.key === key);
      if (item)
        setValue(key, item.type === 'range' ? [item.min, item.max] : '');
    },
    [schema, setValue],
  );

  const reset = useCallback(
    () =>
      apply(next =>
        schema.forEach(item => {
          if (item.type === 'range') {
            next.delete(`${item.key}Min`);
            next.delete(`${item.key}Max`);
          } else {
            next.delete(item.key);
          }
        }),
      ),
    [apply, schema],
  );

  return { values, setValue, clearValue, reset, searchParams, setSearchParams };
}

const booksPerPage = 12;
const searchKeys = [
  'title',
  'author',
  'category',
  'publisher',
  'subject',
  'description',
];

const SORT_MAP = {
  new: 'newest',
  'price-low': 'price_asc',
  'price-high': 'price_desc',
  'rating-high': 'popular',
};

function publisherOf(book) {
  return getLocalizedValue(book.publisher);
}

function Books() {
  const [isLoading, setIsLoading] = useState(true);
  const [apiBooks, setApiBooks] = useState([]);
  const [apiCategories, setApiCategories] = useState([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  const { formatNumber } = useFormat();

  const [urlParams] = useSearchParams();
  const query = urlParams.get('q') ?? '';
  const sort = urlParams.get('sort') ?? 'new';
  const requestedPage = Number(urlParams.get('page')) || 1;
  const apiSort = SORT_MAP[sort] || 'newest';

  useEffect(() => {
    let active = true;
    storefrontApi
      .getCategories()
      .then(res => {
        if (!active) return;
        const list = Array.isArray(res?.flat) && res.flat.length
          ? res.flat
          : Array.isArray(res?.data)
            ? res.data
            : [];
        setApiCategories(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    storefrontApi
      .getStoreBooks({ page: 1, limit: 100, sort: apiSort })
      .then(res => {
        if (!active) return;
        if (Array.isArray(res?.data)) {
          setApiBooks(res.data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [apiSort]);

  const activeCatalog = apiBooks;

  const priceMax = useMemo(
    () =>
      Math.ceil(
        Math.max(
          0,
          ...activeCatalog.map(book => getBookPricing(book).sellingPrice || 0),
        ) / 100,
      ) * 100 || 1000,
    [activeCatalog],
  );

  const filterSchema = useMemo(
    () => [
      { key: 'price', type: 'range', min: 0, max: priceMax },
      { key: 'publisher', type: 'options' },
      { key: 'category', type: 'options' },
      { key: 'author', type: 'options' },
    ],
    [priceMax],
  );

  const { values, setValue, clearValue, reset, searchParams, setSearchParams } =
    useUrlFilters(filterSchema);

  const availableCategories = useMemo(
    () =>
      apiCategories.map(c => ({
        id: String(c.id),
        label: c.nameBn || c.nameEn || c.slug,
      })),
    [apiCategories],
  );

  const authorOptions = useMemo(() => {
    const seen = new Map();
    apiBooks.forEach(book => {
      const label = book.authorName || book.author;
      const id = String(book.authorId || label || '');
      if (id && label && !seen.has(id)) {
        seen.set(id, { id, label });
      }
    });
    return Array.from(seen.values());
  }, [apiBooks]);

  const publisherOptions = useMemo(
    () =>
      [...new Set(activeCatalog.map(publisherOf).filter(Boolean))].map(name => ({
        id: name,
        label: name,
      })),
    [activeCatalog],
  );

  const { results: searchedBooks } = useSearch(
    activeCatalog,
    searchKeys,
    query,
  );

  const matches = useCallback(
    (book, skip) => {
      if (
        skip !== 'category' &&
        values.category &&
        String(book.categoryId || '') !== String(values.category) &&
        !bookHasCategory(book, values.category)
      )
        return false;
      if (skip !== 'author' && values.author) {
        const needle = String(values.author).toLowerCase();
        const bookAuthorId = String(book.authorId || '').toLowerCase();
        const bookAuthorName = String(book.authorName || book.author || '').toLowerCase();
        if (bookAuthorId !== needle && bookAuthorName !== needle) return false;
      }
      if (
        skip !== 'publisher' &&
        values.publisher &&
        publisherOf(book) !== values.publisher
      )
        return false;
      if (skip !== 'price') {
        const price = getBookPricing(book).sellingPrice;
        if (price < values.price[0] || price > values.price[1]) return false;
      }
      return true;
    },
    [values],
  );

  const filteredBooks = useMemo(() => {
    const filtered = searchedBooks.filter(book => matches(book));

    return [...filtered].sort((firstBook, secondBook) => {
      if (sort === 'price-low')
        return (
          getBookPricing(firstBook).sellingPrice -
          getBookPricing(secondBook).sellingPrice
        );
      if (sort === 'price-high')
        return (
          getBookPricing(secondBook).sellingPrice -
          getBookPricing(firstBook).sellingPrice
        );
      if (sort === 'rating-high') {
        const ratingDiff =
          Number(secondBook.rating?.averageRating ?? 0) -
          Number(firstBook.rating?.averageRating ?? 0);
        if (ratingDiff !== 0) return ratingDiff;
      }
      return (
        new Date(secondBook.publishedAt ?? secondBook.createdAt ?? 0) -
        new Date(firstBook.publishedAt ?? firstBook.createdAt ?? 0)
      );
    });
  }, [matches, searchedBooks, sort]);

  const sections = useMemo(() => {
    const countBy = (skip, keyOf) => {
      const map = new Map();
      searchedBooks.forEach(book => {
        if (!matches(book, skip)) return;
        const key = keyOf(book);
        if (key) map.set(key, (map.get(key) ?? 0) + 1);
      });
      return map;
    };

    return [
      {
        key: 'price',
        type: 'range',
        title: 'Price Range',
        min: 0,
        max: priceMax,
        prefix: '৳',
      },
      {
        key: 'publisher',
        type: 'options',
        title: 'Publisher',
        options: withCounts(
          publisherOptions,
          countBy('publisher', publisherOf),
          values.publisher,
        ),
      },
      {
        key: 'category',
        type: 'options',
        title: 'Category',
        options: withCounts(
          availableCategories,
          countBy('category', book => String(book.categoryId || '')),
          values.category,
        ),
      },
      {
        key: 'author',
        type: 'options',
        title: 'Author',
        options: withCounts(
          authorOptions,
          countBy('author', book =>
            String(book.authorId || book.authorName || book.author || ''),
          ),
          values.author,
        ),
      },
    ];
  }, [
    authorOptions,
    availableCategories,
    matches,
    priceMax,
    publisherOptions,
    searchedBooks,
    values.author,
    values.category,
    values.publisher,
  ]);

  const chips = buildActiveChips(sections, values, formatNumber);

  const {
    items: visibleBooks,
    currentPage,
    totalPages,
  } = paginateItems(filteredBooks, requestedPage, booksPerPage);

  const updateParam = (name, value, resetPage = true) => {
    const nextParams = new URLSearchParams(searchParams);
    if (value) {
      nextParams.set(name, value);
    } else {
      nextParams.delete(name);
    }
    if (resetPage) nextParams.delete('page');
    setSearchParams(nextParams);
  };

  const panel = (
    <FilterPanel sections={sections} values={values} onChange={setValue} />
  );

  return (
    <div className="bg-white">
      <main className="mx-auto max-w-7xl px-4 py-6 md:px-8 md:py-12">
        <div className="grid gap-6 lg:grid-cols-[17.5rem_minmax(0,1fr)] lg:gap-8">
          <FilterSidebar activeCount={chips.length} onReset={reset}>
            {panel}
          </FilterSidebar>

          <section className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-dark-muted">
                {filteredBooks.length} published books
              </p>

              <div className="flex justify-center items-center gap-2">
                <FilterButton
                  onClick={() => setDrawerOpen(true)}
                  activeCount={chips.length}
                />
                <select
                  aria-label="Sort books"
                  value={sort}
                  onChange={event => updateParam('sort', event.target.value)}
                  className="min-w-0 rounded-lg border border-dark/10 bg-white px-3 py-1.5 text-sm text-dark focus-visible:outline-none md:px-4"
                >
                  <option value="new">Newest First</option>
                  <option value="price-low">Price: Low to High</option>
                  <option value="price-high">Price: High to Low</option>
                  <option value="rating-high">Top Rated</option>
                </select>
              </div>
            </div>

            {chips.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <ActiveFilterChips chips={chips} onRemove={clearValue} />
              </div>
            )}

            {isLoading ? (
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
                {Array.from({ length: booksPerPage }, (_, index) => (
                  <BookCardSkeleton key={index} compact />
                ))}
              </div>
            ) : visibleBooks.length > 0 ? (
              <>
                <BookRow items={visibleBooks} />
                <Pagination
                  variant="minimal"
                  ariaLabel="Book pages"
                  currentPage={currentPage}
                  totalPages={totalPages}
                  onPageChange={page =>
                    updateParam('page', String(page), false)
                  }
                />
              </>
            ) : (
              <EmptyState onReset={() => setSearchParams({})} />
            )}
          </section>
        </div>
      </main>

      <FilterDrawer
        open={drawerOpen}
        onClose={closeDrawer}
        activeCount={chips.length}
        onReset={reset}
        resultLabel={`View ${filteredBooks.length} books`}
      >
        {panel}
      </FilterDrawer>
    </div>
  );
}

function EmptyState({ onReset }) {
  return (
    <div className="mx-auto mt-8 max-w-lg rounded-xl border border-dashed border-dark/20 bg-white px-6 py-16 text-center">
      <FiBookOpen className="mx-auto text-4xl text-primary-hover" />
      <h2 className="mt-5 font-heading text-2xl font-bold text-dark">
        No books found
      </h2>
      <p className="mt-3 leading-7 text-dark-muted">
        আপনার সার্চ বা ফিল্টার পরিবর্তন করে আবার চেষ্টা করুন।
      </p>
      <button
        type="button"
        onClick={onReset}
        className="mt-6 inline-flex items-center gap-2 rounded-md bg-dark px-5 py-3 font-semibold text-white transition hover:bg-dark-gray"
      >
        <FiSearch /> সব বই দেখুন
      </button>
    </div>
  );
}

export default Books;
