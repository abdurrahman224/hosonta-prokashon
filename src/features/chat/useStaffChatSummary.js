import { useCallback, useEffect, useRef, useState } from 'react'
import { FEATURES } from '../../config/features'
import { useAuth } from '../auth/useAuth'
import { isManagementRole } from '../../utils/liveChatStorage'
import { staffChatApi } from './chatApi'
import { useChatSocket, useInterval } from './chatSocket'

const EMPTY = {
  supportUnread: 0,
  teamUnread: 0,
  totalUnread: 0,
  openConversations: 0,
  unassignedConversations: 0,
}

/** Unread counters for the staff header badge / dashboard cards. */
export function useStaffChatSummary() {
  const { currentUser } = useAuth()
  const isStaff = FEATURES.messaging && Boolean(currentUser) && isManagementRole(currentUser.role)
  const [summary, setSummary] = useState(EMPTY)
  const timerRef = useRef(null)

  const refresh = useCallback(async () => {
    if (!isStaff) return
    try {
      setSummary({ ...EMPTY, ...(await staffChatApi.summary()) })
    } catch {
      // keep the last value; the badge is not worth an error toast
    }
  }, [isStaff])

  const refreshSoon = useCallback(() => {
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(refresh, 400)
  }, [refresh])

  useEffect(() => {
    const timer = setTimeout(refresh, 0)
    return () => {
      clearTimeout(timer)
      clearTimeout(timerRef.current)
    }
  }, [refresh])

  const { connected } = useChatSocket({
    identityKey: isStaff ? `user:${currentUser.id}` : null,
    mode: 'user',
    handlers: {
      'chat:message': refreshSoon,
      'chat:conversation': refreshSoon,
      'chat:read': refreshSoon,
      'chat:thread': refreshSoon,
      'chat:thread-removed': refreshSoon,
    },
  })

  useInterval(refresh, connected ? 120_000 : 30_000, isStaff)

  return { ...(isStaff ? summary : EMPTY), refresh, isStaff }
}
