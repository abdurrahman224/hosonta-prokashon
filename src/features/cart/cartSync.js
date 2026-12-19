import {
  normalizeStoreBook,
  normalizeStoreBundle,
} from '../storefront/storefrontApi'
import { cartApi } from './cartApi'
import { cartServerMerged, getCartKey } from './cartSlice'

const PUSH_DELAY_MS = 800

/**
 * Keeps a signed-in user's cart on the server: on sign-in (or app start) the
 * saved cart is merged into this browser's cart, then every change is sent
 * back. Guests keep a browser-only cart.
 */
export function startCartSync(store) {
  let userId = null
  let ready = false
  let timer = null
  let lastSent = null

  const push = () => {
    timer = null
    const { cart } = store.getState()
    // After sign-out the guest cart is active: never send it to the account.
    if (!userId || cart.key !== getCartKey(userId)) return
    const items = cart.items
      .filter((item) => item.bookId)
      .map((item) => ({
        bookId: String(item.bookId),
        quantity: Math.min(999, Math.max(1, Math.floor(Number(item.quantity) || 1))),
      }))
      .slice(0, 100)
    const bundles = cart.items
      .filter((item) => item.bundleId)
      .map((item) => ({
        bundleId: String(item.bundleId),
        quantity: Math.min(999, Math.max(1, Math.floor(Number(item.quantity) || 1))),
      }))
      .slice(0, 100)
    const signature = JSON.stringify({ items, bundles })
    if (signature === lastSent) return
    lastSent = signature
    cartApi.replace(items, bundles).catch(() => {
      lastSent = null
    })
  }

  const schedule = () => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(push, PUSH_DELAY_MS)
  }

  const onChange = () => {
    const nextUserId = store.getState().auth.currentUser?.id || null
    if (nextUserId !== userId) {
      userId = nextUserId
      ready = false
      lastSent = null
      if (timer) clearTimeout(timer)
      if (!userId) return
      const forUser = userId
      cartApi
        .get()
        .then((remoteCart) => {
          if (userId !== forUser) return
          store.dispatch(
            cartServerMerged({
              items: remoteCart.items.map((item) => ({
                bookId: item.bookId,
                quantity: item.quantity,
                book: item.book ? normalizeStoreBook(item.book) : null,
              })),
              bundles: remoteCart.bundles.map((item) => ({
                bundleId: item.bundleId,
                quantity: item.quantity,
                bundle: normalizeStoreBundle(item.bundle),
              })),
            }),
          )
        })
        .catch(() => {})
        .finally(() => {
          if (userId !== forUser) return
          ready = true
          schedule()
        })
      return
    }
    if (userId && ready) schedule()
  }

  store.subscribe(onChange)
  onChange()
}
