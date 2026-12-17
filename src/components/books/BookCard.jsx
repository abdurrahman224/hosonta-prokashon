import { useState } from 'react';
import { FiBookOpen, FiHeart, FiShoppingCart } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import { useCart } from '../../features/cart/useCart';
import { useWishlist } from '../../features/wishlist/useWishlist';
import { motion } from 'framer-motion';
import useFormat from '../../hooks/useFormat';
import { getBookPath } from '../../utils/bookSlug';
import { getBookPricing } from '../../utils/bookHelpers';

const styles = {
  default: {
    badge: 'left-2.5 top-2.5 px-2.5 py-0.5 text-[11px]',
    wish: 'right-2.5 top-2.5 p-2 text-base',
    body: 'p-3.5',
    title: 'text-sm sm:text-[15px]',
    author: 'mt-0.5 text-xs',
    rating: 'mt-2 flex text-sm',
    footer: 'pt-3',
    price: 'text-base',
    cart: 'gap-1.5 px-3 py-2 text-xs sm:text-sm',
    cartLabel: '',
  },
  compact: {
    badge:
      'left-1.5 top-1.5 px-1.5 py-0.5 text-[10px] sm:left-2 sm:top-2 sm:px-2 sm:text-[11px]',
    wish: 'right-1.5 top-1.5 p-1.5 text-sm sm:right-2 sm:top-2 sm:p-2 sm:text-base',
    body: 'p-2.5 sm:p-3',
    title: 'text-xs sm:text-sm',
    author: 'mt-0.5 text-[11px] sm:text-xs',
    rating: 'mt-1 hidden text-xs sm:flex',
    footer: 'pt-2 sm:pt-2.5',
    price: 'text-sm sm:text-base',
    cart: 'p-2 text-sm sm:p-2.5',
    cartLabel: 'hidden',
  },
};

function BookCard({ book, compact = false }) {
  const [failedCoverUrl, setFailedCoverUrl] = useState('');
  const { addToCart } = useCart();
  const { isInWishlist, toggleWishlist } = useWishlist();
  const { formatCurrency, formatNumber } = useFormat();
  const outOfStock = Number(book.stock ?? 0) <= 0;
  const wished = isInWishlist(book.id);
  const s = compact ? styles.compact : styles.default;
  const { originalPrice, sellingPrice, discountPercent, hasDiscount } = getBookPricing(book);

  const handleCart = () => {
    const result = addToCart(book);
    if (result.success) toast.success('কার্টে যোগ হয়েছে।');
    else toast.error(result.message);
  };

  const handleWishlist = async () => {
    const result = await toggleWishlist(book.id, book);
    if (!result.success) toast.error(result.message);
    else
      toast.success(
        result.added ? 'উইশলিস্টে যোগ হয়েছে।' : 'উইশলিস্ট থেকে সরানো হয়েছে।',
      );
  };

  return (
    <motion.article
      whileHover={{ y: -8 }}
      whileTap={{ scale: 0.985 }}
      transition={{ duration: 0.2 }}
      className="group/card relative flex h-full flex-col overflow-hidden rounded-xl border border-white/20 bg-black shadow-sm transition-shadow duration-300 hover:shadow-xl"
    >
      <div className="relative aspect-[3/4] overflow-hidden bg-dark-gray">
        {book.cover && failedCoverUrl !== book.cover ? (
          <img
            src={book.cover}
            alt={book.title?.bn || book.title}
            width="400"
            height="533"
            loading="lazy"
            onError={() => setFailedCoverUrl(book.cover)}
            className={`h-full w-full object-cover ${
              outOfStock ? 'opacity-60 grayscale' : ''
            }`}
          />
        ) : (
          <div
            role="img"
            aria-label={`${book.title?.bn || book.title} - প্রচ্ছদ পাওয়া যায়নি`}
            className="flex h-full w-full items-center justify-center bg-cream text-primary-hover"
          >
            <FiBookOpen aria-hidden="true" className="text-4xl" />
          </div>
        )}

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-black/20 to-transparent" />

        {hasDiscount && (
          <span
            className={`pointer-events-none absolute z-10 inline-flex items-center rounded-full bg-red-600 font-bold text-white shadow-sm ${s.badge}`}
          >
            {formatNumber(discountPercent)}% ডিসকাউন্ট
          </span>
        )}

        {outOfStock && (
          <span className="absolute bottom-3 left-3 rounded-full bg-dark/80 px-3 py-1 text-xs font-medium text-white">
            স্টকে নেই
          </span>
        )}

        <button
          type="button"
          onClick={handleWishlist}
          aria-label={wished ? 'উইশলিস্ট থেকে সরান' : 'উইশলিস্টে যোগ করুন'}
          className={`absolute z-10 rounded-full bg-white/95 shadow-sm transition hover:scale-110 ${s.wish} ${
            wished ? 'text-red-500' : 'text-dark'
          }`}
        >
          <FiHeart className={wished ? 'fill-current' : ''} />
        </button>
      </div>

      <div className={`flex flex-1 flex-col bg-black text-white ${s.body}`}>
        <h3
          className={`font-heading text-sm  leading-snug  truncate  ${s.title}`}
        >
          <Link
            to={getBookPath(book)}
            className="text-white transition-colors group-hover/card:text-primary hover:text-primary after:absolute after:inset-0 after:content-['']"
          >
            {book.title?.bn || book.title}
          </Link>
        </h3>
        <p className={`truncate text-white/80 transition-colors group-hover/card:text-primary ${s.author}`}>
          {book.author?.bn || book.author}
        </p>
        {/* <div className={`items-center gap-2 ${s.rating}`}>
          {ratingStats.total > 0 ? (
            <>
              <StarRating value={ratingStats.average} size="text-sm" />
              <span className="text-dark-muted">({ratingStats.total})</span>
            </>
          ) : (
            <span className="text-dark-muted">নতুন</span>
          )}
        </div> */}

        <div
          className={`mt-auto flex items-center justify-between gap-1.5 ${s.footer}`}
        >
          <div className="flex flex-wrap items-baseline gap-x-1.5">
            <span className={`font-heading font-bold text-white transition-colors group-hover/card:text-primary ${s.price}`}>
              {formatCurrency(sellingPrice)}
            </span>
            {hasDiscount && (
              <span className="text-[11px] text-white/60 line-through transition-colors group-hover/card:text-primary sm:text-xs">
                {formatCurrency(originalPrice)}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleCart}
            disabled={outOfStock}
            aria-label={outOfStock ? 'স্টকে নেই' : 'কার্টে যোগ করুন'}
            className={`relative z-10 inline-flex shrink-0 items-center rounded-lg bg-primary font-semibold text-dark transition hover:scale-105 disabled:cursor-not-allowed disabled:bg-dark/10 disabled:text-dark-muted disabled:hover:scale-100 ${s.cart}`}
          >
            <FiShoppingCart />
            <span className={s.cartLabel}>কার্টে নিন</span>
          </button>
        </div>
      </div>
    </motion.article>
  );
}

export default BookCard;
