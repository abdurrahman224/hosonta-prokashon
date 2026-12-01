import { createSlice, current } from '@reduxjs/toolkit'
import {
  getOrCreateGuestProfile,
  loadLiveChatState,
  saveGuestProfile,
  saveLiveChatState,
} from '../../utils/liveChatStorage'
import { broadcastChatEvent } from './chatSync'

function getInitialChatState() {
  const loaded = loadLiveChatState()
  return {
    conversations: loaded.conversations || [],
    messagesByConv: loaded.messagesByConv || {},
    guestProfile: getOrCreateGuestProfile(),
    typingMap: {},
  }
}

function persistAndBroadcast(state) {
  const plain = current(state)
  const snapshot = {
    conversations: plain.conversations,
    messagesByConv: plain.messagesByConv,
  }
  saveLiveChatState(snapshot)
  broadcastChatEvent({ type: 'STATE_SYNC', state: snapshot })
}

const chatSlice = createSlice({
  name: 'chat',
  initialState: getInitialChatState,
  reducers: {
    chatStateSynced(state, action) {
      state.conversations = action.payload.conversations || []
      state.messagesByConv = action.payload.messagesByConv || {}
    },
    guestProfileSaved(state, action) {
      const nextGuest = saveGuestProfile(action.payload)
      state.guestProfile = nextGuest
    },
    visitorConversationUpdated(state, action) {
      const { conversationId, updates } = action.payload
      const exists = state.conversations.some((c) => c.id === conversationId)
      if (!exists) return
      state.conversations = state.conversations.map((c) =>
        c.id === conversationId
          ? {
              ...c,
              title: updates.name?.trim() || c.title,
              visitorName: updates.name?.trim() || c.visitorName,
              visitorPhone: updates.phone !== undefined ? updates.phone : c.visitorPhone,
              visitorEmail: updates.email !== undefined ? updates.email : c.visitorEmail,
            }
          : c,
      )
      persistAndBroadcast(state)
    },
    messageSent(state, action) {
      const { targetId, newMessage, newConv, senderType, actorId, nowIso } = action.payload
      const exists = state.conversations.some((c) => c.id === targetId)

      if (!exists && newConv) {
        state.conversations = [newConv, ...state.conversations]
      } else {
        state.conversations = state.conversations.map((c) =>
          c.id === targetId
            ? {
                ...c,
                status: c.type === 'public' && senderType === 'visitor' ? 'open' : c.status,
                readBy: {
                  ...(c.readBy || {}),
                  [actorId]: nowIso,
                },
                updatedAt: nowIso,
              }
            : c,
        )
      }

      const existingMsgs = state.messagesByConv[targetId] || []
      state.messagesByConv[targetId] = [...existingMsgs, newMessage]
      persistAndBroadcast(state)
    },
    directConversationCreated(state, action) {
      const newDm = action.payload
      if (state.conversations.some((c) => c.id === newDm.id)) return
      state.conversations = [newDm, ...state.conversations]
      state.messagesByConv[newDm.id] = state.messagesByConv[newDm.id] || []
      persistAndBroadcast(state)
    },
    teamGroupCreated(state, action) {
      const { newGroup, systemMsg } = action.payload
      state.conversations = [newGroup, ...state.conversations]
      state.messagesByConv[newGroup.id] = [systemMsg]
      persistAndBroadcast(state)
    },
    conversationMarkedRead(state, action) {
      const { conversationId, readerId, nowIso } = action.payload
      state.conversations = state.conversations.map((c) =>
        c.id === conversationId
          ? {
              ...c,
              readBy: {
                ...(c.readBy || {}),
                [readerId]: nowIso,
              },
            }
          : c,
      )
      persistAndBroadcast(state)
    },
    reactionToggled(state, action) {
      const { conversationId, messageId, emoji, actorId, actorName } = action.payload
      const list = state.messagesByConv[conversationId] || []
      state.messagesByConv[conversationId] = list.map((msg) => {
        if (msg.id !== messageId) return msg
        const existing = msg.reactions || []
        const already = existing.some((r) => r.userId === actorId && r.emoji === emoji)
        const nextReactions = already
          ? existing.filter((r) => !(r.userId === actorId && r.emoji === emoji))
          : [...existing, { emoji, userId: actorId, userName: actorName }]
        return { ...msg, reactions: nextReactions }
      })
      persistAndBroadcast(state)
    },
    conversationStatusUpdated(state, action) {
      const { conversationId, status } = action.payload
      state.conversations = state.conversations.map((c) =>
        c.id === conversationId ? { ...c, status } : c,
      )
      persistAndBroadcast(state)
    },
    conversationAssigned(state, action) {
      const { conversationId, staffMember } = action.payload
      state.conversations = state.conversations.map((c) =>
        c.id === conversationId
          ? {
              ...c,
              assignedTo: staffMember
                ? {
                    id: staffMember.id,
                    name: staffMember.name,
                    role: staffMember.role,
                    avatar: staffMember.avatar || '',
                  }
                : null,
            }
          : c,
      )
      persistAndBroadcast(state)
    },
    typingReceived(state, action) {
      const { conversationId, actor, expiresAt } = action.payload
      state.typingMap[conversationId] = {
        ...(state.typingMap[conversationId] || {}),
        [actor.id]: { ...actor, expiresAt },
      }
    },
    expiredTypingPruned(state, action) {
      const now = action.payload
      const next = {}
      let changed = false
      for (const [convId, actors] of Object.entries(state.typingMap)) {
        const active = {}
        for (const [actorId, info] of Object.entries(actors || {})) {
          if (info.expiresAt > now) {
            active[actorId] = info
          } else {
            changed = true
          }
        }
        if (Object.keys(active).length > 0) {
          next[convId] = active
        }
      }
      if (changed) {
        state.typingMap = next
      }
    },
  },
})

export const {
  chatStateSynced,
  guestProfileSaved,
  visitorConversationUpdated,
  messageSent,
  directConversationCreated,
  teamGroupCreated,
  conversationMarkedRead,
  reactionToggled,
  conversationStatusUpdated,
  conversationAssigned,
  typingReceived,
  expiredTypingPruned,
} = chatSlice.actions

export const selectConversations = (state) => state.chat.conversations
export const selectMessagesByConv = (state) => state.chat.messagesByConv
export const selectGuestProfile = (state) => state.chat.guestProfile
export const selectTypingMap = (state) => state.chat.typingMap

export default chatSlice.reducer
