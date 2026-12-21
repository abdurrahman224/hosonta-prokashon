import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FiArrowLeft, FiImage, FiSearch, FiUploadCloud } from 'react-icons/fi'
import toast from 'react-hot-toast'
import { Link, useNavigate, useParams } from 'react-router-dom'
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
  'mt-1 w-full rounded-lg border border-dark/15 bg-white px-3 py-2.5 text-sm text-dark outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15'

function BookPackageForm() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [books, setBooks] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [bookSearch, setBookSearch] = useState('')
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [coverImageFile, setCoverImageFile] = useState(null)
  const [coverImagePreview, setCoverImagePreview] = useState('')
  const coverInputRef = useRef(null)
  const previewObjectUrlRef = useRef('')

  const loadData = useCallback(async ({ showLoading = true } = {}) => {
    if (showLoading) {
      setLoading(true)
      setLoadError('')
      setForm({ ...EMPTY_FORM })
      setCoverImageFile(null)
      setCoverImagePreview('')
      setBookSearch('')
    }
    try {
      const [bookResponse, bundleResponse] = await Promise.all([
        booksApi.getBooks({ page: 1, limit: 100, status: 'PUBLISHED' }),
        id ? bookBundlesApi.getPackages() : Promise.resolve(null),
      ])
      setBooks(Array.isArray(bookResponse?.data) ? bookResponse.data : [])

      if (id) {
        const bundle = bundleResponse?.data?.find((item) => item.id === id)
        if (!bundle) throw new Error('প্যাকেজটি পাওয়া যায়নি।')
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
    } catch (error) {
      setLoadError(error.message || 'প্যাকেজের তথ্য লোড করা যায়নি।')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadData({ showLoading: false })
  }, [loadData])

  useEffect(
    () => () => {
      if (previewObjectUrlRef.current) {
        URL.revokeObjectURL(previewObjectUrlRef.current)
      }
    },
    [],
  )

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
      String(book.title || '').toLowerCase().includes(query) ||
      String(book.authorName || '').toLowerCase().includes(query)
    )
  })

  const toggleBook = (bookId) => {
    setForm((current) => {
      const selected = current.bookIds.includes(bookId)
      return {
        ...current,
        bookIds: selected
          ? current.bookIds.filter((selectedId) => selectedId !== bookId)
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

    if (previewObjectUrlRef.current) {
      URL.revokeObjectURL(previewObjectUrlRef.current)
    }
    const previewUrl = URL.createObjectURL(file)
    previewObjectUrlRef.current = previewUrl
    setCoverImagePreview(previewUrl)
    setCoverImageFile(file)
    setForm((current) => ({ ...current, coverImageUrl: '' }))
  }

  const removeCoverImage = () => {
    if (previewObjectUrlRef.current) {
      URL.revokeObjectURL(previewObjectUrlRef.current)
      previewObjectUrlRef.current = ''
    }
    setCoverImagePreview('')
    setCoverImageFile(null)
    setForm((current) => ({ ...current, coverImageUrl: '' }))
    if (coverInputRef.current) coverInputRef.current.value = ''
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
      if (id) {
        await bookBundlesApi.updatePackage(id, payload)
      } else {
        await bookBundlesApi.createPackage(payload)
      }
      toast.success('বইয়ের প্যাকেজ সেভ হয়েছে।')
      navigate('/dashboard/book-packages')
    } catch (error) {
      toast.error(error.message || 'প্যাকেজ সেভ করা যায়নি।')
    } finally {
      setSaving(false)
    }
  }

  const previewImage = coverImagePreview || form.coverImageUrl

  return (
    <div className="space-y-5">
      <PageHeader
        title={id ? 'প্যাকেজ সম্পাদনা' : 'নতুন বইয়ের প্যাকেজ'}
        description="কমপক্ষে ২টি প্রকাশিত বই নির্বাচন করে প্যাকেজ তৈরি করুন।"
        action={
          <Link
            to="/dashboard/book-packages"
            className="inline-flex items-center gap-2 rounded-lg border border-dark/15 bg-white px-4 py-2.5 text-sm font-semibold text-dark transition hover:bg-cream"
          >
            <FiArrowLeft /> প্যাকেজ তালিকা
          </Link>
        }
      />

      {loadError && (
        <div role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {loadError}
          <button type="button" onClick={() => loadData()} className="ml-3 font-semibold underline">
            আবার চেষ্টা করুন
          </button>
        </div>
      )}

      {loading ? (
        <p className="py-12 text-center text-sm text-dark-muted">লোড হচ্ছে…</p>
      ) : !loadError ? (
        <form
          onSubmit={save}
          className="space-y-5 rounded-xl border border-dark/10 bg-white p-4 shadow-sm sm:p-6"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-semibold text-dark">
              প্যাকেজের নাম
              <input
                required
                minLength={2}
                maxLength={160}
                value={form.title}
                onChange={(event) =>
                  setForm((current) => ({ ...current, title: event.target.value }))
                }
                placeholder="যেমন: কিশোর গল্প প্যাক"
                className={inputClass}
              />
            </label>

            <div>
              <span className="text-sm font-semibold text-dark">ছাড়ের ধরন</span>
              <div
                className="mt-1 grid grid-cols-2 rounded-lg border border-dark/10 bg-cream/60 p-1"
                role="tablist"
                aria-label="ছাড়ের ধরন নির্বাচন"
              >
                <DiscountTab
                  selected={form.discountType === 'PERCENTAGE'}
                  onClick={() =>
                    setForm((current) => ({ ...current, discountType: 'PERCENTAGE' }))
                  }
                >
                  শতকরা ছাড় (%)
                </DiscountTab>
                <DiscountTab
                  selected={form.discountType === 'FIXED_PRICE'}
                  onClick={() =>
                    setForm((current) => ({ ...current, discountType: 'FIXED_PRICE' }))
                  }
                >
                  নির্দিষ্ট মূল্য (৳)
                </DiscountTab>
              </div>
            </div>

            <label className="text-sm font-semibold text-dark">
              {form.discountType === 'PERCENTAGE' ? 'ছাড়ের হার (%)' : 'প্যাকেজ মূল্য (৳)'}
              <input
                required
                type="number"
                min="0.01"
                max={form.discountType === 'PERCENTAGE' ? '100' : undefined}
                step="0.01"
                value={form.discountValue}
                onChange={(event) =>
                  setForm((current) => ({ ...current, discountValue: event.target.value }))
                }
                className={inputClass}
              />
            </label>
            <div className="self-end rounded-lg bg-cream px-3 py-3 text-sm text-dark">
              মোট: ৳{selectedBasePrice.toLocaleString()} · প্যাকেজ মূল্য: ৳
              {Math.max(0, previewPrice).toLocaleString()}
            </div>

            <label className="text-sm font-semibold text-dark sm:col-span-2">
              বিবরণ
              <textarea
                rows={3}
                maxLength={2000}
                value={form.description}
                onChange={(event) =>
                  setForm((current) => ({ ...current, description: event.target.value }))
                }
                className={inputClass}
              />
            </label>
          </div>

          <section>
            <h2 className="text-sm font-semibold text-dark">প্যাকেজের ছবি</h2>
            <div className="mt-2 grid gap-3 sm:grid-cols-[minmax(0,1fr)_150px]">
              <div className="flex min-h-36 flex-col items-center justify-center rounded-xl border-2 border-dashed border-dark/15 bg-cream/40 p-5 text-center">
                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleCoverImageChange}
                  className="sr-only"
                  aria-label="প্যাকেজের ছবি আপলোড করুন"
                />
                <FiUploadCloud className="text-3xl text-primary-hover" />
                <p className="mt-2 text-sm font-semibold text-dark">
                  {coverImageFile?.name || 'একটি ছবি নির্বাচন করুন'}
                </p>
                <p className="mt-1 text-xs text-dark-muted">সর্বোচ্চ ১০ MB</p>
                <button
                  type="button"
                  onClick={() => coverInputRef.current?.click()}
                  className="mt-3 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-dark transition hover:bg-primary-hover"
                >
                  <FiImage /> ছবি আপলোড করুন
                </button>
              </div>

              <div className="relative mx-auto w-full max-w-[150px] overflow-hidden rounded-xl border border-dark/10 bg-cream">
                {previewImage ? (
                  <>
                    <img
                      src={previewImage}
                      alt="প্যাকেজের ছবির প্রিভিউ"
                      className="aspect-[3/4] w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={removeCoverImage}
                      className="absolute right-2 top-2 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-red-600 shadow"
                    >
                      ছবি সরান
                    </button>
                  </>
                ) : (
                  <div className="flex aspect-[3/4] items-center justify-center text-dark-muted">
                    <FiImage className="text-3xl" />
                  </div>
                )}
              </div>
            </div>
            <p className="mt-2 text-xs text-dark-muted">
              ছবি না দিলে প্যাকেজের প্রথম বইয়ের প্রচ্ছদ ব্যবহার হবে।
            </p>
          </section>

          <section>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-dark">
                বই নির্বাচন করুন ({form.bookIds.length})
              </h2>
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
            <div className="mt-2 max-h-72 divide-y divide-dark/10 overflow-y-auto rounded-lg border border-dark/10">
              {filteredBooks.map((book) => (
                <label
                  key={book.id}
                  className="flex cursor-pointer items-center gap-3 px-3 py-2.5 transition hover:bg-cream/70"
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
                      className="h-12 w-9 shrink-0 rounded object-cover"
                    />
                  ) : (
                    <span className="h-12 w-9 shrink-0 rounded bg-cream" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-dark">
                      {book.title}
                    </span>
                    <span className="block truncate text-xs text-dark-muted">
                      {book.authorName}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold text-dark">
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
          </section>

          <div className="flex flex-col-reverse gap-3 border-t border-dark/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <label className="inline-flex items-center gap-2 text-sm font-semibold text-dark">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(event) =>
                  setForm((current) => ({ ...current, isActive: event.target.checked }))
                }
                className="h-4 w-4 accent-primary"
              />
              Storefront-এ দেখান
            </label>
            <div className="flex justify-end gap-2">
              <Link
                to="/dashboard/book-packages"
                className="rounded-lg border border-dark/15 px-4 py-2.5 text-sm font-semibold text-dark transition hover:bg-cream"
              >
                বাতিল
              </Link>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-primary px-5 py-2.5 text-sm font-bold text-dark transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? 'সেভ হচ্ছে…' : 'প্যাকেজ সেভ করুন'}
              </button>
            </div>
          </div>
        </form>
      ) : null}
    </div>
  )
}

function DiscountTab({ selected, onClick, children }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={onClick}
      className={`rounded-md px-2 py-2 text-xs font-semibold transition sm:text-sm ${
        selected
          ? 'bg-primary text-dark shadow-sm ring-1 ring-primary-hover/40'
          : 'text-dark-muted hover:bg-white/70 hover:text-dark'
      }`}
    >
      {children}
    </button>
  )
}

export default BookPackageForm
