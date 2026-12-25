import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { FiMail, FiX } from 'react-icons/fi'
import { authApi } from '../../features/auth/authApi'
import { useAuth } from '../../features/auth/useAuth'
import { userApi } from '../../features/dashboard/user/userApi'

const DISMISS_KEY = 'hosonta_verify_banner_dismissed'

/**
 * Reminds signed-in users who must confirm their email (only roles listed in
 * the server's EMAIL_VERIFICATION_ROLES; none by default) and lets them
 * request a new link.
 */
export default function EmailVerificationBanner() {
  const { currentUser, syncCurrentUser } = useAuth()
  const [sending, setSending] = useState(false)
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === '1'
    } catch {
      return false
    }
  })
  const required = Boolean(
    currentUser?.email && currentUser?.emailVerificationRequired,
  )
  const unknown = required && currentUser.emailVerified === undefined

  // Sessions saved before this feature have no flag yet: look it up once.
  useEffect(() => {
    if (!unknown) return undefined
    let active = true
    userApi
      .getMyProfile()
      .then((res) => {
        if (active && res?.data) syncCurrentUser(res.data)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [unknown, syncCurrentUser])

  if (!required || currentUser.emailVerified !== false || dismissed) return null

  const handleResend = async () => {
    setSending(true)
    try {
      const res = await authApi.resendVerification()
      if (res?.data?.alreadyVerified) {
        syncCurrentUser({ ...currentUser, role: currentUser.rawRole || currentUser.role, emailVerified: true })
        toast.success('আপনার ইমেইল আগেই যাচাই করা হয়েছে।')
      } else if (res?.data?.sent) {
        toast.success(`${currentUser.email}-এ নতুন যাচাই লিংক পাঠানো হয়েছে। ইনবক্স ও স্প্যাম ফোল্ডার দেখুন।`)
      } else {
        toast.error('এই মুহূর্তে ইমেইল পাঠানো যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।')
      }
    } catch (error) {
      toast.error(error.message || 'লিংক পাঠানো যায়নি।')
    } finally {
      setSending(false)
    }
  }

  const handleDismiss = () => {
    setDismissed(true)
    try {
      sessionStorage.setItem(DISMISS_KEY, '1')
    } catch {
      // ignore
    }
  }

  return (
    <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900 shadow-xs sm:flex-row sm:items-center">
      <FiMail className="hidden shrink-0 text-xl sm:block" />
      <p className="flex-1 text-sm leading-6">
        আপনার ইমেইল <span className="font-semibold">{currentUser.email}</span> এখনো যাচাই করা হয়নি।
        ইমেইলে পাঠানো লিংকে ক্লিক করে যাচাই করুন।
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleResend}
          disabled={sending}
          className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-amber-600 disabled:opacity-60"
        >
          {sending ? 'পাঠানো হচ্ছে…' : 'আবার লিংক পাঠান'}
        </button>
        <button
          type="button"
          onClick={handleDismiss}
          className="rounded-lg p-1.5 text-amber-700 hover:bg-amber-100"
          aria-label="Hide for now"
          title="এখনকার মতো লুকান"
        >
          <FiX />
        </button>
      </div>
    </div>
  )
}
