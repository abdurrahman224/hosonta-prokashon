import { useState } from 'react'
import { FiBookOpen, FiShoppingBag } from 'react-icons/fi'
import toast from 'react-hot-toast'
import { Link } from 'react-router-dom'
import { useCart } from '../../features/cart/useCart'
import useFormat from '../../hooks/useFormat'

function BookBundleCard({ bundle }) {
  const [failedCover, setFailedCover] = useState(false)
  const { addBundleToCart } = useCart()
  const { formatCurrency, formatNumber } = useFormat()
  const detailsPath = bundle.slug
    ? `/packages/${encodeURIComponent(bundle.slug)}`
    : '/packages'
  const handleAdd = () => {
    const result = addBundleToCart(bundle)
    if (result.success) toast.success('বইয়ের প্যাকেজ কার্টে যোগ হয়েছে।')
    else toast.error(result.message)
  }

  return (
    <article className="overflow-hidden rounded-2xl border border-dark/10 bg-white shadow-sm">
      <Link
        to={detailsPath}
        aria-label={`${bundle.title} প্যাকেজের বিস্তারিত দেখুন`}
        className="relative block aspect-[16/8] overflow-hidden bg-cream"
      >
        {bundle.coverImageUrl && !failedCover ? (
          <img
            src={bundle.coverImageUrl}
            alt={`${bundle.title} প্যাকেজ`}
            onError={() => setFailedCover(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="grid h-full grid-cols-4 gap-1 bg-cream p-2">
            {bundle.items.slice(0, 4).map((book, index) => (
              <div
                key={book.id}
                className={`overflow-hidden rounded-lg ${bundle.items.length === 3 && index === 2 ? 'col-span-2' : ''}`}
              >
                {book.coverImageUrl ? (
                  <img
                    src={book.coverImageUrl}
                    alt={book.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-dark-muted">
                    <FiBookOpen className="text-2xl" />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
        {bundle.savings > 0 && (
          <span className="absolute right-4 top-4 rounded-full bg-red-600 px-3 py-1 text-xs font-bold text-white shadow">
            ৳{formatNumber(bundle.savings)} ছাড়
          </span>
        )}
      </Link>

      <div className="p-4 sm:p-5">
        <Link
          to={detailsPath}
          className="font-heading text-lg font-bold text-dark transition hover:text-primary-hover"
        >
          {bundle.title}
        </Link>
        {bundle.description && (
          <p className="mt-1 line-clamp-2 text-sm text-dark-muted">
            {bundle.description}
          </p>
        )}
        <ul className="mt-3 space-y-1.5 text-sm text-dark-muted">
          {bundle.items.map((book) => (
            <li key={book.id} className="truncate">
              • {book.title}
            </li>
          ))}
        </ul>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-dark/10 pt-4">
          <div>
            <p className="text-xs text-dark-muted">প্যাকেজ মূল্য</p>
            <p className="font-heading text-xl font-bold text-dark">
              {formatCurrency(bundle.bundlePrice)}
              {bundle.basePrice > bundle.bundlePrice && (
                <span className="ml-2 text-sm font-medium text-dark-muted line-through">
                  {formatCurrency(bundle.basePrice)}
                </span>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={handleAdd}
            disabled={!bundle.isAvailable || bundle.maxQuantity < 1}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-dark hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FiShoppingBag />
            {bundle.isAvailable ? 'প্যাকেজটি নিন' : 'স্টকে নেই'}
          </button>
        </div>
        <Link
          to={detailsPath}
          className="mt-3 inline-flex text-sm font-semibold text-primary-hover hover:underline"
        >
          প্যাকেজের বিস্তারিত দেখুন
        </Link>
      </div>
    </article>
  )
}

export default BookBundleCard
