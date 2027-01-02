import { useEffect, useState } from 'react'
import { storefrontApi } from '../features/storefront/storefrontApi'

export const IMO_URL = 'https://s.imoim.net/NQADQY'

/**
 * Shown until the admin fills Settings → Site & Contact, and for any field
 * left empty there. Empty social links are hidden.
 */
export const SITE_INFO_DEFAULTS = {
  siteName: 'হসন্ত প্রকাশন',
  about:
    'বাংলা সাহিত্য, জ্ঞান ও সৃজনশীলতার সমৃদ্ধ প্রকাশনা। পাঠকের হাতে মানসম্মত বই পৌঁছে দেওয়াই আমাদের অঙ্গীকার।',
  phone: '01628-037591',
  whatsapp: '01628-037591',
  email: 'hasanta.pro@gmail.com',
  address: '৩৮/২ মান্নান মার্কেট  (২য় তলা), বাংলাবাজার, ঢাকা-১১০০',
  facebook: 'https://www.facebook.com/hosontoprokashoni/',
  instagram: '',
  youtube: '',
  website: 'https://hikmabd.com/',
  websiteLabel: 'হিকমা বিডি',
};

let cachedRequest = null

function loadPublicSettings() {
  if (!cachedRequest) {
    cachedRequest = storefrontApi
      .getPublicSettings()
      .then(response => response?.data || {})
      .catch(() => {
        cachedRequest = null
        return {}
      })
  }
  return cachedRequest
}

/** Drop the cached copy so the next read sees what an admin just saved. */
export function refreshPublicSettings() {
  cachedRequest = null
  return loadPublicSettings()
}

/** All public settings (delivery_charges, site_info, ...); {} until loaded. */
export function usePublicSettings() {
  const [settings, setSettings] = useState({})

  useEffect(() => {
    let active = true
    loadPublicSettings().then(value => {
      if (active) setSettings(value)
    })
    return () => {
      active = false
    }
  }, [])

  return settings
}

// A saved field wins even when empty (that hides it); a field never saved
// uses its default. The site name always has a value.
export function mergeSiteInfo(value) {
  const merged = { ...SITE_INFO_DEFAULTS }
  if (value && typeof value === 'object') {
    Object.entries(value).forEach(([key, fieldValue]) => {
      if (typeof fieldValue === 'string') merged[key] = fieldValue.trim()
    })
  }
  if (!merged.siteName) merged.siteName = SITE_INFO_DEFAULTS.siteName
  return merged
}

/** Site name, contact details and social links, with defaults filled in. */
export function useSiteInfo() {
  return mergeSiteInfo(usePublicSettings().site_info)
}

/** "01628-037591" → "https://wa.me/8801628037591". */
export function whatsappLink(number) {
  const digits = String(number || '').replace(/\D/g, '')
  if (!digits) return ''
  return `https://wa.me/${digits.startsWith('88') ? digits : `88${digits}`}`
}
