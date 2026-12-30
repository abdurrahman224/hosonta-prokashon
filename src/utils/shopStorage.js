const SHOPS_STORAGE_KEY = 'hosonta_shops_data'

export function getStoredShops() {
  try {
    const raw = localStorage.getItem(SHOPS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch (err) {
    console.error('Failed to load shops from localStorage', err)
    return []
  }
}

export function saveStoredShops(shops) {
  try {
    localStorage.setItem(SHOPS_STORAGE_KEY, JSON.stringify(shops))
  } catch (err) {
    console.error('Failed to save shops to localStorage', err)
  }
}

export function addStoredShop(newShop) {
  const current = getStoredShops()
  const shopWithId = {
    ...newShop,
    id: newShop.id || `shop-${Date.now()}`,
    established: newShop.established || String(new Date().getFullYear()),
    category: newShop.category || 'Bookshop & Retail Customer',
    status: newShop.status || 'active',
    defaultCommission: Number(newShop.defaultCommission || 30),
    initialDue: Number(newShop.initialDue || 0),
  }
  const updated = [shopWithId, ...current]
  saveStoredShops(updated)
  return shopWithId
}

export function updateStoredShop(id, updates) {
  const current = getStoredShops()
  const updated = current.map((shop) =>
    String(shop.id) === String(id) ? { ...shop, ...updates } : shop,
  )
  saveStoredShops(updated)
  return updated
}
