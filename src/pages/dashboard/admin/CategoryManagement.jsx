import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { FiExternalLink, FiFolder, FiImage, FiLayers } from 'react-icons/fi';
import ConfirmModal from '../../../components/dashboard/ConfirmModal';
import PageHeader from '../../../components/dashboard/PageHeader';
import {
  CategoriesPanel,
  CategoryFormModal,
} from '../../../components/dashboard/categories/CategoryParts';
import { booksApi, flattenCategories } from '../../../features/dashboard/books/booksApi';

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20 text-dark">
        <Icon size={18} />
      </span>
      <div>
        <p className="text-xl font-bold text-slate-900">{value}</p>
        <p className="text-xs text-slate-500">{label}</p>
      </div>
    </div>
  );
}

/** Dashboard → Categories: the categories shown on the website's category page. */
export default function CategoryManagement() {
  const [tree, setTree] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const [reloadKey, setReloadKey] = useState(0);
  const load = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    let active = true;
    booksApi
      .getCategories()
      .then((res) => {
        if (!active) return;
        setTree(res?.data || []);
        setError('');
      })
      .catch((err) => active && setError(err?.message || 'Failed to load categories.'))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const all = useMemo(() => flattenCategories(tree), [tree]);
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return all;
    return all.filter((cat) =>
      [cat.nameBn, cat.nameEn, cat.slug, cat.parentName].some((value) =>
        String(value || '').toLowerCase().includes(q),
      ),
    );
  }, [all, search]);

  const stats = useMemo(
    () => ({
      total: all.length,
      topLevel: all.filter((cat) => !cat.parentId).length,
      withImage: all.filter((cat) => cat.imageUrl).length,
    }),
    [all],
  );

  const confirmDelete = async () => {
    if (!deleting) return;
    const target = deleting;
    setDeleting(null);
    try {
      await booksApi.deleteCategory(target.id);
      toast.success(`Category "${target.nameBn}" deleted.`);
      load();
    } catch (err) {
      toast.error(err?.message || 'Failed to delete category.');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Categories"
        description="Book categories shown on the website's category page and used in book forms."
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat icon={FiLayers} label="Categories" value={stats.total} />
        <Stat icon={FiFolder} label="Top-level categories" value={stats.topLevel} />
        <Stat icon={FiImage} label="With an image" value={stats.withImage} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or slug…"
          aria-label="Search categories"
          className="h-10 w-full max-w-sm rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-500"
        />
        <a
          href="/categories"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
        >
          <FiExternalLink size={14} /> Open the public category page
        </a>
      </div>

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              load();
            }}
            className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold"
          >
            Retry
          </button>
        </div>
      )}

      <CategoriesPanel
        categories={visible}
        loading={loading}
        onAdd={() => setEditing({})}
        onEdit={(cat) => setEditing(cat)}
        onDelete={(cat) => setDeleting(cat)}
      />

      <ConfirmModal
        isOpen={Boolean(deleting)}
        title="Delete Category?"
        message={`Are you sure you want to delete category "${deleting?.nameBn}"? Categories that still have books or sub-categories cannot be deleted.`}
        confirmLabel="Delete Category"
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />

      {editing && (
        <CategoryFormModal
          category={editing.id ? editing : null}
          parentOptions={all}
          onClose={() => setEditing(null)}
          onSaved={load}
        />
      )}
    </div>
  );
}
