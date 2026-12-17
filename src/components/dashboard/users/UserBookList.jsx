import { FiBook, FiHeart, FiShoppingCart } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import { formatCurrency } from '../../../utils/format';

function fmtDate(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function StockTag({ book }) {
  if (book.status && book.status !== 'PUBLISHED') {
    return (
      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">
        Not on sale
      </span>
    );
  }
  const stock = Number(book.stock ?? 0);
  return stock > 0 ? (
    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
      {stock} in stock
    </span>
  ) : (
    <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
      Out of stock
    </span>
  );
}

/**
 * Books in a customer's cart or wishlist (from GET /users/:id).
 * `type` is "cart" (shows quantity and total) or "wishlist".
 */
export default function UserBookList({ items = [], type }) {
  const isCart = type === 'cart';
  const rows = items.filter((item) => item?.book);

  if (rows.length === 0) {
    const Icon = isCart ? FiShoppingCart : FiHeart;
    return (
      <div className="py-12 text-center text-slate-400">
        <Icon className="mx-auto text-4xl text-slate-300" />
        <p className="mt-2 text-sm">
          {isCart ? 'The cart is empty.' : 'No books saved to the wishlist.'}
        </p>
        {isCart && (
          <p className="mt-1 text-xs">
            The cart is saved when the customer is signed in on the website.
          </p>
        )}
      </div>
    );
  }

  const total = rows.reduce(
    (sum, item) => sum + Number(item.book.salePrice ?? item.book.price ?? 0) * Number(item.quantity || 1),
    0,
  );

  return (
    <div className="space-y-3">
      {isCart && (
        <p className="text-sm text-slate-600">
          {rows.length} book{rows.length > 1 ? 's' : ''} ·{' '}
          {rows.reduce((sum, item) => sum + Number(item.quantity || 0), 0)} copies · cart value{' '}
          <span className="font-bold text-slate-900">{formatCurrency(total)}</span>
        </p>
      )}
      <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
        {rows.map((item) => {
          const { book } = item;
          const price = Number(book.salePrice ?? book.price ?? 0);
          return (
            <li key={book.id} className="flex items-center gap-3 px-3 py-2.5">
              {book.coverImageUrl ? (
                <img
                  src={book.coverImageUrl}
                  alt=""
                  className="h-14 w-10 shrink-0 rounded border border-slate-100 object-cover"
                />
              ) : (
                <span className="flex h-14 w-10 shrink-0 items-center justify-center rounded bg-slate-100 text-slate-400">
                  <FiBook size={16} />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <Link
                  to={`/books/${encodeURIComponent(book.slug || book.id)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="block truncate text-sm font-semibold text-slate-800 hover:text-blue-600"
                >
                  {book.title}
                </Link>
                <p className="truncate text-xs text-slate-500">{book.authorName}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                  <StockTag book={book} />
                  <span>
                    {isCart ? 'Updated' : 'Saved'} {fmtDate(item.updatedAt || item.createdAt)}
                  </span>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-sm font-bold text-slate-900">{formatCurrency(price)}</p>
                {isCart && (
                  <p className="text-xs text-slate-500">
                    × {item.quantity} = {formatCurrency(price * Number(item.quantity || 1))}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
