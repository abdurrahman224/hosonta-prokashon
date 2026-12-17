// Same rules as the API (book-backend src/common/utils/isbn.ts): ISBN-10 or
// ISBN-13, hyphens/spaces/Bangla digits allowed, saved as ISBN-13 digits.

function isbn13CheckDigit(first12) {
  let sum = 0
  for (let i = 0; i < 12; i += 1) sum += Number(first12[i]) * (i % 2 === 0 ? 1 : 3)
  return (10 - (sum % 10)) % 10
}

function validIsbn10(isbn) {
  if (!/^\d{9}[\dX]$/.test(isbn)) return false
  let sum = 0
  for (let i = 0; i < 10; i += 1) sum += (isbn[i] === 'X' ? 10 : Number(isbn[i])) * (10 - i)
  return sum % 11 === 0
}

/** Returns the ISBN-13 digits, or null when the number is not a valid ISBN. */
export function normalizeIsbn(input) {
  if (input == null) return null
  const text = String(input)
    .replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6))
    .replace(/^ISBN(?:-1[03])?:?/i, '')
    .replace(/[\s-]/g, '')
    .toUpperCase()
  if (/^97[89]\d{10}$/.test(text)) {
    return isbn13CheckDigit(text) === Number(text[12]) ? text : null
  }
  if (validIsbn10(text)) {
    const first12 = `978${text.slice(0, 9)}`
    return `${first12}${isbn13CheckDigit(first12)}`
  }
  return null
}

/** 9789849000013 → 978-984900001-3 (for display). */
export function formatIsbn(isbn) {
  const digits = String(isbn || '')
  return digits.length === 13
    ? `${digits.slice(0, 3)}-${digits.slice(3, 12)}-${digits.slice(12)}`
    : digits
}
