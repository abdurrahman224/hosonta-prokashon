import { useEffect, useState } from 'react'
import PageHeader from '../../components/dashboard/PageHeader'
import BookBundleCard from '../../components/books/BookBundleCard'
import { storefrontApi } from '../../features/storefront/storefrontApi'

function BookPackages() {
  const [bundles, setBundles] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    storefrontApi
      .getStoreBundles()
      .then((response) => {
        if (!active) return
        setBundles(Array.isArray(response?.data) ? response.data : [])
        setError('')
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || 'প্যাকেজ লোড করা যায়নি।')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <main className="bg-cream px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-7xl">
        <PageHeader
          title="বইয়ের প্যাকেজ"
          description="একসাথে কয়েকটি বই নিন, প্যাকেজে বিশেষ ছাড় পান।"
        />
        {error && (
          <p role="alert" className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        )}
        {loading ? (
          <p className="py-12 text-center text-sm text-dark-muted">প্যাকেজ লোড হচ্ছে…</p>
        ) : bundles.length ? (
          <div className="mt-6 grid grid-cols-2 justify-items-center gap-2 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
            {bundles.map((bundle) => (
              <BookBundleCard key={bundle.id} bundle={bundle} />
            ))}
          </div>
        ) : (
          <p className="mt-6 rounded-xl bg-white p-8 text-center text-sm text-dark-muted">
            এখনো কোনো বইয়ের প্যাকেজ প্রকাশ করা হয়নি।
          </p>
        )}
      </div>
    </main>
  )
}

export default BookPackages
