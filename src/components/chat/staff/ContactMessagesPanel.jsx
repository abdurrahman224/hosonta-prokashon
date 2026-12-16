import { useEffect, useState } from 'react'
import { FiArrowLeft, FiMail, FiRefreshCw, FiSend } from 'react-icons/fi'
import toast from 'react-hot-toast'
import { messagesApi } from '../../../features/dashboard/messages/messagesApi'
import { formatRelativeTime } from '../../../utils/liveChatStorage'
import { ChatAvatar } from '../ChatShared'

const STATUS_LABELS = {
  OPEN: { label: 'নতুন', cls: 'bg-amber-50 text-amber-700' },
  REPLIED: { label: 'উত্তর দেওয়া হয়েছে', cls: 'bg-emerald-50 text-emerald-700' },
  CLOSED: { label: 'বন্ধ', cls: 'bg-slate-100 text-slate-600' },
  SPAM: { label: 'স্প্যাম', cls: 'bg-rose-50 text-rose-700' },
}

function StatusPill({ status }) {
  const s = STATUS_LABELS[status] || STATUS_LABELS.OPEN
  return <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${s.cls}`}>{s.label}</span>
}

export function ContactMessageList({ contact, activeId, onOpen }) {
  return (
    <>
      <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2">
        <p className="text-[11px] text-slate-500">ওয়েবসাইটের যোগাযোগ ফর্ম থেকে আসা মেসেজ (ইমেইলে উত্তর যায়)</p>
        <button
          type="button"
          onClick={() => contact.load(1)}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          aria-label="রিফ্রেশ"
          title="রিফ্রেশ"
        >
          <FiRefreshCw size={13} className={contact.loading ? 'animate-spin' : ''} />
        </button>
      </div>
      {contact.items.length === 0 && !contact.loading && (
        <p className="px-4 py-10 text-center text-xs text-slate-500">কোনো কন্টাক্ট মেসেজ নেই।</p>
      )}
      {contact.items.map((m) => (
        <button
          key={m.id}
          type="button"
          onClick={() => onOpen(m.id)}
          className={`flex w-full items-start gap-3 border-b border-slate-100 px-3 py-3 text-left transition ${
            activeId === m.id ? 'bg-slate-100' : 'hover:bg-slate-50'
          }`}
        >
          <ChatAvatar name={m.name} size="md" online={false} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className={`truncate text-sm ${m.status === 'OPEN' ? 'font-bold text-slate-900' : 'font-semibold text-slate-800'}`}>
                {m.name}
              </p>
              <span className="shrink-0 text-[10px] text-slate-400">{formatRelativeTime(m.createdAt)}</span>
            </div>
            <p className="truncate text-xs font-medium text-slate-700">{m.subject}</p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <p className="truncate text-[11px] text-slate-500">{m.message}</p>
              <StatusPill status={m.status} />
            </div>
          </div>
        </button>
      ))}
      {contact.meta?.hasNextPage && (
        <button
          type="button"
          onClick={() => contact.load((contact.meta.page || 1) + 1)}
          className="w-full py-3 text-xs font-medium text-slate-600 hover:bg-slate-50"
        >
          আরও দেখুন
        </button>
      )}
    </>
  )
}

export function ContactMessageDetail({ id, onBack, onChanged }) {
  const [message, setMessage] = useState(null)
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    messagesApi
      .getMessageById(id)
      .then((res) => {
        if (!cancelled) setMessage(res?.data || null)
      })
      .catch((err) => toast.error(err?.message || 'মেসেজ লোড করা যায়নি।'))
    return () => {
      cancelled = true
    }
  }, [id])

  const sendReply = async () => {
    if (reply.trim().length < 2) {
      toast.error('উত্তর লিখুন।')
      return
    }
    setBusy(true)
    try {
      const res = await messagesApi.replyToMessage(id, reply)
      const updated = res?.data || { ...message, reply, status: 'REPLIED' }
      setMessage((prev) => ({ ...prev, ...updated }))
      onChanged({ ...updated, id })
      setReply('')
      toast.success('ইমেইলে উত্তর পাঠানো হয়েছে।')
    } catch (err) {
      toast.error(err?.message || 'উত্তর পাঠানো যায়নি।')
    } finally {
      setBusy(false)
    }
  }

  const setStatus = async (status) => {
    setBusy(true)
    try {
      const res = await messagesApi.updateMessageStatus(id, status)
      const updated = res?.data || { status }
      setMessage((prev) => ({ ...prev, ...updated }))
      onChanged({ ...updated, id })
    } catch (err) {
      toast.error(err?.message || 'স্ট্যাটাস পরিবর্তন করা যায়নি।')
    } finally {
      setBusy(false)
    }
  }

  if (!message) {
    return <div className="flex flex-1 items-center justify-center text-xs text-slate-500">লোড হচ্ছে...</div>
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3">
        <button type="button" onClick={onBack} className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="ফিরে যান">
          <FiArrowLeft size={18} />
        </button>
        <ChatAvatar name={message.name} size="sm" online={false} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-slate-900">{message.name}</p>
          <a href={`mailto:${message.email}`} className="flex items-center gap-1 truncate text-[11px] text-slate-500 hover:underline">
            <FiMail size={11} /> {message.email}
          </a>
        </div>
        <StatusPill status={message.status} />
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-slate-50 p-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-bold text-slate-900">{message.subject}</p>
          <p className="mt-0.5 text-[10px] text-slate-400">{new Date(message.createdAt).toLocaleString('en-GB')}</p>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-800">{message.message}</p>
        </div>
        {message.reply && (
          <div className="ml-auto max-w-[90%] rounded-xl bg-slate-900 p-4 text-white">
            <p className="text-[10px] uppercase tracking-wide text-white/60">
              আমাদের উত্তর{message.repliedAt ? ` · ${new Date(message.repliedAt).toLocaleString('en-GB')}` : ''}
            </p>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{message.reply}</p>
          </div>
        )}
      </div>

      <div className="space-y-2 border-t border-slate-200 bg-white p-3">
        <textarea
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          rows={3}
          maxLength={5000}
          placeholder="ইমেইলে উত্তর লিখুন..."
          className="w-full resize-none rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-slate-400"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1.5">
            {message.status !== 'CLOSED' && (
              <button type="button" disabled={busy} onClick={() => setStatus('CLOSED')} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50">
                বন্ধ করুন
              </button>
            )}
            {message.status !== 'SPAM' && (
              <button type="button" disabled={busy} onClick={() => setStatus('SPAM')} className="rounded-lg border border-rose-200 px-2.5 py-1.5 text-[11px] font-medium text-rose-600 hover:bg-rose-50">
                স্প্যাম
              </button>
            )}
            {(message.status === 'CLOSED' || message.status === 'SPAM') && (
              <button type="button" disabled={busy} onClick={() => setStatus('OPEN')} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50">
                আবার খুলুন
              </button>
            )}
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={sendReply}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            <FiSend size={13} /> ইমেইলে উত্তর দিন
          </button>
        </div>
      </div>
    </div>
  )
}
