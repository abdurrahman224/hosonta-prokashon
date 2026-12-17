import { FiFacebook, FiInstagram, FiMail, FiMapPin, FiPhone, FiYoutube } from 'react-icons/fi'
import { Link } from 'react-router-dom'
import { useSiteInfo } from '../../hooks/usePublicSettings'

const quickLinks = [
  { key: 'home', to: '/', label: 'হোম' },
  { key: 'books', to: '/books', label: 'বই' },
  { key: 'authors', to: '/authors', label: 'লেখক' },
  { key: 'about', to: '/about', label: 'আমাদের সম্পর্কে' },
]

const socialClass =
  'rounded-full border border-white/15 p-2.5 text-white/70 transition hover:border-primary hover:text-primary'

function Footer() {
  const site = useSiteInfo()
  const socials = [
    { href: site.facebook, label: 'ফেসবুক', icon: <FiFacebook /> },
    { href: site.instagram, label: 'ইনস্টাগ্রাম', icon: <FiInstagram /> },
    { href: site.youtube, label: 'ইউটিউব', icon: <FiYoutube /> },
  ].filter((item) => item.href)

  return (
    <footer className="bg-dark text-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 md:grid-cols-2 md:px-8 lg:grid-cols-4">
        <div className="lg:col-span-2">
          <Link to="/" className="inline-block">
            <span className="block font-heading text-3xl font-bold text-primary">
              হসন্ত
            </span>
            <span className="block text-sm tracking-[0.25em] text-white/70">
              প্রকাশন
            </span>
          </Link>
          {site.about && (
            <p className="mt-5 max-w-md leading-8 text-white/65">{site.about}</p>
          )}
        </div>

        <div>
          <h2 className="font-heading text-lg font-semibold text-white">দ্রুত লিংক</h2>
          <ul className="mt-4 space-y-3">
            {quickLinks.map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  className="text-white/65 transition hover:text-primary"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="font-heading text-lg font-semibold text-white">যোগাযোগ</h2>
          <ul className="mt-4 space-y-3 text-white/65">
            {site.address && (
              <li className="flex items-start gap-3">
                <FiMapPin className="mt-1 shrink-0 text-primary" />
                <span>{site.address}</span>
              </li>
            )}
            {site.phone && (
              <li className="flex items-center gap-3">
                <FiPhone className="shrink-0 text-primary" />
                <a href={`tel:${site.phone.replace(/[^\d+]/g, '')}`} className="transition hover:text-primary">
                  {site.phone}
                </a>
              </li>
            )}
            {site.email && (
              <li className="flex items-center gap-3">
                <FiMail className="shrink-0 text-primary" />
                <a href={`mailto:${site.email}`} className="break-all transition hover:text-primary">
                  {site.email}
                </a>
              </li>
            )}
          </ul>
          {socials.length > 0 && (
            <div className="mt-6 flex gap-3">
              {socials.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={item.label}
                  className={socialClass}
                >
                  {item.icon}
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-7xl px-5 py-5 text-center text-sm text-white/50 md:px-8">
          © {new Date().getFullYear()} {site.siteName}। সর্বস্বত্ব সংরক্ষিত।
        </p>
      </div>
    </footer>
  )
}

export default Footer
