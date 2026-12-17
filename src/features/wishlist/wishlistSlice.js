import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { getAccessToken } from '../../services/apiClient'
import { getStoredSession, loginSuccess, loginUserThunk, logoutSuccess } from '../auth/authSlice'
import { userApi } from '../dashboard/user/userApi'

export const fetchWishlistThunk = createAsyncThunk(
  'wishlist/fetch',
  async (_, { rejectWithValue }) => {
    try {
      const response = await userApi.getWishlist()
      return Array.isArray(response?.data) ? response.data : []
    } catch (error) {
      return rejectWithValue(error?.message || 'উইশলিস্ট লোড করা যায়নি।')
    }
  },
  {
    condition: (_, { getState }) => getState().wishlist.status !== 'loading',
  },
)

export const addToWishlistThunk = createAsyncThunk(
  'wishlist/add',
  async ({ bookId, book }, { rejectWithValue }) => {
    try {
      await userApi.addToWishlist(bookId)
      return { bookId: String(bookId), book: book || null }
    } catch (error) {
      return rejectWithValue(error?.message || 'উইশলিস্টে যোগ করা যায়নি।')
    }
  },
)

export const removeFromWishlistThunk = createAsyncThunk(
  'wishlist/remove',
  async (bookId, { rejectWithValue }) => {
    try {
      await userApi.removeFromWishlist(bookId)
      return String(bookId)
    } catch (error) {
      return rejectWithValue(error?.message || 'উইশলিস্ট থেকে সরানো যায়নি।')
    }
  },
)

function getInitialWishlistState() {
  const session = getStoredSession()
  const userId = session?.id ?? null
  return {
    userId,
    items: [],
    books: [],
    status: 'idle',
    loadedForUser: null,
    error: null,
  }
}

const wishlistSlice = createSlice({
  name: 'wishlist',
  initialState: getInitialWishlistState,
  reducers: {
    wishlistCleared(state) {
      state.items = []
      state.books = []
      state.loadedForUser = null
      state.status = 'idle'
    },
  },
  extraReducers: (builder) => {
    const applyLogin = (state, user) => {
      const userId = user?.id ?? null
      if (state.userId !== userId) {
        state.userId = userId
        state.items = []
        state.books = []
        state.loadedForUser = null
        state.status = 'idle'
      }
    }

    builder
      .addCase(loginSuccess, (state, action) => applyLogin(state, action.payload))
      .addCase(loginUserThunk.fulfilled, (state, action) =>
        applyLogin(state, action.payload?.user),
      )
      .addCase(logoutSuccess, (state) => {
        state.userId = null
        state.items = []
        state.books = []
        state.loadedForUser = null
        state.status = 'idle'
        state.error = null
      })
      .addCase(fetchWishlistThunk.pending, (state) => {
        state.status = 'loading'
        state.error = null
      })
      .addCase(fetchWishlistThunk.fulfilled, (state, action) => {
        state.status = 'succeeded'
        state.books = action.payload
        state.items = action.payload.map((item) => String(item.bookId || item.id))
        state.loadedForUser = state.userId || (getAccessToken() ? 'auth' : null)
      })
      .addCase(fetchWishlistThunk.rejected, (state, action) => {
        state.status = 'failed'
        state.error = action.payload || action.error?.message || 'Failed to load wishlist.'
      })
      .addCase(addToWishlistThunk.fulfilled, (state, action) => {
        const { bookId, book } = action.payload
        if (!state.items.some((id) => String(id) === String(bookId))) {
          state.items.push(bookId)
        }
        if (book && !state.books.some((b) => String(b.id) === String(bookId))) {
          state.books.unshift(book)
        }
      })
      .addCase(removeFromWishlistThunk.fulfilled, (state, action) => {
        const bookId = action.payload
        state.items = state.items.filter((id) => String(id) !== String(bookId))
        state.books = state.books.filter((b) => String(b.id) !== String(bookId))
      })
  },
})

export const { wishlistCleared } = wishlistSlice.actions

export const selectWishlistIds = (state) => state.wishlist.items
export const selectWishlistBooks = (state) => state.wishlist.books
export const selectWishlistStatus = (state) => state.wishlist.status
export const selectWishlistLoadedForUser = (state) => state.wishlist.loadedForUser

export default wishlistSlice.reducer
