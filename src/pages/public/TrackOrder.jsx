import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FiSearch } from 'react-icons/fi'
import StatusBadge from '../../components/dashboard/StatusBadge'
import { useAuth } from '../../features/auth/useAuth'
import { userApi } from '../../features/dashboard/user/userApi'

function TrackOrder() {
  const { currentUser } = useAuth()
  const [orderId, setOrderId] = useState('')
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const search = async event => {
    event.preventDefault()
    const id = orderId.trim()
    if (!id) return

    setIsLoading(true)
    setError('')
    setResult(null)
    try {
      const response = await userApi.getMyOrderTrack(id)
      setResult(response)
    } catch (requestError) {
      setError(requestError.message || 'অর্ডারের তথ্য লোড করা যায়নি।')
    } finally {
      setIsLoading(false)
    }
  }

  const order = result?.raw?.order || result?.raw
  const history = result?.data || []

  return (
    <main className="min-h-[75vh] bg-cream px-5 py-16">
      <div className="mx-auto max-w-xl rounded-2xl bg-white p-7 shadow-xl md:p-10">
        <div className="text-center">
          <FiSearch className="mx-auto text-5xl text-primary-hover" />
          <h1 className="mt-4 font-heading text-3xl font-bold">
            অর্ডার ট্র্যাক করুন
          </h1>
          <p className="mt-2 text-dark-muted">
            আপনার অর্ডারের অবস্থা দেখতে অর্ডার নম্বর দিন।
          </p>
        </div>

        {!currentUser ? (
          <div className="mt-8 rounded-lg border border-amber-200 bg-amber-50 p-4 text-center text-sm text-amber-900">
            অর্ডার ট্র্যাক করতে আগে লগইন করুন।
            <Link
              to="/login"
              state={{ from: '/track-order' }}
              className="ml-1 font-semibold underline"
            >
              লগইন করুন
            </Link>
          </div>
        ) : (
          <>
            <form onSubmit={search} className="mt-8 space-y-4">
              <label className="block text-left text-sm font-semibold">
                অর্ডার নম্বর
                <input
                  required
                  value={orderId}
                  onChange={event => setOrderId(event.target.value)}
                  placeholder="অর্ডার নম্বর লিখুন"
                  className="mt-2 w-full rounded-lg border border-dark/10 bg-cream px-4 py-3"
                />
              </label>
              {error && (
                <p
                  role="alert"
                  className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
                >
                  {error}
                </p>
              )}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full rounded-md bg-primary px-5 py-3 font-semibold disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isLoading ? 'লোড হচ্ছে...' : 'ট্র্যাক করুন'}
              </button>
            </form>

            {result && (
              <div className="mt-7 rounded-xl bg-cream p-5">
                <div className="flex justify-between gap-3">
                  <strong>{order?.id || order?.orderId || orderId}</strong>
                  {order?.status && <StatusBadge status={order.status} />}
                </div>
                {history.length > 0 ? (
                  <div className="mt-4 space-y-3 text-sm">
                    {history.map((entry, index) => (
                      <div
                        key={`${entry.title}-${entry.date || index}`}
                        className="border-l-2 border-primary pl-3"
                      >
                        <p className="font-semibold">{entry.title}</p>
                        {entry.text && (
                          <p className="text-dark-muted">{entry.text}</p>
                        )}
                        {entry.date && (
                          <p className="mt-1 text-xs text-dark-muted">
                            {new Date(entry.date).toLocaleString('bn-BD')}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-dark-muted">
                    এই অর্ডারের জন্য এখনো কোনো ট্র্যাকিং আপডেট নেই।
                  </p>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </main>
  )
}

export default TrackOrder
