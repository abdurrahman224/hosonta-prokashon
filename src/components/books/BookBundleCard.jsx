import { useState } from 'react'
import { FiPackage, FiShoppingCart } from 'react-icons/fi'
import toast from 'react-hot-toast'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useCart } from '../../features/cart/useCart'
import useFormat from '../../hooks/useFormat'

function BookBundleCard({ bundle }) {
  const [failedCoverUrl, setFailedCoverUrl] = useState('')
  const { addBundleToCart } = useCart()
  const { formatCurrency, formatNumber } = useFormat()
  const detailsPath = bundle.slug
    ? `/packages/${encodeURIComponent(bundle.slug)}`
    : '/packages'
  const firstBookCover = bundle.items[0]?.coverImageUrl || ''
  const coverUrl =
    bundle.coverImageUrl && failedCoverUrl !== bundle.coverImageUrl
      ? bundle.coverImageUrl
      : firstBookCover && failedCoverUrl !== firstBookCover
        ? firstBookCover
        : ''
  const canAdd = bundle.isAvailable && bundle.maxQuantity > 0

  const handleAdd = () => {
    const result = addBundleToCart(bundle)
    if (result.success) toast.success('বইয়ের প্যাকেজ কার্টে যোগ হয়েছে।')
    else toast.error(result.message)
  }

  return (
    <motion.article
      whileHover={{ y: -8 }}
      whileTap={{ scale: 0.985 }}
      transition={{ duration: 0.2 }}
      className="group/card relative flex h-full w-full max-w-[205px] flex-col overflow-hidden rounded-xl border border-white/20 bg-black shadow-sm transition-shadow duration-300 hover:shadow-xl"
    >
      <Link
        to={detailsPath}
        aria-label={`${bundle.title} প্যাকেজের বিস্তারিত দেখুন`}
        className="relative block aspect-[3/4] overflow-hidden bg-dark-gray"
      >
        {coverUrl ? (
          <img
            src={coverUrl}
            alt={`${bundle.title} প্যাকেজ`}
            loading="lazy"
            onError={() => setFailedCoverUrl(coverUrl)}
            className={`h-full w-full object-cover ${
              canAdd ? '' : 'opacity-60 grayscale'
            }`}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-cream text-primary-hover">
            <FiPackage aria-hidden="true" className="text-4xl" />
          </div>
        )}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-black/20 to-transparent" />

        {bundle.savings > 0 && (
          <span className="pointer-events-none absolute left-2.5 top-2.5 inline-flex items-center rounded-full bg-red-600 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-sm">
            {formatNumber(bundle.savings)}৳ সাশ্রয়
          </span>
        )}
        {!canAdd && (
          <span className="absolute bottom-3 left-3 rounded-full bg-dark/80 px-3 py-1 text-xs font-medium text-white">
            স্টকে নেই
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col bg-black p-3.5 text-white">
        <h3 className="truncate font-heading text-sm font-bold leading-snug sm:text-[15px]">
          <Link
            to={detailsPath}
            className="text-white transition-colors group-hover/card:text-primary hover:text-primary after:absolute after:inset-0 after:content-['']"
          >
            {bundle.title}
          </Link>
        </h3>
        <p className="mt-0.5 truncate text-xs text-white/80 transition-colors group-hover/card:text-primary">
          {formatNumber(bundle.items.length)}টি বইয়ের প্যাকেজ
        </p>
        {bundle.description && (
          <p className="mt-1 line-clamp-1 text-xs leading-relaxed text-white/70 transition-colors group-hover/card:text-primary">
            {bundle.description}
          </p>
        )}

        <div className="mt-auto flex items-center justify-between gap-1.5 pt-3">
          <div className="flex flex-wrap items-baseline gap-x-1.5">
            <span className="font-heading text-base font-bold text-white transition-colors group-hover/card:text-primary">
              {formatCurrency(bundle.bundlePrice)}
            </span>
            {bundle.basePrice > bundle.bundlePrice && (
              <span className="text-[11px] text-white/60 line-through transition-colors group-hover/card:text-primary sm:text-xs">
                {formatCurrency(bundle.basePrice)}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handleAdd}
            disabled={!canAdd}
            aria-label={canAdd ? 'প্যাকেজ কার্টে যোগ করুন' : 'প্যাকেজটি স্টকে নেই'}
            className="relative z-10 inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-dark transition hover:scale-105 hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-dark/10 disabled:text-dark-muted disabled:hover:scale-100 sm:text-sm"
          >
            <FiShoppingCart />
            {/* <span>কার্টে নিন</span> */}
          </button>
        </div>
      </div>
    </motion.article>
  )
}

export default BookBundleCard
