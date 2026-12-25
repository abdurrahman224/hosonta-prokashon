export function normalizePhoneInput(value = '') {
  const bnDigits = '০১২৩৪৫৬৭৮৯'
  const cleaned = String(value)
    .trim()
    .replace(/[০-৯]/g, (d) => String(bnDigits.indexOf(d)))
    .replace(/[\s()-]/g, '')
  if (cleaned.startsWith('+88')) return cleaned.slice(3)
  if (cleaned.startsWith('8801')) return cleaned.slice(2)
  return cleaned
}

export function isValidEmail(value = '') {
  const email = String(value).trim()
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export function isValidBangladeshPhone(value = '') {
  return /^01[3-9]\d{8}$/.test(normalizePhoneInput(value))
}

export function normalizeLoginIdentifier(value = '') {
  const trimmed = String(value).trim()
  if (trimmed.includes('@')) return trimmed.toLowerCase()
  const normalizedPhone = normalizePhoneInput(trimmed)
  return isValidBangladeshPhone(normalizedPhone) ? normalizedPhone : trimmed
}

export function isStrongBackendPassword(value = '') {
  return value.length >= 8 && /[A-Za-z]/.test(value) && /\d/.test(value)
}

export const PASSWORD_RULE_MESSAGE =
  'পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে এবং অন্তত একটি ইংরেজি অক্ষর (A-Z / a-z) ও একটি সংখ্যা (0-9) থাকতে হবে।'
