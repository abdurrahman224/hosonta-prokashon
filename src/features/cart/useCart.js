import { useCallback, useMemo } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { getBookPricing } from '../../utils/bookHelpers'
import { selectBooks } from '../data/dataSlice'
import {
  cartCleared,
  cartItemAdded,
  cartItemQuantityUpdated,
  cartItemRemoved,
  lastAddedClosed,
  selectCartItems,
  selectLastAdded,
} from './cartSlice'

export function useCart() {
  const dispatch = useDispatch()
  const books = useSelector(selectBooks)
  const cartItems = useSelector(selectCartItems)
  const lastAdded = useSelector(selectLastAdded)

  const addToCart = useCallback(
    (book, quantity = 1) => {
      const availableBook =
        book?.slug || book?.coverImageUrl
          ? book
          : books.find((item) => String(item.id) === String(book.id)) ?? book
      const stock = Number(availableBook.stock ?? 0)
      if (stock <= 0) return { success: false, message: 'স্টকে নেই।' }

      const existing = cartItems.find((item) => String(item.bookId) === String(book.id))
      const nextQuantity = (existing?.quantity ?? 0) + quantity
      if (nextQuantity > stock) return { success: false, message: `সর্বোচ্চ ${stock}টি যোগ করা যাবে।` }

      dispatch(
        cartItemAdded({
          bookId: book.id,
          quantity,
          book: availableBook,
          lastAdded: {
            book: availableBook,
            quantity,
            cartQuantity: nextQuantity,
          },
        }),
      )
      return { success: true }
    },
    [books, cartItems, dispatch],
  )

  const closeLastAdded = useCallback(() => {
    dispatch(lastAddedClosed())
  }, [dispatch])

  const removeFromCart = useCallback(
    (bookId) => {
      dispatch(cartItemRemoved(bookId))
    },
    [dispatch],
  )

  const updateQuantity = useCallback(
    (bookId, quantity) => {
      const cartItem = cartItems.find((item) => String(item.bookId) === String(bookId))
      const book =
        cartItem?.book || books.find((item) => String(item.id) === String(bookId))
      const maxStock = Number(book?.stock ?? 0)
      const requestedQuantity = Number(quantity)
      if (requestedQuantity > maxStock) {
        return { success: false, message: `সর্বোচ্চ ${maxStock}টি যোগ করা যাবে।` }
      }
      const nextQuantity = Math.max(0, requestedQuantity)
      dispatch(cartItemQuantityUpdated({ bookId, quantity: nextQuantity }))
      return { success: true }
    },
    [books, cartItems, dispatch],
  )

  const clearCart = useCallback(() => {
    dispatch(cartCleared())
  }, [dispatch])

  const items = useMemo(
    () =>
      cartItems
        .map((item) => {
          const book =
            item.book || books.find((entry) => String(entry.id) === String(item.bookId))
          return book ? { ...item, book, lineTotal: getBookPricing(book).sellingPrice * item.quantity } : null
        })
        .filter(Boolean),
    [books, cartItems],
  )

  const cartTotal = useMemo(() => items.reduce((total, item) => total + item.lineTotal, 0), [items])
  const cartCount = useMemo(() => items.reduce((total, item) => total + item.quantity, 0), [items])

  return useMemo(
    () => ({
      cartItems,
      items,
      addToCart,
      removeFromCart,
      updateQuantity,
      clearCart,
      cartTotal,
      cartCount,
      lastAdded,
      closeLastAdded,
    }),
    [
      addToCart,
      cartCount,
      cartItems,
      cartTotal,
      clearCart,
      closeLastAdded,
      items,
      lastAdded,
      removeFromCart,
      updateQuantity,
    ],
  )
}

export default useCart
