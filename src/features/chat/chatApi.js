import { apiRequest } from '../../services/apiClient'

// ---------------------------------------------------------------------------
// Guest session: a random token the server issued, kept only in this browser.
// ---------------------------------------------------------------------------

const GUEST_TOKEN_KEY = 'hosonta_chat_guest_token_v2'

// The old browser-only chat kept everything in localStorage: drop it once.
try {
  for (const key of ['hosonta_live_chat_v1', 'hosonta_chat_visitor_profile_v1']) {
    localStorage.removeItem(key)
  }
} catch {
  // storage unavailable
}
const GUEST_HEADER = 'x-chat-guest-token'
const guestListeners = new Set()

export function getGuestToken() {
  try {
    return localStorage.getItem(GUEST_TOKEN_KEY) || ''
  } catch {
    return ''
  }
}

function setGuestToken(token) {
  try {
    if (token) localStorage.setItem(GUEST_TOKEN_KEY, token)
    else localStorage.removeItem(GUEST_TOKEN_KEY)
  } catch {
    // private mode: the chat still works for this tab
  }
  guestListeners.forEach((listener) => listener())
}

export function subscribeGuestToken(listener) {
  guestListeners.add(listener)
  const onStorage = (event) => {
    if (event.key === GUEST_TOKEN_KEY) listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    guestListeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

const SESSION_EXPIRED = /chat session expired|start a chat session/i
let guestSessionRequest = null

/** Creates the guest session on first use (first message / first upload). */
export async function ensureGuestSession(profile = {}) {
  const existing = getGuestToken()
  if (existing) return existing
  if (!guestSessionRequest) {
    guestSessionRequest = apiRequest('/chat/guest/session', {
      method: 'POST',
      auth: false,
      body: cleanProfile(profile),
    })
      .then((res) => {
        const token = res?.data?.guestToken || ''
        setGuestToken(token)
        return token
      })
      .finally(() => {
        guestSessionRequest = null
      })
  }
  return guestSessionRequest
}

function cleanProfile(profile) {
  const out = {}
  for (const key of ['name', 'email', 'phone']) {
    const value = String(profile?.[key] || '').trim()
    if (value) out[key] = value
  }
  return out
}

/**
 * Support-chat request as the signed-in customer (Bearer) or as the guest
 * (guest header). A guest whose session was cleaned up gets a fresh one once.
 */
async function supportRequest(path, { signedIn, method = 'GET', body, retry = true } = {}) {
  if (signedIn) return apiRequest(path, { method, body })

  const token = getGuestToken()
  try {
    return await apiRequest(path, {
      method,
      body,
      auth: false,
      headers: token ? { [GUEST_HEADER]: token } : {},
    })
  } catch (error) {
    if (retry && SESSION_EXPIRED.test(error?.message || '')) {
      setGuestToken('')
      if (method === 'GET') return null
      await ensureGuestSession()
      return supportRequest(path, { signedIn, method, body, retry: false })
    }
    throw error
  }
}

const data = (res) => res?.data ?? null

// ---------------------------------------------------------------------------
// Images: the composer gives compressed data URLs; upload them first.
// ---------------------------------------------------------------------------

const MIME_EXT = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' }

function dataUrlToFile(image) {
  const [header, base64 = ''] = String(image.url).split(',')
  const mime = /data:([^;]+)/.exec(header)?.[1] || 'image/jpeg'
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
  const ext = MIME_EXT[mime] || 'jpg'
  const base = String(image.name || 'photo').replace(/\.[^.]+$/, '').slice(0, 80) || 'photo'
  return new File([bytes], `${base}.${ext}`, { type: mime })
}

export async function uploadChatImages(images = [], { signedIn } = {}) {
  if (!images.length) return []
  if (!signedIn) await ensureGuestSession()
  const uploads = images.map(async (image) => {
    if (!String(image.url).startsWith('data:')) return { url: image.url, name: image.name }
    const form = new FormData()
    form.append('file', dataUrlToFile(image))
    const res = signedIn
      ? await apiRequest('/chat/uploads', { method: 'POST', body: form })
      : await supportRequest('/chat/uploads', { method: 'POST', body: form })
    return data(res)
  })
  return Promise.all(uploads)
}

// ---------------------------------------------------------------------------
// Customer / guest support chat
// ---------------------------------------------------------------------------

export const supportChatApi = {
  async getMine({ signedIn }) {
    if (!signedIn && !getGuestToken()) return null
    return data(await supportRequest('/chat/support', { signedIn }))
  },

  async olderMessages({ signedIn, before }) {
    const query = new URLSearchParams({ before, limit: '50' })
    return data(await supportRequest(`/chat/support/messages?${query}`, { signedIn }))
  },

  async send({ signedIn, text, attachments, sourcePage, profile }) {
    if (!signedIn) await ensureGuestSession(profile)
    return data(
      await supportRequest('/chat/support/messages', {
        signedIn,
        method: 'POST',
        body: {
          ...(text ? { text } : {}),
          ...(attachments?.length ? { attachments } : {}),
          ...(sourcePage ? { sourcePage: String(sourcePage).slice(0, 300) } : {}),
        },
      }),
    )
  },

  async markRead({ signedIn }) {
    return data(await supportRequest('/chat/support/read', { signedIn, method: 'POST' }))
  },

  async updateGuestProfile(profile) {
    await ensureGuestSession(profile)
    return data(
      await supportRequest('/chat/support/profile', {
        signedIn: false,
        method: 'PATCH',
        body: {
          name: String(profile.name || '').trim(),
          email: String(profile.email || '').trim(),
          phone: String(profile.phone || '').trim(),
        },
      }),
    )
  },
}

// ---------------------------------------------------------------------------
// Staff: support inbox, groups, direct chats
// ---------------------------------------------------------------------------

const enc = encodeURIComponent

export const staffChatApi = {
  async summary() {
    return data(await apiRequest('/chat/summary'))
  },

  async inbox({ status = 'OPEN', filter = 'all', search = '', page = 1, limit = 30 } = {}) {
    const query = new URLSearchParams({ status, filter, page: String(page), limit: String(limit) })
    if (search.trim()) query.set('search', search.trim())
    const res = await apiRequest(`/chat/inbox?${query}`)
    return { items: res?.data || [], meta: res?.meta || null }
  },

  async conversation(id) {
    return data(await apiRequest(`/chat/inbox/${enc(id)}`))
  },

  async updateConversation(id, body) {
    return data(await apiRequest(`/chat/inbox/${enc(id)}`, { method: 'PATCH', body }))
  },

  async team() {
    return data(await apiRequest('/chat/team')) || []
  },

  async threads() {
    return data(await apiRequest('/chat/threads')) || []
  },

  async createGroup({ title, memberIds }) {
    return data(await apiRequest('/chat/groups', { method: 'POST', body: { title, memberIds } }))
  },

  async updateGroup(id, body) {
    return data(await apiRequest(`/chat/groups/${enc(id)}`, { method: 'PATCH', body }))
  },

  async deleteGroup(id) {
    return data(await apiRequest(`/chat/groups/${enc(id)}`, { method: 'DELETE' }))
  },

  async startDirect(userId) {
    return data(await apiRequest('/chat/direct', { method: 'POST', body: { userId } }))
  },

  async messages(id, { before } = {}) {
    const query = new URLSearchParams({ limit: '50' })
    if (before) query.set('before', before)
    return data(await apiRequest(`/chat/conversations/${enc(id)}/messages?${query}`))
  },

  async send(id, { text, attachments }) {
    return data(
      await apiRequest(`/chat/conversations/${enc(id)}/messages`, {
        method: 'POST',
        body: {
          ...(text ? { text } : {}),
          ...(attachments?.length ? { attachments } : {}),
        },
      }),
    )
  },

  async markRead(id) {
    return data(await apiRequest(`/chat/conversations/${enc(id)}/read`, { method: 'POST' }))
  },
}

// ---------------------------------------------------------------------------
// Shapes
// ---------------------------------------------------------------------------

const ROLE_MAP = {
  SUPER_ADMIN: 'admin',
  ADMIN: 'admin',
  MODERATOR: 'moderator',
  WORKER: 'employee',
  AUTHOR: 'author',
  USER: 'user',
  GUEST: 'guest',
}

export function chatRole(rawRole) {
  return ROLE_MAP[String(rawRole || '').toUpperCase()] || 'guest'
}

/** Server message → the shape ChatMessageList renders. */
export function toUiMessage(message) {
  return { ...message, senderRole: chatRole(message.senderRole) }
}

export function mergeMessages(current, incoming) {
  const byId = new Map(current.map((m) => [m.id, m]))
  for (const message of incoming) byId.set(message.id, toUiMessage(message))
  return [...byId.values()].sort((a, b) =>
    a.createdAt === b.createdAt ? 0 : a.createdAt < b.createdAt ? -1 : 1,
  )
}
