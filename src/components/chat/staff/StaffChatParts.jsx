import { useMemo, useState } from 'react'
import {
  FiCheck,
  FiGlobe,
  FiMail,
  FiPhone,
  FiSearch,
  FiUser,
  FiUsers,
  FiX,
} from 'react-icons/fi'
import toast from 'react-hot-toast'
import { chatRole } from '../../../features/chat/chatApi'
import { roleLabelBn } from './chatLabels'
import { formatRelativeTime } from '../../../utils/liveChatStorage'
import { ChatAvatar, ChatRoleBadge } from '../ChatShared'

function UnreadBadge({ count }) {
  if (!count) return null
  return (
    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1.5 text-[10px] font-bold text-white">
      {count > 99 ? '99+' : count}
    </span>
  )
}

export function SupportListItem({ conversation, active, onClick }) {
  const contact = conversation.contact || {}
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-start gap-3 border-b border-slate-100 px-3 py-3 text-left transition ${
        active ? 'bg-slate-100' : 'hover:bg-slate-50'
      }`}
    >
      <ChatAvatar src={contact.avatarUrl} name={contact.name} size="md" online={false} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className={`truncate text-sm ${conversation.unreadCount ? 'font-bold text-slate-900' : 'font-semibold text-slate-800'}`}>
            {contact.name || 'ভিজিটর'}
          </p>
          <span className="shrink-0 text-[10px] text-slate-400">{formatRelativeTime(conversation.lastMessageAt)}</span>
        </div>
        <div className="mt-0.5 flex items-center justify-between gap-2">
          <p className={`truncate text-xs ${conversation.unreadCount ? 'text-slate-800' : 'text-slate-500'}`}>
            {conversation.lastMessagePreview || '—'}
          </p>
          <UnreadBadge count={conversation.unreadCount} />
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
          <span
            className={`rounded-full px-1.5 py-0.5 font-medium ${
              contact.kind === 'guest' ? 'bg-amber-50 text-amber-700' : 'bg-sky-50 text-sky-700'
            }`}
          >
            {contact.kind === 'guest' ? 'গেস্ট' : roleLabelBn(contact.role)}
          </span>
          {conversation.status === 'RESOLVED' && (
            <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 font-medium text-emerald-700">সমাধান হয়েছে</span>
          )}
          {conversation.assignedTo ? (
            <span className="truncate text-slate-500">→ {conversation.assignedTo.name}</span>
          ) : (
            <span className="text-rose-600">অ্যাসাইন হয়নি</span>
          )}
        </div>
      </div>
    </button>
  )
}

export function ThreadListItem({ thread, active, onClick, myId }) {
  const other = thread.type === 'DIRECT' ? thread.members.find((m) => m.id !== myId) : null
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-3 border-b border-slate-100 px-3 py-3 text-left transition ${
        active ? 'bg-slate-100' : 'hover:bg-slate-50'
      }`}
    >
      {other ? (
        <ChatAvatar src={other.avatarUrl} name={other.name} size="md" online={false} />
      ) : (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white">
          <FiUsers size={16} />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className={`truncate text-sm ${thread.unreadCount ? 'font-bold text-slate-900' : 'font-semibold text-slate-800'}`}>
            {thread.title}
          </p>
          <span className="shrink-0 text-[10px] text-slate-400">
            {thread.lastMessagePreview ? formatRelativeTime(thread.lastMessageAt) : ''}
          </span>
        </div>
        <div className="mt-0.5 flex items-center justify-between gap-2">
          <p className="truncate text-xs text-slate-500">
            {thread.lastMessagePreview || (thread.type === 'GROUP' ? `${thread.members.length} জন সদস্য` : 'এখনো কোনো মেসেজ নেই')}
          </p>
          <UnreadBadge count={thread.unreadCount} />
        </div>
      </div>
    </button>
  )
}

function InfoRow({ icon: Icon, label, value, href }) {
  if (!value) return null
  return (
    <div className="flex items-start gap-2.5 text-xs">
      <Icon className="mt-0.5 shrink-0 text-slate-400" size={13} />
      <div className="min-w-0">
        <p className="text-[10px] uppercase tracking-wide text-slate-400">{label}</p>
        {href ? (
          <a href={href} className="break-all font-medium text-slate-800 hover:underline">
            {value}
          </a>
        ) : (
          <p className="break-all font-medium text-slate-800">{value}</p>
        )}
      </div>
    </div>
  )
}

export function SupportInfoPanel({ conversation, team, onAssign, onToggleStatus, busy }) {
  const contact = conversation?.contact
  if (!conversation || !contact) return null
  return (
    <div className="space-y-5 p-4">
      <div className="flex flex-col items-center text-center">
        <ChatAvatar src={contact.avatarUrl} name={contact.name} size="lg" online={false} />
        <p className="mt-2 font-heading text-sm font-bold text-slate-900">{contact.name}</p>
        <p className="text-[11px] text-slate-500">
          {contact.kind === 'guest' ? 'অ্যাকাউন্ট ছাড়া ভিজিটর' : `রেজিস্টার্ড ${roleLabelBn(contact.role)}`}
        </p>
      </div>

      <div className="space-y-3 rounded-xl border border-slate-200 p-3">
        <InfoRow icon={FiMail} label="ইমেইল" value={contact.email} href={contact.email ? `mailto:${contact.email}` : null} />
        <InfoRow icon={FiPhone} label="ফোন" value={contact.phone} href={contact.phone ? `tel:${contact.phone}` : null} />
        <InfoRow icon={FiGlobe} label="যে পেজ থেকে" value={conversation.sourcePage} />
        <InfoRow
          icon={FiUser}
          label={contact.kind === 'guest' ? 'প্রথম ভিজিট' : 'সদস্য হয়েছেন'}
          value={contact.since ? new Date(contact.since).toLocaleDateString('en-GB') : null}
        />
        {contact.kind === 'guest' && !contact.email && !contact.phone && (
          <p className="text-[11px] text-slate-500">ভিজিটর এখনো ফোন/ইমেইল দেননি। চ্যাটে জিজ্ঞেস করতে পারেন।</p>
        )}
      </div>

      <div className="space-y-2">
        <label className="block text-[11px] font-semibold text-slate-600" htmlFor="chat-assignee">
          দায়িত্বপ্রাপ্ত
        </label>
        <select
          id="chat-assignee"
          disabled={busy}
          value={conversation.assignedTo?.id || ''}
          onChange={(e) => onAssign(e.target.value || null)}
          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 outline-none focus:border-slate-400"
        >
          <option value="">— কেউ না —</option>
          {team.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name} ({roleLabelBn(member.role)}){member.isMe ? ' — আমি' : ''}
            </option>
          ))}
        </select>
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={onToggleStatus}
        className={`flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition disabled:opacity-60 ${
          conversation.status === 'OPEN'
            ? 'bg-emerald-600 text-white hover:bg-emerald-700'
            : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
        }`}
      >
        <FiCheck size={14} />
        {conversation.status === 'OPEN' ? 'সমাধান হয়েছে হিসেবে চিহ্নিত করুন' : 'আবার খুলুন'}
      </button>
    </div>
  )
}

export function GroupMembersPanel({ thread, team }) {
  if (!thread) return null
  const online = new Set(team.filter((m) => m.online).map((m) => m.id))
  return (
    <div className="p-4">
      <p className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
        সদস্য ({thread.members.length})
      </p>
      <div className="space-y-2.5">
        {thread.members.map((member) => (
          <div key={member.id} className="flex items-center gap-2.5">
            <ChatAvatar src={member.avatarUrl} name={member.name} size="sm" online={online.has(member.id)} />
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-800">{member.name}</p>
              <ChatRoleBadge role={chatRole(member.role)} />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function ModalShell({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-900/60 p-4" role="dialog" aria-modal="true">
      <div className="flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h3 className="font-heading text-base font-bold text-slate-900">{title}</h3>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" aria-label="বন্ধ করুন">
            <FiX size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

function MemberPicker({ team, selected, onToggle, myId, single = false }) {
  const [query, setQuery] = useState('')
  const people = useMemo(() => {
    const q = query.trim().toLowerCase()
    return team.filter((m) => m.id !== myId && (!q || m.name.toLowerCase().includes(q)))
  }, [myId, query, team])

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="px-5 pt-3">
        <div className="relative">
          <FiSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={13} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="নাম দিয়ে খুঁজুন"
            className="w-full rounded-lg border border-slate-200 py-2 pl-8 pr-3 text-xs outline-none focus:border-slate-400"
          />
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
        {people.length === 0 && <p className="px-2 py-6 text-center text-xs text-slate-500">কোনো স্টাফ পাওয়া যায়নি।</p>}
        {people.map((member) => {
          const checked = selected.includes(member.id)
          return (
            <button
              key={member.id}
              type="button"
              onClick={() => onToggle(member.id)}
              className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition ${
                checked ? 'bg-slate-100' : 'hover:bg-slate-50'
              }`}
            >
              <ChatAvatar src={member.avatarUrl} name={member.name} size="sm" online={member.online} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-slate-800">{member.name}</p>
                <p className="text-[10px] text-slate-500">
                  {roleLabelBn(member.role)}
                  {member.jobTitle ? ` · ${member.jobTitle}` : ''}
                </p>
              </div>
              {!single && (
                <span
                  className={`flex h-4.5 w-4.5 items-center justify-center rounded border ${
                    checked ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300'
                  }`}
                >
                  {checked && <FiCheck size={11} />}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Create a group, or edit name/members of an existing one (admins only). */
export function GroupModal({ team, myId, group = null, onClose, onSubmit }) {
  const [title, setTitle] = useState(group?.title || '')
  const [selected, setSelected] = useState(() => (group ? group.members.map((m) => m.id).filter((id) => id !== myId) : []))
  const [saving, setSaving] = useState(false)
  const lockedMembers = Boolean(group?.isAllStaff)

  const toggle = (id) => setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))

  const submit = async () => {
    if (title.trim().length < 2) {
      toast.error('গ্রুপের নাম অন্তত ২ অক্ষরের দিন।')
      return
    }
    if (!lockedMembers && selected.length === 0) {
      toast.error('অন্তত একজন সদস্য বাছাই করুন।')
      return
    }
    setSaving(true)
    try {
      await onSubmit({ title: title.trim(), ...(lockedMembers ? {} : { memberIds: selected }) })
      onClose()
    } catch (err) {
      toast.error(err?.message || 'গ্রুপ সংরক্ষণ করা যায়নি।')
    } finally {
      setSaving(false)
    }
  }

  return (
    <ModalShell title={group ? 'গ্রুপ এডিট করুন' : 'নতুন স্টাফ গ্রুপ'} onClose={onClose}>
      <div className="px-5 pt-4">
        <label className="mb-1 block text-[11px] font-semibold text-slate-600" htmlFor="group-title">
          গ্রুপের নাম
        </label>
        <input
          id="group-title"
          value={title}
          maxLength={80}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="যেমন: অর্ডার টিম"
          className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-400"
        />
        <p className="mt-2 text-[11px] text-slate-500">
          {lockedMembers
            ? 'এই গ্রুপে সব অ্যাক্টিভ স্টাফ নিজে থেকেই যুক্ত থাকে।'
            : `সদস্য বাছাই করুন (${selected.length} জন) — শুধু অ্যাডমিন, মডারেটর ও স্টাফ যোগ করা যায়।`}
        </p>
      </div>
      {!lockedMembers && <MemberPicker team={team} selected={selected} onToggle={toggle} myId={myId} />}
      <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">
        <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100">
          বাতিল
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={submit}
          className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
        >
          {saving ? 'সংরক্ষণ হচ্ছে...' : group ? 'সংরক্ষণ' : 'গ্রুপ তৈরি করুন'}
        </button>
      </div>
    </ModalShell>
  )
}

export function DirectChatModal({ team, myId, onClose, onPick }) {
  const [busy, setBusy] = useState(false)
  const pick = async (id) => {
    if (busy) return
    setBusy(true)
    try {
      await onPick(id)
      onClose()
    } catch (err) {
      toast.error(err?.message || 'চ্যাট খোলা যায়নি।')
    } finally {
      setBusy(false)
    }
  }
  return (
    <ModalShell title="স্টাফকে সরাসরি মেসেজ" onClose={onClose}>
      <MemberPicker team={team} selected={[]} onToggle={pick} myId={myId} single />
    </ModalShell>
  )
}
