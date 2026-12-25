import { useState } from 'react'
import toast from 'react-hot-toast'
import { FiEye, FiEyeOff, FiUserPlus } from 'react-icons/fi'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../features/auth/useAuth'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import SEO from '../../components/common/SEO'
import AuthTabs from './AuthTabs'
import {
  isStrongBackendPassword,
  isValidBangladeshPhone,
  isValidEmail,
  normalizePhoneInput,
  PASSWORD_RULE_MESSAGE,
} from './authValidation'

function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    name: '',
    identifier: '',
    password: '',
    language: 'bn',
  })
  const [errors, setErrors] = useState({})
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleChange = (event) => {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: '', submit: '' }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const identifier = form.identifier.trim()
    let email = ''
    let normalizedPhone = ''
    const nextErrors = {}
    if (!form.name.trim()) {
      nextErrors.name = 'আপনার নাম লিখুন।'
    } else if (form.name.trim().length > 120) {
      nextErrors.name = 'নাম ১২০ অক্ষরের মধ্যে লিখুন।'
    }
    if (!identifier) {
      nextErrors.identifier = 'ইমেইল অথবা ফোন নম্বর দিন।'
    } else if (identifier.includes('@')) {
      if (!isValidEmail(identifier)) {
        nextErrors.identifier = 'সঠিক ইমেইল ঠিকানা লিখুন (সর্বোচ্চ ২৫৪ অক্ষর)।'
      } else {
        email = identifier
      }
    } else {
      normalizedPhone = normalizePhoneInput(identifier)
      if (!isValidBangladeshPhone(normalizedPhone)) {
        nextErrors.identifier = 'সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর (01XXXXXXXXX) লিখুন।'
      }
    }
    if (!isStrongBackendPassword(form.password)) {
      nextErrors.password = PASSWORD_RULE_MESSAGE
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    setIsSubmitting(true)
    const result = await register({
      name: form.name,
      email,
      phone: normalizedPhone,
      password: form.password,
      language: form.language,
    })
    setIsSubmitting(false)

    if (!result.success) {
      setErrors({ submit: result.message })
      return
    }

    toast.success('রেজিস্ট্রেশন সম্পন্ন হয়েছে এবং আপনি সাইন ইন করেছেন।')
    navigate('/dashboard', { replace: true })
  }

  return (
    <main className="flex min-h-[65vh] items-center justify-center bg-cream px-4 py-8">
      <SEO
        title="রেজিস্টার | হসন্ত প্রকাশন"
        description="হসন্ত প্রকাশনে নতুন অ্যাকাউন্ট তৈরি করুন।"
        noIndex
      />
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl sm:p-6">
        <AuthTabs active="register" />
        <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
          {errors.submit && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm leading-5 text-red-700">
              {errors.submit}
            </p>
          )}
          <FormField
            label="নাম"
            name="name"
            value={form.name}
            error={errors.name}
            onChange={handleChange}
            placeholder="আপনার নাম"
            maxLength={120}
          />
          <FormField
            label="ইমেইল অথবা ফোন নম্বর"
            name="identifier"
            value={form.identifier}
            error={errors.identifier}
            onChange={handleChange}
            placeholder="you@example.com অথবা 01XXXXXXXXX"
          />
          <PasswordField
            label="পাসওয়ার্ড"
            name="password"
            value={form.password}
            error={errors.password}
            visible={showPassword}
            onToggle={() => setShowPassword(v => !v)}
            onChange={handleChange}
            placeholder="At least 8 characters (letters and numbers)"
            hint="কমপক্ষে ৮ অক্ষর ও অন্তত ১টি ইংরেজি অক্ষর এবং ১টি সংখ্যা থাকতে হবে"
          />
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-dark transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <LoadingSpinner label="রেজিস্টার করা হচ্ছে..." />
            ) : (
              <>
                রেজিস্টার করুন <FiUserPlus />
              </>
            )}
          </button>
        </form>
      </div>
    </main>
  );
}

function FormField({
  label,
  name,
  type = 'text',
  value,
  error,
  onChange,
  placeholder,
  maxLength,
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-dark">{label}</span>
      <input
        name={name}
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        maxLength={maxLength}
        className={`w-full rounded-lg border bg-cream px-3 py-2.5 text-sm text-dark outline-none transition placeholder:text-dark-light focus:border-primary focus:ring-2 focus:ring-primary/20 ${
          error ? 'border-red-500' : 'border-dark/10'
        }`}
        aria-invalid={Boolean(error)}
      />
      {error && <span className="mt-1 block text-sm text-red-600">{error}</span>}
    </label>
  )
}

function PasswordField({
  label,
  name,
  value,
  error,
  visible,
  onToggle,
  onChange,
  placeholder,
  hint,
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-dark">{label}</span>
      <div className="relative">
        <input
          name={name}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          className={`w-full rounded-lg border bg-cream px-3 py-2.5 pr-11 text-sm text-dark outline-none transition placeholder:text-dark-light focus:border-primary focus:ring-2 focus:ring-primary/20 ${
            error ? 'border-red-500' : 'border-dark/10'
          }`}
          aria-invalid={Boolean(error)}
        />
        <button
          type="button"
          onClick={onToggle}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-lg text-dark-muted transition hover:text-dark"
          aria-label={visible ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
        >
          {visible ? <FiEyeOff /> : <FiEye />}
        </button>
      </div>
      {hint && !error && <span className="mt-1 block text-xs text-dark-muted">{hint}</span>}
      {error && <span className="mt-1 block text-sm text-red-600">{error}</span>}
    </label>
  )
}

export default Register
