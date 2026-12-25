import { useState } from 'react'
import {
  FiArrowLeft,
  FiEdit2,
  FiInbox,
  FiInfo,
  FiMail,
  FiMessageSquare,
  FiPlus,
  FiSearch,
  FiTrash2,
  FiUsers,
  FiWifiOff,
  FiX,
  FiZap,
} from 'react-icons/fi'
import toast from 'react-hot-toast'
import { useStaffInbox } from '../../../features/chat/useStaffInbox'
import {
  ChatAvatar,
  ChatComposer,
  ChatImageLightbox,
  ChatMessageList,
} from '../../../components/chat/ChatShared'
import {
  DirectChatModal,
  GroupMembersPanel,
  GroupModal,
  SupportInfoPanel,
  SupportListItem,
  ThreadListItem,
} from '../../../components/chat/staff/StaffChatParts'
import { roleLabelBn } from '../../../components/chat/staff/chatLabels'
import {
  ContactMessageDetail,
  ContactMessageList,
} from '../../../components/chat/staff/ContactMessagesPanel'
import { useContactMessages } from '../../../features/chat/useContactMessages'
import { CANNED_REPLIES } from '../../../components/chat/chatCopy'
import ConfirmModal from '../../../components/dashboard/ConfirmModal'

const STATUS_TABS = [
  { id: 'OPEN', label: 'চলমান' },
  { id: 'RESOLVED', label: 'সমাধান' },
  { id: 'ALL', label: 'সব' },
]
const FILTERS = [
  { id: 'all', label: 'সব' },
  { id: 'unread', label: 'অপঠিত' },
  { id: 'mine', label: 'আমার' },
  { id: 'unassigned', label: 'অ্যাসাইন হয়নি' },
]

function TabButton({ active, onClick, icon: Icon, label, count }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-1 items-center justify-center gap-1.5 border-b-2 px-2 py-2.5 text-xs font-semibold transition ${
        active ? 'border-slate-900 text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-800'
      }`}
    >
      <Icon size={14} />
      {label}
      {count > 0 && (
        <span className="rounded-full bg-rose-600 px-1.5 text-[10px] font-bold leading-4 text-white">{count > 99 ? '99+' : count}</span>
      )}
    </button>
  )
}

export default function LiveChat() {
  const chat = useStaffInbox()
  const contact = useContactMessages()
  const [tab, setTab] = useState('support')
  const [contactId, setContactId] = useState(null)
  const [showInfo, setShowInfo] = useState(true)
  const [mobileInfoOpen, setMobileInfoOpen] = useState(false)
  const [lightboxImage, setLightboxImage] = useState(null)
  const [groupModal, setGroupModal] = useState(null) // { group|null }
  const [showDirect, setShowDirect] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [showCanned, setShowCanned] = useState(false)
  const [busy, setBusy] = useState(false)

  const { active, activeSupport, activeThread } = chat
  const contactOpenCount = contact.items.filter((m) => m.status === 'OPEN').length
  const threadOpen = tab === 'contact' ? Boolean(contactId) : Boolean(active)

  const openSupport = (id) => chat.open('support', id)
  const openThread = (id) => chat.open('thread', id)

  const handleSend = async ({ text, images }) => {
    const sent = await chat.send({ text, images })
    if (!sent) toast.error('মেসেজ পাঠানো যায়নি। আবার চেষ্টা করুন।')
  }

  const runSupportUpdate = async (patch, success) => {
    if (!activeSupport) return
    setBusy(true)
    try {
      await chat.updateSupport(activeSupport.id, patch)
      if (success) toast.success(success)
    } catch (err) {
      toast.error(err?.message || 'আপডেট করা যায়নি।')
    } finally {
      setBusy(false)
    }
  }

  const header = (() => {
    if (activeSupport) {
      const c = activeSupport.contact || {}
      return {
        avatar: <ChatAvatar src={c.avatarUrl} name={c.name} size="sm" online={false} />,
        title: c.name || 'ভিজিটর',
        subtitle: `${c.kind === 'guest' ? 'গেস্ট ভিজিটর' : roleLabelBn(c.role)}${c.phone ? ` · ${c.phone}` : ''}${
          activeSupport.status === 'RESOLVED' ? ' · সমাধান হয়েছে' : ''
        }`,
      }
    }
    if (activeThread) {
      const other = activeThread.type === 'DIRECT' ? activeThread.members.find((m) => m.id !== chat.myId) : null
      const online = other ? chat.team.find((m) => m.id === other.id)?.online : false
      return {
        avatar: other ? (
          <ChatAvatar src={other.avatarUrl} name={other.name} size="sm" online={Boolean(online)} />
        ) : (
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-white">
            <FiUsers size={15} />
          </span>
        ),
        title: activeThread.title,
        subtitle: other
          ? `${roleLabelBn(other.role)}${online ? ' · অনলাইন' : ''}`
          : `${activeThread.members.length} জন সদস্য${activeThread.isAllStaff ? ' · সব স্টাফ' : ''}`,
      }
    }
    return null
  })()

  const canEditActiveGroup = chat.canManageGroups && activeThread?.type === 'GROUP'
  const canShowInfo = Boolean(activeSupport || activeThread?.type === 'GROUP')
  const infoPanel = activeSupport ? (
    <SupportInfoPanel
      conversation={activeSupport}
      team={chat.team}
      busy={busy}
      onAssign={(id) => runSupportUpdate({ assignedToId: id }, 'দায়িত্ব পরিবর্তন হয়েছে।')}
      onToggleStatus={() =>
        runSupportUpdate(
          { status: activeSupport.status === 'OPEN' ? 'RESOLVED' : 'OPEN' },
          activeSupport.status === 'OPEN' ? 'চ্যাটটি সমাধান হিসেবে চিহ্নিত হয়েছে।' : 'চ্যাটটি আবার খোলা হয়েছে।',
        )
      }
    />
  ) : (
    <GroupMembersPanel thread={activeThread} team={chat.team} />
  )

  return (
    <div className="relative flex h-[calc(100dvh-7rem)] min-h-0 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs sm:rounded-2xl lg:h-[calc(100vh-7.25rem)] lg:min-h-[540px]">
      {/* ------------------------------------------------ left: lists */}
      <aside
        className={`${threadOpen ? 'hidden lg:flex' : 'flex'} w-full shrink-0 flex-col border-r border-slate-200 lg:w-[340px]`}
      >
        <div className="flex shrink-0 border-b border-slate-200">
          <TabButton active={tab === 'support'} onClick={() => setTab('support')} icon={FiInbox} label="সাপোর্ট" count={chat.supportUnread} />
          <TabButton active={tab === 'team'} onClick={() => setTab('team')} icon={FiUsers} label="টিম" count={chat.teamUnread} />
          <TabButton active={tab === 'contact'} onClick={() => setTab('contact')} icon={FiMail} label="কন্টাক্ট" count={contactOpenCount} />
        </div>

        {!chat.connected && (
          <p className="flex items-center gap-1.5 border-b border-amber-100 bg-amber-50 px-3 py-1.5 text-[11px] text-amber-800">
            <FiWifiOff size={12} /> রিয়েলটাইম সংযোগ নেই — প্রতি ১৫ সেকেন্ডে আপডেট হচ্ছে
          </p>
        )}

        {tab === 'support' && (
          <>
            <div className="shrink-0 space-y-2 border-b border-slate-100 p-3">
              <div className="relative">
                <FiSearch className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={13} />
                <input
                  value={chat.filters.search}
                  onChange={(e) => chat.setFilters((f) => ({ ...f, search: e.target.value }))}
                  placeholder="নাম, ফোন, ইমেইল বা মেসেজ খুঁজুন"
                  className="w-full rounded-lg border border-slate-200 py-2 pl-8 pr-3 text-xs outline-none focus:border-slate-400"
                />
              </div>
              <div className="flex gap-1 rounded-lg bg-slate-100 p-0.5">
                {STATUS_TABS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => chat.setFilters((f) => ({ ...f, status: s.id }))}
                    className={`flex-1 rounded-md py-1 text-[11px] font-semibold transition ${
                      chat.filters.status === s.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-1">
                {FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => chat.setFilters((prev) => ({ ...prev, filter: f.id }))}
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition ${
                      chat.filters.filter === f.id
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {chat.support.length === 0 && !chat.supportLoading && (
                <div className="px-6 py-12 text-center">
                  <FiInbox className="mx-auto text-slate-300" size={28} />
                  <p className="mt-2 text-xs text-slate-500">এই ফিল্টারে কোনো চ্যাট নেই।</p>
                </div>
              )}
              {chat.support.map((c) => (
                <SupportListItem key={c.id} conversation={c} active={active?.id === c.id} onClick={() => openSupport(c.id)} />
              ))}
              {chat.supportMeta?.hasNextPage && (
                <button type="button" onClick={chat.loadMoreSupport} className="w-full py-3 text-xs font-medium text-slate-600 hover:bg-slate-50">
                  আরও দেখুন
                </button>
              )}
            </div>
          </>
        )}

        {tab === 'team' && (
          <>
            <div className="flex shrink-0 gap-2 border-b border-slate-100 p-3">
              {chat.canManageGroups && (
                <button
                  type="button"
                  onClick={() => setGroupModal({ group: null })}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <FiPlus size={13} /> নতুন গ্রুপ
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowDirect(true)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <FiMessageSquare size={13} /> সরাসরি মেসেজ
              </button>
            </div>
            <p className="border-b border-slate-100 px-3 py-1.5 text-[10px] text-slate-500">
              টিম চ্যাট শুধু অ্যাডমিন, মডারেটর ও স্টাফদের জন্য — গ্রাহকরা দেখতে পান না।
            </p>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {chat.threads.map((t) => (
                <ThreadListItem key={t.id} thread={t} myId={chat.myId} active={active?.id === t.id} onClick={() => openThread(t.id)} />
              ))}
            </div>
          </>
        )}

        {tab === 'contact' && (
          <div className="min-h-0 flex-1 overflow-y-auto">
            <ContactMessageList contact={contact} activeId={contactId} onOpen={setContactId} />
          </div>
        )}
      </aside>

      {/* ------------------------------------------------ middle: thread */}
      <section className={`${threadOpen ? 'flex' : 'hidden lg:flex'} min-w-0 flex-1 flex-col`}>
        {tab === 'contact' ? (
          contactId ? (
            <ContactMessageDetail key={contactId} id={contactId} onBack={() => setContactId(null)} onChanged={contact.replace} />
          ) : (
            <EmptyPane text="বাম পাশ থেকে একটি কন্টাক্ট মেসেজ বেছে নিন।" />
          )
        ) : !active || !header ? (
          <EmptyPane text="বাম পাশ থেকে একটি চ্যাট বেছে নিন।" />
        ) : (
          <>
            <div className="flex shrink-0 items-center gap-3 border-b border-slate-200 px-4 py-3">
              <button
                type="button"
                onClick={() => {
                  chat.close()
                  setMobileInfoOpen(false)
                }}
                className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
                aria-label="ফিরে যান"
              >
                <FiArrowLeft size={18} />
              </button>
              {header.avatar}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-slate-900">{header.title}</p>
                <p className="truncate text-[11px] text-slate-500">{header.subtitle}</p>
              </div>
              {activeSupport && activeSupport.status === 'OPEN' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => runSupportUpdate({ status: 'RESOLVED' }, 'চ্যাটটি সমাধান হিসেবে চিহ্নিত হয়েছে।')}
                  className="hidden rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700 sm:inline-flex"
                >
                  সমাধান হয়েছে
                </button>
              )}
              {canEditActiveGroup && (
                <>
                  <button type="button" onClick={() => setGroupModal({ group: activeThread })} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100" title="গ্রুপ এডিট">
                    <FiEdit2 size={15} />
                  </button>
                  {!activeThread.isAllStaff && (
                    <button type="button" onClick={() => setConfirmDelete(activeThread)} className="rounded-lg p-2 text-rose-600 hover:bg-rose-50" title="গ্রুপ মুছুন">
                      <FiTrash2 size={15} />
                    </button>
                  )}
                </>
              )}
              {canShowInfo && (
                <button
                  type="button"
                  onClick={() => setMobileInfoOpen(true)}
                  className="inline-flex rounded-lg p-2 text-slate-500 hover:bg-slate-100 xl:hidden"
                  title="তথ্য"
                  aria-label="চ্যাটের তথ্য দেখুন"
                >
                  <FiInfo size={15} />
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowInfo((v) => !v)}
                className={`hidden rounded-lg p-2 xl:inline-flex ${showInfo ? 'bg-slate-100 text-slate-900' : 'text-slate-500 hover:bg-slate-100'}`}
                title="তথ্য"
              >
                <FiInfo size={15} />
              </button>
            </div>

            <div className="relative flex min-h-0 flex-1 flex-col bg-slate-50">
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
                messages={chat.activeMessages}
                currentActorId={chat.myId}
                readBy={chat.readBy}
                showSenderMeta
                isPublicForStaff={Boolean(activeSupport)}
                onImageClick={setLightboxImage}
                typingNames={chat.typingNames}
                emptyTitle={activeThread ? 'কথোপকথন শুরু করুন' : 'কোনো মেসেজ নেই'}
                emptySubtitle={activeThread ? 'টিমের সাথে প্রথম মেসেজটি পাঠান।' : ''}
              />
            </div>

            {activeSupport && showCanned && (
              <div className="max-h-40 shrink-0 space-y-1 overflow-y-auto border-t border-slate-200 bg-white p-2">
                {CANNED_REPLIES.map((reply) => (
                  <button
                    key={reply}
                    type="button"
                    onClick={() => {
                      setShowCanned(false)
                      handleSend({ text: reply, images: [] })
                    }}
                    className="block w-full rounded-lg px-2.5 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-100"
                  >
                    {reply}
                  </button>
                ))}
              </div>
            )}
            {activeSupport && (
              <div className="flex shrink-0 items-center gap-2 border-t border-slate-100 bg-white px-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCanned((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
                >
                  <FiZap size={11} /> দ্রুত উত্তর
                </button>
                {activeSupport.status === 'RESOLVED' && (
                  <span className="text-[11px] text-slate-500">উত্তর দিলে চ্যাটটি আবার খুলে যাবে।</span>
                )}
              </div>
            )}
            <ChatComposer
              key={active.id}
              placeholder={activeSupport ? 'গ্রাহককে উত্তর লিখুন...' : 'টিমকে মেসেজ লিখুন...'}
              onSend={handleSend}
              onTyping={chat.emitTyping}
            />
          </>
        )}
      </section>

      {/* ------------------------------------------------ right: info */}
      {tab !== 'contact' && active && showInfo && (activeSupport || activeThread?.type === 'GROUP') && (
        <aside className="hidden w-[280px] shrink-0 overflow-y-auto border-l border-slate-200 xl:block">
          {infoPanel}
        </aside>
      )}

      {mobileInfoOpen && tab !== 'contact' && active && canShowInfo && (
        <div className="absolute inset-0 z-30 xl:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-slate-900/35"
            onClick={() => setMobileInfoOpen(false)}
            aria-label="তথ্য প্যানেল বন্ধ করুন"
          />
          <aside className="absolute inset-y-0 right-0 flex w-[min(88vw,320px)] flex-col overflow-y-auto border-l border-slate-200 bg-white shadow-xl">
            <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3">
              <h2 className="font-heading text-sm font-bold text-slate-900">চ্যাটের তথ্য</h2>
              <button
                type="button"
                onClick={() => setMobileInfoOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="তথ্য প্যানেল বন্ধ করুন"
              >
                <FiX size={16} />
              </button>
            </div>
            {infoPanel}
          </aside>
        </div>
      )}

      {groupModal && (
        <GroupModal
          team={chat.team}
          myId={chat.myId}
          group={groupModal.group}
          onClose={() => setGroupModal(null)}
          onSubmit={async (input) => {
            if (groupModal.group) {
              await chat.updateGroup(groupModal.group.id, input)
              toast.success('গ্রুপ আপডেট হয়েছে।')
            } else {
              const group = await chat.createGroup(input)
              toast.success('গ্রুপ তৈরি হয়েছে।')
              setTab('team')
              chat.open('thread', group.id)
            }
          }}
        />
      )}
      {showDirect && (
        <DirectChatModal
          team={chat.team}
          myId={chat.myId}
          onClose={() => setShowDirect(false)}
          onPick={async (userId) => {
            setTab('team')
            await chat.startDirect(userId)
          }}
        />
      )}
      <ConfirmModal
        isOpen={Boolean(confirmDelete)}
        title="গ্রুপ মুছবেন?"
        message={`"${confirmDelete?.title || ''}" গ্রুপটি সবার তালিকা থেকে সরে যাবে।`}
        confirmLabel="মুছে ফেলুন"
        onCancel={() => setConfirmDelete(null)}
        onConfirm={async () => {
          const group = confirmDelete
          setConfirmDelete(null)
          try {
            await chat.deleteGroup(group.id)
            toast.success('গ্রুপ মুছে ফেলা হয়েছে।')
          } catch (err) {
            toast.error(err?.message || 'গ্রুপ মোছা যায়নি।')
          }
        }}
      />
      <ChatImageLightbox image={lightboxImage} onClose={() => setLightboxImage(null)} />
    </div>
  )
}

function EmptyPane({ text }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-slate-50 px-6 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-200 text-slate-600">
        <FiMessageSquare size={24} />
      </span>
      <p className="mt-3 text-sm font-semibold text-slate-800">লাইভ চ্যাট</p>
      <p className="mt-1 max-w-xs text-xs text-slate-500">{text}</p>
    </div>
  )
}
