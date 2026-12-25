import { useState } from 'react'
import { FiUser, FiX } from 'react-icons/fi'
import toast from 'react-hot-toast'

const DISMISS_KEY = 'hosonta_chat_guest_info_dismissed'

function readDismissed() {
  try {
    return localStorage.getItem(DISMISS_KEY) === '1'
  } catch {
    return false
  }
}

/**
 * Optional "who are you" form for guests, so staff can call or email back.
 * Shown after the first message until the guest saves or dismisses it.
 */
export default function GuestInfoCard({ profile, onSave, compact = false }) {
  const hasContact = Boolean(profile?.name || profile?.phone || profile?.email)
  const [dismissed, setDismissed] = useState(readDismissed)
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ name: '', phone: '', email: '' })
  const [saving, setSaving] = useState(false)

  if (hasContact || dismissed) return null

  const dismiss = () => {
    setDismissed(true)
    try {
      localStorage.setItem(DISMISS_KEY, '1')
    } catch {
      // ignore
    }
  }

  const submit = async (e) => {
    e.preventDefault()
    if (!form.name.trim() && !form.phone.trim() && !form.email.trim()) {
      toast.error('নাম, ফোন বা ইমেইল — অন্তত একটি দিন।')
      return
    }
    setSaving(true)
    try {
      await onSave(form)
      toast.success('ধন্যবাদ! আপনার তথ্য সংরক্ষিত হয়েছে।')
    } catch (err) {
      toast.error(err?.message || 'তথ্য সংরক্ষণ করা যায়নি।')
    } finally {
      setSaving(false)
    }
  }

  const inputCls =
    'w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-slate-400'

  if (!open) {
    return (
      <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
        <button type="button" onClick={() => setOpen(true)} className="flex items-center gap-1.5 font-medium hover:underline">
          <FiUser size={12} />
          যোগাযোগের জন্য নাম/ফোন দিন (ঐচ্ছিক)
        </button>
        <button type="button" onClick={dismiss} aria-label="বন্ধ করুন" className="rounded p-0.5 hover:bg-amber-100">
          <FiX size={12} />
        </button>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className={`space-y-1.5 border-t border-slate-200 bg-slate-50 ${compact ? 'px-3 py-2' : 'px-4 py-3'}`}>
      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        <input
          className={inputCls}
          placeholder="আপনার নাম"
          maxLength={80}
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
        />
        <input
          className={inputCls}
          placeholder="ফোন নম্বর"
          inputMode="tel"
          maxLength={20}
          value={form.phone}
          onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
        />
      </div>
      <input
        className={inputCls}
        type="email"
        placeholder="ইমেইল (ঐচ্ছিক)"
        maxLength={160}
        value={form.email}
        onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
      />
      <div className="flex justify-end gap-2">
        <button type="button" onClick={() => setOpen(false)} className="rounded-lg px-2.5 py-1 text-[11px] text-slate-600 hover:bg-slate-200">
          পরে
        </button>
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-slate-900 px-3 py-1 text-[11px] font-semibold text-white disabled:opacity-60"
        >
          {saving ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ'}
        </button>
      </div>
    </form>
  )
}
