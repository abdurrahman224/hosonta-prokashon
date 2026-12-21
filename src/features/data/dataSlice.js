import { createSlice } from '@reduxjs/toolkit'
import ordersSeed from '../../data/orders'
import reviewsSeed from '../../data/reviews'
import { initialPublishers } from '../../data/publishers'
import { getStoredBooks, saveStoredBooks } from '../../utils/authorStorage'

const ORDERS_KEY = 'hosonta_orders'
const STOCK_HISTORY_KEY = 'hosonta_stock_history'
const REVIEWS_KEY = 'hosonta_reviews'
const NOTIFICATIONS_KEY = 'hosonta_notifications'
const PUBLISHERS_KEY = 'hosonta_publishers'

function readStorage(key, fallback) {
  try {
    const stored = localStorage.getItem(key)
    return stored ? JSON.parse(stored) : fallback
  } catch {
    return fallback
  }
}

function getStockedBooks() {
  return getStoredBooks().map((book, idx) => ({
    ...book,
    publisher: book.publisher || (idx % 3 === 1 ? 'সেরা পাবলিকেশন' : 'হসন্ত প্রকাশন'),
    stock: Number.isFinite(Number(book.stock)) ? Number(book.stock) : 0,
    lowStockLimit: Number.isFinite(Number(book.lowStockLimit)) ? Number(book.lowStockLimit) : 5,
    isbn: book.isbn || book.sku || `HP-${String(book.id).padStart(4, '0')}`,
    sku: book.sku || book.isbn || `HP-${String(book.id).padStart(4, '0')}`,
  }))
}

function getStoredOrders() {
  const stored = readStorage(ORDERS_KEY, ordersSeed)
  const userIdsByName = Object.fromEntries(
    ordersSeed.filter((order) => order.userId).map((order) => [order.customerName, order.userId]),
  )
  const merged = [
    ...stored,
    ...ordersSeed.filter((seed) => !stored.some((order) => String(order.id) === String(seed.id))),
  ]
  return merged.map((order) => ({
    ...order,
    orderType: order.orderType || (order.shopName ? 'counter' : 'online'),
    userId: order.userId ?? userIdsByName[order.customerName],
    paymentStatus: order.paymentStatus ?? (order.orderType === 'counter' ? 'paid' : 'cod'),
    paymentMethod: order.paymentMethod ?? (order.orderType === 'counter' ? 'cash' : 'cod'),
    statusHistory: order.statusHistory ?? [{ status: order.status, at: `${order.date}T00:00:00.000Z` }],
  }))
}

function getStoredReviews() {
  const stored = readStorage(REVIEWS_KEY, reviewsSeed)
  return stored.map((review) => ({
    ...review,
    helpfulBy: Array.isArray(review.helpfulBy) ? review.helpfulBy : [],
    reports: Array.isArray(review.reports) ? review.reports : [],
  }))
}

function getStoredPublishers() {
  const stored = readStorage(PUBLISHERS_KEY, initialPublishers)
  const missing = initialPublishers.filter(
    (init) => !stored.some((item) => item.name === init.name || item.id === init.id),
  )
  return [...stored, ...missing]
}

function persistStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch (err) {
    console.error(`Failed to save ${key}`, err)
  }
}

const initialState = {
  orders: getStoredOrders(),
  books: getStockedBooks(),
  stockHistory: readStorage(STOCK_HISTORY_KEY, []),
  reviews: getStoredReviews(),
  notifications: readStorage(NOTIFICATIONS_KEY, []),
  publishers: getStoredPublishers(),
}

const dataSlice = createSlice({
  name: 'data',
  initialState,
  reducers: {
    publishersUpdated(state, action) {
      state.publishers = action.payload
      persistStorage(PUBLISHERS_KEY, action.payload)
    },
    reviewsUpdated(state, action) {
      state.reviews = action.payload
      persistStorage(REVIEWS_KEY, action.payload)
    },
    notificationsAdded(state, action) {
      const nextEntries = action.payload.map((entry) => ({
        id: `notification-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: new Date().toISOString(),
        read: false,
        ...entry,
      }))
      state.notifications = [...nextEntries, ...state.notifications]
      persistStorage(NOTIFICATIONS_KEY, state.notifications)
    },
    notificationMarkedRead(state, action) {
      state.notifications = state.notifications.map((item) =>
        item.id === action.payload ? { ...item, read: true } : item,
      )
      persistStorage(NOTIFICATIONS_KEY, state.notifications)
    },
    ordersUpdated(state, action) {
      state.orders = action.payload
      persistStorage(ORDERS_KEY, action.payload)
    },
    booksUpdated(state, action) {
      state.books = action.payload
      saveStoredBooks(action.payload)
    },
    orderAndBooksUpdated(state, action) {
      const { nextOrders, nextBooks } = action.payload
      if (nextBooks) {
        state.books = nextBooks
        saveStoredBooks(nextBooks)
      }
      if (nextOrders) {
        state.orders = nextOrders
        persistStorage(ORDERS_KEY, nextOrders)
      }
    },
    stockUpdated(state, action) {
      const { nextBooks, historyEntry } = action.payload
      state.books = nextBooks
      state.stockHistory = [historyEntry, ...state.stockHistory]
      saveStoredBooks(nextBooks)
      persistStorage(STOCK_HISTORY_KEY, state.stockHistory)
    },
  },
})

export const {
  publishersUpdated,
  reviewsUpdated,
  notificationsAdded,
  notificationMarkedRead,
  ordersUpdated,
  booksUpdated,
  orderAndBooksUpdated,
  stockUpdated,
} = dataSlice.actions

export const selectOrders = (state) => state.data.orders
export const selectBooks = (state) => state.data.books
export const selectStockHistory = (state) => state.data.stockHistory
export const selectReviews = (state) => state.data.reviews
export const selectNotifications = (state) => state.data.notifications
export const selectPublishers = (state) => state.data.publishers

export default dataSlice.reducer
