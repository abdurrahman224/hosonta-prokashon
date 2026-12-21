import { useEffect, useState } from 'react';
import BookSection from './BookSection';
import { storefrontApi } from '../../../features/storefront/storefrontApi';

function BestSellerSection() {
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let active = true;
    storefrontApi
      .getStoreBooks({ page: 1, limit: 48, sort: 'popular' })
      .then(response => {
        if (!active) return;
        setItems(Array.isArray(response?.data) ? response.data : []);
        setLoadError('');
      })
      .catch(error => {
        if (!active) return;
        setItems([]);
        setLoadError(error.message || 'বেস্টসেলার বই লোড করা যায়নি।');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      {loadError && (
        <p role="alert" className="mx-auto max-w-7xl px-4 py-3 text-sm text-red-700">
          {loadError}
        </p>
      )}
      <BookSection
        title="বেস্টসেলার"
        to="/books?sort=popular"
        items={items}
        loading={isLoading}
      />
    </>
  );
}

export default BestSellerSection;
