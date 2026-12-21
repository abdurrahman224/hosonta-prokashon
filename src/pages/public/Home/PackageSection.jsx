import { useCallback, useEffect, useRef, useState } from 'react'
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi'
import { Link } from 'react-router-dom'
import BookBundleCard from '../../../components/books/BookBundleCard'
import { storefrontApi } from '../../../features/storefront/storefrontApi'

function PackageSection() {
  const [bundles, setBundles] = useState([])
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)
  const scrollerRef = useRef(null)

  useEffect(() => {
    let active = true
    storefrontApi
      .getStoreBundles()
      .then((response) => {
        if (active) setBundles(Array.isArray(response?.data) ? response.data : [])
      })
      .catch(() => {
        if (active) setBundles([])
      })
    return () => {
      active = false
    }
  }, [])

  const checkScroll = useCallback(() => {
    const element = scrollerRef.current
    if (!element) return
    setCanScrollLeft(element.scrollLeft > 10)
    setCanScrollRight(element.scrollLeft + element.clientWidth < element.scrollWidth - 10)
  }, [])

  useEffect(() => {
    checkScroll()
    const element = scrollerRef.current
    if (!element) return undefined

    element.addEventListener('scroll', checkScroll, { passive: true })
    window.addEventListener('resize', checkScroll)
    const firstCheck = window.setTimeout(checkScroll, 100)
    const secondCheck = window.setTimeout(checkScroll, 400)

    return () => {
      element.removeEventListener('scroll', checkScroll)
      window.removeEventListener('resize', checkScroll)
      window.clearTimeout(firstCheck)
      window.clearTimeout(secondCheck)
    }
  }, [bundles, checkScroll])

  const scrollBundles = (direction) => {
    const element = scrollerRef.current
    if (!element) return
    element.scrollBy({
      left: direction === 'left' ? -element.clientWidth * 0.75 : element.clientWidth * 0.75,
      behavior: 'smooth',
    })
  }

  if (!bundles.length) return null

  return (
    <section className="bg-cream px-3.5 py-3 md:px-6">
      <div className="mx-auto max-w-7xl">
        <div className="flex items-end justify-between gap-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-primary-hover">
              বিশেষ ছাড়
            </p>
            <h2 className="mt-1 font-heading text-sm font-semibold text-slate-950 md:text-base">
              বইয়ের সাশ্রয়ী প্যাকেজ
            </h2>
          </div>
          <Link to="/packages" className="shrink-0 text-xs font-semibold text-dark transition hover:text-primary-hover md:text-base">
            সব প্যাকেজ দেখুন
          </Link>
        </div>
        <div className="relative mt-3.5">
          {canScrollLeft && (
            <button
              type="button"
              onClick={() => scrollBundles('left')}
              aria-label="আগের প্যাকেজগুলো দেখুন"
              className="absolute -left-2 top-1/2 z-20 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white text-dark shadow-md ring-1 ring-dark/10 transition hover:scale-105 hover:bg-primary md:flex sm:-left-4"
            >
              <FiChevronLeft className="text-xl" />
            </button>
          )}

          <div
            ref={scrollerRef}
            className="flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pb-3 pt-1.5 scroll-smooth [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-4"
          >
            {bundles.map((bundle) => (
              <div
                key={bundle.id}
                className="w-[145px] shrink-0 snap-start sm:w-[170px] md:w-[190px] lg:w-[205px]"
              >
                <BookBundleCard bundle={bundle} />
              </div>
            ))}
          </div>

          {canScrollRight && (
            <button
              type="button"
              onClick={() => scrollBundles('right')}
              aria-label="পরের প্যাকেজগুলো দেখুন"
              className="absolute -right-2 top-1/2 z-20 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white text-dark shadow-md ring-1 ring-dark/10 transition hover:scale-105 hover:bg-primary md:flex sm:-right-4"
            >
              <FiChevronRight className="text-xl" />
            </button>
          )}
        </div>
      </div>
    </section>
  )
}

export default PackageSection
