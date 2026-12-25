import { useState } from 'react'
import { FiArrowLeft } from 'react-icons/fi'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useSupportChat } from '../../features/chat/useSupportChat'
import { compressChatImage } from '../../utils/liveChatStorage'
import {
  ChatAvatar,
  ChatComposer,
  ChatImageLightbox,
  ChatMessageList,
} from '../../components/chat/ChatShared'
import GuestInfoCard from '../../components/chat/GuestInfoCard'
import SupportStatusLine from '../../components/chat/SupportStatusLine'
import { STARTER_PROMPTS } from '../../components/chat/chatCopy'

export default function PublicLiveChatPage() {
  const chat = useSupportChat({ active: true })
  const [lightboxImage, setLightboxImage] = useState(null)
  const [isDraggingOver, setIsDraggingOver] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()

  if (chat.isStaff) return <Navigate to="/dashboard/live-chat" replace />

  const handleBack = () => {
    if (location.state?.from) navigate(location.state.from)
    else if (window.history.length > 1) navigate(-1)
    else navigate('/')
  }

  const handleSend = async ({ text, images }) => {
    const sent = await chat.send({ text, images, sourcePage: location.state?.from || '/live-chat' })
    if (!sent) toast.error('মেসেজ পাঠানো যায়নি। আবার চেষ্টা করুন।')
  }

  const handleDrop = async (e) => {
    e.preventDefault()
    setIsDraggingOver(false)
    const files = Array.from(e.dataTransfer?.files || []).filter((f) => f.type?.startsWith('image/'))
    if (files.length === 0) return
    try {
      const processed = await Promise.all(files.slice(0, 4).map((f) => compressChatImage(f)))
      handleSend({ text: '', images: processed })
    } catch {
      toast.error('ছবিটি যোগ করা যায়নি।')
    }
  }

  const activeAgent = chat.conversation?.assignedTo

  return (
    <div
      className="public-site flex h-[100dvh] min-h-0 w-full min-w-0 flex-col overflow-hidden bg-white pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
      onDragOver={(e) => {
        e.preventDefault()
        setIsDraggingOver(true)
      }}
      onDragLeave={() => setIsDraggingOver(false)}
      onDrop={handleDrop}
    >
      <header className="flex shrink-0 items-center gap-3 border-b border-slate-200 bg-white px-3 py-3">
        <button
          type="button"
          onClick={handleBack}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-700 transition hover:bg-slate-100"
          aria-label="ফিরে যান"
        >
          <FiArrowLeft size={20} />
        </button>
        <ChatAvatar
          src={activeAgent?.avatarUrl}
          name={activeAgent?.name || 'Hosonta'}
          size="sm"
          online={chat.staffOnline === true}
        />
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-heading text-sm font-bold text-slate-900">
            {activeAgent ? activeAgent.name : 'হসন্ত সাপোর্ট'}
          </h1>
          <SupportStatusLine staffOnline={chat.staffOnline} />
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1 flex-col bg-slate-50">
        {isDraggingOver && (
          <div className="pointer-events-none absolute inset-3 z-20 flex items-center justify-center rounded-2xl border-2 border-dashed border-slate-400 bg-slate-100/90 text-slate-800">
            <p className="text-xs font-semibold">ছবি এখানে ছেড়ে দিন</p>
          </div>
        )}
        {chat.hasMore && (
          <button
            type="button"
            onClick={chat.loadOlder}
            className="mx-auto mt-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
          >
            আগের মেসেজ দেখুন
          </button>
        )}
        <ChatMessageList
          messages={chat.messages}
          currentActorId={chat.actorId}
          readBy={chat.readBy}
          showSenderMeta
          onImageClick={setLightboxImage}
          typingNames={chat.typingNames}
          emptyTitle="হসন্ত প্রকাশনে স্বাগতম"
          emptySubtitle="বই, অর্ডার বা যেকোনো প্রশ্নে সরাসরি মেসেজ করুন। অ্যাকাউন্ট ছাড়াই চ্যাট করা যাবে।"
          starterChips={STARTER_PROMPTS}
          onStarterClick={(chip) => handleSend({ text: chip, images: [] })}
        />
      </div>

      {!chat.signedIn && chat.conversation && (
        <GuestInfoCard profile={chat.guestProfile} onSave={chat.saveGuestProfile} />
      )}
      {chat.error && (
        <p className="border-t border-rose-100 bg-rose-50 px-4 py-1.5 text-xs text-rose-700">{chat.error}</p>
      )}
      <ChatComposer placeholder="মেসেজ লিখুন..." onSend={handleSend} onTyping={chat.emitTyping} />

      <ChatImageLightbox image={lightboxImage} onClose={() => setLightboxImage(null)} />
    </div>
  )
}
