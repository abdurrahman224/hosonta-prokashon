import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FiEdit2, FiImage, FiPlus, FiSearch, FiX } from 'react-icons/fi'
import toast from 'react-hot-toast'
import PageHeader from '../../../components/dashboard/PageHeader'
import { bookBundlesApi } from '../../../features/dashboard/books/bookBundlesApi'
import { booksApi } from '../../../features/dashboard/books/booksApi'
import { getUploadedFileUrl, uploadsApi } from '../../../features/uploads/uploadsApi'

const EMPTY_FORM = {
  title: '',
  description: '',
  coverImageUrl: '',
  bookIds: [],
  discountType: 'PERCENTAGE',
  discountValue: '10',
  isActive: true,
}

const inputClass =
  'mt-1 w-full rounded-lg border border-dark/15 bg-white px-3 py-2 text-sm text-dark outline-none focus:border-primary'

function BookPackagesManagement() {
  const [bundles, setBundles] = useState([])
  const [books, setBooks] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [bookSearch, setBookSearch] = useState('')
  const [form, setForm] = useState(EMPTY_FORM)
  const [editingId, setEditingId] = useState('')
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [coverImageFile, setCoverImageFile] = useState(null)
  const coverInputRef = useRef(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      const [bundleResponse, bookResponse] = await Promise.all([
        bookBundlesApi.getPackages(),
        booksApi.getBooks({ page: 1, limit: 100, status: 'PUBLISHED' }),
      ])
      setBundles(Array.isArray(bundleResponse?.data) ? bundleResponse.data : [])
      setBooks(Array.isArray(bookResponse?.data) ? bookResponse.data : [])
    } catch (error) {
      setLoadError(error.message || 'প্যাকেজের তথ্য লোড করা যায়নি।')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [])

  const selectedBooks = useMemo(
    () => books.filter((book) => form.bookIds.includes(book.id)),
    [books, form.bookIds],
  )
  const selectedBasePrice = selectedBooks.reduce(
    (sum, book) => sum + Number(book.salePrice ?? book.price ?? 0),
    0,
  )
  const previewPrice =
    form.discountType === 'PERCENTAGE'
      ? selectedBasePrice * (1 - Number(form.discountValue || 0) / 100)
      : Number(form.discountValue || 0)
  const filteredBooks = books.filter((book) => {
    const query = bookSearch.trim().toLowerCase()
    return (
      !query ||
      book.title.toLowerCase().includes(query) ||
      book.authorName.toLowerCase().includes(query)
    )
  })

  const openNew = () => {
    setEditingId('')
    setIsFormOpen(true)
    setBookSearch('')
    setCoverImageFile(null)
    setForm({ ...EMPTY_FORM })
  }

  const openEdit = (bundle) => {
    setEditingId(bundle.id)
    setIsFormOpen(true)
    setBookSearch('')
    setCoverImageFile(null)
    setForm({
      title: bundle.title,
      description: bundle.description,
      coverImageUrl: bundle.coverImageUrl || '',
      bookIds: bundle.items.map((book) => book.id),
      discountType: bundle.discountType,
      discountValue: String(bundle.discountValue),
      isActive: bundle.isActive,
    })
  }

  const toggleBook = (bookId) => {
    setForm((current) => {
      const selected = current.bookIds.includes(bookId)
      return {
        ...current,
        bookIds: selected
          ? current.bookIds.filter((id) => id !== bookId)
          : [...current.bookIds, bookId],
      }
    })
  }

  const handleCoverImageChange = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast.error('শুধু ছবি ফাইল নির্বাচন করুন।')
      event.target.value = ''
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('ছবির আকার সর্বোচ্চ ১০ MB হতে পারবে।')
      event.target.value = ''
      return
    }
    setCoverImageFile(file)
    setForm((current) => ({ ...current, coverImageUrl: '' }))
  }

  const save = async (event) => {
    event.preventDefault()
    if (form.bookIds.length < 2) {
      toast.error('প্যাকেজে কমপক্ষে ২টি বই নির্বাচন করুন।')
      return
    }
    const value = Number(form.discountValue)
    if (!Number.isFinite(value) || value <= 0) {
      toast.error('সঠিক discount amount দিন।')
      return
    }
    if (form.discountType === 'PERCENTAGE' && value > 100) {
      toast.error('শতকরা discount ১০০%-এর বেশি হতে পারবে না।')
      return
    }
    if (form.discountType === 'FIXED_PRICE' && value >= selectedBasePrice) {
      toast.error('প্যাকেজের দাম বইগুলোর মোট দামের চেয়ে কম হতে হবে।')
      return
    }
    if (form.coverImageUrl.trim().length > 2048) {
      toast.error('ছবির URL সর্বোচ্চ ২০৪৮ অক্ষর হতে পারবে।')
      return
    }

    setSaving(true)
    try {
      const coverImageUrl = coverImageFile
        ? getUploadedFileUrl(await uploadsApi.uploadImage(coverImageFile))
        : form.coverImageUrl.trim()
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        coverImageUrl: coverImageUrl || null,
        bookIds: form.bookIds,
        discountType: form.discountType,
        discountValue: value,
        isActive: form.isActive,
      }
      const response = editingId
        ? await bookBundlesApi.updatePackage(editingId, payload)
        : await bookBundlesApi.createPackage(payload)
      const saved = response?.data
      if (saved) {
        setBundles((current) =>
          editingId
            ? current.map((bundle) => (bundle.id === saved.id ? saved : bundle))
            : [saved, ...current],
        )
      }
      setEditingId('')
      setIsFormOpen(false)
      toast.success('বইয়ের প্যাকেজ সেভ হয়েছে।')
    } catch (error) {
      toast.error(error.message || 'প্যাকেজ সেভ করা যায়নি।')
    } finally {
      setSaving(false)
    }
  }

  const toggleActive = async (bundle) => {
    try {
      const response = await bookBundlesApi.updatePackage(bundle.id, {
        isActive: !bundle.isActive,
      })
      if (response?.data) {
        setBundles((current) =>
          current.map((item) =>
            item.id === bundle.id ? response.data : item,
          ),
        )
      }
      toast.success(bundle.isActive ? 'প্যাকেজটি বন্ধ করা হয়েছে।' : 'প্যাকেজটি প্রকাশ করা হয়েছে।')
    } catch (error) {
      toast.error(error.message || 'প্যাকেজের status বদলানো যায়নি।')
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Book Packages"
        description="কমপক্ষে ২টি প্রকাশিত বই একসাথে নিয়ে discount package তৈরি করুন।"
      />
      {loadError && (
        <div role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
          <button type="button" onClick={loadData} className="ml-3 font-semibold underline">
            আবার চেষ্টা করুন
          </button>
        </div>
      )}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-dark hover:bg-primary-hover"
        >
          <FiPlus /> নতুন প্যাকেজ
        </button>
      </div>

      {loading ? (
        <p className="py-12 text-center text-sm text-dark-muted">লোড হচ্ছে…</p>
      ) : bundles.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {bundles.map((bundle) => (
            <article key={bundle.id} className="rounded-xl border border-dark/10 bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-heading font-bold text-dark">{bundle.title}</h2>
                  <p className="mt-1 text-xs text-dark-muted">
                    {bundle.items.length}টি বই · {bundle.items.map((book) => book.title).join(', ')}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                    bundle.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {bundle.isActive ? 'Active' : 'Hidden'}
                </span>
              </div>
              <div className="mt-4 flex items-end justify-between border-t border-dark/10 pt-3">
                <div>
                  <p className="text-xs text-dark-muted">৳{bundle.basePrice.toLocaleString()} → প্যাকেজ মূল্য</p>
                  <p className="font-heading text-lg font-bold text-dark">
                    ৳{bundle.bundlePrice.toLocaleString()}
                    <span className="ml-2 text-xs font-semibold text-emerald-700">
                      ৳{bundle.savings.toLocaleString()} ছাড়
                    </span>
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(bundle)}
                    className="rounded-lg border border-dark/10 p-2 text-dark hover:bg-cream"
                    aria-label="প্যাকেজ সম্পাদনা"
                  >
                    <FiEdit2 />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleActive(bundle)}
                    className="rounded-lg border border-dark/10 px-3 py-2 text-xs font-semibold text-dark hover:bg-cream"
                  >
                    {bundle.isActive ? 'Hide' : 'Publish'}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="rounded-xl border border-dark/10 bg-white p-8 text-center text-sm text-dark-muted">
          এখনো কোনো প্যাকেজ নেই। নতুন প্যাকেজ তৈরি করে storefront-এ দেখান।
        </p>
      )}

      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setEditingId('')
              setIsFormOpen(false)
            }
          }}
        >
          <form
            onSubmit={save}
            className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between border-b border-dark/10 pb-3">
              <h2 className="font-heading text-lg font-bold text-dark">
                {editingId ? 'প্যাকেজ সম্পাদনা' : 'নতুন বইয়ের প্যাকেজ'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setEditingId('')
                  setIsFormOpen(false)
                }}
                className="rounded-lg p-2 text-dark-muted hover:bg-cream"
                aria-label="বন্ধ করুন"
              >
                <FiX />
              </button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-semibold text-dark">
                প্যাকেজের নাম
                <input
                  required
                  minLength={2}
                  maxLength={160}
                  value={form.title}
                  onChange={(event) => setForm({ ...form, title: event.target.value })}
                  placeholder="যেমন: কিশোর গল্প প্যাক"
                  className={inputClass}
                />
              </label>
              <label className="text-sm font-semibold text-dark">
                Discount-এর ধরন
                <select
                  value={form.discountType}
                  onChange={(event) =>
                    setForm({ ...form, discountType: event.target.value })
                  }
                  className={inputClass}
                >
                  <option value="PERCENTAGE">শতকরা ছাড় (%)</option>
                  <option value="FIXED_PRICE">নির্দিষ্ট প্যাকেজ মূল্য (৳)</option>
                </select>
              </label>
              <label className="text-sm font-semibold text-dark">
                {form.discountType === 'PERCENTAGE' ? 'ছাড় (%)' : 'প্যাকেজ মূল্য (৳)'}
                <input
                  required
                  type="number"
                  min="0.01"
                  max={form.discountType === 'PERCENTAGE' ? '100' : undefined}
                  step="0.01"
                  value={form.discountValue}
                  onChange={(event) =>
                    setForm({ ...form, discountValue: event.target.value })
                  }
                  className={inputClass}
                />
              </label>
              <div className="self-end rounded-lg bg-cream px-3 py-2.5 text-sm">
                মোট: ৳{selectedBasePrice.toLocaleString()} · প্যাকেজ মূল্য: ৳
                {Math.max(0, previewPrice).toLocaleString()}
              </div>
              <label className="text-sm font-semibold text-dark sm:col-span-2">
                বিবরণ (ঐচ্ছিক)
                <textarea
                  rows={2}
                  maxLength={2000}
                  value={form.description}
                  onChange={(event) =>
                    setForm({ ...form, description: event.target.value })
                  }
                  className={inputClass}
                />
              </label>
              <div className="sm:col-span-2">
                <label className="text-sm font-semibold text-dark" htmlFor="package-cover-url">
                  প্যাকেজের আলাদা ছবি (ঐচ্ছিক)
                </label>
                <div className="mt-1 flex flex-col gap-3 sm:flex-row">
                  <input
                    ref={coverInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleCoverImageChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => coverInputRef.current?.click()}
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-dark/15 bg-white px-3 py-2 text-sm font-medium text-dark hover:border-primary"
                  >
                    <FiImage />
                    {coverImageFile?.name || 'ছবি আপলোড করুন'}
                  </button>
                  <input
                    id="package-cover-url"
                    type="url"
                    maxLength={2048}
                    value={form.coverImageUrl}
                    onChange={(event) => {
                      setForm({ ...form, coverImageUrl: event.target.value })
                      setCoverImageFile(null)
                    }}
                    placeholder="অথবা ছবির URL দিন"
                    className={inputClass}
                  />
                  {(coverImageFile || form.coverImageUrl) && (
                    <button
                      type="button"
                      onClick={() => {
                        setCoverImageFile(null)
                        setForm({ ...form, coverImageUrl: '' })
                        if (coverInputRef.current) coverInputRef.current.value = ''
                      }}
                      className="shrink-0 rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"
                    >
                      ছবি সরান
                    </button>
                  )}
                </div>
                {form.coverImageUrl && (
                  <img
                    src={form.coverImageUrl}
                    alt="প্যাকেজের ছবির প্রিভিউ"
                    className="mt-3 h-28 w-24 rounded-lg border border-dark/10 object-cover"
                  />
                )}
                <p className="mt-1 text-xs text-dark-muted">
                  ছবি না দিলে প্যাকেজের বইগুলোর কভার দেখানো হবে। আপলোড সর্বোচ্চ ১০ MB।
                </p>
              </div>
            </div>

            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between gap-3">
                <h3 className="text-sm font-bold text-dark">
                  বই নির্বাচন করুন ({form.bookIds.length})
                </h3>
                <span className="text-xs text-dark-muted">কমপক্ষে ২টি বই, সর্বোচ্চ সীমা নেই</span>
              </div>
              <label className="relative block">
                <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-dark-muted" />
                <input
                  value={bookSearch}
                  onChange={(event) => setBookSearch(event.target.value)}
                  placeholder="বই বা লেখকের নাম খুঁজুন"
                  className={`${inputClass} pl-9`}
                />
              </label>
              <div className="mt-2 max-h-64 divide-y divide-dark/10 overflow-y-auto rounded-lg border border-dark/10">
                {filteredBooks.map((book) => (
                  <label
                    key={book.id}
                    className="flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-cream/70"
                  >
                    <input
                      type="checkbox"
                      checked={form.bookIds.includes(book.id)}
                      onChange={() => toggleBook(book.id)}
                      className="h-4 w-4 accent-primary"
                    />
                    {book.coverImageUrl ? (
                      <img
                        src={book.coverImageUrl}
                        alt=""
                        className="h-12 w-9 rounded object-cover"
                      />
                    ) : (
                      <span className="h-12 w-9 rounded bg-cream" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-dark">
                        {book.title}
                      </span>
                      <span className="block truncate text-xs text-dark-muted">
                        {book.authorName}
                      </span>
                    </span>
                    <span className="text-sm font-semibold text-dark">
                      ৳{Number(book.salePrice ?? book.price ?? 0).toLocaleString()}
                    </span>
                  </label>
                ))}
                {filteredBooks.length === 0 && (
                  <p className="p-4 text-center text-sm text-dark-muted">
                    কোনো published বই পাওয়া যায়নি।
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-sm font-semibold text-dark">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(event) =>
                    setForm({ ...form, isActive: event.target.checked })
                  }
                  className="h-4 w-4 accent-primary"
                />
                Storefront-এ দেখান
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingId('')
                    setForm({ ...EMPTY_FORM })
                    setIsFormOpen(false)
                  }}
                  className="rounded-lg border border-dark/15 px-4 py-2 text-sm font-semibold text-dark"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-primary px-5 py-2 text-sm font-bold text-dark disabled:opacity-50"
                >
                  {saving ? 'সেভ হচ্ছে…' : 'প্যাকেজ সেভ করুন'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export default BookPackagesManagement
