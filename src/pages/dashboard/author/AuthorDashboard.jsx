import { useMemo } from 'react';
import {
  FiArrowRight,
  FiBookOpen,
  FiFileText,
  FiMessageSquare,
  FiPlus,
  FiStar,
} from 'react-icons/fi';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import StatusBadge from '../../../components/dashboard/StatusBadge';
import { useAuth } from '../../../features/auth/useAuth';
import { useData } from '../../../features/data/useData';
import {
  getStoredBooks,
  getStoredManuscripts,
} from '../../../utils/authorStorage';
import {
  getCommittedAmount,
  getPaymentRequests,
} from '../../../utils/paymentStorage';

const formatTaka = value => `৳${Number(value || 0).toLocaleString('en-US')}`;

const monthlyTrend = [
  { month: 'Jan', copies: 84 },
  { month: 'Feb', copies: 112 },
  { month: 'Mar', copies: 96 },
  { month: 'Apr', copies: 148 },
  { month: 'May', copies: 135 },
  { month: 'Jun', copies: 174 },
];

export default function AuthorDashboard() {
  const { currentUser } = useAuth();
  const { reviews = [] } = useData();

  const {
    myBooks,
    publishedCount,
    totalSold,
    totalEarned,
    availableBalance,
    myManuscripts,
    activeManuscriptsCount,
    myReviewsCount,
  } = useMemo(() => {
    const allBooks = getStoredBooks();
    const owned = allBooks.filter(
      b => String(b.authorId) === String(currentUser?.id),
    );
    const effectiveBooks = owned.length > 0 ? owned : allBooks.slice(0, 4);
    const bookIdSet = new Set(effectiveBooks.map(b => String(b.id)));

    const published = effectiveBooks.filter(
      b => b.status === 'published' || !b.status,
    ).length;

    const sold = effectiveBooks.reduce(
      (sum, b) => sum + Number(b.soldCopies || 0),
      0,
    );
    const earned = effectiveBooks.reduce(
      (sum, b) =>
        sum + Number(b.soldCopies || 0) * Number(b.royaltyPerCopy || 45),
      0,
    );

    const requests = getPaymentRequests(currentUser?.id);
    const committed = getCommittedAmount(requests);
    const balance = Math.max(0, earned - committed);

    const allManuscripts = getStoredManuscripts();
    const ownedManuscripts = allManuscripts.filter(
      m =>
        String(m.authorId) === String(currentUser?.id) ||
        m.authorName === currentUser?.name,
    );
    const activeMs = ownedManuscripts.filter(m =>
      ['submitted', 'screening', 'in_review', 'resubmitted'].includes(m.status),
    ).length;

    const bookReviews = reviews.filter(r => bookIdSet.has(String(r.bookId)));

    return {
      myBooks: effectiveBooks,
      publishedCount: published,
      totalSold: sold,
      totalEarned: earned,
      availableBalance: balance,
      myManuscripts: ownedManuscripts,
      activeManuscriptsCount: activeMs,
      myReviewsCount: bookReviews.length,
    };
  }, [currentUser?.id, currentUser?.name, reviews]);

  const stats = [
    {
      label: 'Published Books',
      value: publishedCount,
      to: '/dashboard/my-books',
      color: 'bg-amber-700 border-amber-800',
    },
    {
      label: 'Total Copies Sold',
      value: totalSold.toLocaleString('en-US'),
      to: '/dashboard/sales',
      color: 'bg-sky-700 border-sky-800',
    },
    {
      label: 'Total Royalty Earned',
      value: formatTaka(totalEarned),
      to: '/dashboard/sales',
      color: 'bg-emerald-700 border-emerald-800',
    },
    {
      label: 'Available Balance',
      value: formatTaka(availableBalance),
      to: '/dashboard/sales',
      color: 'bg-indigo-700 border-indigo-800',
    },
    {
      label: 'Active Manuscripts',
      value: activeManuscriptsCount,
      to: '/dashboard/manuscripts/new',
      color: 'bg-rose-700 border-rose-800',
    },
    {
      label: 'Reader Reviews',
      value: myReviewsCount,
      to: '/dashboard/book-reviews',
      color: 'bg-teal-700 border-teal-800',
    },
  ];

  const topBooks = useMemo(
    () =>
      [...myBooks]
        .sort((a, b) => Number(b.soldCopies || 0) - Number(a.soldCopies || 0))
        .slice(0, 5),
    [myBooks],
  );

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-dark/10 bg-white p-4 sm:p-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-dark-muted">
            Author Overview
          </p>
          <h2 className="mt-0.5 font-heading text-xl font-bold text-dark sm:text-2xl">
            Welcome back, {currentUser?.name}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/dashboard/manuscripts/new"
            className="inline-flex items-center gap-1.5 rounded-lg border border-dark/15 bg-white px-3.5 py-2 text-xs font-semibold text-dark transition hover:bg-slate-50"
          >
            <FiFileText size={14} />
            Submit Manuscript
          </Link>
          <Link
            to="/dashboard/books/new"
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-dark transition hover:bg-primary-hover"
          >
            <FiPlus size={14} />
            Add Book
          </Link>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        {stats.map(item => (
          <Link
            key={item.label}
            to={item.to}
            className={`rounded-xl border p-4 text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${item.color}`}
          >
            <p className="truncate text-xs font-medium text-white/85">
              {item.label}
            </p>
            <p className="mt-2 truncate font-heading text-xl font-bold sm:text-2xl">
              {item.value}
            </p>
          </Link>
        ))}
      </div>

      {/* Chart + Top Books */}
      <div className="grid gap-4 lg:grid-cols-5">
        <section className="rounded-xl border border-dark/10 bg-white p-4 lg:col-span-3">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h3 className="font-heading text-base font-bold text-dark">
                Monthly Book Sales Trend
              </h3>
              <p className="text-xs text-dark-muted">
                Estimated copies sold over recent months
              </p>
            </div>
            <Link
              to="/dashboard/sales"
              className="inline-flex items-center gap-1 text-xs font-semibold text-dark hover:underline"
            >
              Full Analytics <FiArrowRight size={13} />
            </Link>
          </div>
          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={monthlyTrend}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <CartesianGrid
                  stroke="#E5E7EB"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="month"
                  tick={{ fill: '#6B7280', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#6B7280', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ stroke: '#CBD5E1', strokeDasharray: '3 3' }}
                  contentStyle={{
                    borderRadius: 8,
                    border: '1px solid #E5E7EB',
                    boxShadow: 'none',
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="copies"
                  stroke="#334155"
                  strokeWidth={2}
                  fill="#94A3B8"
                  fillOpacity={0.12}
                  dot={false}
                  activeDot={{ r: 4, fill: '#334155', stroke: '#fff' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-dark/10 bg-white p-4 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h3 className="font-heading text-base font-bold text-dark">
                My Top Books
              </h3>
              <p className="text-xs text-dark-muted">Ranked by copies sold</p>
            </div>
            <Link
              to="/dashboard/my-books"
              className="inline-flex items-center gap-1 text-xs font-semibold text-dark hover:underline"
            >
              View All <FiArrowRight size={13} />
            </Link>
          </div>

          <div className="space-y-2.5">
            {topBooks.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                No books found yet.
              </p>
            ) : (
              topBooks.map(book => {
                const earned =
                  Number(book.soldCopies || 0) *
                  Number(book.royaltyPerCopy || 45);
                return (
                  <div
                    key={book.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-dark">
                        {book.title}
                      </p>
                      <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500">
                        <span>{Number(book.soldCopies || 0)} sold</span>
                        <span>·</span>
                        <StatusBadge status={book.status || 'published'} />
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-bold text-dark">
                      {formatTaka(earned)}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Bottom: Manuscripts + Quick Links */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-dark/10 bg-white p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="font-heading text-base font-bold text-dark">
              Recent Manuscripts
            </h3>
            <Link
              to="/dashboard/manuscripts/new"
              className="text-xs font-semibold text-dark hover:underline"
            >
              Submit New
            </Link>
          </div>
          {myManuscripts.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              No manuscript submissions yet.
            </p>
          ) : (
            <div className="space-y-2">
              {myManuscripts.slice(0, 4).map(ms => (
                <div
                  key={ms.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-dark">
                      {ms.title}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {ms.category || 'Manuscript'}
                    </p>
                  </div>
                  <StatusBadge status={ms.status} />
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-dark/10 bg-white p-4">
          <h3 className="font-heading text-base font-bold text-dark">
            Author Shortcuts
          </h3>
          <p className="mt-0.5 text-xs text-dark-muted">
            Manage your catalog, guidelines, and reader feedback.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <Link
              to="/dashboard/my-books"
              className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-xs font-semibold text-dark transition hover:bg-slate-50"
            >
              <FiBookOpen size={14} /> My Books
            </Link>
            <Link
              to="/dashboard/book-reviews"
              className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-xs font-semibold text-dark transition hover:bg-slate-50"
            >
              <FiMessageSquare size={14} /> Book Reviews
            </Link>
            <Link
              to="/dashboard/publishing-terms"
              className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-xs font-semibold text-dark transition hover:bg-slate-50"
            >
              <FiFileText size={14} /> Publishing Terms
            </Link>
            <Link
              to="/dashboard/profile"
              className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-xs font-semibold text-dark transition hover:bg-slate-50"
            >
              <FiStar size={14} /> Author Profile
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
