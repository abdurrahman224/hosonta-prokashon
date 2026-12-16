import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import BookBundleCard from '../../../components/books/BookBundleCard'
import { storefrontApi } from '../../../features/storefront/storefrontApi'

function PackageSection() {
  const [bundles, setBundles] = useState([])

  useEffect(() => {
    let active = true
    storefrontApi
      .getStoreBundles()
      .then((response) => {
        if (active) setBundles((response?.data || []).slice(0, 3))
      })
      .catch(() => {
        if (active) setBundles([])
      })
    return () => {
      active = false
    }
  }, [])

  if (!bundles.length) return null

  return (
    <section className="bg-cream px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-7xl">
        <div className="mb-5 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-primary-hover">
              বিশেষ ছাড়
            </p>
            <h2 className="mt-1 font-heading text-xl font-bold text-dark">
              বইয়ের সাশ্রয়ী প্যাকেজ
            </h2>
          </div>
          <Link to="/packages" className="text-sm font-semibold text-dark hover:text-primary-hover">
            সব প্যাকেজ দেখুন
          </Link>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {bundles.map((bundle) => (
            <BookBundleCard key={bundle.id} bundle={bundle} />
          ))}
        </div>
      </div>
    </section>
  )
}

export default PackageSection
