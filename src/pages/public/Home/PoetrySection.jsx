import { useEffect, useState } from 'react';
import BookSection from './BookSection';
import { storefrontApi } from '../../../features/storefront/storefrontApi';
import { getBookCategories } from '../../../utils/bookHelpers';

function PoetrySection() {
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    storefrontApi
      .getStoreBooks({ page: 1, limit: 48, sort: 'newest' })
      .then(res => {
        if (!active) return;
        const rows = Array.isArray(res?.data) ? res.data : [];
        const matched = rows.filter(book =>
          getBookCategories(book).some(cat => {
            const lower = cat.toLowerCase();
            return (
              lower.includes('কবিতা') ||
              lower.includes('কাব্য') ||
              lower.includes('poetry')
            );
          }),
        );
        setItems(matched);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return <BookSection title="কবিতা" to="/books" items={items} loading={isLoading} />;
}

export default PoetrySection;
