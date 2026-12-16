import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FiArrowLeft,
  FiEdit2,
  FiImage,
  FiPlus,
  FiRefreshCw,
  FiSend,
  FiTrash2,
  FiUploadCloud,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import Skeleton from '../../../components/common/Skeleton';
import ConfirmModal from '../../../components/dashboard/ConfirmModal';
import StatusBadge from '../../../components/dashboard/StatusBadge';
import { useAuth } from '../../../features/auth/useAuth';
import { userApi } from '../../../features/dashboard/user/userApi';
import {
  getUploadedFileUrl,
  uploadsApi,
} from '../../../features/uploads/uploadsApi';
import {
  MAGAZINE_CATEGORIES,
  getLocalizedValue,
  getMagazineCategoryLabel,
} from '../../../utils/i18n';
import { PERMISSIONS } from '../../../utils/roles';

const emptyForm = {
  title: '',
  category: '',
  summary: '',
  content: '',
  coverUrl: '',
};
const MAX_FILE_MB = 10;
const MAX_DIMENSION = 1200;

const formatDate = value => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const compressImage = file =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const scale = Math.min(
          1,
          MAX_DIMENSION / Math.max(img.width, img.height),
        );
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

function MagazineSubmit() {
  const { can } = useAuth();
  const [view, setView] = useState('list'); // 'list' | 'form'
  const [editingId, setEditingId] = useState(null);
  const [magazines, setMagazines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [coverImageFile, setCoverImageFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [processingImage, setProcessingImage] = useState(false);
  const fileInputRef = useRef(null);

  const loadMagazines = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const response = await userApi.getMyMagazines();
      setMagazines(response.data || []);
    } catch (err) {
      setLoadError(err?.message || 'ম্যাগাজিন তালিকা লোড করা যায়নি।');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMagazines();
  }, [loadMagazines]);

  const update = (name, value) => {
    setForm(current => ({ ...current, [name]: value }));
    if (errors[name]) setErrors(current => ({ ...current, [name]: undefined }));
  };

  const openCreateForm = () => {
    setEditingId(null);
    setForm(emptyForm);
    setCoverImageFile(null);
    setErrors({});
    setView('form');
  };

  const openEditForm = magazine => {
    setEditingId(magazine.id);
    setCoverImageFile(null);
    const contentText = Array.isArray(magazine.content)
      ? magazine.content.join('\n')
      : String(magazine.content || '');
    setForm({
      title: String(magazine.title || ''),
      category: String(magazine.category || ''),
      summary: String(magazine.summary || magazine.excerpt || ''),
      content: contentText,
      coverUrl: String(magazine.coverUrl || magazine.image || ''),
    });
    setErrors({});
    setView('form');
  };

  const closeForm = () => {
    if (submitting) return;
    setView('list');
    setEditingId(null);
    setForm(emptyForm);
    setCoverImageFile(null);
    setErrors({});
  };

  const handleFile = async event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Only image files are supported.');
      return;
    }
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      toast.error(`Image size must be under ${MAX_FILE_MB} MB.`);
      return;
    }
    setProcessingImage(true);
    try {
      const dataUrl = await compressImage(file);
      setCoverImageFile(file);
      update('coverUrl', dataUrl);
    } catch {
      toast.error('Failed to read image. Please try JPG or PNG.');
    } finally {
      setProcessingImage(false);
    }
  };

  const handleSubmit = async event => {
    event.preventDefault();
    if (!can(PERMISSIONS.MAGAZINES_CREATE) || processingImage || submitting) {
      return;
    }

    const nextErrors = {};
    if (form.title.trim().length < 5)
      nextErrors.title = 'Title must be at least 5 characters.';
    if (!form.category) nextErrors.category = 'Please select a category.';
    if (form.summary.trim().length < 20)
      nextErrors.summary = 'Summary must be at least 20 characters.';
    if (form.content.trim().length < 20)
      nextErrors.content = 'Content must be at least 20 characters.';
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }

    const payload = {
      title: form.title.trim(),
      category: form.category.trim(),
      summary: form.summary.trim(),
      content: form.content.trim(),
      coverUrl: form.coverUrl.trim(),
    };

    setSubmitting(true);
    try {
      if (coverImageFile) {
        payload.coverUrl = getUploadedFileUrl(
          await uploadsApi.uploadImage(coverImageFile),
        );
      }
      if (editingId) {
        await userApi.updateMagazine(editingId, payload);
        toast.success('Magazine updated.');
      } else {
        await userApi.createMagazine(payload);
        toast.success('Magazine submitted for review.');
      }
      setView('list');
      setEditingId(null);
      setForm(emptyForm);
      setCoverImageFile(null);
      await loadMagazines();
    } catch (err) {
      toast.error(err?.message || 'ম্যাগাজিন সংরক্ষণ করা যায়নি।');
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await userApi.deleteMagazine(deleteTarget.id);
      toast.success('Magazine deleted.');
      setDeleteTarget(null);
      await loadMagazines();
    } catch (err) {
      toast.error(err?.message || 'ম্যাগাজিন মুছে ফেলা যায়নি।');
    } finally {
      setDeleting(false);
    }
  };

  /* ───────────── Simple Single-Column Form ───────────── */
  if (view === 'form') {
    return (
      <div className="max-w-2xl">
        <button
          type="button"
          onClick={closeForm}
          className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-dark-muted hover:text-dark"
        >
          <FiArrowLeft size={13} /> Back to list
        </button>

        <div className="mb-4">
          <h1 className="font-heading text-lg font-bold text-dark sm:text-xl">
            {editingId ? 'Edit Magazine' : 'Add Magazine'}
          </h1>
          <p className="mt-0.5 text-xs text-dark-muted">
            Submit an article for review.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-3 rounded-xl border border-slate-200/80 bg-white p-4 sm:p-5"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Title"
              value={form.title}
              error={errors.title}
              onChange={v => update('title', v)}
              placeholder="Article title"
            />
            <SelectField
              value={form.category}
              error={errors.category}
              onChange={v => update('category', v)}
            />
          </div>

          <Field
            label="Summary"
            value={form.summary}
            error={errors.summary}
            onChange={v => update('summary', v)}
            placeholder="Short 1-2 line summary"
            textarea
            rows={2}
            min={20}
          />

          <Field
            label="Content"
            value={form.content}
            error={errors.content}
            onChange={v => update('content', v)}
            placeholder="Write article content..."
            textarea
            rows={5}
            min={20}
          />

          {/* Compact Cover Row */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-dark">
              Cover Image (Optional)
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFile}
              className="sr-only"
              tabIndex={-1}
            />
            {form.coverUrl ? (
              <div className="flex items-center gap-3 rounded-lg border border-slate-200/80 p-2">
                <img
                  src={form.coverUrl}
                  alt="Cover preview"
                  className="h-12 w-16 rounded object-cover"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-dark hover:bg-slate-50"
                  >
                    <FiRefreshCw size={12} /> Replace
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCoverImageFile(null);
                      update('coverUrl', '');
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                  >
                    <FiTrash2 size={12} /> Remove
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={processingImage}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50/70 px-3 py-2.5 text-xs font-semibold text-dark transition hover:border-primary hover:bg-white disabled:opacity-60"
              >
                <FiUploadCloud size={15} />
                {processingImage ? 'Processing image...' : 'Upload cover image'}
              </button>
            )}

            <input
              type="url"
              value={form.coverUrl}
              onChange={e => {
                setCoverImageFile(null);
                update('coverUrl', e.target.value);
              }}
              placeholder="Or paste cover image URL (https://...)"
              className={inputClass(false)}
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              disabled={submitting}
              onClick={closeForm}
              className="rounded-lg border border-slate-200 px-4 py-1.5 text-xs font-semibold text-dark hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={processingImage || submitting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-1.5 text-xs font-bold text-dark hover:bg-primary-hover disabled:opacity-60"
            >
              <FiSend size={13} />{' '}
              {submitting
                ? 'Saving...'
                : editingId
                  ? 'Update'
                  : 'Submit'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  /* ───────────── List ───────────── */
  return (
    <>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-lg font-bold text-dark sm:text-xl">
            My Magazines
          </h1>
          <p className="mt-0.5 text-xs text-dark-muted">
            Your submitted magazine articles.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex w-full shrink-0 items-center justify-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-bold text-dark transition hover:bg-primary-hover sm:w-auto"
        >
          <FiPlus size={14} /> Add Magazine
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      ) : loadError ? (
        <div className="rounded-xl border border-dashed border-rose-200 bg-white px-4 py-10 text-center">
          <p className="text-sm font-semibold text-rose-700">{loadError}</p>
          <button
            type="button"
            onClick={loadMagazines}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-dark transition hover:bg-primary-hover"
          >
            <FiRefreshCw size={14} /> আবার চেষ্টা করুন
          </button>
        </div>
      ) : magazines.length ? (
        <section className="overflow-hidden rounded-xl border border-slate-200/80 bg-white">
          <div className="hidden grid-cols-[minmax(0,1fr)_120px_110px_110px_76px] gap-4 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 text-xs font-semibold text-dark-muted md:grid">
            <span>Article</span>
            <span>Category</span>
            <span>Date</span>
            <span>Status</span>
            <span className="text-right">Actions</span>
          </div>

          <ul className="divide-y divide-slate-100">
            {magazines.map(magazine => {
              const cover = magazine.coverUrl || magazine.image;
              const note = magazine.reviewNote || magazine.reviewComment;
              return (
                <li key={magazine.id} className="px-4 py-3">
                  <div className="md:grid md:grid-cols-[minmax(0,1fr)_120px_110px_110px_76px] md:items-center md:gap-4">
                    <div className="flex min-w-0 items-center gap-3">
                      {cover ? (
                        <img
                          src={cover}
                          alt=""
                          loading="lazy"
                          className="h-11 w-14 shrink-0 rounded bg-slate-100 object-cover"
                        />
                      ) : (
                        <span className="flex h-11 w-14 shrink-0 items-center justify-center rounded bg-slate-100 text-dark-muted">
                          <FiImage size={15} />
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <h3 className="line-clamp-1 font-heading text-xs font-bold text-dark sm:text-sm">
                          {getLocalizedValue(magazine.title)}
                        </h3>
                        <p className="mt-0.5 line-clamp-1 text-[11px] text-dark-muted">
                          {getLocalizedValue(magazine.summary || magazine.excerpt)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2 md:hidden">
                      <span className="min-w-0 truncate text-[11px] text-dark-muted">
                        {getMagazineCategoryLabel(magazine.category)} ·{' '}
                        {formatDate(magazine.date || magazine.createdAt)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <StatusBadge status={magazine.status} />
                        <button
                          type="button"
                          onClick={() => openEditForm(magazine)}
                          aria-label="Edit magazine"
                          className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-xs text-dark"
                        >
                          <FiEdit2 />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(magazine)}
                          aria-label="Delete magazine"
                          className="flex h-7 w-7 items-center justify-center rounded-md border border-red-200 text-xs text-red-600"
                        >
                          <FiTrash2 />
                        </button>
                      </div>
                    </div>

                    <span className="hidden text-xs text-dark md:block">
                      {getMagazineCategoryLabel(magazine.category)}
                    </span>
                    <span className="hidden text-xs text-dark-muted md:block">
                      {formatDate(magazine.date || magazine.createdAt)}
                    </span>
                    <span className="hidden md:block">
                      <StatusBadge status={magazine.status} />
                    </span>
                    <div className="hidden items-center justify-end gap-1.5 md:flex">
                      <button
                        type="button"
                        onClick={() => openEditForm(magazine)}
                        aria-label="Edit magazine"
                        title="Edit"
                        className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-xs text-dark transition hover:bg-slate-50"
                      >
                        <FiEdit2 />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(magazine)}
                        aria-label="Delete magazine"
                        title="Delete"
                        className="flex h-7 w-7 items-center justify-center rounded-md border border-red-200 bg-white text-xs text-red-600 transition hover:bg-red-50"
                      >
                        <FiTrash2 />
                      </button>
                    </div>
                  </div>

                  {note && (
                    <p className="mt-2 rounded-md bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">
                      {note}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-10 text-center">
          <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-base text-dark-muted">
            <FiImage />
          </span>
          <p className="mt-2.5 text-sm font-semibold text-dark">
            No magazines yet
          </p>
          <p className="mt-0.5 text-xs text-dark-muted">
            Submit your first article.
          </p>
          <button
            type="button"
            onClick={openCreateForm}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-dark transition hover:bg-primary-hover"
          >
            <FiPlus size={14} /> Add Magazine
          </button>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete magazine?"
        message="This action cannot be undone."
        confirmLabel={deleting ? 'Deleting...' : 'Delete'}
        isDanger
        onConfirm={confirmDelete}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />
    </>
  );
}

const inputClass = error =>
  `magazine-field w-full rounded-lg border bg-white px-3 py-1.5 text-xs text-dark outline-none transition placeholder:text-dark-muted/60 focus:border-primary sm:text-sm ${
    error ? 'magazine-field-error border-red-500' : 'border-slate-200'
  }`;

function Field({
  label,
  value,
  error,
  onChange,
  placeholder,
  textarea = false,
  rows,
  min,
}) {
  const Element = textarea ? 'textarea' : 'input';
  return (
    <label className="block">
      <span className="mb-1 flex items-center justify-between gap-2 text-xs font-semibold text-dark">
        {label}
        {min && (
          <span className="text-[10px] font-normal text-dark-muted">
            {value.trim().length} / {min}
          </span>
        )}
      </span>
      <Element
        type={textarea ? undefined : 'text'}
        value={value}
        onChange={event => onChange(event.target.value)}
        placeholder={placeholder}
        rows={textarea ? rows : undefined}
        className={`${inputClass(error)} ${textarea ? 'resize-y leading-5' : ''}`}
      />
      {error && (
        <span className="mt-0.5 block text-[11px] text-red-600">{error}</span>
      )}
    </label>
  );
}

const extraCategoryOptions = ['Fiction', 'Essay', 'Poetry', 'Story'];

function SelectField({ value, error, onChange }) {
  const baseCategories = MAGAZINE_CATEGORIES.map(c => c.en);
  const options = Array.from(
    new Set([
      ...baseCategories,
      ...extraCategoryOptions,
      ...(value ? [value] : []),
    ]),
  );

  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-dark">
        Category
      </span>
      <select
        value={value}
        onChange={event => onChange(event.target.value)}
        className={inputClass(error)}
      >
        <option value="">Select category</option>
        {options.map(cat => (
          <option key={cat} value={cat}>
            {cat}
          </option>
        ))}
      </select>
      {error && (
        <span className="mt-0.5 block text-[11px] text-red-600">{error}</span>
      )}
    </label>
  );
}

export default MagazineSubmit;
