import { createSlice } from '@reduxjs/toolkit'
import { getStoredSession, loginSuccess, loginUserThunk, logoutSuccess } from '../auth/authSlice'

function wishlistKey(userId) {
  return `hosonta_wishlist_${userId}`
}

function readWishlist(userId) {
  if (!userId) return []
  try {
    return JSON.parse(localStorage.getItem(wishlistKey(userId)) || '[]')
  } catch {
    return []
  }
}

function getInitialWishlistState() {
  const session = getStoredSession()
  const userId = session?.id ?? null
  return {
    userId,
    items: userId ? readWishlist(userId) : [],
  }
}

const wishlistSlice = createSlice({
  name: 'wishlist',
  initialState: getInitialWishlistState,
  reducers: {
    wishlistToggled(state, action) {
      const { userId, bookId } = action.payload
      const exists = state.items.some((id) => String(id) === String(bookId))
      state.userId = userId
      state.items = exists
        ? state.items.filter((id) => String(id) !== String(bookId))
        : [...state.items, bookId]
      localStorage.setItem(wishlistKey(userId), JSON.stringify(state.items))
    },
  },
  extraReducers: (builder) => {
    const applyLoginWishlist = (state, user) => {
      const userId = user?.id ?? null
      state.userId = userId
      state.items = userId ? readWishlist(userId) : []
    }

    builder
      .addCase(loginSuccess, (state, action) => applyLoginWishlist(state, action.payload))
      .addCase(loginUserThunk.fulfilled, (state, action) =>
        applyLoginWishlist(state, action.payload?.user),
      )
      .addCase(logoutSuccess, (state) => {
        state.userId = null
        state.items = []
      })
  },
})

export const { wishlistToggled } = wishlistSlice.actions

export const selectWishlistIds = (state) => state.wishlist.items

export default wishlistSlice.reducer
