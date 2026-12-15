import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { messagesApi } from '../dashboard/messages/messagesApi'

/** Contact-form submissions (answered by email), shown beside the live chat. */
export function useContactMessages() {
  const [items, setItems] = useState([])
  const [meta, setMeta] = useState(null)
  const [loading, setLoading] = useState(false)

  const load = useCallback(async (page = 1) => {
    setLoading(true)
    try {
      const res = await messagesApi.getMessages({ page, limit: 30 })
      const list = Array.isArray(res?.data) ? res.data : []
      setItems((prev) => (page === 1 ? list : [...prev, ...list]))
      setMeta(res?.meta || null)
    } catch (err) {
      toast.error(err?.message || 'কন্টাক্ট মেসেজ লোড করা যায়নি।')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => load(1), 0)
    return () => clearTimeout(timer)
  }, [load])

  const replace = useCallback((message) => {
    setItems((prev) => prev.map((m) => (m.id === message.id ? { ...m, ...message } : m)))
  }, [])

  return { items, meta, loading, load, replace }
}
