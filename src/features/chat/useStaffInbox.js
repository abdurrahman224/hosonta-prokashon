import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../auth/useAuth'
import { mergeMessages, staffChatApi, uploadChatImages } from './chatApi'
import { useChatSocket, useInterval } from './chatSocket'

const TYPING_TTL_MS = 4_000
const byLatest = (a, b) => (a.lastMessageAt < b.lastMessageAt ? 1 : a.lastMessageAt > b.lastMessageAt ? -1 : 0)

function upsert(list, item, keep = true) {
  const rest = list.filter((x) => x.id !== item.id)
  return keep ? [item, ...rest].sort(byLatest) : rest
}

function matchesInboxFilters(conversation, filters, myId) {
  if (filters.status !== 'ALL' && conversation.status !== filters.status) return false
  if (filters.filter === 'mine' && conversation.assignedTo?.id !== myId) return false
  if (filters.filter === 'unassigned' && conversation.assignedTo) return false
  if (filters.filter === 'unread' && !conversation.unreadCount) return false
  if (filters.search.trim()) {
    const q = filters.search.trim().toLowerCase()
    const hay = [
      conversation.contact?.name,
      conversation.contact?.email,
      conversation.contact?.phone,
      conversation.lastMessagePreview,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
    if (!hay.includes(q)) return false
  }
  return true
}

/**
 * Everything the staff live-chat page needs: support inbox, staff groups /
 * direct chats, the open conversation and realtime updates.
 */
export function useStaffInbox() {
  const { currentUser } = useAuth()
  const myId = currentUser?.id
  const canManageGroups = currentUser?.role === 'admin'

  const [filters, setFilters] = useState({ status: 'OPEN', filter: 'all', search: '' })
  const [support, setSupport] = useState([])
  const [supportMeta, setSupportMeta] = useState(null)
  const [supportLoading, setSupportLoading] = useState(false)
  const [threads, setThreads] = useState([])
  const [team, setTeam] = useState([])
  const [active, setActive] = useState(null) // { kind: 'support' | 'thread', id }
  const [messagesById, setMessagesById] = useState({})
  const [hasMoreById, setHasMoreById] = useState({})
  const [pending, setPending] = useState([])
  const [typing, setTyping] = useState({})
  const [error, setError] = useState('')
  const [supportDetail, setSupportDetail] = useState(null)

  const activeRef = useRef(active)
  const filtersRef = useRef(filters)
  const threadsRef = useRef(threads)
  useEffect(() => {
    activeRef.current = active
    filtersRef.current = filters
    threadsRef.current = threads
  })

  // ---------------------------------------------------------------- loaders
  const loadSupport = useCallback(async (page = 1) => {
    setSupportLoading(true)
    try {
      const { items, meta } = await staffChatApi.inbox({ ...filtersRef.current, page })
      setSupport((prev) => (page === 1 ? items : [...prev, ...items.filter((i) => !prev.some((p) => p.id === i.id))]))
      setSupportMeta(meta)
      setError('')
    } catch (err) {
      setError(err?.message || 'ইনবক্স লোড করা যায়নি।')
    } finally {
      setSupportLoading(false)
    }
  }, [])

  const loadThreads = useCallback(async () => {
    try {
      setThreads(await staffChatApi.threads())
    } catch (err) {
      setError(err?.message || 'টিম চ্যাট লোড করা যায়নি।')
    }
  }, [])

  const loadTeam = useCallback(async () => {
    try {
      setTeam(await staffChatApi.team())
    } catch {
      // assignment / group pickers just stay empty
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      loadThreads()
      loadTeam()
    }, 0)
    return () => clearTimeout(timer)
  }, [loadThreads, loadTeam])

  // Reload the inbox when filters change (search is debounced).
  useEffect(() => {
    const timer = setTimeout(() => loadSupport(1), filters.search ? 350 : 0)
    return () => clearTimeout(timer)
  }, [filters, loadSupport])

  const loadMessages = useCallback(async (id) => {
    try {
      const page = await staffChatApi.messages(id)
      setMessagesById((prev) => ({ ...prev, [id]: mergeMessages([], page?.messages || []) }))
      setHasMoreById((prev) => ({ ...prev, [id]: Boolean(page?.hasMore) }))
    } catch (err) {
      setError(err?.message || 'মেসেজ লোড করা যায়নি।')
    }
  }, [])

  const markRead = useCallback(async (kind, id) => {
    if (kind === 'support') {
      setSupport((prev) => prev.map((c) => (c.id === id ? { ...c, unreadCount: 0 } : c)))
      setSupportDetail((prev) => (prev?.id === id ? { ...prev, unreadCount: 0 } : prev))
    } else {
      setThreads((prev) => prev.map((t) => (t.id === id ? { ...t, unreadCount: 0 } : t)))
    }
    try {
      await staffChatApi.markRead(id)
    } catch {
      // next refresh shows the real count
    }
  }, [])

  const open = useCallback(
    async (kind, id) => {
      setActive({ kind, id })
      setError('')
      if (kind === 'support') {
        const fromList = support.find((c) => c.id === id) || null
        setSupportDetail(fromList)
        staffChatApi
          .conversation(id)
          .then(setSupportDetail)
          .catch(() => {})
      } else {
        setSupportDetail(null)
      }
      await loadMessages(id)
      markRead(kind, id)
    },
    [loadMessages, markRead, support],
  )

  const close = useCallback(() => setActive(null), [])

  // ---------------------------------------------------------------- realtime
  const markReadSoonRef = useRef(null)
  const markActiveReadSoon = useCallback(
    (id) => {
      const current = activeRef.current
      if (!current || current.id !== id || document.visibilityState !== 'visible') return false
      clearTimeout(markReadSoonRef.current)
      markReadSoonRef.current = setTimeout(() => markRead(current.kind, id), 300)
      return true
    },
    [markRead],
  )

  const { connected, emit } = useChatSocket({
    identityKey: myId ? `user:${myId}` : null,
    mode: 'user',
    handlers: {
      'chat:message': ({ conversationId, conversationType, message, preview, lastMessageAt } = {}) => {
        if (!conversationId || !message) return
        setMessagesById((prev) =>
          prev[conversationId] ? { ...prev, [conversationId]: mergeMessages(prev[conversationId], [message]) } : prev,
        )
        setTyping((prev) => {
          if (!prev[conversationId]?.[message.senderId]) return prev
          const forConv = { ...prev[conversationId] }
          delete forConv[message.senderId]
          return { ...prev, [conversationId]: forConv }
        })
        const isActive = activeRef.current?.id === conversationId
        if (isActive && message.senderId !== myId) markActiveReadSoon(conversationId)
        if (conversationType === 'SUPPORT') return // 'chat:conversation' follows

        const known = threadsRef.current.some((t) => t.id === conversationId)
        if (!known) {
          loadThreads()
          return
        }
        setThreads((prev) =>
          prev
            .map((t) =>
              t.id === conversationId
                ? {
                    ...t,
                    lastMessageAt: lastMessageAt || message.createdAt,
                    lastMessagePreview: preview || message.text,
                    unreadCount: isActive || message.senderId === myId ? t.unreadCount : (t.unreadCount || 0) + 1,
                  }
                : t,
            )
            .sort(byLatest),
        )
      },
      'chat:conversation': ({ conversation } = {}) => {
        if (!conversation) return
        const isActive = activeRef.current?.id === conversation.id
        const shown = isActive ? { ...conversation, unreadCount: 0 } : conversation
        if (isActive) {
          setSupportDetail(shown)
          if (conversation.unreadCount > 0) markActiveReadSoon(conversation.id)
        }
        setSupport((prev) =>
          upsert(prev, shown, isActive || matchesInboxFilters(conversation, filtersRef.current, myId)),
        )
      },
      'chat:read': ({ conversationId, side, userId, readAt } = {}) => {
        if (side === 'customer') {
          const patch = (c) => (c?.id === conversationId ? { ...c, customerLastReadAt: readAt } : c)
          setSupport((prev) => prev.map(patch))
          setSupportDetail(patch)
        } else if (side === 'staff') {
          setSupport((prev) => prev.map((c) => (c.id === conversationId ? { ...c, unreadCount: 0 } : c)))
        } else if (userId) {
          setThreads((prev) =>
            prev.map((t) =>
              t.id === conversationId
                ? {
                    ...t,
                    unreadCount: userId === myId ? 0 : t.unreadCount,
                    members: t.members.map((m) => (m.id === userId ? { ...m, lastReadAt: readAt } : m)),
                  }
                : t,
            ),
          )
        }
      },
      'chat:typing': ({ conversationId, actorId, name } = {}) => {
        if (!conversationId || actorId === myId) return
        setTyping((prev) => ({
          ...prev,
          [conversationId]: { ...(prev[conversationId] || {}), [actorId]: { name, at: Date.now() } },
        }))
      },
      'chat:thread': ({ thread } = {}) => {
        if (thread) setThreads((prev) => upsert(prev, thread))
      },
      'chat:thread-removed': ({ conversationId } = {}) => {
        setThreads((prev) => prev.filter((t) => t.id !== conversationId))
        if (activeRef.current?.id === conversationId) setActive(null)
      },
      'chat:team-presence': ({ userId, online } = {}) => {
        setTeam((prev) => prev.map((m) => (m.id === userId ? { ...m, online } : m)))
      },
    },
  })

  // Expire typing bubbles.
  useEffect(() => {
    const hasTyping = Object.values(typing).some((conv) => Object.keys(conv).length > 0)
    if (!hasTyping) return undefined
    const timer = setTimeout(() => {
      const now = Date.now()
      setTyping((prev) =>
        Object.fromEntries(
          Object.entries(prev).map(([convId, conv]) => [
            convId,
            Object.fromEntries(Object.entries(conv).filter(([, t]) => now - t.at < TYPING_TTL_MS)),
          ]),
        ),
      )
    }, 1_000)
    return () => clearTimeout(timer)
  }, [typing])

  // When the socket is down (e.g. serverless hosting) fall back to polling.
  useInterval(
    () => {
      loadSupport(1)
      loadThreads()
      if (activeRef.current) loadMessages(activeRef.current.id)
    },
    15_000,
    Boolean(myId) && !connected,
  )

  // On reconnect, catch up on anything missed while offline.
  const wasConnected = useRef(false)
  useEffect(() => {
    if (connected && !wasConnected.current) {
      wasConnected.current = true
      const timer = setTimeout(() => {
        loadSupport(1)
        loadThreads()
        if (activeRef.current) loadMessages(activeRef.current.id)
      }, 0)
      return () => clearTimeout(timer)
    }
    if (!connected) wasConnected.current = false
    return undefined
  }, [connected, loadMessages, loadSupport, loadThreads])

  // ---------------------------------------------------------------- actions
  const send = useCallback(
    async ({ text = '', images = [] }) => {
      const current = activeRef.current
      const cleanText = String(text || '').trim()
      if (!current || (!cleanText && images.length === 0)) return false
      const tempId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      setPending((prev) => [
        ...prev,
        {
          id: tempId,
          conversationId: current.id,
          senderId: myId,
          senderName: currentUser?.name,
          senderRole: currentUser?.role,
          text: cleanText,
          images,
          createdAt: new Date().toISOString(),
        },
      ])
      try {
        const attachments = await uploadChatImages(images, { signedIn: true })
        const result = await staffChatApi.send(current.id, { text: cleanText, attachments })
        if (result?.message) {
          setMessagesById((prev) => ({
            ...prev,
            [current.id]: mergeMessages(prev[current.id] || [], [result.message]),
          }))
          if (current.kind === 'thread') {
            setThreads((prev) =>
              prev
                .map((t) =>
                  t.id === current.id
                    ? { ...t, lastMessageAt: result.message.createdAt, lastMessagePreview: cleanText || '📷 Photo' }
                    : t,
                )
                .sort(byLatest),
            )
          }
        }
        setError('')
        return true
      } catch (err) {
        setError(err?.message || 'মেসেজ পাঠানো যায়নি।')
        return false
      } finally {
        setPending((prev) => prev.filter((m) => m.id !== tempId))
      }
    },
    [currentUser?.name, currentUser?.role, myId],
  )

  const loadOlder = useCallback(async () => {
    const current = activeRef.current
    const list = current ? messagesById[current.id] : null
    if (!current || !list?.length) return
    try {
      const page = await staffChatApi.messages(current.id, { before: list[0].id })
      setMessagesById((prev) => ({ ...prev, [current.id]: mergeMessages(prev[current.id] || [], page?.messages || []) }))
      setHasMoreById((prev) => ({ ...prev, [current.id]: Boolean(page?.hasMore) }))
    } catch (err) {
      setError(err?.message || 'আগের মেসেজ লোড করা যায়নি।')
    }
  }, [messagesById])

  const updateSupport = useCallback(
    async (id, patch) => {
      const updated = await staffChatApi.updateConversation(id, patch)
      setSupportDetail((prev) => (prev?.id === id ? updated : prev))
      setSupport((prev) => upsert(prev, updated, activeRef.current?.id === id || matchesInboxFilters(updated, filtersRef.current, myId)))
      return updated
    },
    [myId],
  )

  const createGroup = useCallback(async (input) => {
    const group = await staffChatApi.createGroup(input)
    setThreads((prev) => upsert(prev, group))
    return group
  }, [])

  const updateGroup = useCallback(async (id, input) => {
    const group = await staffChatApi.updateGroup(id, input)
    setThreads((prev) => upsert(prev, group))
    return group
  }, [])

  const deleteGroup = useCallback(async (id) => {
    await staffChatApi.deleteGroup(id)
    setThreads((prev) => prev.filter((t) => t.id !== id))
    if (activeRef.current?.id === id) setActive(null)
  }, [])

  const startDirect = useCallback(
    async (userId) => {
      const thread = await staffChatApi.startDirect(userId)
      setThreads((prev) => upsert(prev, thread))
      await open('thread', thread.id)
      return thread
    },
    [open],
  )

  const emitTyping = useCallback(() => {
    if (activeRef.current) emit('chat:typing', { conversationId: activeRef.current.id })
  }, [emit])

  // ---------------------------------------------------------------- derived
  const activeThread = active?.kind === 'thread' ? threads.find((t) => t.id === active.id) || null : null
  const activeSupport = active?.kind === 'support' ? supportDetail : null

  const activeMessages = useMemo(() => {
    if (!active) return []
    const list = messagesById[active.id] || []
    const mine = pending.filter((m) => m.conversationId === active.id)
    return mine.length ? [...list, ...mine] : list
  }, [active, messagesById, pending])

  const readBy = useMemo(() => {
    if (activeSupport?.customerLastReadAt) return { customer: activeSupport.customerLastReadAt }
    if (activeThread) {
      return Object.fromEntries(
        activeThread.members.filter((m) => m.id !== myId && m.lastReadAt).map((m) => [m.id, m.lastReadAt]),
      )
    }
    return {}
  }, [activeSupport, activeThread, myId])

  const typingNames = useMemo(
    () => (active ? Object.values(typing[active.id] || {}).map((t) => t.name) : []),
    [active, typing],
  )

  const supportUnread = support.reduce((sum, c) => sum + (c.unreadCount || 0), 0)
  const teamUnread = threads.reduce((sum, t) => sum + (t.unreadCount || 0), 0)

  return {
    myId,
    canManageGroups,
    connected,
    error,
    setError,
    filters,
    setFilters,
    support,
    supportMeta,
    supportLoading,
    loadMoreSupport: () => loadSupport((supportMeta?.page || 1) + 1),
    threads,
    team,
    active,
    activeSupport,
    activeThread,
    activeMessages,
    hasMore: active ? Boolean(hasMoreById[active.id]) : false,
    readBy,
    typingNames,
    supportUnread,
    teamUnread,
    open,
    close,
    send,
    loadOlder,
    updateSupport,
    createGroup,
    updateGroup,
    deleteGroup,
    startDirect,
    emitTyping,
    refreshTeam: loadTeam,
  }
}
