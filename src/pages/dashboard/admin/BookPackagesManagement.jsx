import { useCallback, useEffect, useState } from 'react'
import { FiEdit2, FiPlus } from 'react-icons/fi'
import toast from 'react-hot-toast'
import { useNavigate } from 'react-router-dom'
import PageHeader from '../../../components/dashboard/PageHeader'
import { bookBundlesApi } from '../../../features/dashboard/books/bookBundlesApi'

function BookPackagesManagement() {
  const [bundles, setBundles] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const navigate = useNavigate()

  const loadData = useCallback(async ({ showLoading = true } = {}) => {
    if (showLoading) {
      setLoading(true)
      setLoadError('')
    }
    try {
      const response = await bookBundlesApi.getPackages()
      setBundles(Array.isArray(response?.data) ? response.data : [])
    } catch (error) {
      setLoadError(error.message || 'প্যাকেজের তথ্য লোড করা যায়নি।')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData({ showLoading: false })
  }, [loadData])

  const toggleActive = async (bundle) => {
    try {
      const response = await bookBundlesApi.updatePackage(bundle.id, {
        isActive: !bundle.isActive,
      })
      if (response?.data) {
        setBundles((current) =>
          current.map((item) =>
            item.id === bundle.id ? response.data : item,
          ),
        )
      }
      toast.success(bundle.isActive ? 'প্যাকেজটি বন্ধ করা হয়েছে।' : 'প্যাকেজটি প্রকাশ করা হয়েছে।')
    } catch (error) {
      toast.error(error.message || 'প্যাকেজের status বদলানো যায়নি।')
    }
  }

  const renderActions = (bundle) => (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => navigate(`/dashboard/book-packages/${bundle.id}/edit`)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-dark/10 px-3 py-2 text-xs font-semibold text-dark transition hover:bg-cream"
      >
        <FiEdit2 aria-hidden="true" />
        সম্পাদনা
      </button>
      <button
        type="button"
        onClick={() => toggleActive(bundle)}
        className="rounded-lg border border-dark/10 px-3 py-2 text-xs font-semibold text-dark transition hover:bg-cream"
      >
        {bundle.isActive ? 'বন্ধ করুন' : 'প্রকাশ করুন'}
      </button>
    </div>
  )

  return (
    <div className="space-y-5">
      <PageHeader
        title="Book Packages"
        description="কমপক্ষে ২টি প্রকাশিত বই একসাথে নিয়ে discount package তৈরি করুন।"
        action={
          <button
            type="button"
            onClick={() => navigate('/dashboard/book-packages/new')}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-dark transition hover:bg-primary-hover"
          >
            <FiPlus /> নতুন প্যাকেজ যোগ করুন
          </button>
        }
      />

      {loadError && (
        <div role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
          <button type="button" onClick={() => loadData()} className="ml-3 font-semibold underline">
            আবার চেষ্টা করুন
          </button>
        </div>
      )}

      {loading ? (
        <p className="py-12 text-center text-sm text-dark-muted">লোড হচ্ছে…</p>
      ) : bundles.length ? (
        <>
          <div className="hidden overflow-x-auto rounded-xl border border-dark/10 bg-white md:block">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="border-b border-dark/10 bg-cream/60 text-xs text-dark-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">প্যাকেজ</th>
                  <th scope="col" className="px-4 py-3 font-semibold">বই</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">মোট মূল্য</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">প্যাকেজ মূল্য</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">সাশ্রয়</th>
                  <th scope="col" className="px-4 py-3 font-semibold">অবস্থা</th>
                  <th scope="col" className="px-4 py-3 font-semibold">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dark/10">
                {bundles.map((bundle) => (
                  <tr key={bundle.id} className="align-top transition hover:bg-cream/40">
                    <td className="px-4 py-4">
                      <p className="font-semibold text-dark">{bundle.title}</p>
                      {bundle.description && (
                        <p className="mt-1 max-w-xs line-clamp-2 text-xs text-dark-muted">
                          {bundle.description}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      <p className="font-semibold text-dark">{bundle.items.length}টি বই</p>
                      <p className="mt-1 max-w-xs line-clamp-2 text-xs text-dark-muted">
                        {bundle.items.map((book) => book.title).join(', ')}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-right text-dark-muted">
                      ৳{bundle.basePrice.toLocaleString()}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-right font-semibold text-dark">
                      ৳{bundle.bundlePrice.toLocaleString()}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-right font-semibold text-emerald-700">
                      ৳{bundle.savings.toLocaleString()}
                    </td>
                    <td className="px-4 py-4">
                      <StatusBadge isActive={bundle.isActive} />
                    </td>
                    <td className="px-4 py-4">{renderActions(bundle)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-3 md:hidden">
            {bundles.map((bundle) => (
              <article key={bundle.id} className="rounded-xl border border-dark/10 bg-white p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-heading font-bold text-dark">{bundle.title}</h2>
                    <p className="mt-1 text-xs text-dark-muted">
                      {bundle.items.length}টি বই · {bundle.items.map((book) => book.title).join(', ')}
                    </p>
                  </div>
                  <StatusBadge isActive={bundle.isActive} />
                </div>
                {bundle.description && (
                  <p className="mt-2 line-clamp-2 text-xs text-dark-muted">
                    {bundle.description}
                  </p>
                )}
                <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t border-dark/10 pt-3 text-sm">
                  <span className="text-dark-muted">মোট ৳{bundle.basePrice.toLocaleString()}</span>
                  <span className="font-semibold text-dark">
                    প্যাকেজ ৳{bundle.bundlePrice.toLocaleString()}
                  </span>
                  <span className="font-semibold text-emerald-700">
                    সাশ্রয় ৳{bundle.savings.toLocaleString()}
                  </span>
                </div>
                <div className="mt-3">{renderActions(bundle)}</div>
              </article>
            ))}
          </div>
        </>
      ) : (
        <p className="rounded-xl border border-dark/10 bg-white p-8 text-center text-sm text-dark-muted">
          এখনো কোনো প্যাকেজ নেই। নতুন প্যাকেজ তৈরি করে storefront-এ দেখান।
        </p>
      )}
    </div>
  )
}

function StatusBadge({ isActive }) {
  return (
    <span
      className={`inline-flex shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
        isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
      }`}
    >
      {isActive ? 'প্রকাশিত' : 'বন্ধ'}
    </span>
  )
}

export default BookPackagesManagement
