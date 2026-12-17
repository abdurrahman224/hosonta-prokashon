import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  FiBookOpen,
  FiClock,
  FiPlus,
  FiSearch,
  FiTag,
  FiTrash2,
  FiUser,
} from 'react-icons/fi'
import { createPortal } from 'react-dom'
import toast from 'react-hot-toast'
import { Link } from 'react-router-dom'
import { useCart } from '../../features/cart/useCart'
import { extractAuthorsFromBooks, storefrontApi } from '../../features/storefront/storefrontApi'
import useFormat from '../../hooks/useFormat'
import { getAuthorPath } from '../../utils/authorSlug'
import { getBookPricing } from '../../utils/bookHelpers'
import { getBookPath } from '../../utils/bookSlug'

const SEARCH_HISTORY_KEY = 'hosonta-search-history'
const POPULAR_SEARCHES = [
  'ইসলামি বই',
  'কুরআন',
  'হাদিস',
  'সীরাত',
  'আত্মউন্নয়ন',
  'শিশু-কিশোর',
  'দোয়া',
  'তাফসির',
  'ইতিহাস',
  'নামাজ',
  'রমজান',
  'আকিদা',
]

function readSearchHistory() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(SEARCH_HISTORY_KEY) || '[]')
    return Array.isArray(saved)
      ? saved.filter((term) => typeof term === 'string').slice(0, 8)
      : []
  } catch (error) {
    console.error('সাম্প্রতিক অনুসন্ধান পড়া যায়নি।', error)
    return []
  }
}

function GlobalSearch() {
  const [isOpen, setIsOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [bookResults, setBookResults] = useState([])
  const [magazines, setMagazines] = useState([])
  const [categories, setCategories] = useState([])
  const [availableAuthors, setAvailableAuthors] = useState([])
  const [browseDataLoaded, setBrowseDataLoaded] = useState(false)
  const [isSearching, setIsSearching] = useState(false)
  const [isSuggestionsVisible, setIsSuggestionsVisible] = useState(false)
  const [recentSearches, setRecentSearches] = useState(readSearchHistory)
  const recentSearchesRef = useRef(recentSearches)
  const searchContainerRef = useRef(null)
  const { addToCart } = useCart()
  const { formatCurrency } = useFormat()

  const saveRecentSearch = useCallback((searchTerm) => {
    const term = searchTerm.trim()
    if (!term) return

    const next = [
      term,
      ...recentSearchesRef.current.filter((item) => item.toLowerCase() !== term.toLowerCase()),
    ].slice(0, 8)
    recentSearchesRef.current = next
    setRecentSearches(next)
    try {
      window.localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(next))
    } catch (error) {
      console.error('সাম্প্রতিক অনুসন্ধান সংরক্ষণ করা যায়নি।', error)
    }
  }, [])

  const closeSearch = useCallback(() => {
    saveRecentSearch(query)
    setIsOpen(false)
    setQuery('')
    setBookResults([])
    setMagazines([])
    setIsSuggestionsVisible(false)
  }, [query, saveRecentSearch])

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        closeSearch()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [closeSearch])

  useEffect(() => {
    if (!isOpen) return undefined

    const handleOutsidePointerDown = (event) => {
      if (!searchContainerRef.current?.contains(event.target)) {
        closeSearch()
      }
    }

    document.addEventListener('pointerdown', handleOutsidePointerDown)
    return () => document.removeEventListener('pointerdown', handleOutsidePointerDown)
  }, [isOpen, closeSearch])

  useEffect(() => {
    if (!isOpen || browseDataLoaded) return undefined

    let active = true
    Promise.allSettled([
      storefrontApi.getCategories(),
      storefrontApi.getStoreBooks({ page: 1, limit: 100, sort: 'newest' }),
    ]).then(([categoriesResult, authorsResult]) => {
      if (!active) return

      if (categoriesResult.status === 'fulfilled') {
        const response = categoriesResult.value
        setCategories(
          Array.isArray(response?.flat) && response.flat.length
            ? response.flat
            : Array.isArray(response?.data)
              ? response.data
              : [],
        )
      } else {
        console.error('ক্যাটাগরি লোড করা যায়নি।', categoriesResult.reason)
        toast.error('ক্যাটাগরি লোড করা যায়নি।')
      }

      if (authorsResult.status === 'fulfilled') {
        setAvailableAuthors(extractAuthorsFromBooks(authorsResult.value?.data || []))
      } else {
        console.error('লেখক লোড করা যায়নি।', authorsResult.reason)
        toast.error('লেখক লোড করা যায়নি।')
      }

      setBrowseDataLoaded(true)
    })

    return () => {
      active = false
    }
  }, [browseDataLoaded, isOpen])

  useEffect(() => {
    if (!isOpen) return undefined
    const trimmed = query.trim()
    if (!trimmed) return undefined

    let active = true
    const timer = window.setTimeout(() => {
      setIsSearching(true)
      Promise.all([
        storefrontApi.getStoreBooks({ search: trimmed, page: 1, limit: 8 }).catch(() => ({ data: [] })),
        storefrontApi.getMagazines({ page: 1, limit: 20 }).catch(() => ({ data: [] })),
      ])
        .then(([booksRes, magRes]) => {
          if (!active) return
          setBookResults(Array.isArray(booksRes?.data) ? booksRes.data : [])
          const needle = trimmed.toLowerCase()
          const allMags = Array.isArray(magRes?.data) ? magRes.data : []
          setMagazines(
            allMags.filter((magazine) =>
              `${magazine.title || ''} ${magazine.excerpt || ''} ${magazine.category || ''}`
                .toLowerCase()
                .includes(needle),
            ),
          )
        })
        .finally(() => {
          if (active) setIsSearching(false)
        })
    }, 220)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [isOpen, query])

  const categoryResults = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return []
    const matches = categories
      .filter((category) =>
        `${category.nameBn || ''} ${category.nameEn || ''} ${category.slug || ''}`
          .toLowerCase()
          .includes(needle),
      )
    const uniqueMatches = new Map()
    matches.forEach((category) => {
      const label = category.nameBn || category.nameEn || category.slug
      const key = String(label).toLowerCase()
      const existing = uniqueMatches.get(key)
      if (!existing || Number(category.bookCount) > Number(existing.bookCount)) {
        uniqueMatches.set(key, category)
      }
    })
    return Array.from(uniqueMatches.values()).slice(0, 6)
  }, [categories, query])

  const authorResults = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return []

    const candidates = new Map()
    const matchingAuthors = [...availableAuthors, ...extractAuthorsFromBooks(bookResults)]
    matchingAuthors.forEach((author) => {
      const name = author.name?.bn || author.name?.en || author.name || ''
      const bio = author.bio || ''
      if (!`${name} ${bio}`.toLowerCase().includes(needle)) return
      const key = String(author.id || name).toLowerCase()
      if (!candidates.has(key)) candidates.set(key, author)
    })
    return Array.from(candidates.values()).slice(0, 6)
  }, [availableAuthors, bookResults, query])

  const clearRecentSearches = () => {
    setRecentSearches([])
    recentSearchesRef.current = []
    try {
      window.localStorage.removeItem(SEARCH_HISTORY_KEY)
    } catch (error) {
      console.error('সাম্প্রতিক অনুসন্ধান মুছে ফেলা যায়নি।', error)
    }
  }

  const selectSearchTerm = (term) => {
    setQuery(term)
    setBookResults([])
    setMagazines([])
    saveRecentSearch(term)
  }

  const hasQuery = query.trim().length > 0
  const hasResults =
    bookResults.length || categoryResults.length || authorResults.length || magazines.length

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="rounded-md p-2 text-xl text-white/80 transition hover:bg-white/10 hover:text-primary"
        aria-label="সার্চ খুলুন"
      >
        <FiSearch />
      </button>

      {isOpen &&
        createPortal(
          <div className="fixed inset-0 z-[140] bg-dark/20 px-4 py-6 backdrop-blur-sm sm:px-6 sm:py-12">
            <div
              ref={searchContainerRef}
              role="dialog"
              aria-modal="true"
              aria-label="সার্চ"
              className="mx-auto max-w-3xl space-y-[6px]"
            >
              <div className="rounded-xl bg-white p-3 shadow-xl">
                <div
                  className="relative"
                  onMouseEnter={() => setIsSuggestionsVisible(true)}
                >
                  <FiSearch
                    aria-hidden="true"
                    className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-dark-muted"
                  />
                  <input
                    type="text"
                    value={query}
                    onChange={(event) => {
                      const value = event.target.value
                      setQuery(value)
                      setIsSearching(Boolean(value.trim()))
                      setBookResults([])
                      setMagazines([])
                      if (!value.trim()) {
                        setIsSearching(false)
                      }
                    }}
                    onFocus={() => setIsSuggestionsVisible(true)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && query.trim()) {
                        saveRecentSearch(query)
                      }
                    }}
                    placeholder="অনুসন্ধান করুন..."
                    aria-label="অনুসন্ধান করুন..."
                    aria-expanded={!hasQuery && isSuggestionsVisible}
                    autoFocus
                    className="w-full rounded-lg border border-dark/10 bg-white py-2.5 pl-11 pr-4 text-dark outline-none transition placeholder:text-dark-light focus:border-primary focus:ring-2 focus:ring-primary/20"
                  />
                </div>
              </div>

              {!hasQuery && isSuggestionsVisible && (
                <div className="max-h-[65vh] overflow-y-auto rounded-xl bg-white p-3 shadow-xl">
                  <section>
                    <div className="mb-3 flex items-center justify-between">
                      <h2 className="font-heading font-semibold text-dark">সাম্প্রতিক অনুসন্ধান</h2>
                      {recentSearches.length > 0 && (
                        <button
                          type="button"
                          onClick={clearRecentSearches}
                          className="rounded-md p-2 text-dark-muted transition hover:bg-dark/5 hover:text-primary-hover"
                          aria-label="সাম্প্রতিক অনুসন্ধান মুছুন"
                          title="সব মুছুন"
                        >
                          <FiTrash2 />
                        </button>
                      )}
                    </div>
                    {recentSearches.length > 0 ? (
                      <ul className="space-y-1">
                        {recentSearches.map((term) => (
                          <li key={term}>
                            <button
                              type="button"
                              onClick={() => selectSearchTerm(term)}
                              className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm text-dark transition hover:bg-dark/5"
                            >
                              <FiClock className="shrink-0 text-dark-muted" />
                              <span>{term}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="px-2 py-2 text-sm text-dark-muted">
                        আপনার সাম্প্রতিক অনুসন্ধান এখানে দেখা যাবে
                      </p>
                    )}
                  </section>

                  <section className="mt-4 border-t border-dark/10 pt-4">
                    <h2 className="mb-3 font-heading font-semibold text-dark">এখন জনপ্রিয়</h2>
                    <div className="flex flex-wrap gap-2">
                      {POPULAR_SEARCHES.map((term) => (
                        <button
                          key={term}
                          type="button"
                          onClick={() => selectSearchTerm(term)}
                          className="rounded-full border border-dark/10 bg-white px-3 py-2 text-sm text-dark transition hover:border-dark/20 hover:bg-dark/5"
                        >
                          {term}
                        </button>
                      ))}
                    </div>
                  </section>
                </div>
              )}

              {hasQuery && (
                <div className="max-h-[65vh] overflow-y-auto rounded-xl bg-white p-5 shadow-xl">
                  {(isSearching || !browseDataLoaded) && !hasResults && (
                    <p className="py-10 text-center text-dark-muted">খোঁজা হচ্ছে...</p>
                  )}
                  {!isSearching && browseDataLoaded && !hasResults && (
                    <p className="py-10 text-center text-dark-muted">কিছু পাওয়া যায়নি</p>
                  )}
                  {bookResults.length > 0 && (
                    <BookResultGroup
                      items={bookResults.slice(0, 6)}
                      formatCurrency={formatCurrency}
                      addToCart={addToCart}
                      onSelect={closeSearch}
                    />
                  )}
                  {categoryResults.length > 0 && (
                    <ResultGroup
                      title="ক্যাটাগরি"
                      icon={<FiTag />}
                      items={categoryResults.map((category) => ({
                        id: category.id,
                        title: category.nameBn || category.nameEn || category.slug,
                        subtitle: `${category.bookCount}টি বই`,
                        to: `/categories/${encodeURIComponent(category.slug || category.nameBn || category.nameEn)}`,
                      }))}
                      onSelect={closeSearch}
                    />
                  )}
                  {authorResults.length > 0 && (
                    <ResultGroup
                      title="লেখক"
                      icon={<FiUser />}
                      items={authorResults.slice(0, 4).map((author) => ({
                        id: author.id,
                        title: author.name?.bn || author.name?.en || author.name,
                        subtitle: `${author.booksCount}টি বই`,
                        to: getAuthorPath(author),
                      }))}
                      onSelect={closeSearch}
                    />
                  )}
                  {magazines.length > 0 && (
                    <ResultGroup
                      title="Magazine"
                      icon={<FiSearch />}
                      items={magazines.slice(0, 4).map((magazine) => ({
                        id: magazine.id,
                        title: magazine.title?.bn || magazine.title,
                        subtitle: magazine.category?.bn || magazine.category,
                        to: `/magazine/${encodeURIComponent(magazine.id)}`,
                      }))}
                      onSelect={closeSearch}
                    />
                  )}
                </div>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}

function BookResultGroup({ items, formatCurrency, addToCart, onSelect }) {
  return (
    <section>
      <h2 className="mb-3 flex items-center gap-2 font-heading font-semibold text-dark">
        <FiBookOpen className="text-primary-hover" />
        বই
      </h2>
      <div className="divide-y divide-dark/10 overflow-hidden rounded-lg border border-dark/10 bg-white">
        {items.map((book) => {
          const title = book.title?.bn || book.title
          const author = book.authorName || book.author
          const publisher = book.publisher?.bn || book.publisher
          const price = getBookPricing(book).sellingPrice
          const isOutOfStock = Number(book.stock ?? 0) <= 0

          return (
            <div key={book.id} className="flex items-center gap-3 px-3 py-3 transition hover:bg-dark/[0.03] sm:gap-4">
              <Link
                to={getBookPath(book)}
                onClick={onSelect}
                className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4"
              >
                {book.cover ? (
                  <img
                    src={book.cover}
                    alt={title}
                    loading="lazy"
                    className="h-16 w-12 shrink-0 rounded-md object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-12 shrink-0 items-center justify-center rounded-md bg-white text-primary-hover">
                    <FiBookOpen aria-hidden="true" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="line-clamp-1 font-heading font-semibold text-dark">{title}</p>
                  <p className="mt-1 line-clamp-1 text-xs text-dark-muted">
                    {[author, publisher].filter(Boolean).join(' • ')}
                  </p>
                  <p className="mt-1 font-heading text-sm font-bold text-primary-hover">
                    {formatCurrency(price)}
                  </p>
                </div>
              </Link>
              <button
                type="button"
                disabled={isOutOfStock}
                onClick={() => {
                  const result = addToCart(book)
                  if (result.success) toast.success('কার্টে যোগ হয়েছে।')
                  else toast.error(result.message)
                }}
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-primary px-2.5 py-2 text-xs font-semibold text-primary-hover transition hover:bg-primary hover:text-white disabled:cursor-not-allowed disabled:opacity-50 sm:px-3 sm:text-sm"
              >
                <FiPlus aria-hidden="true" />
                <span>{isOutOfStock ? 'স্টকে নেই' : 'কার্টে যোগ'}</span>
              </button>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function ResultGroup({ title, icon, items, onSelect }) {
  return (
    <section className="mt-5">
      <h2 className="mb-2 flex items-center gap-2 font-heading font-semibold text-dark">
        <span className="text-primary-hover">{icon}</span>
        {title}
      </h2>
      <div className="divide-y divide-dark/10 rounded-lg border border-dark/10 bg-white">
        {items.map((item) => (
          <Link
            key={item.id}
            to={item.to}
            onClick={onSelect}
            className="block px-4 py-3 transition hover:bg-dark/[0.03]"
          >
            <p className="font-semibold text-dark">{item.title}</p>
            <p className="mt-1 line-clamp-1 text-sm text-dark-muted">{item.subtitle}</p>
          </Link>
        ))}
      </div>
    </section>
  )
}

export default GlobalSearch
