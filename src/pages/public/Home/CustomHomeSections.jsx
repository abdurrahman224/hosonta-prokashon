import { useEffect, useState } from 'react';
import BookSection from './BookSection';
import { storefrontApi } from '../../../features/storefront/storefrontApi';
import { usePublicSettings } from '../../../hooks/usePublicSettings';

function CustomHomeSections() {
  const settings = usePublicSettings();
  const sections = Array.isArray(settings.home_sections?.sections)
    ? settings.home_sections.sections
    : [];
  const [loadedSections, setLoadedSections] = useState([]);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let active = true;
    const enabled = sections.filter(
      section => section.enabled !== false && section.source !== 'popular',
    );
    if (enabled.length === 0) {
      setLoadedSections([]);
      setLoadError('');
      return () => {
        active = false;
      };
    }
    setLoadError('');

    Promise.all(
      enabled.map(async (section, index) => {
        const source = section.source || 'category';
        const sort =
          source === 'popular'
            ? 'popular'
            : 'newest';
        const response = await storefrontApi.getStoreBooks({
          page: 1,
          limit: source === 'category' ? 48 : Math.max(48, section.limit || 20),
          sort,
          categoryId: source === 'category' ? section.categoryId : '',
        });
        let items = Array.isArray(response?.data) ? response.data : [];

        if (source === 'preorder') {
          items = items.filter(
            book => String(book.availability || '').toUpperCase() === 'PRE_ORDER',
          );
        }

        return {
          id: `${source}-${section.categoryId || 'all'}-${index}`,
          title: String(section.title || '').trim(),
          source,
          categoryId: section.categoryId || '',
          limit: Math.max(1, Math.min(48, Number(section.limit) || 20)),
          items: items.slice(0, Math.max(1, Math.min(48, Number(section.limit) || 20))),
        };
      }),
    )
      .then(rows => {
        if (!active) return;
        setLoadedSections(rows.filter(row => row.title && row.items.length));
        setLoadError('');
      })
      .catch(error => {
        if (!active) return;
        setLoadedSections([]);
        setLoadError(error.message || 'Homepage book sections could not be loaded.');
      });

    return () => {
      active = false;
    };
  }, [settings.home_sections]);

  return (
    <>
      {loadError && (
        <p role="alert" className="mx-auto max-w-7xl px-4 py-3 text-sm text-red-700">
          {loadError}
        </p>
      )}
      {loadedSections.map(section => {
        const to =
          section.source === 'category'
            ? `/categories/${encodeURIComponent(section.categoryId)}`
            : section.source === 'popular'
              ? '/books?sort=popular'
              : section.source === 'preorder'
                ? '/books?sort=new'
                : '/books';
        return (
          <BookSection
            key={section.id}
            title={section.title}
            to={to}
            items={section.items}
          />
        );
      })}
    </>
  );
}

export default CustomHomeSections;
