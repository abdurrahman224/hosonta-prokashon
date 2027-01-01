const pixelId = import.meta.env.VITE_META_PIXEL_ID
let initialized = false

function initializePixel() {
  if (!pixelId || typeof window === 'undefined' || typeof document === 'undefined') {
    return null
  }

  if (typeof window.fbq !== 'function') {
    const fbq = function () {
      if (fbq.callMethod) {
        fbq.callMethod.apply(fbq, arguments)
      } else {
        fbq.queue.push(arguments)
      }
    }
    fbq.queue = []
    fbq.loaded = true
    fbq.version = '2.0'
    window.fbq = fbq
    window._fbq = fbq
  }

  window.fbq.disablePushState = true
  if (!initialized) {
    window.fbq('init', pixelId)
    initialized = true
  }

  if (!document.querySelector('script[src*="connect.facebook.net/en_US/fbevents.js"]')) {
    const script = document.createElement('script')
    script.async = true
    script.src = 'https://connect.facebook.net/en_US/fbevents.js'
    document.head.appendChild(script)
  }

  return window.fbq
}

export function track(event, data = {}, eventID) {
  const fbq = initializePixel()
  if (!fbq) return
  fbq('track', event, data, ...(eventID ? [{ eventID }] : []))
}
