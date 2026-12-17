import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  FiEdit2,
  FiExternalLink,
  FiFolderPlus,
  FiImage,
  FiTrash2,
  FiX,
} from 'react-icons/fi';
import { TableSkeletonRows } from '../../common/Skeleton';
import { booksApi } from '../../../features/dashboard/books/booksApi';
import {
  getUploadedFileUrl,
  uploadsApi,
} from '../../../features/uploads/uploadsApi';

/* Category list and create/edit dialog (Dashboard → Categories). */

export function CategoryFormModal({
  category,
  parentOptions,
  onClose,
  onSaved,
}) {
  const isEdit = Boolean(category?.id);
  const [nameBn, setNameBn] = useState(category?.nameBn || '');
  const [nameEn, setNameEn] = useState(category?.nameEn || '');
  const [parentId, setParentId] = useState(category?.parentId || '');
  const [imageUrl, setImageUrl] = useState(category?.imageUrl || '');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleImage = async e => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please choose an image file.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      toast.error('Image must be smaller than 4 MB.');
      return;
    }
    setUploading(true);
    try {
      setImageUrl(getUploadedFileUrl(await uploadsApi.uploadImage(file)));
    } catch (err) {
      toast.error(err?.message || 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const availableParents = useMemo(
    () =>
      parentOptions.filter(
        item => !category?.id || String(item.id) !== String(category.id),
      ),
    [parentOptions, category?.id],
  );

  const handleSubmit = async e => {
    e.preventDefault();
    if (!nameBn.trim() && !nameEn.trim()) {
      toast.error('Please enter a category name.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        nameBn: nameBn.trim() || nameEn.trim(),
        nameEn: nameEn.trim() || nameBn.trim(),
        parentId: parentId || undefined,
        imageUrl: imageUrl || undefined,
      };
      if (isEdit) {
        await booksApi.updateCategory(category.id, {
          ...payload,
          clearParent: Boolean(category.parentId && !parentId),
          // Send null only when an existing image was removed.
          imageUrl: imageUrl || (category.imageUrl ? null : undefined),
        });
        toast.success('Category updated successfully.');
      } else {
        await booksApi.createCategory(payload);
        toast.success('Category created successfully.');
      }
      onSaved();
      onClose();
    } catch (err) {
      toast.error(err?.message || 'Failed to save category.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onMouseDown={e => e.target === e.currentTarget && onClose()}
    >
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="font-heading text-base font-bold text-slate-900">
            {isEdit ? 'Edit Category' : 'Add New Category'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close"
          >
            <FiX size={16} />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Bengali Name (nameBn) <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={nameBn}
              onChange={e => setNameBn(e.target.value)}
              placeholder="e.g. কবিতা"
              className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              English Name (nameEn) <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={nameEn}
              onChange={e => setNameEn(e.target.value)}
              placeholder="e.g. Poetry"
              className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Parent Category (Optional)
            </label>
            <select
              value={parentId}
              onChange={e => setParentId(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-primary"
            >
              <option value="">None (Top-level Category)</option>
              {availableParents.map(cat => (
                <option key={cat.id} value={cat.id}>
                  {cat.depth > 0 ? '↳ ' : ''}
                  {cat.nameBn}
                  {cat.nameEn && cat.nameEn !== cat.nameBn
                    ? ` (${cat.nameEn})`
                    : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Category Image (Optional)
            </label>
            <div className="flex items-center gap-3">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-slate-300">
                {imageUrl ? (
                  <img src={imageUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <FiImage size={22} />
                )}
              </span>
              <div className="flex flex-col gap-1.5">
                <label
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 ${
                    uploading ? 'pointer-events-none opacity-60' : ''
                  }`}
                >
                  <FiImage size={13} />
                  {uploading ? 'Uploading…' : imageUrl ? 'Change image' : 'Upload image'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleImage}
                    disabled={uploading}
                    className="hidden"
                  />
                </label>
                {imageUrl && !uploading && (
                  <button
                    type="button"
                    onClick={() => setImageUrl('')}
                    className="text-left text-[11px] font-semibold text-rose-600 hover:underline"
                  >
                    Remove image
                  </button>
                )}
              </div>
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
              Square image works best (e.g. 400×400). JPG, PNG or WebP, up to 4 MB.
            </p>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || uploading}
            className="rounded-lg bg-primary px-4 py-2 text-xs font-bold text-dark hover:bg-primary-hover disabled:opacity-50"
          >
            {saving
              ? 'Saving...'
              : isEdit
                ? 'Update Category'
                : 'Create Category'}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ---------- Categories Panel ---------- */

export function CategoriesPanel({ categories, loading, onAdd, onEdit, onDelete }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Book Categories
          </h3>
          <p className="text-xs text-slate-500">
            Manage parent and child categories used across the catalog.
          </p>
        </div>
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-bold text-dark transition hover:bg-primary-hover"
        >
          <FiFolderPlus size={14} />
          Add Category
        </button>
      </div>

      {loading ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <tbody>
              <TableSkeletonRows rows={5} columns={6} />
            </tbody>
          </table>
        </div>
      ) : categories.length === 0 ? (
        <div className="px-5 py-12 text-center">
          <p className="text-sm font-medium text-slate-700">No categories yet</p>
          <p className="mt-1 text-xs text-slate-400">
            Create your first book category to organize the catalog.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-500">
              <tr>
                <th className="px-5 py-3">Bengali Name</th>
                <th className="px-5 py-3">English Name</th>
                <th className="px-5 py-3">Slug</th>
                <th className="px-5 py-3">Parent</th>
                <th className="px-5 py-3 text-center" title="Published books">
                  Published books
                </th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {categories.map(cat => (
                <tr key={cat.id} className="hover:bg-slate-50/60">
                  <td className="px-5 py-3 font-medium text-slate-900">
                    <span className="inline-flex items-center gap-2">
                      {cat.depth > 0 && (
                        <span className="text-slate-400">↳</span>
                      )}
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100 text-slate-300">
                        {cat.imageUrl ? (
                          <img src={cat.imageUrl} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <FiImage size={14} />
                        )}
                      </span>
                      {cat.nameBn}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-slate-700">{cat.nameEn}</td>
                  <td className="px-5 py-3 font-mono text-xs text-slate-500">
                    {cat.slug || '—'}
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-600">
                    {cat.parentName || 'Top-level'}
                  </td>
                  <td className="px-5 py-3 text-center font-semibold text-slate-700">
                    {cat.bookCount}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      {cat.slug && (
                        <a
                          href={`/categories/${encodeURIComponent(cat.slug)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                          title="View on the website"
                          aria-label={`View ${cat.nameBn} on the website`}
                        >
                          <FiExternalLink size={15} />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => onEdit(cat)}
                        className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                        title="Edit category"
                        aria-label={`Edit ${cat.nameBn}`}
                      >
                        <FiEdit2 size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(cat)}
                        className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
                        title="Delete category"
                        aria-label={`Delete ${cat.nameBn}`}
                      >
                        <FiTrash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
