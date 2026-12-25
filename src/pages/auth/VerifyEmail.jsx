import { useCallback, useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { FiArrowRight, FiCheckCircle, FiMail, FiRefreshCw, FiXCircle } from 'react-icons/fi'
import { Link, useSearchParams } from 'react-router-dom'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import SEO from '../../components/common/SEO'
import { authApi } from '../../features/auth/authApi'
import { useAuth } from '../../features/auth/useAuth'

const SUCCESS_TEXT = 'আপনার ইমেইল সফলভাবে যাচাই করা হয়েছে। ধন্যবাদ!'
const FAILED_TEXT =
  'লিংকটি কাজ করছে না — হয়তো মেয়াদ (২৪ ঘণ্টা) শেষ হয়েছে বা আগেই ব্যবহার করা হয়েছে। লগইন করে নতুন লিংক চাইতে পারেন।'
const NO_EMAIL_TEXT =
  'এই অ্যাকাউন্টে ইমেইল ঠিকানা নেই, তাই ইমেইল ভেরিফিকেশন বা ইমেইল লিংক পাওয়া যাবে না।'

function VerifyEmail() {
  const { verifyEmail, currentUser } = useAuth()
  const [resending, setResending] = useState(false)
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
        setMessage(SUCCESS_TEXT)
      } else {
        setStatus('error')
        setMessage(currentUser && !currentUser.email ? NO_EMAIL_TEXT : FAILED_TEXT)
      }
    },
    [currentUser, verifyEmail],
  )

  useEffect(() => {
    if (!urlToken || attemptedTokenRef.current === urlToken) return
    attemptedTokenRef.current = urlToken
    runVerify(urlToken)
  }, [runVerify, urlToken])

  const handleResend = async () => {
    if (!currentUser?.email) {
      setStatus('error')
      setMessage(NO_EMAIL_TEXT)
      return
    }
    setResending(true)
    try {
      const res = await authApi.resendVerification()
      if (res?.data?.alreadyVerified) {
        setStatus('success')
        setMessage('আপনার ইমেইল আগেই যাচাই করা হয়েছে।')
      } else if (res?.data?.sent) {
        toast.success(`${currentUser?.email || 'আপনার ইমেইলে'} নতুন লিংক পাঠানো হয়েছে।`)
      } else {
        toast.error('এই মুহূর্তে ইমেইল পাঠানো যায়নি। পরে আবার চেষ্টা করুন।')
      }
    } catch (error) {
      toast.error(error.message || 'লিংক পাঠানো যায়নি।')
    } finally {
      setResending(false)
    }
  }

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
              to={currentUser ? '/dashboard' : '/login'}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-6 py-3.5 font-semibold text-dark transition hover:bg-primary-hover"
            >
              {currentUser ? 'ড্যাশবোর্ডে যান' : 'লগইন করুন'} <FiArrowRight />
            </Link>
          </div>
        )}

        {(status === 'idle' || status === 'error') && (
          <div className="mt-6 space-y-5 text-left">
            {currentUser && !currentUser.email ? (
              <>
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-800">
                  {NO_EMAIL_TEXT}
                </p>
                <Link
                  to="/dashboard"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-6 py-3.5 font-semibold text-dark transition hover:bg-primary-hover"
                >
                  ড্যাশবোর্ডে যান <FiArrowRight />
                </Link>
              </>
            ) : (
              <>
            {status === 'error' && (
              <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-700">
                <FiXCircle className="mt-1 shrink-0 text-base" />
                <span>{message}</span>
              </div>
            )}
            {status === 'error' && currentUser && (
              <button
                type="button"
                onClick={handleResend}
                disabled={resending}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-primary bg-white px-6 py-3 font-semibold text-dark transition hover:bg-primary/10 disabled:opacity-60"
              >
                <FiRefreshCw className={resending ? 'animate-spin' : ''} />
                {resending ? 'পাঠানো হচ্ছে…' : 'নতুন যাচাই লিংক পাঠান'}
              </button>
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
              </>
            )}
          </div>
        )}
      </div>
    </main>
  )
}

export default VerifyEmail
