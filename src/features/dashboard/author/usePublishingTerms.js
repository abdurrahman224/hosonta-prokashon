import { useEffect, useState } from 'react'
import { authorApi } from './authorApi'

/**
 * Whether the signed-in author has agreed to the publishing terms.
 * null while loading or if the status could not be read; the server
 * refuses manuscripts until this is true.
 */
export function usePublishingTermsAgreed() {
  const [agreed, setAgreed] = useState(null)

  useEffect(() => {
    let active = true
    authorApi
      .getPublishingTermsStatus()
      .then(response => {
        const data = response?.data || {}
        if (active) setAgreed(Boolean(data.hasAgreed ?? data.agreed))
      })
      .catch(() => {
        if (active) setAgreed(null)
      })
    return () => {
      active = false
    }
  }, [])

  return agreed
}
