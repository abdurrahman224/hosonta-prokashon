import { useEffect, useState } from 'react'
import { storefrontApi } from '../features/storefront/storefrontApi'

// Fallback until the server value arrives; the backend default is also 500.
export const DEFAULT_MIN_WITHDRAWAL = 500

let cachedRequest = null

function loadMinWithdrawal() {
  if (!cachedRequest) {
    cachedRequest = storefrontApi
      .getPublicSettings()
      .then((response) => {
        const value = Number(response?.data?.min_withdraw)
        return Number.isFinite(value) && value >= 0 ? value : DEFAULT_MIN_WITHDRAWAL
      })
      .catch(() => {
        cachedRequest = null
        return DEFAULT_MIN_WITHDRAWAL
      })
  }
  return cachedRequest
}

// Minimum payout amount, read from the admin-configured `min_withdraw` setting.
export function useMinWithdrawal() {
  const [minWithdrawal, setMinWithdrawal] = useState(DEFAULT_MIN_WITHDRAWAL)

  useEffect(() => {
    let active = true
    loadMinWithdrawal().then((value) => {
      if (active) setMinWithdrawal(value)
    })
    return () => {
      active = false
    }
  }, [])

  return minWithdrawal
}
