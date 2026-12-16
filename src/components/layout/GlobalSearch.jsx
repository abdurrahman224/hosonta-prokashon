import { useEffect, useMemo, useState } from 'react'
import { FiBookOpen, FiSearch, FiUser, FiX } from 'react-icons/fi'
import { Link } from 'react-router-dom'
import SearchBar from '../common/SearchBar'
import { extractAuthorsFromBooks, storefrontApi } from '../../features/storefront/storefrontApi'
import useFormat from '../../hooks/useFormat'
import { getBookPricing } from '../../utils/bookHelpers'
import { getBookPath } from '../../utils/bookSlug'

function GlobalSearch() {
  const [isOpen, setIsOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [bookResults, setBookResults] = useState([])
  const [magazines, setMagazines] = useState([])
  const [isSearching, setIsSearching] = useState(false)
  const { formatCurrency } = useFormat()

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  useEffect(() => {
    if (!isOpen) return undefined
    const trimmed = query.trim()
    if (!trimmed) {
      return undefined
    }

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
            allMags.filter((m) =>
              `${m.title || ''} ${m.excerpt || ''} ${m.category || ''}`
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

  const authorResults = useMemo(
    () => (query.trim() ? extractAuthorsFromBooks(bookResults) : []),
    [bookResults, query],
  )

  const closeSearch = () => {
    setIsOpen(false)
    setQuery('')
    setBookResults([])
    setMagazines([])
  }

  const hasQuery = query.trim().length > 0
  const displayedBooks = hasQuery ? bookResults : []
  const displayedMags = hasQuery ? magazines : []
  const hasResults = displayedBooks.length || authorResults.length || displayedMags.length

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

      {isOpen && (
        <div
          className="fixed inset-0 z-[70] bg-dark/70 px-4 py-6 backdrop-blur-sm sm:px-6 sm:py-12"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeSearch()
            }
          }}
        >
          <div className="mx-auto max-w-2xl overflow-hidden rounded-xl bg-cream shadow-2xl">
            <div className="flex items-center gap-3 border-b border-dark/10 bg-white p-4">
              <SearchBar
                value={query}
                onChange={(val) => {
                  setQuery(val)
                  if (!val.trim()) {
                    setBookResults([])
                    setMagazines([])
                  }
                }}
                placeholder="বই, লেখক বা ব্লগ খুঁজুন..."
                className="flex-1"
                autoFocus
              />
              <button
                type="button"
                onClick={closeSearch}
                className="rounded-md p-2 text-xl text-dark-muted transition hover:bg-dark/10 hover:text-dark"
                aria-label="সার্চ বন্ধ করুন"
              >
                <FiX />
              </button>
            </div>

            {hasQuery && (
              <div className="max-h-[65vh] overflow-y-auto p-4">
                {isSearching && !hasResults && (
                  <p className="py-10 text-center text-dark-muted">
                    খোঁজা হচ্ছে...
                  </p>
                )}
                {!isSearching && !hasResults && (
                  <p className="py-10 text-center text-dark-muted">
                    কিছু পাওয়া যায়নি
                  </p>
                )}
                {displayedBooks.length > 0 && (
                  <ResultGroup
                    title="বই"
                    icon={<FiBookOpen />}
                    items={displayedBooks.slice(0, 4).map((book) => {
                      const bookTitle = book.title?.bn || book.title
                      return {
                        id: book.id,
                        title: bookTitle,
                        subtitle: `লেখক: ${book.authorName || book.author} • ${formatCurrency(getBookPricing(book).sellingPrice)}`,
                        to: getBookPath(book),
                      }
                    })}
                    onSelect={closeSearch}
                  />
                )}
                {authorResults.length > 0 && (
                  <ResultGroup
                    title="লেখক"
                    icon={<FiUser />}
                    items={authorResults.slice(0, 4).map((author) => {
                      const authorName = author.name?.bn || author.name
                      return {
                        id: author.id,
                        title: authorName,
                        subtitle: `${author.booksCount}টি বই`,
                        to: `/books?author=${encodeURIComponent(author.id)}`,
                      }
                    })}
                    onSelect={closeSearch}
                  />
                )}
                {displayedMags.length > 0 && (
                  <ResultGroup
                    title="Magazine"
                    icon={<FiSearch />}
                    items={displayedMags.slice(0, 4).map((magazine) => {
                      const magazineTitle = magazine.title?.bn || magazine.title
                      return {
                        id: magazine.id,
                        title: magazineTitle,
                        subtitle: magazine.category?.bn || magazine.category,
                        to: `/magazine/${encodeURIComponent(magazine.id)}`,
                      }
                    })}
                    onSelect={closeSearch}
                  />
                )}
              </div>
            )}
            {!hasQuery && (
              <p className="px-5 py-8 text-center text-sm text-dark-muted">
                বই, লেখক অথবা Magazine-এর নাম লিখে খুঁজুন
              </p>
            )}
          </div>
        </div>
      )}
    </>
  )
}

function ResultGroup({ title, icon, items, onSelect }) {
  return (
    <section className="mb-5 last:mb-0">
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
            className="block px-4 py-3 transition hover:bg-primary/10"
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
