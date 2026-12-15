import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useAuth } from '../auth/useAuth'
import { isManagementRole } from '../../utils/liveChatStorage'
import {
  getGuestToken,
  mergeMessages,
  subscribeGuestToken,
  supportChatApi,
  toUiMessage,
  uploadChatImages,
} from './chatApi'
import { useChatSocket, useInterval } from './chatSocket'

const TYPING_TTL_MS = 4_000

export function useGuestToken() {
  return useSyncExternalStore(subscribeGuestToken, getGuestToken, () => '')
}

/**
 * Support chat for website visitors (guest) and signed-in readers/authors.
 * Staff never use this: they answer from the dashboard inbox.
 *
 * @param {object} options
 * @param {boolean} options.active  the chat window is open and visible
 */
export function useSupportChat({ active = false } = {}) {
  const { currentUser } = useAuth()
  const guestToken = useGuestToken()
  const isStaff = Boolean(currentUser) && isManagementRole(currentUser.role)
  const signedIn = Boolean(currentUser) && !isStaff
  const enabled = !isStaff

  const [conversation, setConversation] = useState(null)
  const [messages, setMessages] = useState([])
  const [pending, setPending] = useState([])
  const [hasMore, setHasMore] = useState(false)
  const [actorId, setActorId] = useState(null)
  const [guestProfile, setGuestProfile] = useState(null)
  const [staffOnline, setStaffOnline] = useState(null)
  const [loading, setLoading] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')
  const [typing, setTyping] = useState({})
  const conversationRef = useRef(null)
  const activeRef = useRef(active)

  useEffect(() => {
    conversationRef.current = conversation
    activeRef.current = active
  })

  const identityKey = !enabled
    ? null
    : signedIn
      ? `user:${currentUser.id}`
      : guestToken
        ? `guest:${guestToken.slice(0, 16)}`
        : null

  const applySnapshot = useCallback((snapshot) => {
    setConversation(snapshot?.conversation || null)
    setMessages((snapshot?.messages || []).map(toUiMessage))
    setHasMore(Boolean(snapshot?.hasMore))
    setActorId(snapshot?.actorId || null)
    setGuestProfile(snapshot?.guest || null)
    if (typeof snapshot?.staffOnline === 'boolean') setStaffOnline(snapshot.staffOnline)
  }, [])

  const refresh = useCallback(async () => {
    if (!enabled) return
    setLoading(true)
    try {
      const snapshot = await supportChatApi.getMine({ signedIn })
      applySnapshot(snapshot)
      setError('')
    } catch (err) {
      setError(err?.message || 'চ্যাট লোড করা যায়নি।')
    } finally {
      setLoading(false)
      setLoaded(true)
    }
  }, [applySnapshot, enabled, signedIn])

  // Reload whenever who is chatting changes (login, logout, new guest session).
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!enabled) return
      if (!signedIn && !guestToken) {
        applySnapshot(null)
        setLoaded(true)
        return
      }
      refresh()
    }, 0)
    return () => clearTimeout(timer)
    // guestToken matters only for the first session; later ones keep the same chat.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, signedIn, currentUser?.id, Boolean(guestToken)])

  const markRead = useCallback(async () => {
    const conv = conversationRef.current
    if (!conv || !conv.unreadCount) return
    setConversation((prev) => (prev ? { ...prev, unreadCount: 0 } : prev))
    try {
      await supportChatApi.markRead({ signedIn })
    } catch {
      // the badge comes back on the next refresh
    }
  }, [signedIn])

  // Opening the window marks staff replies as read.
  useEffect(() => {
    if (active && conversation?.unreadCount > 0) {
      const timer = setTimeout(markRead, 0)
      return () => clearTimeout(timer)
    }
    return undefined
  }, [active, conversation?.unreadCount, markRead])

  const { connected, emit } = useChatSocket({
    identityKey,
    mode: signedIn ? 'user' : 'guest',
    handlers: {
      'chat:message': (payload) => {
        if (payload?.conversationType !== 'SUPPORT' || !payload.message) return
        setMessages((prev) => mergeMessages(prev, [payload.message]))
        setTyping((prev) => {
          if (!prev[payload.message.senderId]) return prev
          const next = { ...prev }
          delete next[payload.message.senderId]
          return next
        })
      },
      'chat:conversation': (payload) => {
        if (!payload?.conversation) return
        const next = payload.conversation
        setConversation(activeRef.current ? { ...next, unreadCount: 0 } : next)
        if (activeRef.current && next.unreadCount > 0) {
          supportChatApi.markRead({ signedIn }).catch(() => {})
        }
      },
      'chat:read': (payload) => {
        if (payload?.side !== 'staff') return
        setConversation((prev) =>
          prev && prev.id === payload.conversationId
            ? { ...prev, staffLastReadAt: payload.readAt }
            : prev,
        )
      },
      'chat:typing': (payload) => {
        if (!payload?.isStaff) return
        setTyping((prev) => ({
          ...prev,
          [payload.actorId]: { name: payload.name, at: Date.now() },
        }))
      },
      'chat:presence': (payload) => setStaffOnline(Boolean(payload?.staffOnline)),
    },
  })

  // Expire typing bubbles.
  useEffect(() => {
    if (Object.keys(typing).length === 0) return undefined
    const timer = setTimeout(() => {
      const now = Date.now()
      setTyping((prev) =>
        Object.fromEntries(Object.entries(prev).filter(([, t]) => now - t.at < TYPING_TTL_MS)),
      )
    }, 1_000)
    return () => clearTimeout(timer)
  }, [typing])

  // No socket (serverless host, blocked network): poll instead.
  useInterval(refresh, active ? 15_000 : 60_000, Boolean(identityKey) && !connected)

  const send = useCallback(
    async ({ text = '', images = [], sourcePage } = {}) => {
      const cleanText = String(text || '').trim()
      if (!cleanText && images.length === 0) return false
      const tempId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      const temp = {
        id: tempId,
        senderId: actorId || 'me',
        senderName: currentUser?.name || guestProfile?.displayName || 'You',
        senderRole: signedIn ? currentUser.role : 'guest',
        text: cleanText,
        images,
        createdAt: new Date().toISOString(),
        pending: true,
      }
      setPending((prev) => [...prev, temp])
      try {
        const attachments = await uploadChatImages(images, { signedIn })
        const result = await supportChatApi.send({
          signedIn,
          text: cleanText,
          attachments,
          sourcePage,
          profile: guestProfile || {},
        })
        if (result?.message) {
          setActorId(result.message.senderId)
          setMessages((prev) => mergeMessages(prev, [result.message]))
        }
        if (result?.conversation) setConversation(result.conversation)
        setError('')
        return true
      } catch (err) {
        setError(err?.message || 'মেসেজ পাঠানো যায়নি।')
        return false
      } finally {
        setPending((prev) => prev.filter((m) => m.id !== tempId))
      }
    },
    [actorId, currentUser, guestProfile, signedIn],
  )

  const loadOlder = useCallback(async () => {
    const first = messages[0]
    if (!first || !hasMore) return
    try {
      const page = await supportChatApi.olderMessages({ signedIn, before: first.id })
      setMessages((prev) => mergeMessages(prev, page?.messages || []))
      setHasMore(Boolean(page?.hasMore))
    } catch (err) {
      setError(err?.message || 'আগের মেসেজ লোড করা যায়নি।')
    }
  }, [hasMore, messages, signedIn])

  const saveGuestProfile = useCallback(async (profile) => {
    const saved = await supportChatApi.updateGuestProfile(profile)
    setGuestProfile(saved)
    return saved
  }, [])

  const emitTyping = useCallback(() => {
    const conv = conversationRef.current
    if (conv) emit('chat:typing', { conversationId: conv.id })
  }, [emit])

  const typingNames = useMemo(() => Object.values(typing).map((t) => t.name), [typing])
  const allMessages = useMemo(
    () => (pending.length ? [...messages, ...pending.map((m) => ({ ...m, senderId: actorId || 'me' }))] : messages),
    [actorId, messages, pending],
  )

  return {
    enabled,
    isStaff,
    signedIn,
    actorId: actorId || 'me',
    conversation,
    messages: allMessages,
    hasMore,
    unreadCount: conversation?.unreadCount || 0,
    readBy: conversation?.staffLastReadAt ? { staff: conversation.staffLastReadAt } : {},
    staffOnline,
    guestProfile,
    connected,
    loading,
    loaded,
    error,
    typingNames,
    send,
    loadOlder,
    markRead,
    refresh,
    emitTyping,
    saveGuestProfile,
  }
}
