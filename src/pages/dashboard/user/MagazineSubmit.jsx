import { useRef, useState } from 'react';
import {
  FiArrowLeft,
  FiImage,
  FiPlus,
  FiRefreshCw,
  FiSend,
  FiTrash2,
  FiUploadCloud,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import StatusBadge from '../../../components/dashboard/StatusBadge';
import { useAuth } from '../../../features/auth/useAuth';
import {
  MAGAZINE_CATEGORIES,
  getLocalizedValue,
  getMagazineCategoryLabel,
} from '../../../utils/i18n';
import { PERMISSIONS } from '../../../utils/roles';
import {
  getStoredMagazines,
  saveStoredMagazines,
} from '../../../utils/moderationStorage';

const defaultImage =
  'https://images.unsplash.com/photo-1495446815901-a7297e633e8d?auto=format&fit=crop&w=900&q=80';
const emptyForm = {
  title: '',
  category: '',
  excerpt: '',
  content: '',
  image: '',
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
  const { currentUser, can } = useAuth();
  const [view, setView] = useState('list'); // 'list' | 'form'
  const [magazines, setMagazines] = useState(getStoredMagazines);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [processingImage, setProcessingImage] = useState(false);
  const fileInputRef = useRef(null);
  const ownMagazines = magazines.filter(
    magazine => magazine.authorId === currentUser.id,
  );

  const update = (name, value) => {
    setForm(current => ({ ...current, [name]: value }));
    if (errors[name]) setErrors(current => ({ ...current, [name]: undefined }));
  };

  const closeForm = () => {
    setView('list');
    setForm(emptyForm);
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
      update('image', dataUrl);
    } catch {
      toast.error('Failed to read image. Please try JPG or PNG.');
    } finally {
      setProcessingImage(false);
    }
  };

  const handleSubmit = event => {
    event.preventDefault();
    if (!can(PERMISSIONS.MAGAZINES_CREATE) || processingImage) return;
    const nextErrors = {};
    if (form.title.trim().length < 5)
      nextErrors.title = 'Title must be at least 5 characters.';
    if (!form.category) nextErrors.category = 'Please select a category.';
    if (form.excerpt.trim().length < 20)
      nextErrors.excerpt = 'Summary must be at least 20 characters.';
    if (form.content.trim().length < 80)
      nextErrors.content = 'Content must be at least 80 characters.';
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }

    const magazine = {
      id: `magazine-${Date.now()}`,
      title: form.title.trim(),
      category: form.category,
      excerpt: form.excerpt.trim(),
      content: form.content.trim().split(/\n+/).filter(Boolean),
      image: form.image || defaultImage,
      date: new Date().toISOString(),
      status: 'pending',
      authorId: currentUser.id,
      author: currentUser.name,
    };
    const nextMagazines = [magazine, ...magazines];
    try {
      saveStoredMagazines(nextMagazines);
    } catch {
      toast.error('Storage is full. Use a smaller image or remove older items.');
      return;
    }
    setMagazines(nextMagazines);
    closeForm();
    toast.success('Magazine submitted for review.');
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
            Add Magazine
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
            value={form.excerpt}
            error={errors.excerpt}
            onChange={v => update('excerpt', v)}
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
            rows={4}
            min={80}
          />

          {/* Compact Cover Row */}
          <div>
            <span className="mb-1 block text-xs font-semibold text-dark">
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
            {form.image ? (
              <div className="flex items-center gap-3 rounded-lg border border-slate-200/80 p-2">
                <img
                  src={form.image}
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
                    onClick={() => update('image', '')}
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
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={closeForm}
              className="rounded-lg border border-slate-200 px-4 py-1.5 text-xs font-semibold text-dark hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={processingImage}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-1.5 text-xs font-bold text-dark hover:bg-primary-hover disabled:opacity-60"
            >
              <FiSend size={13} /> Submit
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
          onClick={() => setView('form')}
          className="inline-flex w-full shrink-0 items-center justify-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-bold text-dark transition hover:bg-primary-hover sm:w-auto"
        >
          <FiPlus size={14} /> Add Magazine
        </button>
      </div>

      {ownMagazines.length ? (
        <section className="overflow-hidden rounded-xl border border-slate-200/80 bg-white">
          <div className="hidden grid-cols-[minmax(0,1fr)_130px_115px_115px] gap-4 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 text-xs font-semibold text-dark-muted md:grid">
            <span>Article</span>
            <span>Category</span>
            <span>Date</span>
            <span>Status</span>
          </div>

          <ul className="divide-y divide-slate-100">
            {ownMagazines.map(magazine => (
              <li key={magazine.id} className="px-4 py-3">
                <div className="md:grid md:grid-cols-[minmax(0,1fr)_130px_115px_115px] md:items-center md:gap-4">
                  <div className="flex min-w-0 items-center gap-3">
                    {magazine.image ? (
                      <img
                        src={magazine.image}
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
                        {getLocalizedValue(magazine.excerpt)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-2 flex items-center justify-between gap-2 md:hidden">
                    <span className="min-w-0 truncate text-[11px] text-dark-muted">
                      {getMagazineCategoryLabel(magazine.category)} ·{' '}
                      {formatDate(magazine.date)}
                    </span>
                    <StatusBadge status={magazine.status} />
                  </div>

                  <span className="hidden text-xs text-dark md:block">
                    {getMagazineCategoryLabel(magazine.category)}
                  </span>
                  <span className="hidden text-xs text-dark-muted md:block">
                    {formatDate(magazine.date)}
                  </span>
                  <span className="hidden md:block">
                    <StatusBadge status={magazine.status} />
                  </span>
                </div>

                {magazine.reviewComment && (
                  <p className="mt-2 rounded-md bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">
                    {magazine.reviewComment}
                  </p>
                )}
              </li>
            ))}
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
            onClick={() => setView('form')}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-dark transition hover:bg-primary-hover"
          >
            <FiPlus size={14} /> Add Magazine
          </button>
        </div>
      )}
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

function SelectField({ value, error, onChange }) {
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
        {MAGAZINE_CATEGORIES.map(category => (
          <option key={category.id} value={category.en}>
            {category.en}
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
