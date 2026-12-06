import { createSlice } from '@reduxjs/toolkit'
import { getStoredBooks } from '../../utils/authorStorage'
import { getStoredSession, loginSuccess, loginUserThunk, logoutSuccess } from '../auth/authSlice'

const GUEST_CART_KEY = 'hosonta_cart_guest'

function readCart(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || '[]')
  } catch {
    return []
  }
}

export function getCartKey(userId) {
  return userId ? `hosonta_cart_${userId}` : GUEST_CART_KEY
}

function mergeCart(first, second, books) {
  const merged = first.map((item) => ({ ...item }))
  second.forEach((item) => {
    const existing = merged.find((entry) => String(entry.bookId) === String(item.bookId))
    const book =
      item.book || books.find((entry) => String(entry.id) === String(item.bookId))
    const max = Number(book?.stock ?? 20)
    if (existing) {
      existing.quantity = Math.min(max, existing.quantity + item.quantity)
      if (!existing.book && book) existing.book = book
    } else if (max > 0) {
      merged.push({
        bookId: item.bookId,
        quantity: Math.min(max, item.quantity),
        ...(book ? { book } : {}),
      })
    }
  })
  return merged.filter((item) => item.quantity > 0)
}

function saveCart(key, items) {
  localStorage.setItem(key, JSON.stringify(items))
}

function resolveInitialCart() {
  const session = getStoredSession()
  const activeKey = getCartKey(session?.id)
  if (!session?.id) {
    return { key: activeKey, items: readCart(activeKey), lastAdded: null }
  }
  const guestItems = readCart(GUEST_CART_KEY)
  const userItems = readCart(activeKey)
  if (guestItems.length === 0) {
    return { key: activeKey, items: userItems, lastAdded: null }
  }
  const merged = mergeCart(userItems, guestItems, getStoredBooks())
  saveCart(activeKey, merged)
  localStorage.removeItem(GUEST_CART_KEY)
  return { key: activeKey, items: merged, lastAdded: null }
}

const cartSlice = createSlice({
  name: 'cart',
  initialState: resolveInitialCart,
  reducers: {
    cartItemAdded(state, action) {
      const { bookId, quantity, book, lastAdded } = action.payload
      const snapshot = book || lastAdded?.book || null
      const existing = state.items.find((item) => String(item.bookId) === String(bookId))
      state.items = existing
        ? state.items.map((item) =>
            String(item.bookId) === String(bookId)
              ? {
                  ...item,
                  quantity: item.quantity + quantity,
                  ...(snapshot ? { book: snapshot } : {}),
                }
              : item,
          )
        : [
            ...state.items,
            { bookId, quantity, ...(snapshot ? { book: snapshot } : {}) },
          ]
      state.lastAdded = lastAdded
      saveCart(state.key, state.items)
    },
    cartItemRemoved(state, action) {
      state.items = state.items.filter((item) => String(item.bookId) !== String(action.payload))
      saveCart(state.key, state.items)
    },
    cartItemQuantityUpdated(state, action) {
      const { bookId, quantity } = action.payload
      state.items =
        quantity === 0
          ? state.items.filter((item) => String(item.bookId) !== String(bookId))
          : state.items.map((item) =>
              String(item.bookId) === String(bookId) ? { ...item, quantity } : item,
            )
      saveCart(state.key, state.items)
    },
    cartCleared(state) {
      state.items = []
      saveCart(state.key, state.items)
    },
    lastAddedClosed(state) {
      state.lastAdded = null
    },
  },
  extraReducers: (builder) => {
    const applyLoginCart = (state, user) => {
      const nextKey = getCartKey(user?.id)
      const savedCart = readCart(nextKey)
      const guestCart = readCart(GUEST_CART_KEY)
      const merged = mergeCart(savedCart, guestCart, getStoredBooks())
      state.key = nextKey
      state.items = merged
      saveCart(nextKey, merged)
      localStorage.removeItem(GUEST_CART_KEY)
    }

    builder
      .addCase(loginSuccess, (state, action) => applyLoginCart(state, action.payload))
      .addCase(loginUserThunk.fulfilled, (state, action) =>
        applyLoginCart(state, action.payload?.user),
      )
      .addCase(logoutSuccess, (state) => {
        state.key = GUEST_CART_KEY
        state.items = readCart(GUEST_CART_KEY)
        state.lastAdded = null
      })
  },
})

export const {
  cartItemAdded,
  cartItemRemoved,
  cartItemQuantityUpdated,
  cartCleared,
  lastAddedClosed,
} = cartSlice.actions

export const selectCartItems = (state) => state.cart.items
export const selectLastAdded = (state) => state.cart.lastAdded

export default cartSlice.reducer
