import { useCallback, useMemo } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { selectCurrentUser } from '../auth/authSlice'
import { selectBooks } from '../data/dataSlice'
import { selectWishlistIds, wishlistToggled } from './wishlistSlice'

export function useWishlist() {
  const dispatch = useDispatch()
  const currentUser = useSelector(selectCurrentUser)
  const books = useSelector(selectBooks)
  const wishlist = useSelector(selectWishlistIds)

  const toggleWishlist = useCallback(
    (bookId) => {
      if (!currentUser) return { success: false, message: 'উইশলিস্ট ব্যবহার করতে লগইন করুন।' }
      const exists = wishlist.some((id) => String(id) === String(bookId))
      dispatch(wishlistToggled({ userId: currentUser.id, bookId }))
      return { success: true, added: !exists }
    },
    [currentUser, dispatch, wishlist],
  )

  const isInWishlist = useCallback(
    (bookId) => wishlist.some((id) => String(id) === String(bookId)),
    [wishlist],
  )

  const wishlistBooks = useMemo(
    () => books.filter((book) => wishlist.some((id) => String(id) === String(book.id))),
    [books, wishlist],
  )

  return useMemo(
    () => ({
      wishlist,
      wishlistBooks,
      toggleWishlist,
      isInWishlist,
    }),
    [isInWishlist, toggleWishlist, wishlist, wishlistBooks],
  )
}

export default useWishlist
