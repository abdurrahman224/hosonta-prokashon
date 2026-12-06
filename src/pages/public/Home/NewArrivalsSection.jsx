import { useEffect, useState } from 'react';
import BookSection from './BookSection';
import { storefrontApi } from '../../../features/storefront/storefrontApi';

function NewArrivalsSection() {
  const [apiBooks, setApiBooks] = useState([]);

  useEffect(() => {
    let active = true;
    storefrontApi
      .getStoreBooks({ page: 1, limit: 20, sort: 'newest' })
      .then(res => {
        if (!active) return;
        const rows = Array.isArray(res?.data) ? res.data : [];
        setApiBooks(rows);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <BookSection
      title="নতুন বইয়ের সম্ভার"
      to="/books?sort=new"
      items={apiBooks}
    />
  );
}

export default NewArrivalsSection;
