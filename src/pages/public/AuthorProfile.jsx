import { useEffect, useMemo, useState } from 'react';
import {
  FiArrowLeft,
  FiUsers,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import { Link, useParams } from 'react-router-dom';
import { AuthorProfileSkeleton } from '../../components/common/Skeleton';
import { extractAuthorsFromBooks, storefrontApi } from '../../features/storefront/storefrontApi';
import AuthorProfileContent from './Authors/AuthorProfileContent';
import { getAuthorSlug } from '../../utils/authorSlug';

function AuthorProfile() {
  const { slug } = useParams();
  const decodedSlug = decodeURIComponent(slug ?? '').trim().toLowerCase();
  const [isLoading, setIsLoading] = useState(true);
  const [storeBooks, setStoreBooks] = useState([]);
  const [authorDetails, setAuthorDetails] = useState(null);
  const [publicAuthorNotFound, setPublicAuthorNotFound] = useState(false);

  useEffect(() => {
    let active = true;
    storefrontApi
      .getStoreBooks({ page: 1, limit: 100, sort: 'newest' })
      .then(res => {
        if (!active) return;
        setStoreBooks(Array.isArray(res?.data) ? res.data : []);
      })
      .catch(error => {
        if (active) toast.error(error.message || 'Failed to load author books.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const liveAuthors = useMemo(
    () => extractAuthorsFromBooks(storeBooks),
    [storeBooks],
  );

  const author = useMemo(
    () =>
      liveAuthors.find(
        item =>
          String(item.id).toLowerCase() === decodedSlug ||
          String(item.slug || '').toLowerCase() === decodedSlug ||
          String(item.name || '').toLowerCase() === decodedSlug ||
          String(getAuthorSlug(item, liveAuthors)).toLowerCase() === decodedSlug,
      ) || null,
    [decodedSlug, liveAuthors],
  );

  useEffect(() => {
    // Authors without an approved profile are keyed by name; there is no
    // public profile to fetch for them, so skip the request instead of a 404.
    if (!author?.id || !author.hasProfile) {
      setAuthorDetails(null);
      setPublicAuthorNotFound(false);
      return undefined;
    }
    let active = true;
    setAuthorDetails(null);
    setPublicAuthorNotFound(false);
    storefrontApi
      .getPublicAuthorById(author.id)
      .then(response => {
        if (!active) return;
        if (response?.data) {
          setAuthorDetails(response.data);
        } else {
          setPublicAuthorNotFound(true);
        }
      })
      .catch(error => {
        if (!active) return;
        if (error?.status === 404) {
          setPublicAuthorNotFound(true);
          return;
        }
        toast.error(error.message || 'Failed to load author profile.');
      });
    return () => {
      active = false;
    };
  }, [author?.id, author?.hasProfile]);

  if (isLoading) {
    return <AuthorProfileSkeleton />;
  }

  if (!author || publicAuthorNotFound) return <AuthorNotFound />;

  const authorBooks = Array.isArray(authorDetails?.books)
    ? authorDetails.books
    : storeBooks.filter(book => {
        const key = String(book.authorId || book.authorName || book.author || '');
        return key === String(author.id) || String(book.authorName || book.author) === String(author.name);
      });

  return (
    <AuthorProfileContent
      author={{
        ...author,
        ...(authorDetails || {}),
        photo: authorDetails ? authorDetails.imageUrl || '' : author.photo,
      }}
      books={authorBooks}
    />
  );
}

function AuthorNotFound() {
  return (
    <main className="flex min-h-[65vh] items-center justify-center bg-cream px-5 py-20 text-center">
      <div>
        <FiUsers className="mx-auto text-5xl text-primary-hover" />
        <h1 className="mt-5 font-heading text-4xl font-bold text-dark">
          লেখক পাওয়া যায়নি
        </h1>
        <p className="mt-3 text-lg text-dark-muted">
          লেখকের লিংকটি সঠিক নয় অথবা প্রোফাইলটি আর উপলব্ধ নেই।
        </p>
        <Link
          to="/authors"
          className="mt-6 inline-flex items-center gap-2 font-semibold text-dark transition hover:text-primary-hover"
        >
          <FiArrowLeft /> লেখকদের তালিকায় ফিরুন
        </Link>
      </div>
    </main>
  );
}

export default AuthorProfile;
