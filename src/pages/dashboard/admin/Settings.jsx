import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import {
  FiBookOpen,
  FiCode,
  FiGlobe,
  FiLayers,
  FiRefreshCw,
  FiSave,
  FiTruck,
} from 'react-icons/fi'
import PageHeader from '../../../components/dashboard/PageHeader'
import { adminApi } from '../../../features/dashboard/admin/adminApi'
import { storefrontApi } from '../../../features/storefront/storefrontApi'
import {
  mergeSiteInfo,
  refreshPublicSettings,
} from '../../../hooks/usePublicSettings'

const TABS = [
  { id: 'site', label: 'Site & Contact', icon: FiGlobe },
  { id: 'homepage', label: 'Homepage Sections', icon: FiLayers },
  { id: 'commerce', label: 'Delivery & Payout', icon: FiTruck },
  { id: 'terms', label: 'Publishing Terms', icon: FiBookOpen },
  { id: 'advanced', label: 'Advanced', icon: FiCode },
]

const SITE_FIELDS = [
  { key: 'siteName', label: 'প্রতিষ্ঠানের নাম', placeholder: 'হসন্ত প্রকাশন' },
  { key: 'phone', label: 'ফোন নম্বর', placeholder: '01XXX-XXXXXX' },
  { key: 'whatsapp', label: 'WhatsApp নম্বর', placeholder: '01XXX-XXXXXX' },
  { key: 'email', label: 'ইমেইল', placeholder: 'info@example.com', type: 'email' },
  { key: 'address', label: 'ঠিকানা', placeholder: 'বাসা, রোড, এলাকা, শহর', wide: true },
  {
    key: 'about',
    label: 'ফুটারের পরিচিতি লেখা',
    placeholder: 'প্রকাশনী সম্পর্কে ছোট একটি লাইন',
    wide: true,
    multiline: true,
  },
]

const SOCIAL_FIELDS = [
  { key: 'facebook', label: 'Facebook পেজ' },
  { key: 'instagram', label: 'Instagram' },
  { key: 'youtube', label: 'YouTube' },
  { key: 'website', label: 'অন্য ওয়েবসাইট' },
  { key: 'websiteLabel', label: 'অন্য ওয়েবসাইটের নাম', notUrl: true },
]

// Same keys and order as the author's Publishing Terms page.
const TERM_SECTIONS = [
  { key: 'originality_copyright', title: 'Originality & Copyright Ownership' },
  { key: 'content_guidelines', title: 'Content & Community Guidelines' },
  { key: 'formatting_cover_specs', title: 'Formatting & Cover Specifications' },
  { key: 'editorial_verification', title: 'Editorial Verification Process' },
  { key: 'pricing_royalty_payment', title: 'Pricing, Royalty & Payment Terms' },
]

const inputCls =
  'mt-1.5 w-full rounded-lg border border-dark/15 bg-white px-3 py-2 text-sm font-normal text-dark outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20'
const labelCls = 'block text-sm font-semibold text-dark'
const AMOUNT = /^\d+(?:\.\d{1,2})?$/

function isUrl(value) {
  return /^https?:\/\/\S+$/i.test(value)
}

function Card({ title, description, children, footer }) {
  return (
    <section className="rounded-xl border border-dark/10 bg-white">
      <div className="border-b border-dark/10 px-5 py-4">
        <h2 className="font-heading text-base font-bold text-dark">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-dark-muted">{description}</p>}
      </div>
      <div className="p-5">{children}</div>
      {footer && (
        <div className="flex justify-end border-t border-dark/10 px-5 py-3">{footer}</div>
      )}
    </section>
  )
}

function SaveButton({ saving, onClick, label = 'Save changes' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={saving}
      className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-dark transition hover:bg-primary-hover disabled:opacity-50"
    >
      <FiSave />
      {saving ? 'Saving...' : label}
    </button>
  )
}

function Settings() {
  const [tab, setTab] = useState('site')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [saving, setSaving] = useState('')

  const [site, setSite] = useState(() => mergeSiteInfo({}))
  const [charges, setCharges] = useState({ insideDhaka: '', outsideDhaka: '' })
  const [minWithdraw, setMinWithdraw] = useState('')
  const [terms, setTerms] = useState({})
  const [homeSections, setHomeSections] = useState([])
  const [categories, setCategories] = useState([])
  const [categoryLoadError, setCategoryLoadError] = useState('')

  useEffect(() => {
    let active = true
    storefrontApi
      .getCategories()
      .then(response => {
        if (!active) return
        setCategories(
          Array.isArray(response?.flat)
            ? response.flat
            : Array.isArray(response?.data)
              ? response.data
              : [],
        )
        setCategoryLoadError('')
      })
      .catch(error => {
        if (active) {
          setCategoryLoadError(error.message || 'ক্যাটাগরি লোড করা যায়নি।')
        }
      })
    storefrontApi
      .getPublicSettings()
      .then(response => {
        if (!active) return
        const data = response?.data || {}
        setSite(mergeSiteInfo(data.site_info))
        setCharges({
          insideDhaka: String(data.delivery_charges?.insideDhaka ?? ''),
          outsideDhaka: String(data.delivery_charges?.outsideDhaka ?? ''),
        })
        setMinWithdraw(String(data.min_withdraw ?? ''))
        setTerms(data.publishing_terms?.sections || {})
        setHomeSections(
          Array.isArray(data.home_sections?.sections)
            ? data.home_sections.sections
            : [],
        )
        setLoadError('')
      })
      .catch(error => {
        if (active) setLoadError(error.message || 'Failed to load settings.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [reloadKey])

  const save = async (section, key, value, message) => {
    setSaving(section)
    try {
      await adminApi.updateSetting(key, value)
      refreshPublicSettings()
      toast.success(message)
      return true
    } catch (error) {
      toast.error(error.message || 'Failed to save setting.')
      return false
    } finally {
      setSaving('')
    }
  }

  const saveSite = () => {
    if (!site.siteName.trim()) {
      toast.error('প্রতিষ্ঠানের নাম দিন।')
      return
    }
    if (site.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(site.email.trim())) {
      toast.error('ইমেইল ঠিকানাটি সঠিক নয়।')
      return
    }
    const badLink = SOCIAL_FIELDS.find(
      field => !field.notUrl && site[field.key].trim() && !isUrl(site[field.key].trim()),
    )
    if (badLink) {
      toast.error(`${badLink.label}: লিংক https:// দিয়ে শুরু হতে হবে।`)
      return
    }
    const value = Object.fromEntries(
      [...SITE_FIELDS, ...SOCIAL_FIELDS].map(field => [field.key, site[field.key].trim()]),
    )
    save('site', 'site_info', value, 'সাইট ও যোগাযোগের তথ্য সেভ হয়েছে।')
  }

  const saveCharges = () => {
    const inside = charges.insideDhaka.trim()
    const outside = charges.outsideDhaka.trim()
    if (!AMOUNT.test(inside) || !AMOUNT.test(outside)) {
      toast.error('ডেলিভারি চার্জ সঠিক টাকার অঙ্কে দিন (যেমন 60 বা 120.50)।')
      return
    }
    save(
      'charges',
      'delivery_charges',
      { insideDhaka: Number(inside), outsideDhaka: Number(outside) },
      'ডেলিভারি চার্জ সেভ হয়েছে।',
    )
  }

  const saveMinWithdraw = () => {
    const amount = minWithdraw.trim()
    if (!AMOUNT.test(amount)) {
      toast.error('সর্বনিম্ন উত্তোলনের পরিমাণ সঠিক টাকার অঙ্কে দিন।')
      return
    }
    save('withdraw', 'min_withdraw', Number(amount), 'সর্বনিম্ন উত্তোলন সেভ হয়েছে।')
  }

  const saveTerms = () => {
    const sections = Object.fromEntries(
      TERM_SECTIONS.map(section => [section.key, String(terms[section.key] || '').trim()]),
    )
    save('terms', 'publishing_terms', { sections }, 'প্রকাশনা শর্তাবলী সেভ হয়েছে।')
  }

  const saveHomeSections = () => {
    const invalid = homeSections.find(
      section =>
        !String(section.title || '').trim() ||
        (section.source === 'category' && !section.categoryId),
    )
    if (invalid) {
      toast.error('প্রতিটি section-এর নাম ও category পূরণ করুন।')
      return
    }
    save(
      'homepage',
      'home_sections',
      { sections: homeSections },
      'Homepage sections সেভ হয়েছে।',
    )
  }

  const addHomeSection = () => {
    setHomeSections(current => [
      ...current,
      {
        title: '',
        source: 'category',
        categoryId: categories[0]?.id || '',
        enabled: true,
        limit: 20,
      },
    ])
  }

  const updateHomeSection = (index, patch) => {
    setHomeSections(current =>
      current.map((section, sectionIndex) =>
        sectionIndex === index ? { ...section, ...patch } : section,
      ),
    )
  }

  const setSiteField = (key, value) => setSite(current => ({ ...current, [key]: value }))

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings"
        description="সাইটের তথ্য, ডেলিভারি চার্জ, লেখকের পেমেন্ট ও প্রকাশনা শর্তাবলী এখান থেকে পরিবর্তন করুন।"
      />

      <div className="flex flex-wrap gap-2">
        {TABS.map(item => {
          const Icon = item.icon
          const active = tab === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                active
                  ? 'bg-dark text-white'
                  : 'border border-dark/10 bg-white text-dark hover:bg-cream'
              }`}
            >
              <Icon /> {item.label}
            </button>
          )
        })}
      </div>

      {loadError && tab !== 'advanced' && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => {
              setLoading(true)
              setReloadKey(key => key + 1)
            }}
            className="inline-flex items-center gap-1.5 font-semibold"
          >
            <FiRefreshCw /> আবার চেষ্টা করুন
          </button>
        </div>
      )}

      {loading && tab !== 'advanced' ? (
        <p className="py-10 text-center text-sm text-dark-muted">Loading settings...</p>
      ) : (
        <>
          {tab === 'site' && (
            <div className="grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
              <Card
                title="সাইট ও যোগাযোগের তথ্য"
                description="ফুটার ও যোগাযোগ পেজে এই তথ্য দেখানো হয়।"
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  {SITE_FIELDS.map(field => (
                    <label
                      key={field.key}
                      className={`${labelCls} ${field.wide ? 'sm:col-span-2' : ''}`}
                    >
                      {field.label}
                      {field.multiline ? (
                        <textarea
                          rows={3}
                          value={site[field.key]}
                          maxLength={1000}
                          onChange={event => setSiteField(field.key, event.target.value)}
                          placeholder={field.placeholder}
                          className={inputCls}
                        />
                      ) : (
                        <input
                          type={field.type || 'text'}
                          value={site[field.key]}
                          maxLength={1000}
                          onChange={event => setSiteField(field.key, event.target.value)}
                          placeholder={field.placeholder}
                          className={inputCls}
                        />
                      )}
                    </label>
                  ))}
                </div>
              </Card>
              <Card
                title="সোশ্যাল লিংক"
                description="ফাঁকা রাখলে সেই আইকন সাইটে দেখাবে না।"
                footer={
                  <SaveButton
                    saving={saving === 'site'}
                    onClick={saveSite}
                    label="Save site & contact"
                  />
                }
              >
                <div className="space-y-4">
                  {SOCIAL_FIELDS.map(field => (
                    <label key={field.key} className={labelCls}>
                      {field.label}
                      <input
                        type={field.notUrl ? 'text' : 'url'}
                        value={site[field.key]}
                        maxLength={1000}
                        onChange={event => setSiteField(field.key, event.target.value)}
                        placeholder={field.notUrl ? 'যেমন: হিকমা বিডি' : 'https://...'}
                        className={inputCls}
                      />
                    </label>
                  ))}
                </div>
              </Card>
            </div>
          )}

          {tab === 'homepage' && (
            <Card
              title="Homepage book sections"
              description="নতুন নামে section যোগ করুন এবং source হিসেবে category, new arrival, best seller বা pre-order বেছে নিন।"
              footer={
                <div className="flex gap-2">
                  <SaveButton
                    saving={saving === 'homepage'}
                    onClick={saveHomeSections}
                    label="Save homepage"
                  />
                </div>
              }
            >
              <div className="space-y-3">
                {categoryLoadError && (
                  <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                    {categoryLoadError}
                  </p>
                )}
                {homeSections.map((section, index) => (
                  <div
                    key={`${section.categoryId || section.source}-${index}`}
                    className="grid gap-3 rounded-lg border border-dark/10 p-3 md:grid-cols-[minmax(150px,1fr)_180px_220px_90px_90px]"
                  >
                    <label className={labelCls}>
                      Section title
                      <input
                        value={section.title}
                        onChange={event =>
                          updateHomeSection(index, { title: event.target.value })
                        }
                        placeholder="যেমন: ইসলামি বই"
                        className={inputCls}
                      />
                    </label>
                    <label className={labelCls}>
                      Book source
                      <select
                        value={section.source}
                        onChange={event =>
                          updateHomeSection(index, {
                            source: event.target.value,
                            categoryId:
                              event.target.value === 'category'
                                ? section.categoryId || categories[0]?.id || ''
                                : '',
                          })
                        }
                        className={inputCls}
                      >
                        <option value="category">Category</option>
                        <option value="newest">New arrivals</option>
                        <option value="popular">Best sellers</option>
                        <option value="preorder">Pre-order</option>
                      </select>
                    </label>
                    {section.source === 'category' ? (
                      <label className={labelCls}>
                        Category
                        <select
                          value={section.categoryId}
                          onChange={event =>
                            updateHomeSection(index, {
                              categoryId: event.target.value,
                            })
                          }
                          className={inputCls}
                        >
                          <option value="">Select category</option>
                          {categories.map(category => (
                            <option key={category.id} value={category.id}>
                              {category.nameBn || category.nameEn}
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : (
                      <div />
                    )}
                    <label className={labelCls}>
                      Limit
                      <input
                        type="number"
                        min="1"
                        max="48"
                        value={section.limit ?? 20}
                        onChange={event =>
                          updateHomeSection(index, {
                            limit: Math.max(
                              1,
                              Math.min(48, Number(event.target.value) || 1),
                            ),
                          })
                        }
                        className={inputCls}
                      />
                    </label>
                    <div className="flex items-end gap-2 pb-0.5">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-dark">
                        <input
                          type="checkbox"
                          checked={section.enabled !== false}
                          onChange={event =>
                            updateHomeSection(index, {
                              enabled: event.target.checked,
                            })
                          }
                          className="h-4 w-4 accent-primary"
                        />
                        Show
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setHomeSections(current =>
                            current.filter((_, itemIndex) => itemIndex !== index),
                          )
                        }
                        className="ml-auto rounded-lg border border-red-200 px-2 py-1.5 text-xs font-semibold text-red-600"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
                {homeSections.length === 0 && (
                  <p className="rounded-lg bg-cream px-4 py-6 text-center text-sm text-dark-muted">
                    এখনো কোনো homepage section যোগ করা হয়নি।
                  </p>
                )}
                <button
                  type="button"
                  onClick={addHomeSection}
                  className="rounded-lg border border-dark/15 bg-white px-4 py-2 text-sm font-semibold text-dark hover:bg-cream"
                >
                  + Add homepage section
                </button>
              </div>
            </Card>
          )}

          {tab === 'commerce' && (
            <div className="grid gap-5 lg:grid-cols-2">
              <Card
                title="ডেলিভারি চার্জ"
                description="চেকআউটে গ্রাহকের কাছ থেকে নেওয়া ডেলিভারি চার্জ (টাকা)। সার্ভারও অর্ডারের সময় এটাই হিসাব করে।"
                footer={<SaveButton saving={saving === 'charges'} onClick={saveCharges} />}
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  {[
                    ['insideDhaka', 'ঢাকার ভেতরে (৳)'],
                    ['outsideDhaka', 'ঢাকার বাইরে (৳)'],
                  ].map(([key, label]) => (
                    <label key={key} className={labelCls}>
                      {label}
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        inputMode="decimal"
                        value={charges[key]}
                        onChange={event =>
                          setCharges(current => ({ ...current, [key]: event.target.value }))
                        }
                        className={inputCls}
                      />
                    </label>
                  ))}
                </div>
              </Card>
              <Card
                title="লেখকের সর্বনিম্ন উত্তোলন"
                description="লেখক রয়্যালটি থেকে এর কম টাকা তোলার অনুরোধ করতে পারবেন না।"
                footer={<SaveButton saving={saving === 'withdraw'} onClick={saveMinWithdraw} />}
              >
                <label className={labelCls}>
                  সর্বনিম্ন পরিমাণ (৳)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={minWithdraw}
                    onChange={event => setMinWithdraw(event.target.value)}
                    className={inputCls}
                  />
                </label>
              </Card>
            </div>
          )}

          {tab === 'terms' && (
            <Card
              title="প্রকাশনা শর্তাবলী"
              description="লেখকরা বই/পাণ্ডুলিপি জমা দেওয়ার আগে এই শর্তগুলো পড়ে সম্মতি দেন। ফাঁকা অংশ শুধু শিরোনাম হিসেবে দেখায়।"
              footer={<SaveButton saving={saving === 'terms'} onClick={saveTerms} />}
            >
              <div className="space-y-5">
                {TERM_SECTIONS.map((section, index) => (
                  <label key={section.key} className={labelCls}>
                    {index + 1}. {section.title}
                    <textarea
                      rows={5}
                      value={terms[section.key] || ''}
                      onChange={event =>
                        setTerms(current => ({ ...current, [section.key]: event.target.value }))
                      }
                      placeholder="এই অংশের শর্তগুলো লিখুন..."
                      className={inputCls}
                    />
                  </label>
                ))}
              </div>
            </Card>
          )}
        </>
      )}

      {tab === 'advanced' && <AdvancedSettings />}
    </div>
  )
}

/** Raw key/value editor for settings that have no form above. */
function AdvancedSettings() {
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
      refreshPublicSettings()
      toast.success('Setting saved.')
    } catch (error) {
      toast.error(error.message || 'Failed to save setting.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card
      title="Advanced (raw JSON)"
      description="Developer-এর জন্য: key দিয়ে যেকোনো setting পড়ুন বা JSON হিসেবে সেভ করুন। উপরের ফর্মে যা আছে সেগুলো সেখান থেকেই বদলানো ভালো।"
    >
      <form onSubmit={loadSetting} className="flex flex-wrap items-end gap-3">
        <label className={`${labelCls} min-w-60 flex-1`}>
          Setting key
          <input
            required
            value={key}
            onChange={event => setKey(event.target.value)}
            className={inputCls}
            placeholder="e.g. site_info"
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
        <label className={labelCls}>
          Value
          <textarea
            value={value}
            onChange={event => setValue(event.target.value)}
            rows={12}
            className={`${inputCls} font-mono text-xs`}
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
    </Card>
  )
}

export default Settings
