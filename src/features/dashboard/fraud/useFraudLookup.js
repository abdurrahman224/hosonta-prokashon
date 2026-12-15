import { useCallback, useEffect, useMemo, useState } from 'react'
import { fraudApi } from './fraudApi'

/**
 * Saved fraud results for the orders on screen (one request per page, never
 * a FraudBD call). `remember` puts a fresh result in without reloading.
 */
export function useFraudLookup(orderIds) {
  const key = useMemo(() => [...new Set(orderIds)].sort().join(','), [orderIds])
  const [results, setResults] = useState({})

  useEffect(() => {
    if (!key) return undefined
    let active = true
    fraudApi
      .lookupOrders(key.split(','))
      .then((res) => {
        if (active && res?.data?.results)
          setResults((prev) => ({ ...prev, ...res.data.results }))
      })
      .catch(() => {
        // Badges are optional: the "Check" button still works.
      })
    return () => {
      active = false
    }
  }, [key])

  const remember = useCallback((orderId, report) => {
    if (!orderId || !report) return
    setResults((prev) => ({
      ...prev,
      [orderId]: {
        phone: report.phone,
        riskLevel: report.riskLevel,
        successRate: report.successRate,
        total: report.total,
        checkedAt: report.checkedAt,
      },
    }))
  }, [])

  return { results, remember }
}
