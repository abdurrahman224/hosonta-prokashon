import { useCallback, useMemo, useRef } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import {
  getDmConversationId,
  getPublicConversationId,
  isManagementRole,
} from '../../utils/liveChatStorage'
import { selectCurrentUser, selectUsers } from '../auth/authSlice'
import { broadcastChatEvent } from './chatSync'
import {
  conversationAssigned,
  conversationMarkedRead,
  conversationStatusUpdated,
  directConversationCreated,
  guestProfileSaved,
  messageSent,
  reactionToggled,
  selectConversations,
  selectGuestProfile,
  selectMessagesByConv,
  selectTypingMap,
  teamGroupCreated,
  visitorConversationUpdated,
} from './chatSlice'

export function useChat() {
  const dispatch = useDispatch()
  const currentUser = useSelector(selectCurrentUser)
  const users = useSelector(selectUsers)
  const conversations = useSelector(selectConversations)
  const messagesByConv = useSelector(selectMessagesByConv)
  const guestProfile = useSelector(selectGuestProfile)
  const typingMap = useSelector(selectTypingMap)
  const lastTypingEmitRef = useRef({})

  const activeManagementUsers = useMemo(
    () => users.filter((u) => isManagementRole(u.role) && u.status !== 'suspended'),
    [users],
  )

  const currentActor = useMemo(() => {
    if (currentUser) {
      return {
        id: currentUser.id,
        name: currentUser.name,
        role: currentUser.role,
        avatar: currentUser.avatar || '',
        email: currentUser.email || '',
        phone: currentUser.phone || '',
        isStaff: isManagementRole(currentUser.role),
      }
    }
    return {
      id: guestProfile.visitorId,
      name: guestProfile.name || 'Guest Reader',
      role: 'guest',
      avatar: guestProfile.avatar || '',
      email: guestProfile.email || '',
      phone: guestProfile.phone || '',
      isStaff: false,
    }
  }, [currentUser, guestProfile])

  const emitTyping = useCallback(
    (conversationId) => {
      if (!conversationId) return
      const now = Date.now()
      const last = lastTypingEmitRef.current[conversationId] || 0
      if (now - last < 1400) return
      lastTypingEmitRef.current[conversationId] = now
      broadcastChatEvent({
        type: 'TYPING',
        conversationId,
        actor: {
          id: currentActor.id,
          name: currentActor.name,
          role: currentActor.role,
        },
      })
    },
    [currentActor],
  )

  const updateVisitorIdentity = useCallback(
    (updates) => {
      if (!currentUser) {
        dispatch(guestProfileSaved(updates))
      }
      const targetConvId = getPublicConversationId(currentUser, guestProfile)
      dispatch(visitorConversationUpdated({ conversationId: targetConvId, updates }))
    },
    [currentUser, dispatch, guestProfile],
  )

  const sendMessage = useCallback(
    ({ conversationId, text = '', images = [], sourcePage = '/', customPublicInfo = null }) => {
      const cleanText = String(text || '').trim()
      const cleanImages = Array.isArray(images) ? images : []
      if (!cleanText && cleanImages.length === 0) return null

      const nowIso = new Date().toISOString()
      const targetId = conversationId || getPublicConversationId(currentUser, guestProfile)
      const isStaff = currentActor.isStaff
      const isPublicConv = targetId.startsWith('pub-')
      const senderType = isPublicConv && !isStaff ? 'visitor' : 'staff'

      const newMessage = {
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        conversationId: targetId,
        senderId: currentActor.id,
        senderName: customPublicInfo?.name?.trim() || currentActor.name,
        senderRole: currentActor.role,
        senderAvatar: currentActor.avatar,
        senderType,
        text: cleanText,
        images: cleanImages,
        reactions: [],
        createdAt: nowIso,
      }

      const exists = conversations.some((c) => c.id === targetId)
      const visitorName =
        customPublicInfo?.name?.trim() || currentActor.name || 'Guest Reader'
      const newConv =
        !exists && isPublicConv
          ? {
              id: targetId,
              type: 'public',
              title: visitorName,
              visitorId: currentActor.id,
              visitorName,
              visitorPhone: customPublicInfo?.phone ?? currentActor.phone ?? '',
              visitorEmail: customPublicInfo?.email ?? currentActor.email ?? '',
              visitorRole: currentActor.role,
              visitorAvatar: currentActor.avatar,
              sourcePage,
              status: 'open',
              assignedTo: null,
              readBy: {
                [currentActor.id]: nowIso,
              },
              createdAt: nowIso,
              updatedAt: nowIso,
            }
          : null

      dispatch(
        messageSent({
          targetId,
          newMessage,
          newConv,
          senderType,
          actorId: currentActor.id,
          nowIso,
        }),
      )

      return newMessage
    },
    [conversations, currentActor, currentUser, dispatch, guestProfile],
  )

  const ensureDirectConversation = useCallback(
    (otherUser) => {
      if (!currentUser?.id || !otherUser?.id) return null
      const dmId = getDmConversationId(currentUser.id, otherUser.id)
      const exists = conversations.find((c) => c.id === dmId)
      if (exists) return dmId

      const nowIso = new Date().toISOString()
      const newDm = {
        id: dmId,
        type: 'team_dm',
        title: 'Direct Message',
        participantIds: [currentUser.id, otherUser.id],
        status: 'open',
        readBy: { [currentUser.id]: nowIso },
        createdAt: nowIso,
        updatedAt: nowIso,
      }
      dispatch(directConversationCreated(newDm))
      return dmId
    },
    [conversations, currentUser, dispatch],
  )

  const createTeamGroup = useCallback(
    ({ title, description = '', participantIds = [] }) => {
      const cleanTitle = String(title || '').trim()
      if (!cleanTitle || !currentUser?.id) return null

      const uniqueIds = Array.from(new Set([currentUser.id, ...participantIds.map(String)]))
      const nowIso = new Date().toISOString()
      const groupId = `team-group-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`

      const newGroup = {
        id: groupId,
        type: 'team_group',
        title: cleanTitle,
        description: String(description || '').trim() || 'Management team channel',
        participantIds: uniqueIds,
        status: 'open',
        readBy: { [currentUser.id]: nowIso },
        createdAt: nowIso,
        updatedAt: nowIso,
      }

      const systemMsg = {
        id: `msg-${Date.now()}-init`,
        conversationId: groupId,
        senderId: currentUser.id,
        senderName: currentUser.name,
        senderRole: currentUser.role,
        senderAvatar: currentUser.avatar || '',
        senderType: 'staff',
        text: `${currentUser.name} created "${cleanTitle}" channel.`,
        images: [],
        reactions: [],
        createdAt: nowIso,
      }

      dispatch(teamGroupCreated({ newGroup, systemMsg }))
      return groupId
    },
    [currentUser, dispatch],
  )

  const markConversationRead = useCallback(
    (conversationId, actorIdOverride = null) => {
      const readerId = actorIdOverride || currentActor.id
      if (!conversationId || !readerId) return
      const msgs = messagesByConv[conversationId] || []
      const lastMsg = msgs[msgs.length - 1]
      const conv = conversations.find((c) => c.id === conversationId)
      if (!conv) return

      const lastReadIso = conv.readBy?.[readerId]
      const latestAt = lastMsg?.createdAt || conv.updatedAt
      if (lastReadIso && latestAt && lastReadIso >= latestAt) return

      dispatch(
        conversationMarkedRead({
          conversationId,
          readerId,
          nowIso: new Date().toISOString(),
        }),
      )
    },
    [conversations, currentActor.id, dispatch, messagesByConv],
  )

  const toggleReaction = useCallback(
    (conversationId, messageId, emoji) => {
      if (!conversationId || !messageId || !emoji) return
      dispatch(
        reactionToggled({
          conversationId,
          messageId,
          emoji,
          actorId: currentActor.id,
          actorName: currentActor.name,
        }),
      )
    },
    [currentActor.id, currentActor.name, dispatch],
  )

  const setConversationStatus = useCallback(
    (conversationId, status) => {
      if (!conversationId) return
      dispatch(conversationStatusUpdated({ conversationId, status }))
    },
    [dispatch],
  )

  const assignConversation = useCallback(
    (conversationId, staffMember) => {
      if (!conversationId) return
      dispatch(conversationAssigned({ conversationId, staffMember }))
    },
    [dispatch],
  )

  const getUnreadCountForConversation = useCallback(
    (conv, viewerId = currentActor.id) => {
      if (!conv) return 0
      const msgs = messagesByConv[conv.id] || []
      const lastRead = conv.readBy?.[viewerId] || ''
      return msgs.filter((m) => m.senderId !== viewerId && (!lastRead || m.createdAt > lastRead)).length
    },
    [currentActor.id, messagesByConv],
  )

  const myPublicConversationId = useMemo(
    () => getPublicConversationId(currentUser, guestProfile),
    [currentUser, guestProfile],
  )

  const myPublicConversation = useMemo(
    () => conversations.find((c) => c.id === myPublicConversationId) || null,
    [conversations, myPublicConversationId],
  )

  const myPublicMessages = useMemo(
    () => messagesByConv[myPublicConversationId] || [],
    [messagesByConv, myPublicConversationId],
  )

  const myPublicUnreadCount = useMemo(() => {
    if (!myPublicConversation) return 0
    return getUnreadCountForConversation(myPublicConversation, currentActor.id)
  }, [currentActor.id, getUnreadCountForConversation, myPublicConversation])

  const staffConversations = useMemo(() => {
    if (!currentUser || !isManagementRole(currentUser.role)) return []
    return conversations
      .filter((conv) => {
        if (conv.type === 'public') return true
        if (conv.type === 'team_group') {
          return (
            !conv.participantIds?.length ||
            conv.participantIds.includes(currentUser.id) ||
            currentUser.role === 'admin'
          )
        }
        if (conv.type === 'team_dm') {
          return conv.participantIds?.includes(currentUser.id)
        }
        return false
      })
      .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
  }, [conversations, currentUser])

  const totalStaffUnreadCount = useMemo(() => {
    if (!currentUser || !isManagementRole(currentUser.role)) return 0
    return staffConversations.reduce(
      (sum, conv) => sum + getUnreadCountForConversation(conv, currentUser.id),
      0,
    )
  }, [currentUser, getUnreadCountForConversation, staffConversations])

  return useMemo(
    () => ({
      conversations,
      messagesByConv,
      staffConversations,
      activeManagementUsers,
      currentActor,
      guestProfile,
      typingMap,
      myPublicConversationId,
      myPublicConversation,
      myPublicMessages,
      myPublicUnreadCount,
      totalStaffUnreadCount,
      sendMessage,
      updateVisitorIdentity,
      ensureDirectConversation,
      createTeamGroup,
      markConversationRead,
      toggleReaction,
      setConversationStatus,
      assignConversation,
      emitTyping,
      getUnreadCountForConversation,
    }),
    [
      activeManagementUsers,
      assignConversation,
      conversations,
      createTeamGroup,
      currentActor,
      emitTyping,
      ensureDirectConversation,
      getUnreadCountForConversation,
      guestProfile,
      markConversationRead,
      messagesByConv,
      myPublicConversation,
      myPublicConversationId,
      myPublicMessages,
      myPublicUnreadCount,
      sendMessage,
      setConversationStatus,
      staffConversations,
      toggleReaction,
      totalStaffUnreadCount,
      typingMap,
      updateVisitorIdentity,
    ],
  )
}

export default useChat
