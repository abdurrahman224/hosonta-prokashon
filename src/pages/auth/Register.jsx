import { useState } from 'react'
import toast from 'react-hot-toast'
import { FaFacebook } from 'react-icons/fa'
import { FcGoogle } from 'react-icons/fc'
import { FiArrowRight, FiEye, FiEyeOff, FiUserPlus } from 'react-icons/fi'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../features/auth/useAuth'
import LoadingSpinner from '../../components/common/LoadingSpinner'
import SEO from '../../components/common/SEO'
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
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    language: 'bn',
  })
  const [errors, setErrors] = useState({})
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleChange = (event) => {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: '', submit: '' }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const normalizedPhone = normalizePhoneInput(form.phone)
    const nextErrors = {}
    if (!form.name.trim()) nextErrors.name = 'আপনার নাম লিখুন।'
    if (!isValidEmail(form.email)) nextErrors.email = 'সঠিক ইমেইল ঠিকানা লিখুন।'
    if (!isValidBangladeshPhone(normalizedPhone)) {
      nextErrors.phone = 'সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর (01XXXXXXXXX) লিখুন।'
    }
    if (!isStrongBackendPassword(form.password)) {
      nextErrors.password = PASSWORD_RULE_MESSAGE
    }
    if (form.password !== form.confirmPassword) {
      nextErrors.confirmPassword = 'পাসওয়ার্ড দুটো একই নয়।'
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    setIsSubmitting(true)
    const result = await register({
      name: form.name,
      email: form.email,
      phone: normalizedPhone,
      password: form.password,
      language: form.language,
    })
    setIsSubmitting(false)

    if (!result.success) {
      setErrors({ submit: result.message })
      return
    }

    toast.success('রেজিস্ট্রেশন সম্পন্ন হয়েছে। এখন লগইন করুন।')
    navigate('/login', { replace: true })
  }

  const handleSocialLogin = (provider) => {
    toast(`${provider} সাইন আপ শীঘ্রই Firebase দিয়ে যুক্ত করা হবে।`)
  }

  return (
    <main className="flex min-h-[75vh] items-center justify-center bg-cream px-5 py-12 md:py-20">
      <SEO title="রেজিস্টার | হসন্ত প্রকাশন" description="হসন্ত প্রকাশনে নতুন অ্যাকাউন্ট তৈরি করুন।" noIndex />
      <div className="w-full max-w-md rounded-2xl bg-white p-7 shadow-xl md:p-9">
        <div className="text-center">
          <p className="font-heading text-sm font-semibold uppercase tracking-widest text-primary-hover">
            হসন্ত প্রকাশন
          </p>
          <h1 className="mt-3 font-heading text-3xl font-bold text-dark">
            নতুন অ্যাকাউন্ট তৈরি করুন
          </h1>
          <p className="mt-2 text-dark-muted">আমাদের প্রকাশনা পরিবারের অংশ হোন।</p>
        </div>
        <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-5">
          {errors.submit && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-700">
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
          />
          <FormField
            label="ইমেইল"
            name="email"
            type="email"
            value={form.email}
            error={errors.email}
            onChange={handleChange}
            placeholder="আপনার ইমেইল"
          />
          <FormField
            label="ফোন নম্বর"
            name="phone"
            type="tel"
            value={form.phone}
            error={errors.phone}
            onChange={handleChange}
            placeholder="01XXXXXXXXX"
          />
          <PasswordField
            label="পাসওয়ার্ড"
            name="password"
            value={form.password}
            error={errors.password}
            visible={showPassword}
            onToggle={() => setShowPassword((v) => !v)}
            onChange={handleChange}
            placeholder="কমপক্ষে ৮ অক্ষর (অক্ষর ও সংখ্যা)"
            hint="কমপক্ষে ৮ অক্ষর ও অন্তত ১টি ইংরেজি অক্ষর এবং ১টি সংখ্যা থাকতে হবে"
          />
          <PasswordField
            label="পাসওয়ার্ড নিশ্চিত করুন"
            name="confirmPassword"
            value={form.confirmPassword}
            error={errors.confirmPassword}
            visible={showConfirmPassword}
            onToggle={() => setShowConfirmPassword((v) => !v)}
            onChange={handleChange}
            placeholder="পাসওয়ার্ড আবার লিখুন"
          />
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-6 py-3.5 font-semibold text-dark transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? <LoadingSpinner label="রেজিস্টার করা হচ্ছে..." /> : <>রেজিস্টার করুন <FiUserPlus /></>}
          </button>
        </form>

        <div className="my-6 flex items-center gap-3">
          <span className="h-px flex-1 bg-dark/10" />
          <span className="text-xs font-semibold uppercase tracking-wider text-dark-muted">অথবা</span>
          <span className="h-px flex-1 bg-dark/10" />
        </div>

        <div className="space-y-3">
          <button
            type="button"
            onClick={() => handleSocialLogin('Google')}
            className="inline-flex w-full items-center justify-center gap-3 rounded-lg border border-dark/15 bg-white px-4 py-3 text-sm font-semibold text-dark transition hover:border-dark/30 hover:bg-cream"
          >
            <FcGoogle className="text-xl" />
            Continue with Google
          </button>
          <button
            type="button"
            onClick={() => handleSocialLogin('Facebook')}
            className="inline-flex w-full items-center justify-center gap-3 rounded-lg border border-dark/15 bg-white px-4 py-3 text-sm font-semibold text-dark transition hover:border-dark/30 hover:bg-cream"
          >
            <FaFacebook className="text-xl text-[#1877F2]" />
            Continue with Facebook
          </button>
        </div>

        <p className="mt-7 text-center text-dark-muted">
          আগে থেকেই অ্যাকাউন্ট আছে?{' '}
          <Link to="/login" className="font-semibold text-primary-hover hover:text-dark">
            লগইন করুন <FiArrowRight className="inline" />
          </Link>
        </p>
      </div>
    </main>
  )
}

function FormField({ label, name, type = 'text', value, error, onChange, placeholder }) {
  return (
    <label className="block">
      <span className="mb-2 block font-semibold text-dark">{label}</span>
      <input
        name={name}
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className={`w-full rounded-lg border bg-cream px-4 py-3 text-dark outline-none transition placeholder:text-dark-light focus:border-primary focus:ring-2 focus:ring-primary/20 ${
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
      <span className="mb-2 block font-semibold text-dark">{label}</span>
      <div className="relative">
        <input
          name={name}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          className={`w-full rounded-lg border bg-cream px-4 py-3 pr-11 text-dark outline-none transition placeholder:text-dark-light focus:border-primary focus:ring-2 focus:ring-primary/20 ${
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
