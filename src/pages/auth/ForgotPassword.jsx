import { useState } from 'react'
import toast from 'react-hot-toast'
import { FiArrowLeft, FiMail, FiSend } from 'react-icons/fi'
import { Link } from 'react-router-dom'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import SEO from '../../components/common/SEO'
import { useAuth } from '../../features/auth/useAuth'

function ForgotPassword() {
  const { forgotPassword } = useAuth()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [submittedMessage, setSubmittedMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!email.trim()) {
      setError('আপনার অ্যাকাউন্টের ইমেইল লিখুন।')
      return
    }

    setError('')
    setSubmittedMessage('')
    setIsSubmitting(true)
    const result = await forgotPassword(email)
    setIsSubmitting(false)

    if (!result.success) {
      setError(result.message)
      return
    }

    setSubmittedMessage(result.message)
    toast.success(result.message)
  }

  return (
    <main className="flex min-h-[75vh] items-center justify-center bg-cream px-5 py-12 md:py-20">
      <SEO
        title="পাসওয়ার্ড ভুলে গেছেন | হসন্ত প্রকাশন"
        description="আপনার হসন্ত প্রকাশন অ্যাকাউন্টের পাসওয়ার্ড পুনরুদ্ধার করুন।"
        noIndex
      />
      <div className="w-full max-w-md rounded-2xl bg-white p-7 shadow-xl md:p-9">
        <div className="text-center">
          <p className="font-heading text-sm font-semibold uppercase tracking-widest text-primary-hover">
            হসন্ত প্রকাশন
          </p>
          <h1 className="mt-3 font-heading text-3xl font-bold text-dark">পাসওয়ার্ড পুনরুদ্ধার</h1>
          <p className="mt-2 text-dark-muted">
            আপনার নিবন্ধিত ইমেইল দিন, আমরা পাসওয়ার্ড রিসেট করার লিংক পাঠাবো।
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-5">
          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-700">
              {error}
            </p>
          )}
          {submittedMessage && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm leading-6 text-emerald-800">
              <p>{submittedMessage}</p>
              <Link
                to="/reset-password"
                className="mt-2 inline-block font-semibold text-emerald-900 underline"
              >
                টোকেন থাকলে এখানে রিসেট করুন
              </Link>
            </div>
          )}

          <label className="block">
            <span className="mb-2 block font-semibold text-dark">ইমেইল</span>
            <div className="relative">
              <FiMail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-dark-muted" />
              <input
                type="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value)
                  setError('')
                }}
                placeholder="example@email.com"
                className="w-full rounded-lg border border-dark/10 bg-cream py-3 pl-10 pr-4 text-dark outline-none transition placeholder:text-dark-light focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>
          </label>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-6 py-3.5 font-semibold text-dark transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <LoadingSpinner label="পাঠানো হচ্ছে..." />
            ) : (
              <>
                রিসেট লিংক পাঠান <FiSend />
              </>
            )}
          </button>
        </form>

        <p className="mt-7 text-center text-dark-muted">
          <Link to="/login" className="inline-flex items-center gap-1.5 font-semibold text-primary-hover hover:text-dark">
            <FiArrowLeft /> লগইন পেজে ফিরে যান
          </Link>
        </p>
      </div>
    </main>
  )
}

export default ForgotPassword
