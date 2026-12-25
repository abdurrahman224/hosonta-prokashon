import { useState } from 'react'
import toast from 'react-hot-toast'
import { FaFacebook } from 'react-icons/fa'
import { FcGoogle } from 'react-icons/fc'
import { FiEye, FiEyeOff, FiLogIn } from 'react-icons/fi'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../features/auth/useAuth'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import SEO from '../../components/common/SEO'
import AuthTabs from './AuthTabs'
import {
  isValidBangladeshPhone,
  isValidEmail,
  normalizeLoginIdentifier,
} from './authValidation'

function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ identifier: '', password: '' })
  const [error, setError] = useState(location.state?.message ?? '')
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    const normalizedIdentifier = normalizeLoginIdentifier(form.identifier)
    if (!normalizedIdentifier || !form.password) {
      setError('ইমেইল বা ফোন নম্বর ও পাসওয়ার্ড দুটোই লিখুন।')
      return
    }
    if (!isValidEmail(normalizedIdentifier) && !isValidBangladeshPhone(normalizedIdentifier)) {
      setError('সঠিক ইমেইল অথবা ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর (01XXXXXXXXX) লিখুন।')
      return
    }

    setError('')
    setIsSubmitting(true)
    const result = await login(normalizedIdentifier, form.password)
    setIsSubmitting(false)

    if (!result.success) {
      setError(result.message)
      return
    }

    toast.success('সফলভাবে লগইন হয়েছে।')
    const destination = location.state?.from?.pathname ?? '/dashboard'
    navigate(destination, { replace: true })
  }

  const handleSocialLogin = (provider) => {
    toast(`${provider} লগইন শীঘ্রই Firebase দিয়ে যুক্ত করা হবে।`)
  }

  const needsVerifyHint =
    form.identifier.includes('@') && /verify|ভেরিফাই/i.test(error)

  return (
    <AuthShell>
      <SEO title="লগইন | হসন্ত প্রকাশন" description="হসন্ত প্রকাশন অ্যাকাউন্টে লগইন করুন।" noIndex />
      <AuthTabs active="login" />
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-700">
            <p>{error}</p>
            {needsVerifyHint && (
              <Link to="/verify-email" className="mt-1 inline-block font-semibold underline">
                ইমেইল ভেরিফাই করতে এখানে ক্লিক করুন
              </Link>
            )}
          </div>
        )}
        <FormField
          label="Email or Phone Number"
          type="text"
          value={form.identifier}
          onChange={(value) => setForm({ ...form, identifier: value })}
          placeholder="example@email.com or 01XXXXXXXXX"
        />
        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-dark">Password</span>
            <Link
              to="/forgot-password"
              className="text-xs font-semibold text-primary-hover transition hover:text-dark"
            >
              Forgot Password?
            </Link>
          </div>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              value={form.password}
              onChange={(event) => setForm({ ...form, password: event.target.value })}
              placeholder="Enter password"
              className="w-full rounded-lg border border-dark/10 bg-cream px-3 py-2.5 pr-11 text-sm text-dark outline-none transition placeholder:text-dark-light focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-lg text-dark-muted transition hover:text-dark"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <FiEyeOff /> : <FiEye />}
            </button>
          </div>
        </div>
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-dark transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? <LoadingSpinner label="প্রবেশ করা হচ্ছে..." /> : <>লগইন করুন <FiLogIn /></>}
        </button>
      </form>

      <div className="my-4 flex items-center gap-3">
        <span className="h-px flex-1 bg-dark/10" />
        <span className="text-xs font-semibold uppercase tracking-wider text-dark-muted">অথবা</span>
        <span className="h-px flex-1 bg-dark/10" />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => handleSocialLogin('Google')}
          aria-label="Continue with Google"
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-dark/15 bg-white px-3 py-2.5 text-sm font-semibold text-dark transition hover:border-dark/30 hover:bg-cream"
        >
          <FcGoogle className="text-2xl" />
        </button>
        <button
          type="button"
          onClick={() => handleSocialLogin('Facebook')}
          aria-label="Continue with Facebook"
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-dark/15 bg-white px-3 py-2.5 text-sm font-semibold text-dark transition hover:border-dark/30 hover:bg-cream"
        >
          <FaFacebook className="text-2xl text-[#1877F2]" />
        </button>
      </div>
    </AuthShell>
  )
}

function AuthShell({ children }) {
  return (
    <main className="flex min-h-[65vh] items-center justify-center bg-cream px-4 py-8">
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl sm:p-6">
        {children}
      </div>
    </main>
  )
}

function FormField({ label, type, value, onChange, placeholder }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-dark">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-dark/10 bg-cream px-3 py-2.5 text-sm text-dark outline-none transition placeholder:text-dark-light focus:border-primary focus:ring-2 focus:ring-primary/20"
      />
    </label>
  )
}

export default Login
