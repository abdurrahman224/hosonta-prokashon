import { useCallback, useEffect, useRef, useState } from 'react'
import {
  FiArrowLeft,
  FiBookOpen,
  FiCheckCircle,
  FiMinus,
  FiPackage,
  FiPlus,
  FiShoppingBag,
} from 'react-icons/fi'
import toast from 'react-hot-toast'
import { Link, useParams } from 'react-router-dom'
import RatingSummary from '../../components/reviews/RatingSummary'
import ReviewForm from '../../components/reviews/ReviewForm'
import ReviewList, {
  ReviewListSkeleton,
} from '../../components/reviews/ReviewList'
import { useAuth } from '../../features/auth/useAuth'
import { useCart } from '../../features/cart/useCart'
import { userApi } from '../../features/dashboard/user/userApi'
import { storefrontApi } from '../../features/storefront/storefrontApi'
import { getAccessToken } from '../../services/apiClient'
import useFormat from '../../hooks/useFormat'
import { getBookPricing } from '../../utils/bookHelpers'
import { getBookPath } from '../../utils/bookSlug'
import { track } from '../../pixel'

function BookPackageDetails() {
  const { slug } = useParams()
  const [packageState, setPackageState] = useState({
    loadedSlug: '',
    bundle: null,
    error: '',
  })
  const [quantity, setQuantity] = useState(1)
  const [reviewState, setReviewState] = useState({
    bundleId: '',
    reviews: [],
    summary: null,
    ownReview: null,
    loading: true,
    error: '',
  })
  const [selectedRating, setSelectedRating] = useState(0)
  const [failedCoverUrl, setFailedCoverUrl] = useState('')
  const [isReviewFormOpen, setIsReviewFormOpen] = useState(false)
  const [editingReview, setEditingReview] = useState(null)
  const { addBundleToCart } = useCart()
  const { currentUser, can } = useAuth()
  const { formatCurrency, formatNumber } = useFormat()
  const trackedBundleId = useRef('')

  useEffect(() => {
    if (!slug) return undefined
    let active = true
    setQuantity(1)
    storefrontApi
      .getStoreBundleBySlug(slug)
      .then((response) => {
        if (!active) return
        setPackageState({
          loadedSlug: slug,
          bundle: response?.data || null,
          error: '',
        })
      })
      .catch((error) => {
        if (!active) return
        setPackageState({
          loadedSlug: slug,
          bundle: null,
          error: error.message || 'প্যাকেজের তথ্য লোড করা যায়নি।',
        })
      })
    return () => {
      active = false
    }
  }, [slug])

  const isLoading = Boolean(slug) && packageState.loadedSlug !== slug
  const bundle = packageState.loadedSlug === slug ? packageState.bundle : null

  useEffect(() => {
    if (!bundle?.id || trackedBundleId.current === String(bundle.id)) return
    trackedBundleId.current = String(bundle.id)
    track('ViewContent', {
      content_ids: [`bundle-${bundle.id}`],
      content_type: 'product',
      currency: 'BDT',
      value: Number(bundle.bundlePrice),
    })
  }, [bundle])

  const refreshReviews = useCallback(async (targetBundle) => {
    if (!targetBundle?.id) return
    setReviewState((current) => ({
      ...current,
      bundleId: targetBundle.id,
      loading: true,
      error: '',
    }))
    try {
      const [reviewsResponse, summaryResponse, ownResponse] = await Promise.all([
        storefrontApi.getBundleReviews(targetBundle.id, { page: 1, limit: 50 }),
        storefrontApi.getBundleReviewsSummary(targetBundle.id),
        (getAccessToken() && currentUser && can('review:write'))
          ? userApi.getMyBundleReview(targetBundle.id)
          : Promise.resolve({ data: null }),
      ])
      const ownReview = ownResponse?.data
        ? {
            ...ownResponse.data,
            userId: ownResponse.data.userId || currentUser?.id || '',
            userName:
              ownResponse.data.userName ||
              ownResponse.data.user?.name ||
              currentUser?.name ||
              'আপনি',
            avatar:
              ownResponse.data.avatar ||
              ownResponse.data.user?.avatarUrl ||
              currentUser?.avatarUrl ||
              '',
            status: String(ownResponse.data.status || 'pending').toLowerCase(),
            verifiedPurchase: Boolean(
              ownResponse.data.isVerifiedPurchase ??
                ownResponse.data.verifiedPurchase,
            ),
          }
        : null
      const reviews = Array.isArray(reviewsResponse?.data)
        ? reviewsResponse.data
        : []
      setReviewState({
        bundleId: targetBundle.id,
        reviews:
          ownReview && !reviews.some((review) => review.id === ownReview.id)
            ? [ownReview, ...reviews]
            : reviews,
        summary: summaryResponse?.data || null,
        ownReview,
        loading: false,
        error: '',
      })
    } catch (error) {
      setReviewState((current) => ({
        ...current,
        bundleId: targetBundle.id,
        loading: false,
        error: error.message || 'রিভিউ লোড করা যায়নি।',
      }))
    }
  }, [can, currentUser, currentUser?.avatarUrl, currentUser?.id, currentUser?.name])

  useEffect(() => {
    if (bundle) refreshReviews(bundle)
  }, [bundle?.id, currentUser?.id, refreshReviews])

  useEffect(() => {
    setSelectedRating(0)
    setEditingReview(null)
    setIsReviewFormOpen(false)
    setFailedCoverUrl('')
  }, [slug])

  if (isLoading) {
    return (
      <main className="min-h-[65vh] bg-cream px-4 py-12">
        <div className="mx-auto max-w-6xl animate-pulse">
          <div className="h-4 w-44 rounded bg-dark/10" />
          <div className="mt-8 grid gap-8 md:grid-cols-2">
            <div className="aspect-square rounded-3xl bg-dark/10" />
            <div className="space-y-5 py-4">
              <div className="h-8 w-3/4 rounded bg-dark/10" />
              <div className="h-4 w-1/2 rounded bg-dark/10" />
              <div className="h-28 rounded-2xl bg-dark/10" />
            </div>
          </div>
        </div>
      </main>
    )
  }

  if (!bundle) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center bg-cream px-4 py-12">
        <div className="max-w-md rounded-3xl bg-white p-8 text-center shadow-sm">
          <FiPackage className="mx-auto text-4xl text-primary-hover" />
          <h1 className="mt-4 font-heading text-2xl font-bold text-dark">
            প্যাকেজটি পাওয়া যায়নি
          </h1>
          <p role={packageState.error ? 'alert' : undefined} className="mt-2 text-sm text-dark-muted">
            {packageState.error || 'প্যাকেজটি আর প্রকাশিত নেই অথবা লিংকটি সঠিক নয়।'}
          </p>
          <Link
            to="/packages"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-dark transition hover:bg-primary-hover"
          >
            <FiArrowLeft /> সব প্যাকেজ দেখুন
          </Link>
        </div>
      </main>
    )
  }

  const availableQuantity = Math.max(0, Number(bundle.maxQuantity) || 0)
  const canAdd = bundle.isAvailable && availableQuantity > 0
  const firstBookCover = bundle.items[0]?.coverImageUrl || ''
  const packageCover =
    bundle.coverImageUrl && failedCoverUrl !== bundle.coverImageUrl
      ? bundle.coverImageUrl
      : firstBookCover && failedCoverUrl !== firstBookCover
        ? firstBookCover
        : ''
  const currentReviewState =
    reviewState.bundleId === bundle.id ? reviewState : null
  const ownReview = currentReviewState?.ownReview || null
  const ratingStats =
    currentReviewState?.summary && !currentReviewState.error
      ? {
          average: Number(currentReviewState.summary.average ?? 0),
          total: Number(currentReviewState.summary.count ?? 0),
          distribution: currentReviewState.summary.distribution || {},
        }
      : { average: 0, total: 0, distribution: {} }
  const canWriteReview = Boolean(
    currentUser && can('review:write') && getAccessToken(),
  )
  const reviewsLoading =
    !currentReviewState || currentReviewState.loading
  const handleAdd = () => {
    const result = addBundleToCart(bundle, quantity)
    if (result.success) toast.success('বইয়ের প্যাকেজ কার্টে যোগ হয়েছে।')
    else toast.error(result.message)
  }

  return (
    <>
    <main className="mx-auto max-w-6xl bg-white px-4 py-4 pb-28 [overflow-wrap:anywhere] sm:pb-10 md:px-8 md:py-10">
      <div className="mx-auto max-w-6xl">
        <nav
          aria-label="ব্রেডক্রাম্ব"
          className="flex flex-wrap items-center gap-1.5 text-xs text-dark-muted sm:gap-2 sm:text-sm"
        >
          <Link to="/" className="transition hover:text-primary-hover">হোম</Link>
          <span>/</span>
          <Link to="/packages" className="transition hover:text-primary-hover">বইয়ের প্যাকেজ</Link>
          <span>/</span>
          <span className="max-w-[13rem] truncate font-medium text-dark sm:max-w-[18rem]">
            {bundle.title}
          </span>
        </nav>

        <section className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] lg:items-start lg:gap-8">
          <div className="mx-auto w-full min-w-0 max-w-[230px] sm:max-w-[270px] lg:max-w-[310px]">
            <div className="relative overflow-hidden rounded-xl border border-dark/10 bg-white p-2 shadow-lg">
              {packageCover ? (
                <img
                  src={packageCover}
                  alt={`${bundle.title} প্যাকেজ`}
                  onError={() => setFailedCoverUrl(packageCover)}
                  className="aspect-[3/4] w-full rounded-md object-cover"
                />
              ) : (
                <div className="flex aspect-[3/4] w-full items-center justify-center rounded-md bg-cream text-primary-hover">
                  <FiPackage className="text-5xl" />
                </div>
              )}
              {bundle.savings > 0 && (
                <span className="absolute right-2.5 top-2.5 rounded-full bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-md sm:px-3 sm:text-xs">
                  {formatCurrency(bundle.savings)} ছাড়
                </span>
              )}
            </div>
            <p className="mt-2 text-center text-xs text-dark-muted">
              প্যাকেজে {formatNumber(bundle.items.length)}টি বই
            </p>
          </div>

            <div className="flex min-w-0 flex-col">
              <div className="rounded-md bg-white p-3.5 shadow-xs sm:p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-1 text-[11px] font-bold text-dark sm:text-xs">
                  <FiPackage /> {formatNumber(bundle.items.length)}টি বইয়ের প্যাকেজ
                </span>
                {canAdd && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 sm:text-xs">
                    <FiCheckCircle /> স্টকে আছে
                  </span>
                )}
              </div>

              <h1 className="mt-3 font-heading text-lg font-bold leading-snug text-dark sm:text-xl md:text-2xl">
                {bundle.title}
              </h1>
              <div className="mt-3 space-y-1.5 text-xs leading-relaxed text-dark-muted sm:text-sm">
                <p>
                  প্যাকেজে থাকছে:{' '}
                  <span className="font-semibold text-dark">
                    {bundle.items.map((book) => book.title).join(', ')}
                  </span>
                </p>
                <p>
                  বইয়ের সংখ্যা:{' '}
                  <span className="font-semibold text-dark">
                    {formatNumber(bundle.items.length)}টি
                  </span>
                </p>
              </div>
              <div className="mt-3 border-t border-dark/10 pt-3">
                <h2 className="text-xs font-semibold text-dark sm:text-sm">
                  প্যাকেজের বিবরণ
                </h2>
                <p className="mt-1 whitespace-pre-line text-[13.5px] leading-7 text-dark-muted sm:text-sm">
                  {bundle.description || 'একসাথে বেছে নেওয়া বইগুলো কিনুন বিশেষ প্যাকেজ মূল্যে।'}
                </p>
              </div>
              <div className="mt-3 flex items-center gap-2">
                {ratingStats.total > 0 ? (
                  <>
                    <span className="font-heading text-base font-bold text-dark sm:text-lg">
                      {formatNumber(ratingStats.average.toFixed(1))}
                    </span>
                    <span className="text-amber-500" aria-label="গড় রেটিং">★</span>
                    <a href="#reviews" className="text-xs text-dark-muted hover:underline sm:text-sm">
                      ({formatNumber(ratingStats.total)}টি রিভিউ)
                    </a>
                  </>
                ) : (
                  <a href="#reviews" className="text-xs text-dark-muted hover:underline sm:text-sm">
                    এখনো কোনো রেটিং নেই
                  </a>
                )}
              </div>
              </div>
              <div className="mt-3 flex flex-wrap items-baseline gap-2.5">
                  <span className="font-heading text-xl font-bold text-dark sm:text-2xl">
                    {formatCurrency(bundle.bundlePrice)}
                  </span>
                  {bundle.basePrice > bundle.bundlePrice && (
                    <span className="text-sm font-medium text-dark-muted line-through">
                      {formatCurrency(bundle.basePrice)}
                    </span>
                  )}
                  {bundle.savings > 0 && (
                    <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                      {formatCurrency(bundle.savings)} ছাড়
                    </span>
                  )}
              </div>

              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
                <div className="flex items-center justify-between gap-2 sm:contents">
                <div className="flex items-center rounded-lg border border-dark/15 bg-white">
                  <button
                    type="button"
                    aria-label="প্যাকেজের সংখ্যা কমান"
                    disabled={quantity <= 1}
                    onClick={() => setQuantity((current) => Math.max(1, current - 1))}
                    className="flex h-10 w-9 items-center justify-center text-dark disabled:opacity-30 sm:h-11 sm:w-10"
                  >
                    <FiMinus size={14} />
                  </button>
                  <span className="min-w-8 text-center text-sm font-semibold text-dark" aria-live="polite">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    aria-label="প্যাকেজের সংখ্যা বাড়ান"
                    disabled={!canAdd || quantity >= availableQuantity}
                    onClick={() =>
                      setQuantity((current) => Math.min(availableQuantity, current + 1))
                    }
                    className="flex h-10 w-9 items-center justify-center text-dark disabled:opacity-30 sm:h-11 sm:w-10"
                  >
                    <FiPlus size={14} />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleAdd}
                  disabled={!canAdd}
                  className="hidden h-11 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-bold text-dark shadow-xs transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-dark/15 disabled:text-dark-muted sm:inline-flex sm:px-6 sm:text-sm"
                >
                  <FiShoppingBag />
                  {canAdd ? 'কার্টে যোগ করুন' : 'স্টকে নেই'}
                </button>
                </div>
              </div>
            </div>
        </section>

          <section
            id="included-books"
            className="scroll-mt-24 mt-5 border-t border-dark/10 pt-5"
          >
            <div className="flex items-center gap-3">
              <FiBookOpen className="text-xl text-primary-hover" />
              <div>
                <h2 className="font-heading text-base font-semibold text-slate-950 md:text-lg ">
                  প্যাকেজে থাকা বইগুলো
                </h2>
                <p className="mt-0.5 text-xs text-dark-muted">
                  আলাদা কিনলে মোট {formatCurrency(bundle.basePrice)}
                </p>
              </div>
            </div>

            <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full min-w-[560px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-dark">
                    <th scope="col" className="w-20 px-4 py-3 font-semibold" />
                    <th scope="col" className="px-4 py-3 font-semibold">Name</th>
                    <th scope="col" className="px-4 py-3 font-semibold">MRP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {bundle.items.map((book) => {
                    const pricing = getBookPricing(book)

                    return (
                      <tr key={book.id}>
                        <td className="px-4 py-3">
                          <Link
                            to={getBookPath(book)}
                            aria-label={`${book.title} বইটির বিস্তারিত`}
                            className="block"
                          >
                            {book.coverImageUrl ? (
                              <img
                                src={book.coverImageUrl}
                                alt=""
                                loading="lazy"
                                className="h-20 w-16 rounded-md object-cover"
                              />
                            ) : (
                              <span className="flex h-20 w-16 items-center justify-center rounded-md bg-cream text-dark-muted">
                                <FiBookOpen />
                              </span>
                            )}
                          </Link>
                        </td>
                        <td className="px-4 py-3">
                          <Link
                            to={getBookPath(book)}
                            className="font-medium text-dark transition hover:text-primary-hover"
                          >
                            {book.title}
                          </Link>
                          {book.authorName && (
                            <p className="mt-1 text-xs text-dark-muted">{book.authorName}</p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                            <span className="font-semibold text-red-600">
                              {formatCurrency(pricing.sellingPrice)}
                            </span>
                            {pricing.hasDiscount && (
                              <>
                                <span className="text-dark-muted line-through">
                                  {formatCurrency(pricing.originalPrice)}
                                </span>
                                <span className="text-red-600">
                                  ({formatNumber(pricing.discountPercent)}% ছাড়)
                                </span>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-slate-200">
                    <td colSpan={3} className="px-4 py-3">
                      <div className="flex flex-col items-end gap-2 font-semibold">
                        <p className="text-dark">
                          মোট: {formatCurrency(bundle.bundlePrice)}
                        </p>
                        {bundle.savings > 0 && (
                          <p className="text-green-600">
                            আপনি সাশ্রয় করবেন: {formatCurrency(bundle.savings)}
                          </p>
                        )}
                      </div>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>

        <section className="scroll-mt-24 pt-6" id="reviews">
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

          {currentReviewState?.error && (
            <div role="alert" className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
              <span>{currentReviewState.error}</span>
              <button
                type="button"
                onClick={() => refreshReviews(bundle)}
                className="font-semibold underline"
              >
                আবার চেষ্টা করুন
              </button>
            </div>
          )}

          <div className="mt-2">
            <RatingSummary
              stats={ratingStats}
              selectedRating={selectedRating}
              onSelectRating={setSelectedRating}
              canWriteReview={canWriteReview}
              hasOwnReview={Boolean(ownReview)}
              isAuthenticated={Boolean(currentUser)}
              onWriteReview={() => {
                setEditingReview(null)
                setIsReviewFormOpen(true)
              }}
            />
            {ownReview?.status === 'pending' && !isReviewFormOpen && (
              <p className="mt-4 text-sm text-dark-muted">
                আপনার রিভিউ অনুমোদনের অপেক্ষায় আছে।
              </p>
            )}
            <div className="mt-8">
            {reviewsLoading ? (
              <ReviewListSkeleton />
            ) : (
              <ReviewList
                key={`${bundle.id}-${selectedRating}`}
                bundleId={bundle.id}
                initialRating={selectedRating}
                reviews={currentReviewState?.reviews || []}
                onEdit={(review) => {
                  setEditingReview(review)
                  setIsReviewFormOpen(true)
                }}
                onDeleted={() => refreshReviews(bundle)}
              />
            )}
            </div>
          </div>
        </section>

      </div>
    </main>
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-dark/10 bg-white/95 px-3 py-2.5 pr-16 shadow-lg backdrop-blur sm:hidden">
      <div className="mx-auto flex max-w-lg items-center gap-3">
        <p className="shrink-0 font-heading text-base font-bold text-dark">
          {formatCurrency(bundle.bundlePrice)}
        </p>
        <button
          type="button"
          onClick={handleAdd}
          disabled={!canAdd}
          className="h-11 min-w-0 flex-1 rounded-lg bg-primary px-3 text-xs font-bold text-dark shadow-xs transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-dark/15 disabled:text-dark-muted"
        >
          {canAdd ? 'কার্টে যোগ করুন' : 'স্টকে নেই'}
        </button>
      </div>
    </div>
        {isReviewFormOpen && (canWriteReview || editingReview) && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-dark/60 px-4 py-6"
            role="dialog"
            aria-modal="true"
            aria-labelledby="package-review-title"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                setEditingReview(null)
                setIsReviewFormOpen(false)
              }
            }}
          >
            <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-cream shadow-2xl">
              <div className="flex items-center justify-between border-b border-dark/10 px-5 py-4">
                <h2 id="package-review-title" className="font-heading text-lg font-bold text-dark">
                  {editingReview ? 'রিভিউ সম্পাদনা করুন' : 'প্যাকেজের রিভিউ লিখুন'}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setEditingReview(null)
                    setIsReviewFormOpen(false)
                  }}
                  className="rounded-md px-3 py-1 text-sm font-semibold text-dark-muted hover:bg-dark/5"
                >
                  বন্ধ করুন
                </button>
              </div>
              <ReviewForm
                key={editingReview?.id || 'new-package-review'}
                bundleId={bundle.id}
                review={editingReview}
                onCancel={() => {
                  setEditingReview(null)
                  setIsReviewFormOpen(false)
                }}
                onSubmitted={() => {
                  setEditingReview(null)
                  setIsReviewFormOpen(false)
                  refreshReviews(bundle)
                }}
              />
            </div>
          </div>
        )}

    </>
  )
}

export default BookPackageDetails
