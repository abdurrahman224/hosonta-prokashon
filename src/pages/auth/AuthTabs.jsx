import { Link } from 'react-router-dom'

export default function AuthTabs({ active }) {
  return (
    <div
      className="mb-5 grid grid-cols-2 rounded-lg bg-cream p-1"
      role="tablist"
      aria-label="Account"
    >
      <Link
        to="/login"
        role="tab"
        aria-selected={active === 'login'}
        className={`rounded-md px-3 py-2 text-center text-sm font-semibold transition ${
          active === 'login'
            ? 'bg-white text-dark shadow-sm'
            : 'text-dark-muted hover:text-dark'
        }`}
      >
        Login
      </Link>
      <Link
        to="/register"
        role="tab"
        aria-selected={active === 'register'}
        className={`rounded-md px-3 py-2 text-center text-sm font-semibold transition ${
          active === 'register'
            ? 'bg-white text-dark shadow-sm'
            : 'text-dark-muted hover:text-dark'
        }`}
      >
        Registration
      </Link>
    </div>
  )
}
