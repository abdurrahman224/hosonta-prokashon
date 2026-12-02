import { useCallback, useEffect, useRef, useState } from 'react'
import { FiArrowRight, FiCheckCircle, FiMail, FiXCircle } from 'react-icons/fi'
import { Link, useSearchParams } from 'react-router-dom'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import SEO from '../../components/common/SEO'
import { useAuth } from '../../features/auth/useAuth'

function VerifyEmail() {
  const { verifyEmail } = useAuth()
  const [searchParams] = useSearchParams()
  const urlToken = searchParams.get('token') || ''
  const [manualToken, setManualToken] = useState(urlToken)
  const [status, setStatus] = useState(urlToken ? 'verifying' : 'idle')
  const [message, setMessage] = useState('')
  const attemptedTokenRef = useRef('')

  const runVerify = useCallback(
    async (tokenValue) => {
      const cleanToken = String(tokenValue || '').trim()
      if (!cleanToken) {
        setStatus('error')
        setMessage('ভেরিফিকেশন টোকেন পাওয়া যায়নি।')
        return
      }
      setStatus('verifying')
      setMessage('')
      const result = await verifyEmail(cleanToken)
      if (result.success) {
        setStatus('success')
        setMessage(result.message || 'আপনার ইমেইল সফলভাবে ভেরিফাই হয়েছে।')
      } else {
        setStatus('error')
        setMessage(result.message || 'ইমেইল ভেরিফিকেশন ব্যর্থ হয়েছে।')
      }
    },
    [verifyEmail],
  )

  useEffect(() => {
    if (!urlToken || attemptedTokenRef.current === urlToken) return
    attemptedTokenRef.current = urlToken
    verifyEmail(urlToken).then((result) => {
      if (result.success) {
        setStatus('success')
        setMessage(result.message || 'আপনার ইমেইল সফলভাবে ভেরিফাই হয়েছে।')
      } else {
        setStatus('error')
        setMessage(result.message || 'ইমেইল ভেরিফিকেশন ব্যর্থ হয়েছে।')
      }
    })
  }, [urlToken, verifyEmail])

  const handleManualSubmit = (event) => {
    event.preventDefault()
    runVerify(manualToken)
  }

  return (
    <main className="flex min-h-[75vh] items-center justify-center bg-cream px-5 py-12 md:py-20">
      <SEO title="ইমেইল ভেরিফাই | হসন্ত প্রকাশন" description="আপনার ইমেইল যাচাই করুন।" noIndex />
      <div className="w-full max-w-md rounded-2xl bg-white p-7 text-center shadow-xl md:p-9">
        <p className="font-heading text-sm font-semibold uppercase tracking-widest text-primary-hover">
          হসন্ত প্রকাশন
        </p>
        <h1 className="mt-3 font-heading text-3xl font-bold text-dark">ইমেইল ভেরিফিকেশন</h1>

        {status === 'verifying' && (
          <div className="mt-8 flex flex-col items-center gap-3 py-6">
            <LoadingSpinner label="আপনার ইমেইল ভেরিফাই করা হচ্ছে..." />
          </div>
        )}

        {status === 'success' && (
          <div className="mt-6 space-y-5">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-3xl text-emerald-600">
              <FiCheckCircle />
            </div>
            <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm leading-6 text-emerald-800">
              {message}
            </p>
            <Link
              to="/login"
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-6 py-3.5 font-semibold text-dark transition hover:bg-primary-hover"
            >
              লগইন করুন <FiArrowRight />
            </Link>
          </div>
        )}

        {(status === 'idle' || status === 'error') && (
          <div className="mt-6 space-y-5 text-left">
            {status === 'error' && (
              <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-700">
                <FiXCircle className="mt-1 shrink-0 text-base" />
                <span>{message}</span>
              </div>
            )}
            <form onSubmit={handleManualSubmit} className="space-y-4">
              <label className="block">
                <span className="mb-2 block font-semibold text-dark">ভেরিফিকেশন টোকেন</span>
                <div className="relative">
                  <FiMail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-dark-muted" />
                  <input
                    type="text"
                    value={manualToken}
                    onChange={(event) => setManualToken(event.target.value)}
                    placeholder="ইমেইলে প্রাপ্ত টোকেন লিখুন"
                    className="w-full rounded-lg border border-dark/10 bg-cream py-3 pl-10 pr-4 text-dark outline-none transition placeholder:text-dark-light focus:border-primary focus:ring-2 focus:ring-primary/20"
                  />
                </div>
              </label>
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-6 py-3.5 font-semibold text-dark transition hover:bg-primary-hover"
              >
                ভেরিফাই করুন <FiArrowRight />
              </button>
            </form>
            <p className="text-center text-sm text-dark-muted">
              <Link to="/login" className="font-semibold text-primary-hover hover:text-dark">
                লগইন পেজে ফিরে যান
              </Link>
            </p>
          </div>
        )}
      </div>
    </main>
  )
}

export default VerifyEmail
