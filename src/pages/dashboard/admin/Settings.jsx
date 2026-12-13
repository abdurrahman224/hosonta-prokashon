import { useState } from 'react'
import toast from 'react-hot-toast'
import PageHeader from '../../../components/dashboard/PageHeader'
import { adminApi } from '../../../features/dashboard/admin/adminApi'

function Settings() {
  const [key, setKey] = useState('')
  const [value, setValue] = useState('')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)

  const loadSetting = async event => {
    event.preventDefault()
    if (!key.trim()) return
    setLoading(true)
    try {
      const response = await adminApi.getSetting(key.trim())
      const settingValue = response?.data?.value ?? response?.value ?? ''
      setValue(
        typeof settingValue === 'string'
          ? settingValue
          : JSON.stringify(settingValue, null, 2),
      )
    } catch (error) {
      toast.error(error.message || 'Failed to load setting.')
    } finally {
      setLoading(false)
    }
  }

  const saveSetting = async event => {
    event.preventDefault()
    if (!key.trim()) return
    setSaving(true)
    try {
      let parsedValue = value
      try {
        parsedValue = JSON.parse(value)
      } catch {
        // Plain-text settings remain valid API values.
      }
      await adminApi.updateSetting(key.trim(), parsedValue)
      toast.success('Setting saved.')
    } catch (error) {
      toast.error(error.message || 'Failed to save setting.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Settings" description="Read and update a setting by its key." />
      <section className="max-w-3xl rounded-xl border border-dark/10 bg-white p-5">
        <form onSubmit={loadSetting} className="flex flex-wrap items-end gap-3">
          <label className="min-w-60 flex-1 text-sm font-semibold text-dark">
            Setting key
            <input
              required
              value={key}
              onChange={event => setKey(event.target.value)}
              className="mt-1.5 w-full rounded-lg border border-dark/15 px-3 py-2 font-normal"
              placeholder="e.g. publishing_terms"
            />
          </label>
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg border border-dark/15 px-4 py-2 text-sm font-semibold disabled:opacity-50"
          >
            {loading ? 'Loading...' : 'Load setting'}
          </button>
        </form>
        <form onSubmit={saveSetting} className="mt-5 space-y-3">
          <label className="block text-sm font-semibold text-dark">
            Value
            <textarea
              value={value}
              onChange={event => setValue(event.target.value)}
              rows={12}
              className="mt-1.5 w-full rounded-lg border border-dark/15 px-3 py-2 font-mono text-xs font-normal"
            />
          </label>
          <button
            type="submit"
            disabled={saving || !key.trim()}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-dark disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save setting'}
          </button>
        </form>
      </section>
    </div>
  )
}

export default Settings
