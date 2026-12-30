const PROFILES_KEY = 'hosonta_expense_profiles_v1'
const VENDORS_KEY = 'hosonta_expense_vendors_v1'
const LEDGER_KEY = 'hosonta_expense_ledger_v1'

export const EXPENSE_PAYMENT_METHODS = ['Cash', 'bKash', 'Nagad', 'Bank']

export const PROFILE_COLORS = [
  { id: 'indigo', label: 'Indigo' },
  { id: 'purple', label: 'Purple' },
  { id: 'amber', label: 'Amber' },
  { id: 'sky', label: 'Sky' },
  { id: 'emerald', label: 'Emerald' },
  { id: 'rose', label: 'Rose' },
]

export function toProfileSlug(name = '') {
  return String(name)
    .trim()
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `profile-${Date.now()}`
}

export function resolveProfileIdFromCategory(category = '', explicitProfileId = '') {
  if (explicitProfileId) return explicitProfileId
  const c = String(category).trim().toLowerCase()
  if (c.includes('bind') || c.includes('বাইন্ডিং')) return 'prof-binding'
  if (c.includes('cover') || c.includes('design') || c.includes('প্রচ্ছদ')) return 'prof-cover'
  if (c.includes('manuscript') || c.includes('edit') || c.includes('পান্ডুলিপি') || c.includes('পাণ্ডুলিপি')) {
    return 'prof-manuscript'
  }
  if (c.includes('transport') || c.includes('courier') || c.includes('পরিবহন')) return 'prof-transport'
  return 'prof-other'
}

function daysAgoIso(days, hour = 11, minute = 30) {
  const d = new Date()
  d.setDate(d.getDate() - days)
  d.setHours(hour, minute, 0, 0)
  return d.toISOString()
}

const DEFAULT_PROFILES = [
  {
    id: 'prof-manuscript',
    slug: 'manuscript',
    name: 'Manuscript',
    subtitle: 'Author advances, editing, proof-reading & composing',
    color: 'indigo',
    isDefault: true,
    createdAt: daysAgoIso(45),
  },
  {
    id: 'prof-cover',
    slug: 'cover-design',
    name: 'Cover & Design',
    subtitle: 'Cover artwork, inner page layout & plate setup',
    color: 'purple',
    isDefault: true,
    createdAt: daysAgoIso(45),
  },
  {
    id: 'prof-binding',
    slug: 'binding',
    name: 'Binding',
    subtitle: 'Bindery houses, stitching, hardbound & lamination',
    color: 'amber',
    isDefault: true,
    createdAt: daysAgoIso(45),
  },
  {
    id: 'prof-transport',
    slug: 'transport',
    name: 'Transport',
    subtitle: 'Van rental, courier dispatch, press pickup & book fair',
    color: 'sky',
    isDefault: true,
    createdAt: daysAgoIso(45),
  },
  {
    id: 'prof-other',
    slug: 'other',
    name: 'Other',
    subtitle: 'Packaging supplies, office tea, utilities & misc',
    color: 'emerald',
    isDefault: true,
    createdAt: daysAgoIso(45),
  },
]

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(fallback))
      return fallback
    }
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : fallback
  } catch {
    return fallback
  }
}

function writeJson(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data))
  } catch {
    // ignore storage quota failures
  }
}

export function getExpenseProfiles() {
  return readJson(PROFILES_KEY, DEFAULT_PROFILES)
}

export function addExpenseProfile({ name, subtitle = '', color = 'indigo' }) {
  const trimmed = String(name || '').trim()
  if (!trimmed) return null
  const profiles = getExpenseProfiles()
  const baseSlug = toProfileSlug(trimmed)
  let slug = baseSlug
  let idx = 2
  while (profiles.some((p) => p.slug === slug)) {
    slug = `${baseSlug}-${idx}`
    idx += 1
  }
  const newProfile = {
    id: `prof-${Date.now()}`,
    slug,
    name: trimmed,
    subtitle: String(subtitle || '').trim() || 'Custom expense ledger profile',
    color,
    isDefault: false,
    createdAt: new Date().toISOString(),
  }
  const updated = [...profiles, newProfile]
  writeJson(PROFILES_KEY, updated)
  return newProfile
}

export function deleteExpenseProfile(profileId) {
  const profiles = getExpenseProfiles()
  const target = profiles.find((p) => p.id === profileId)
  if (!target || target.isDefault) return false
  writeJson(
    PROFILES_KEY,
    profiles.filter((p) => p.id !== profileId),
  )
  const vendors = getExpenseVendors().filter((v) => v.profileId !== profileId)
  writeJson(VENDORS_KEY, vendors)
  const ledger = getExpenseLedger().filter((e) => e.profileId !== profileId)
  writeJson(LEDGER_KEY, ledger)
  return true
}

export function getExpenseVendors() {
  return readJson(VENDORS_KEY, [])
}

export function addExpenseVendor({ profileId, name, phone = '', notes = '' }) {
  const trimmedName = String(name || '').trim()
  if (!profileId || !trimmedName) return null
  const vendors = getExpenseVendors()
  const existing = vendors.find(
    (v) =>
      v.profileId === profileId &&
      v.name.toLowerCase() === trimmedName.toLowerCase(),
  )
  if (existing) return existing

  const newVendor = {
    id: `vend-${Date.now()}-${Math.floor(Math.random() * 100)}`,
    profileId,
    name: trimmedName,
    phone: String(phone || '').trim(),
    notes: String(notes || '').trim(),
    createdAt: new Date().toISOString(),
  }
  writeJson(VENDORS_KEY, [...vendors, newVendor])
  return newVendor
}

export function getExpenseLedger() {
  const list = readJson(LEDGER_KEY, [])
  return [...list].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  )
}

export function addExpenseEntry({
  profileId,
  vendorId = '',
  vendorName = '',
  vendorPhone = '',
  bookTitle = '',
  description = '',
  billAmount = 0,
  paidAmount = 0,
  method = 'Cash',
  recordedById = '',
  recordedByName = 'Staff',
  recordedByRole = 'employee',
  authorizedBy = '',
  createdAt = '',
  totalCostRefId = '',
  source = 'Direct Entry',
}) {
  if (!profileId) return null
  let resolvedVendorId = vendorId
  let resolvedVendorName = String(vendorName || '').trim()

  const vendors = getExpenseVendors()
  if (resolvedVendorId) {
    const found = vendors.find((v) => v.id === resolvedVendorId)
    if (found) resolvedVendorName = found.name
  } else if (resolvedVendorName) {
    const matchedOrCreated = addExpenseVendor({
      profileId,
      name: resolvedVendorName,
      phone: vendorPhone,
    })
    if (matchedOrCreated) {
      resolvedVendorId = matchedOrCreated.id
      resolvedVendorName = matchedOrCreated.name
    }
  }

  if (!resolvedVendorName) {
    resolvedVendorName = 'General Cash Expense'
  }

  const ledger = readJson(LEDGER_KEY, [])
  const numericRef = 1001 + ledger.length
  const newEntry = {
    id: `exp-${Date.now()}`,
    refNo: totalCostRefId || `EXP-${numericRef}`,
    totalCostRefId: totalCostRefId || '',
    source: source || 'Direct Entry',
    profileId,
    vendorId: resolvedVendorId || `adhoc-${profileId}`,
    vendorName: resolvedVendorName,
    bookTitle: String(bookTitle || '').trim(),
    description: String(description || '').trim(),
    billAmount: Math.max(0, Number(billAmount) || 0),
    paidAmount: Math.max(0, Number(paidAmount) || 0),
    method: method || 'Cash',
    recordedById: recordedById || 'unknown',
    recordedByName: recordedByName || 'Staff',
    recordedByRole: recordedByRole || 'employee',
    authorizedBy:
      String(authorizedBy || '').trim() ||
      (recordedByRole === 'admin' ? 'Self (Admin)' : 'Authorized by Admin'),
    createdAt: createdAt || new Date().toISOString(),
  }

  writeJson(LEDGER_KEY, [newEntry, ...ledger])
  return newEntry
}

export function syncCostToExpenseProfile({
  totalCostRefId,
  profileId = '',
  category = '',
  vendorName = '',
  bookTitle = '',
  description = '',
  paidAmount = 0,
  dueAmount = 0,
  method = 'Cash',
  date = '',
  recordedById = '',
  recordedByName = 'Admin',
  recordedByRole = 'admin',
}) {
  if (!totalCostRefId) return null
  const resolvedProfileId = resolveProfileIdFromCategory(category, profileId)
  const paid = Math.max(0, Number(paidAmount) || 0)
  const due = Math.max(0, Number(dueAmount) || 0)
  const billAmount = paid + due
  const resolvedDateIso = date
    ? new Date(`${date}T12:00:00`).toISOString()
    : new Date().toISOString()
  const resolvedVendor =
    String(vendorName || '').trim() ||
    (bookTitle ? `${category || 'Expense'} — ${bookTitle}` : `${category || 'Expense'} Account`)

  const ledger = readJson(LEDGER_KEY, [])
  const existing = ledger.find((e) => e.totalCostRefId === totalCostRefId)

  if (existing) {
    const matchedVendor = addExpenseVendor({
      profileId: resolvedProfileId,
      name: resolvedVendor,
    })
    return updateExpenseEntry(existing.id, {
      profileId: resolvedProfileId,
      vendorId: matchedVendor?.id || existing.vendorId,
      vendorName: matchedVendor?.name || resolvedVendor,
      bookTitle: String(bookTitle || '').trim(),
      description: String(description || '').trim(),
      billAmount,
      paidAmount: paid,
      method: method || existing.method || 'Cash',
      createdAt: resolvedDateIso,
    })
  }

  return addExpenseEntry({
    profileId: resolvedProfileId,
    vendorName: resolvedVendor,
    bookTitle,
    description,
    billAmount,
    paidAmount: paid,
    method: method || 'Cash',
    recordedById,
    recordedByName,
    recordedByRole,
    authorizedBy: 'Synced from Total Cost',
    createdAt: resolvedDateIso,
    totalCostRefId,
    source: 'Total Cost',
  })
}

export function removeSyncedCostFromProfile(totalCostRefId) {
  if (!totalCostRefId) return false
  const ledger = readJson(LEDGER_KEY, [])
  const filtered = ledger.filter((item) => item.totalCostRefId !== totalCostRefId)
  if (filtered.length === ledger.length) return false
  writeJson(LEDGER_KEY, filtered)
  return true
}

export function updateExpenseEntry(entryId, patch) {
  const ledger = readJson(LEDGER_KEY, [])
  let updatedItem = null
  const next = ledger.map((item) => {
    if (item.id !== entryId) return item
    updatedItem = {
      ...item,
      ...patch,
      billAmount:
        patch.billAmount !== undefined
          ? Math.max(0, Number(patch.billAmount) || 0)
          : item.billAmount,
      paidAmount:
        patch.paidAmount !== undefined
          ? Math.max(0, Number(patch.paidAmount) || 0)
          : item.paidAmount,
    }
    return updatedItem
  })
  writeJson(LEDGER_KEY, next)
  return updatedItem
}

export function deleteExpenseEntry(entryId) {
  const ledger = readJson(LEDGER_KEY, [])
  const filtered = ledger.filter((item) => item.id !== entryId)
  if (filtered.length === ledger.length) return false
  writeJson(LEDGER_KEY, filtered)
  return true
}

export function summarizeProfiles(profiles, vendors, ledger) {
  const vendorAggByProfile = {}
  for (const entry of ledger) {
    const pid = entry.profileId
    if (!vendorAggByProfile[pid]) vendorAggByProfile[pid] = {}
    const vKey = entry.vendorId || entry.vendorName
    if (!vendorAggByProfile[pid][vKey]) {
      vendorAggByProfile[pid][vKey] = { payable: 0, paid: 0 }
    }
    vendorAggByProfile[pid][vKey].payable += Number(entry.billAmount) || 0
    vendorAggByProfile[pid][vKey].paid += Number(entry.paidAmount) || 0
  }

  const enrichedProfiles = profiles.map((profile) => {
    const entries = ledger.filter((e) => e.profileId === profile.id)
    const profileVendors = vendors.filter((v) => v.profileId === profile.id)
    const totalPayable = entries.reduce(
      (sum, e) => sum + (Number(e.billAmount) || 0),
      0,
    )
    const totalPaid = entries.reduce(
      (sum, e) => sum + (Number(e.paidAmount) || 0),
      0,
    )
    const netDue = Math.max(0, totalPayable - totalPaid)
    const unallocatedVendorDue = Object.values(
      vendorAggByProfile[profile.id] || {},
    ).reduce((sum, agg) => sum + Math.max(0, agg.payable - agg.paid), 0)

    return {
      ...profile,
      totalPayable,
      totalPaid,
      totalDue: Math.max(netDue, unallocatedVendorDue),
      vendorCount: profileVendors.length,
      entryCount: entries.length,
      latestEntry: entries[0] || null,
    }
  })

  const totals = enrichedProfiles.reduce(
    (acc, p) => {
      acc.totalPayable += p.totalPayable
      acc.totalPaid += p.totalPaid
      acc.totalDue += p.totalDue
      acc.entryCount += p.entryCount
      return acc
    },
    { totalPayable: 0, totalPaid: 0, totalDue: 0, entryCount: 0 },
  )

  return { profiles: enrichedProfiles, totals }
}

export function summarizeVendors(profileId, vendors, ledger) {
  const profileVendors = vendors.filter((v) => v.profileId === profileId)
  const profileLedger = ledger.filter((e) => e.profileId === profileId)

  const byKey = new Map()
  for (const vendor of profileVendors) {
    byKey.set(vendor.id, {
      id: vendor.id,
      name: vendor.name,
      phone: vendor.phone || '',
      notes: vendor.notes || '',
      totalPayable: 0,
      totalPaid: 0,
      totalDue: 0,
      entryCount: 0,
      lastTransactionAt: null,
    })
  }

  for (const entry of profileLedger) {
    const key = entry.vendorId || entry.vendorName
    if (!byKey.has(key)) {
      byKey.set(key, {
        id: key,
        name: entry.vendorName || 'General Payee',
        phone: '',
        notes: '',
        totalPayable: 0,
        totalPaid: 0,
        totalDue: 0,
        entryCount: 0,
        lastTransactionAt: null,
      })
    }
    const row = byKey.get(key)
    row.totalPayable += Number(entry.billAmount) || 0
    row.totalPaid += Number(entry.paidAmount) || 0
    row.entryCount += 1
    if (
      !row.lastTransactionAt ||
      new Date(entry.createdAt).getTime() > new Date(row.lastTransactionAt).getTime()
    ) {
      row.lastTransactionAt = entry.createdAt
    }
  }

  return Array.from(byKey.values())
    .map((row) => ({
      ...row,
      totalDue: Math.max(0, row.totalPayable - row.totalPaid),
    }))
    .sort((a, b) => b.totalDue - a.totalDue || b.totalPaid - a.totalPaid)
}
