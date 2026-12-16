import { useCallback, useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { API_BASE_URL, getAccessToken } from '../../services/apiClient'
import { getGuestToken } from './chatApi'

/**
 * One shared socket.io connection per identity (signed-in user or guest).
 * Components acquire it with useChatSocket and release it on unmount; the last
 * release closes it. REST stays the source of truth: the socket only pushes
 * events, and callers poll while it is down.
 */

const entries = new Map()

function socketOrigin() {
  if (API_BASE_URL.startsWith('/')) return window.location.origin
  try {
    return new URL(API_BASE_URL).origin
  } catch {
    return window.location.origin
  }
}

function credentialsFor(mode) {
  return mode === 'user' ? { token: getAccessToken() } : { guestToken: getGuestToken() }
}

function scheduleRetry(entry) {
  clearTimeout(entry.retryTimer)
  entry.retryTimer = setTimeout(() => {
    if (entry.refs > 0 && !entry.socket.connected) entry.socket.connect()
  }, entry.retryDelay)
  entry.retryDelay = Math.min(entry.retryDelay * 2, 60_000)
}

function acquire(key, mode) {
  let entry = entries.get(key)
  if (!entry) {
    const socket = io(`${socketOrigin()}/chat`, {
      path: '/socket.io',
      // Avoid polling-session affinity issues behind multi-instance proxies.
      transports: ['websocket'],
      // Read the latest access token on every (re)connect.
      auth: (cb) => cb(credentialsFor(mode)),
      reconnectionDelay: 2_000,
      reconnectionDelayMax: 30_000,
    })
    entry = { socket, refs: 0, retryTimer: null, retryDelay: 5_000 }
    const current = entry
    socket.on('connect', () => {
      current.retryDelay = 5_000
    })
    // The server drops sockets with an expired token; socket.io does not
    // retry those by itself, so try again once REST has refreshed the token.
    socket.on('disconnect', (reason) => {
      if (reason === 'io server disconnect') scheduleRetry(current)
    })
    entries.set(key, entry)
  }
  entry.refs += 1
  return entry.socket
}

function release(key) {
  const entry = entries.get(key)
  if (!entry) return
  entry.refs -= 1
  if (entry.refs <= 0) {
    clearTimeout(entry.retryTimer)
    entry.socket.removeAllListeners()
    entry.socket.disconnect()
    entries.delete(key)
  }
}

/**
 * @param {object} options
 * @param {string|null} options.identityKey  'user:<id>' / 'guest:<token>' or null to stay offline
 * @param {'user'|'guest'} options.mode
 * @param {Record<string, Function>} options.handlers  event name → handler (latest closure is used)
 */
export function useChatSocket({ identityKey, mode, handlers }) {
  const [connected, setConnected] = useState(false)
  const handlersRef = useRef(handlers)

  useEffect(() => {
    handlersRef.current = handlers
  })

  useEffect(() => {
    if (!identityKey) return undefined
    const socket = acquire(identityKey, mode)
    const onConnect = () => setConnected(true)
    const onDisconnect = () => setConnected(false)
    const onAny = (event, payload) => handlersRef.current?.[event]?.(payload)
    socket.on('connect', onConnect)
    socket.on('disconnect', onDisconnect)
    socket.onAny(onAny)
    const syncTimer = setTimeout(() => setConnected(socket.connected), 0)
    return () => {
      clearTimeout(syncTimer)
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
      socket.offAny(onAny)
      release(identityKey)
      setConnected(false)
    }
  }, [identityKey, mode])

  const emit = useCallback(
    (event, payload) => {
      const socket = identityKey ? entries.get(identityKey)?.socket : null
      if (socket?.connected) socket.emit(event, payload)
    },
    [identityKey],
  )

  return { connected: Boolean(identityKey) && connected, emit }
}

/** Runs `callback` every `ms` while `enabled` (used as the no-socket fallback). */
export function useInterval(callback, ms, enabled) {
  const ref = useRef(callback)
  useEffect(() => {
    ref.current = callback
  })
  useEffect(() => {
    if (!enabled || !ms) return undefined
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') ref.current?.()
    }, ms)
    return () => clearInterval(id)
  }, [ms, enabled])
}
