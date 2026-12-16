import { useCallback, useEffect, useMemo } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { getAccessToken } from '../../services/apiClient'
import { selectCurrentUser } from '../auth/authSlice'
import { isCustomerRole } from '../../utils/roles'
import {
  addToWishlistThunk,
  fetchWishlistThunk,
  removeFromWishlistThunk,
  selectWishlistBooks,
  selectWishlistIds,
  selectWishlistLoadedForUser,
  selectWishlistStatus,
} from './wishlistSlice'

export function useWishlist() {
  const dispatch = useDispatch()
  const currentUser = useSelector(selectCurrentUser)
  const wishlist = useSelector(selectWishlistIds)
  const wishlistBooks = useSelector(selectWishlistBooks)
  const wishlistStatus = useSelector(selectWishlistStatus)
  const loadedForUser = useSelector(selectWishlistLoadedForUser)
  const canUseWishlist = isCustomerRole(currentUser?.role)

  // A fetch already in flight makes this one skip (the thunk's condition);
  // that is not an error, the running fetch fills the list.
  const refreshWishlist = useCallback(async () => {
    try {
      return await dispatch(fetchWishlistThunk()).unwrap()
    } catch (error) {
      if (error?.name === 'ConditionError') return undefined
      throw error
    }
  }, [dispatch])

  useEffect(() => {
    const token = getAccessToken()
    if (!canUseWishlist || !currentUser?.id || !token) return
    if (loadedForUser !== currentUser.id && wishlistStatus === 'idle') {
      dispatch(fetchWishlistThunk())
    }
  }, [canUseWishlist, currentUser?.id, dispatch, loadedForUser, wishlistStatus])

  const toggleWishlist = useCallback(
    async (bookId, bookObj = null) => {
      if (!currentUser || !getAccessToken()) {
        return { success: false, message: 'উইশলিস্ট ব্যবহার করতে লগইন করুন।' }
      }
      if (!canUseWishlist) {
        return {
          success: false,
          message: 'উইশলিস্ট শুধু পাঠক ও লেখক অ্যাকাউন্টে ব্যবহার করা যায়।',
        }
      }
      const exists = wishlist.some((id) => String(id) === String(bookId))
      try {
        if (exists) {
          await dispatch(removeFromWishlistThunk(bookId)).unwrap()
          return { success: true, added: false }
        }
        await dispatch(addToWishlistThunk({ bookId, book: bookObj })).unwrap()
        dispatch(fetchWishlistThunk())
        return { success: true, added: true }
      } catch (err) {
        return {
          success: false,
          message: String(err || 'উইশলিস্ট আপডেট করা যায়নি।'),
        }
      }
    },
    [canUseWishlist, currentUser, dispatch, wishlist],
  )

  const isInWishlist = useCallback(
    (bookId) => wishlist.some((id) => String(id) === String(bookId)),
    [wishlist],
  )

  return useMemo(
    () => ({
      wishlist,
      wishlistBooks,
      wishlistStatus,
      refreshWishlist,
      toggleWishlist,
      isInWishlist,
    }),
    [
      isInWishlist,
      refreshWishlist,
      toggleWishlist,
      wishlist,
      wishlistBooks,
      wishlistStatus,
    ],
  )
}

export default useWishlist
