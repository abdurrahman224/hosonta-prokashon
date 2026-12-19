import { useState } from 'react'
import toast from 'react-hot-toast'
import { FiArrowLeft, FiCheck, FiEye, FiEyeOff } from 'react-icons/fi'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import SEO from '../../components/common/SEO'
import { useAuth } from '../../features/auth/useAuth'
import { isStrongBackendPassword, PASSWORD_RULE_MESSAGE } from './authValidation'

function ResetPassword() {
  const { resetPassword } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [form, setForm] = useState({
    token: searchParams.get('token') || '',
    newPassword: '',
    confirmPassword: '',
  })
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!form.token.trim()) {
      setError('ভেরিফিকেশন টোকেন দিন।')
      return
    }
    if (!isStrongBackendPassword(form.newPassword)) {
      setError(PASSWORD_RULE_MESSAGE)
      return
    }
    if (form.newPassword !== form.confirmPassword) {
      setError('পাসওয়ার্ড দুটো একই নয়।')
      return
    }

    setError('')
    setIsSubmitting(true)
    const result = await resetPassword({
      token: form.token,
      newPassword: form.newPassword,
    })
    setIsSubmitting(false)

    if (!result.success) {
      setError(result.message)
      return
    }

    toast.success(result.message || 'পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে।')
    navigate('/login', { replace: true })
  }

  return (
    <main className="flex min-h-[75vh] items-center justify-center bg-cream px-5 py-12 md:py-20">
      <SEO title="পাসওয়ার্ড রিসেট | হসন্ত প্রকাশন" description="নতুন পাসওয়ার্ড সেট করুন।" noIndex />
      <div className="w-full max-w-md rounded-2xl bg-white p-7 shadow-xl md:p-9">
        <div className="text-center">
          <p className="font-heading text-sm font-semibold uppercase tracking-widest text-primary-hover">
            হসন্ত প্রকাশন
          </p>
          <h1 className="mt-3 font-heading text-3xl font-bold text-dark">নতুন পাসওয়ার্ড সেট করুন</h1>
          <p className="mt-2 text-dark-muted">আপনার অ্যাকাউন্টের জন্য নতুন পাসওয়ার্ড লিখুন।</p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-5">
          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-700">
              {error}
            </p>
          )}

          <label className="block">
            <span className="mb-2 block font-semibold text-dark">রিসেট টোকেন</span>
            <input
              type="text"
              value={form.token}
              onChange={(event) => setForm({ ...form, token: event.target.value })}
              placeholder="রিসেট টোকেন"
              className="w-full rounded-lg border border-dark/10 bg-cream px-4 py-3 text-dark outline-none transition placeholder:text-dark-light focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </label>

          <label className="block">
            <span className="mb-2 block font-semibold text-dark">নতুন পাসওয়ার্ড</span>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={form.newPassword}
                onChange={(event) => setForm({ ...form, newPassword: event.target.value })}
                placeholder="কমপক্ষে ৮ অক্ষর (অক্ষর ও সংখ্যা)"
                className="w-full rounded-lg border border-dark/10 bg-cream px-4 py-3 pr-11 text-dark outline-none transition placeholder:text-dark-light focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-lg text-dark-muted transition hover:text-dark"
                aria-label={showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
              >
                {showPassword ? <FiEyeOff /> : <FiEye />}
              </button>
            </div>
          </label>

          <label className="block">
            <span className="mb-2 block font-semibold text-dark">পাসওয়ার্ড নিশ্চিত করুন</span>
            <div className="relative">
              <input
                type={showConfirm ? 'text' : 'password'}
                value={form.confirmPassword}
                onChange={(event) => setForm({ ...form, confirmPassword: event.target.value })}
                placeholder="পাসওয়ার্ড আবার লিখুন"
                className="w-full rounded-lg border border-dark/10 bg-cream px-4 py-3 pr-11 text-dark outline-none transition placeholder:text-dark-light focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-lg text-dark-muted transition hover:text-dark"
                aria-label={showConfirm ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
              >
                {showConfirm ? <FiEyeOff /> : <FiEye />}
              </button>
            </div>
          </label>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-6 py-3.5 font-semibold text-dark transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <LoadingSpinner label="আপডেট হচ্ছে..." />
            ) : (
              <>
                পাসওয়ার্ড পরিবর্তন করুন <FiCheck />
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

export default ResetPassword
