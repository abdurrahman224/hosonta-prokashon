import { CHAT_CHANNEL_NAME, CHAT_STORAGE_KEY } from '../../utils/liveChatStorage'

let activeChannel = null

function getChannel() {
  if (typeof BroadcastChannel === 'undefined') return null
  if (!activeChannel) {
    activeChannel = new BroadcastChannel(CHAT_CHANNEL_NAME)
  }
  return activeChannel
}

export function broadcastChatEvent(payload) {
  try {
    getChannel()?.postMessage(payload)
  } catch {
    // ignore BroadcastChannel failures
  }
}

export function initChatSync(store, { onStateSync, onTypingReceived, onPruneTyping }) {
  const channel = getChannel()
  if (channel) {
    channel.onmessage = (event) => {
      const data = event?.data
      if (!data) return
      if (data.type === 'STATE_SYNC' && data.state) {
        store.dispatch(onStateSync(data.state))
      } else if (data.type === 'TYPING' && data.conversationId && data.actor) {
        store.dispatch(
          onTypingReceived({
            conversationId: data.conversationId,
            actor: data.actor,
            expiresAt: Date.now() + 3200,
          }),
        )
      }
    }
  }

  const handleStorage = (event) => {
    if (event.key === CHAT_STORAGE_KEY && event.newValue) {
      try {
        store.dispatch(onStateSync(JSON.parse(event.newValue)))
      } catch {
        // ignore invalid JSON
      }
    }
  }
  window.addEventListener('storage', handleStorage)

  const timer = setInterval(() => {
    const typingMap = store.getState().chat.typingMap
    const hasTyping = Object.values(typingMap).some(
      (convTyping) => Object.keys(convTyping || {}).length > 0,
    )
    if (hasTyping) {
      store.dispatch(onPruneTyping(Date.now()))
    }
  }, 900)

  return () => {
    window.removeEventListener('storage', handleStorage)
    clearInterval(timer)
    if (channel) {
      channel.close()
      activeChannel = null
    }
  }
}
