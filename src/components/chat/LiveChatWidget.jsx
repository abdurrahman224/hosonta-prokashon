import { useState } from 'react'
import { FiExternalLink, FiMessageCircle, FiMinimize2, FiX } from 'react-icons/fi'
import { useLocation, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useSupportChat } from '../../features/chat/useSupportChat'
import { useStaffChatSummary } from '../../features/chat/useStaffChatSummary'
import { compressChatImage } from '../../utils/liveChatStorage'
import {
  ChatAvatar,
  ChatComposer,
  ChatImageLightbox,
  ChatMessageList,
} from './ChatShared'
import GuestInfoCard from './GuestInfoCard'
import SupportStatusLine from './SupportStatusLine'
import { STARTER_PROMPTS } from './chatCopy'

export default function LiveChatWidget() {
  const [isOpen, setIsOpen] = useState(false)
  const [lightboxImage, setLightboxImage] = useState(null)
  const [isDraggingOver, setIsDraggingOver] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()

  const chat = useSupportChat({ active: isOpen })
  const staff = useStaffChatSummary()
  const isStaff = chat.isStaff
  const badgeCount = isStaff ? staff.totalUnread : chat.unreadCount

  const handleLauncherClick = () => {
    // Small screens get the full-screen chat page with a back button.
    if (typeof window !== 'undefined' && window.innerWidth < 640) {
      navigate(isStaff ? '/dashboard/live-chat' : '/live-chat', {
        state: { from: location.pathname },
      })
      return
    }
    setIsOpen(true)
  }

  const handleSend = async ({ text, images }) => {
    const sent = await chat.send({ text, images, sourcePage: location.pathname })
    if (!sent) toast.error('মেসেজ পাঠানো যায়নি। আবার চেষ্টা করুন।')
  }

  const handleDrop = async (e) => {
    e.preventDefault()
    setIsDraggingOver(false)
    if (isStaff) return
    const files = Array.from(e.dataTransfer?.files || []).filter((f) =>
      f.type?.startsWith('image/'),
    )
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
    <>
      {!isOpen && (
        <button
          type="button"
          onClick={handleLauncherClick}
          className="fixed bottom-5 right-5 z-[95] flex h-13 w-13 items-center justify-center rounded-full bg-slate-900 text-white shadow-lg transition duration-200 hover:-translate-y-0.5 hover:bg-slate-800"
          aria-label="লাইভ চ্যাট খুলুন"
          title="লাইভ চ্যাট"
        >
          <FiMessageCircle size={24} />
          {badgeCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">
              {badgeCount > 99 ? '99+' : badgeCount}
            </span>
          )}
        </button>
      )}

      {isOpen && (
        <div
          className="fixed bottom-5 right-5 z-[95] hidden h-[540px] w-[370px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl sm:flex"
          onDragOver={(e) => {
            if (isStaff) return
            e.preventDefault()
            setIsDraggingOver(true)
          }}
          onDragLeave={() => setIsDraggingOver(false)}
          onDrop={handleDrop}
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3 text-slate-900">
            <div className="flex min-w-0 items-center gap-2.5">
              <ChatAvatar
                src={activeAgent?.avatarUrl}
                name={activeAgent?.name || 'Hosonta'}
                size="sm"
                online={chat.staffOnline === true}
              />
              <div className="min-w-0">
                <h3 className="truncate font-heading text-sm font-bold text-slate-900">
                  {activeAgent ? activeAgent.name : 'হসন্ত সাপোর্ট'}
                </h3>
                <SupportStatusLine staffOnline={chat.staffOnline} />
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="ছোট করুন"
                aria-label="চ্যাট ছোট করুন"
                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <FiMinimize2 size={15} />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="বন্ধ করুন"
                aria-label="চ্যাট বন্ধ করুন"
                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <FiX size={16} />
              </button>
            </div>
          </div>

          {isStaff ? (
            <div className="flex flex-1 flex-col items-center justify-center bg-slate-50 px-6 py-8 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-200 text-slate-800">
                <FiMessageCircle size={22} />
              </div>
              <h4 className="font-heading text-base font-bold text-slate-900">ম্যানেজমেন্ট ইনবক্স</h4>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                ভিজিটরদের উত্তর দিতে এবং টিমের সাথে কথা বলতে ড্যাশবোর্ডের লাইভ চ্যাট খুলুন।
              </p>
              {staff.totalUnread > 0 && (
                <p className="mt-2 text-xs font-semibold text-slate-700">
                  {staff.totalUnread}টি অপঠিত মেসেজ
                </p>
              )}
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false)
                  navigate('/dashboard/live-chat')
                }}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                ইনবক্স খুলুন
                <FiExternalLink size={13} />
              </button>
            </div>
          ) : (
            <>
              <div className="relative flex min-h-0 flex-1 flex-col bg-slate-50">
                {isDraggingOver && (
                  <div className="pointer-events-none absolute inset-2 z-20 flex items-center justify-center rounded-xl border-2 border-dashed border-slate-400 bg-slate-100/90 text-slate-800">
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
                  compact
                />
              </div>

              {!chat.signedIn && chat.conversation && (
                <GuestInfoCard profile={chat.guestProfile} onSave={chat.saveGuestProfile} compact />
              )}
              {chat.error && (
                <p className="border-t border-rose-100 bg-rose-50 px-3 py-1.5 text-[11px] text-rose-700">
                  {chat.error}
                </p>
              )}
              <ChatComposer
                compact
                placeholder="মেসেজ লিখুন..."
                onSend={handleSend}
                onTyping={chat.emitTyping}
              />
            </>
          )}
        </div>
      )}

      <ChatImageLightbox image={lightboxImage} onClose={() => setLightboxImage(null)} />
    </>
  )
}
