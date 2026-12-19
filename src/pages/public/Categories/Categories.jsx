import { useEffect, useState } from 'react';
import { FiBookOpen } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import { storefrontApi } from '../../../features/storefront/storefrontApi';

function Categories() {
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    storefrontApi
      .getCategories()
      .then(res => {
        if (!active) return;
        const list = Array.isArray(res?.flat) && res.flat.length
          ? res.flat
          : Array.isArray(res?.data)
            ? res.data
            : [];
        setItems(
          list.map(cat => {
            const label = cat.nameBn || cat.nameEn || cat.slug;
            return {
              id: cat.id || label,
              name: label,
              count: Number(cat.bookCount ?? 0),
              image: cat.imageUrl || null,
              to: `/categories/${encodeURIComponent(cat.slug || label)}`,
            };
          }),
        );
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="bg-cream">
      <main className="mx-auto max-w-7xl px-4 py-8 md:px-8 md:py-12">
        <div className="mb-6">
          <p className="text-sm font-semibold uppercase tracking-widest text-primary-hover">
            বিষয়ভিত্তিক বই
          </p>
          <h1 className="mt-2 font-heading text-3xl font-bold text-dark md:text-4xl">
            সব বিষয়
          </h1>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4">
            {Array.from({ length: 8 }, (_, index) => (
              <div
                key={index}
                className="h-36 animate-pulse rounded-xl border border-dark/10 bg-white/70"
              />
            ))}
          </div>
        ) : items.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4">
            {items.map(item => (
              <Link
                key={item.id}
                to={item.to}
                className="group flex min-h-36 flex-col items-center justify-center rounded-xl border border-dark/10 bg-white px-3 py-5 text-center shadow-sm transition hover:-translate-y-1 hover:border-primary hover:shadow-md"
              >
                {item.image ? (
                  <img
                    src={item.image}
                    alt=""
                    loading="lazy"
                    className="h-16 w-16 rounded-full object-cover ring-1 ring-dark/10 transition group-hover:ring-primary"
                  />
                ) : (
                  <span className="flex h-10 w-10 items-center justify-center rounded-full border border-primary/50 text-primary-hover transition group-hover:bg-primary group-hover:text-dark">
                    <FiBookOpen />
                  </span>
                )}
                <h2 className="mt-3 min-h-10 font-heading text-sm font-semibold leading-5 text-dark sm:text-base">
                  {item.name}
                </h2>
                <p className="mt-1 text-xs text-dark-muted">
                  {item.count}টি বই
                </p>
              </Link>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-dark/20 bg-white px-6 py-14 text-center text-dark-muted">
            কোনো বিষয় পাওয়া যায়নি।
          </div>
        )}
      </main>
    </div>
  );
}

export default Categories;
