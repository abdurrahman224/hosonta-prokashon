import { useEffect, useRef, useState } from 'react'
import { FiChevronRight } from 'react-icons/fi'
import { Link } from 'react-router-dom'
import { HomeCircleCarouselSkeleton } from '../../../components/common/Skeleton'
import { extractAuthorsFromBooks, storefrontApi } from '../../../features/storefront/storefrontApi'

function CircleItem({ item }) {
  const [failed, setFailed] = useState(false)

  return (
    <Link to={item.to} title={item.label} className="group flex w-[72px] shrink-0 snap-start flex-col items-center gap-1.5 sm:w-24 lg:gap-3 py-1.5">
      <span className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-full bg-slate-100 ring-1 ring-slate-200/70 transition group-hover:ring-primary">
        {item.image && !failed ? (
          <img src={item.image} alt={item.label} loading="lazy" onError={() => setFailed(true)} className="h-full w-full object-cover" />
        ) : (
          <span className="font-heading text-xl font-semibold text-slate-400 sm:text-3xl">{item.label.charAt(0)}</span>
        )}
      </span>
      <span className="w-full truncate text-center text-[11px] text-slate-700 transition group-hover:text-primary-hover sm:text-sm">{item.label}</span>
    </Link>
  )
}

function AuthorSection() {
  const scroller = useRef(null)
  const [items, setItems] = useState([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let active = true
    storefrontApi
      .getStoreBooks({ page: 1, limit: 50, sort: 'newest' })
      .then((res) => {
        if (!active) return
        const rows = Array.isArray(res?.data) ? res.data : []
        const authors = extractAuthorsFromBooks(rows).map((author) => ({
          key: author.id,
          label: author.name,
          image: author.photo || null,
          to: `/books?author=${encodeURIComponent(author.id)}`,
        }))
        setItems(authors)
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  if (isLoading) return <HomeCircleCarouselSkeleton paddingClass="md:py-4" />
  if (!items.length) return null

  const scrollNext = () => {
    scroller.current?.scrollBy({ left: scroller.current.clientWidth * 0.8, behavior: 'smooth' })
  }

  return (
    <section className="bg-cream px-3.5  md:px-6 md:py-4">
      <div className="mx-auto max-w-7xl">
        <div className="flex items-end justify-between gap-5">
          <h2 className="font-heading text-sm md:text-base font-semibold text-slate-950 ">লেখক</h2>
          <Link to="/authors" className="shrink-0 text-xs font-medium text-red-600 underline underline-offset-2 md:text-sm">সবগুলো দেখুন</Link>
        </div>
        <div className="relative mt-3">
          <div ref={scroller} className="flex snap-x gap-3 overflow-x-auto pb-1 sm:gap-5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {items.map((item) => <CircleItem key={item.key} item={item} />)}
          </div>
          <button type="button" onClick={scrollNext} aria-label="পরেরগুলো দেখুন" className="absolute right-0 top-8 hidden h-10 w-10 items-center justify-center rounded-full bg-white text-slate-700 shadow-md transition hover:text-primary-hover md:flex lg:top-14">
            <FiChevronRight />
          </button>
        </div>
      </div>
    </section>
  )
}

export default AuthorSection
