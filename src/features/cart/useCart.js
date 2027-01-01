import { useCallback, useMemo } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { getBookPricing } from '../../utils/bookHelpers'
import { selectBooks } from '../data/dataSlice'
import { track } from '../../pixel'
import {
  cartCleared,
  cartItemAdded,
  cartItemQuantityUpdated,
  cartItemRemoved,
  bundleCartItemAdded,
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
      track('AddToCart', {
        content_ids: [String(book.id)],
        content_type: 'product',
        currency: 'BDT',
        value: Number(getBookPricing(availableBook).sellingPrice) * Number(quantity),
      })
      return { success: true }
    },
    [books, cartItems, dispatch],
  )

  const addBundleToCart = useCallback(
    (bundle, quantity = 1) => {
      if (!bundle?.id || !bundle.isAvailable || Number(bundle.maxQuantity) < 1) {
        return { success: false, message: 'এই প্যাকেজটি এখন স্টকে নেই।' }
      }
      const current = cartItems.find(
        (item) => String(item.bundleId) === String(bundle.id),
      )
      if ((current?.quantity ?? 0) + quantity > Number(bundle.maxQuantity)) {
        return {
          success: false,
          message: `সর্বোচ্চ ${bundle.maxQuantity}টি প্যাকেজ যোগ করা যাবে।`,
        }
      }
      dispatch(bundleCartItemAdded({ bundle, quantity }))
      track('AddToCart', {
        content_ids: [`bundle-${bundle.id}`],
        content_type: 'product',
        currency: 'BDT',
        value: Number(bundle.bundlePrice) * Number(quantity),
      })
      return { success: true }
    },
    [cartItems, dispatch],
  )

  const closeLastAdded = useCallback(() => {
    dispatch(lastAddedClosed())
  }, [dispatch])

  const removeFromCart = useCallback(
    (item) => {
      dispatch(cartItemRemoved(item))
    },
    [dispatch],
  )

  const updateQuantity = useCallback(
    (target, quantity) => {
      const itemTarget =
        typeof target === 'object'
          ? target
          : { kind: 'book', id: target }
      const isBundle = itemTarget.kind === 'bundle'
      const cartItem = cartItems.find((item) =>
        isBundle
          ? String(item.bundleId) === String(itemTarget.id)
          : String(item.bookId) === String(itemTarget.id),
      )
      const product = isBundle
        ? cartItem?.bundle
        : cartItem?.book ||
          books.find((item) => String(item.id) === String(itemTarget.id))
      const maxStock = Number(
        isBundle ? product?.maxQuantity ?? 0 : product?.stock ?? 0,
      )
      const requestedQuantity = Number(quantity)
      if (requestedQuantity > maxStock) {
        return {
          success: false,
          message: `সর্বোচ্চ ${maxStock}টি ${isBundle ? 'প্যাকেজ' : 'বই'} যোগ করা যাবে।`,
        }
      }
      const nextQuantity = Math.max(0, requestedQuantity)
      dispatch(
        cartItemQuantityUpdated({
          kind: isBundle ? 'bundle' : 'book',
          id: itemTarget.id,
          quantity: nextQuantity,
        }),
      )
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
          if (item.bundleId) {
            const bundle =
              item.bundle ||
              cartItems.find(
                (entry) => String(entry.bundleId) === String(item.bundleId),
              )?.bundle
            if (!bundle) return null
            const book = {
              id: bundle.id,
              slug: bundle.slug,
              title: bundle.title,
              author: `${bundle.items?.length || 0}টি বইয়ের প্যাকেজ`,
              cover:
                bundle.coverImageUrl ||
                bundle.items?.find((item) => item.coverImageUrl)?.coverImageUrl ||
                '',
              coverImageUrl:
                bundle.coverImageUrl ||
                bundle.items?.find((item) => item.coverImageUrl)?.coverImageUrl ||
                '',
              price: bundle.basePrice,
              salePrice: bundle.bundlePrice,
              stock: bundle.maxQuantity,
            }
            return {
              kind: 'bundle',
              id: bundle.id,
              bundle,
              book,
              quantity: item.quantity,
              lineTotal: Number(bundle.bundlePrice) * item.quantity,
            }
          }
          const book =
            item.book || books.find((entry) => String(entry.id) === String(item.bookId))
          return book
            ? {
                kind: 'book',
                id: book.id,
                book,
                quantity: item.quantity,
                lineTotal: getBookPricing(book).sellingPrice * item.quantity,
              }
            : null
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
      addBundleToCart,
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
      addBundleToCart,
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
