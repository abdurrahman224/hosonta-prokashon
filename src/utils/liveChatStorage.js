// Live chat helpers shared by the widget, the public chat page and the staff inbox.
// (Chat data now lives on the server: see features/chat/chatApi.js.)

export const QUICK_EMOJIS = [
  '😊',
  '👍',
  '❤️',
  '🙏',
  '📚',
  '✨',
  '🎉',
  '👋',
  '✅',
  '📦',
  '😂',
  '🤝',
]

export function formatChatTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
}

export function formatRelativeTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const diffMs = Date.now() - d.getTime()
  const mins = Math.floor(diffMs / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h`
  const days = Math.floor(hrs / 24)
  if (days < 7) return `${days}d`
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
}

export function formatDayDivider(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const today = new Date()
  const yesterday = new Date()
  yesterday.setDate(today.getDate() - 1)
  if (d.toDateString() === today.toDateString()) return 'Today'
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday'
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export const MANAGEMENT_ROLES = new Set(['admin', 'moderator', 'employee'])

export function isManagementRole(role) {
  return MANAGEMENT_ROLES.has(role)
}

/**
 * Compresses an uploaded image file cleanly to a WebP/JPEG data URL
 * before it is uploaded with a chat message.
 */
export function compressChatImage(file, { maxWidth = 960, maxHeight = 960, quality = 0.78 } = {}) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type?.startsWith('image/')) {
      reject(new Error('Please select a valid image file.'))
      return
    }

    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Failed to read image file.'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Unsupported image format.'))
      img.onload = () => {
        let { width, height } = img
        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height)
          width = Math.round(width * ratio)
          height = Math.round(height * ratio)
        }
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, width)
        canvas.height = Math.max(1, height)
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve({
            id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            url: String(reader.result),
            name: file.name || 'image.png',
          })
          return
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        let dataUrl = ''
        try {
          dataUrl = canvas.toDataURL('image/webp', quality)
          if (!dataUrl.startsWith('data:image/webp')) {
            dataUrl = canvas.toDataURL('image/jpeg', quality)
          }
        } catch {
          dataUrl = canvas.toDataURL('image/jpeg', quality)
        }
        resolve({
          id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          url: dataUrl,
          name: file.name || 'photo.jpg',
        })
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}
