import { useEffect, useState } from 'react';
import BookSection from './BookSection';
import { storefrontApi } from '../../../features/storefront/storefrontApi';

function BestSellersSection() {
  const [apiBooks, setApiBooks] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    storefrontApi
      .getStoreBooks({ page: 1, limit: 20, sort: 'popular' })
      .then(res => {
        if (!active) return;
        const rows = Array.isArray(res?.data) ? res.data : [];
        setApiBooks(rows);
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
    <BookSection
      title="বেস্ট সেলার বই"
      to="/books?sort=rating-high"
      items={apiBooks}
      loading={isLoading}
    />
  );
}

export default BestSellersSection;
