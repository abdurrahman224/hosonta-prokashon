import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FiArrowRight,
  FiBookOpen,
  FiCheckCircle,
  FiClipboard,
  FiFileText,
  FiMessageCircle,
  FiMessageSquare,
  FiPhoneCall,
  FiRefreshCw,
  FiUserCheck,
} from 'react-icons/fi';
import { Link } from 'react-router-dom';
import Skeleton from '../../../components/common/Skeleton';
import StatusBadge from '../../../components/dashboard/StatusBadge';
import { FEATURES, isFeatureEnabled } from '../../../config/features';
import { useAuth } from '../../../features/auth/useAuth';
import { useStaffChatSummary } from '../../../features/chat/useStaffChatSummary';
import { booksApi } from '../../../features/dashboard/books/booksApi';
import { moderatorApi } from '../../../features/dashboard/moderator/moderatorApi';

export default function ModeratorDashboard() {
  const { currentUser } = useAuth();
  const { supportUnread: totalStaffUnreadCount } = useStaffChatSummary();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [queues, setQueues] = useState({
    pendingManuscripts: 0,
    pendingReviews: 0,
    reportedReviews: 0,
    pendingMagazines: 0,
    pendingAuthorApplications: 0,
    openInquiries: 0,
  });
  const [bookSubmissions, setBookSubmissions] = useState([]);
  const [manuscripts, setManuscripts] = useState([]);
  const [applications, setApplications] = useState([]);
  const [followUpStats, setFollowUpStats] = useState({
    completed: 0,
    dailyTarget: 0,
    remaining: 0,
  });

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    const currentYear = new Date().getFullYear();

    const [dashboardRes, booksRes, manuscriptsRes, appsRes, followUpRes] =
      await Promise.allSettled([
        moderatorApi.getDashboardOverview(currentYear),
        booksApi.getBookSubmissions({ page: 1, limit: 20 }),
        moderatorApi.getManuscripts({ page: 1, limit: 20 }),
        moderatorApi.getAuthorApplications({ page: 1, limit: 20 }),
        moderatorApi.getFollowUpStats(),
      ]);

    if (followUpRes.status === 'fulfilled') {
      setFollowUpStats(followUpRes.value);
    }

    const errors = [];

    if (dashboardRes.status === 'fulfilled') {
      const q = dashboardRes.value?.data?.queues || {};
      setQueues({
        pendingManuscripts: Number(q.pendingManuscripts ?? 0),
        pendingReviews: Number(q.pendingReviews ?? 0),
        reportedReviews: Number(q.reportedReviews ?? 0),
        pendingMagazines: Number(q.pendingMagazines ?? 0),
        pendingAuthorApplications: Number(q.pendingAuthorApplications ?? 0),
        openInquiries: Number(q.openInquiries ?? 0),
      });
    } else {
      errors.push(
        dashboardRes.reason?.message || 'Failed to load dashboard queues.',
      );
    }

    if (booksRes.status === 'fulfilled') {
      setBookSubmissions(
        Array.isArray(booksRes.value?.data) ? booksRes.value.data : [],
      );
    }

    if (manuscriptsRes.status === 'fulfilled') {
      setManuscripts(
        Array.isArray(manuscriptsRes.value?.data)
          ? manuscriptsRes.value.data
          : [],
      );
    }

    if (appsRes.status === 'fulfilled') {
      setApplications(
        Array.isArray(appsRes.value?.data) ? appsRes.value.data : [],
      );
    }

    if (errors.length > 0) {
      setError(errors[0]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadOverview();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadOverview]);

  const pendingBookCount = useMemo(
    () =>
      bookSubmissions.filter(
        b => String(b.status || '').toUpperCase() === 'PENDING',
      ).length,
    [bookSubmissions],
  );

  const pendingManuscriptsList = useMemo(
    () =>
      manuscripts.filter(m =>
        [
          'SUBMITTED',
          'SCREENING',
          'IN_REVIEW',
          'REVISION_REQUESTED',
          'RESUBMITTED',
        ].includes(String(m.status || '').toUpperCase()),
      ),
    [manuscripts],
  );

  const pendingApplicationsList = useMemo(
    () =>
      applications.filter(
        a => String(a.status || '').toUpperCase() === 'PENDING',
      ),
    [applications],
  );


  const pendingManuscriptsCount =
    queues.pendingManuscripts || pendingManuscriptsList.length;
  const pendingApplicationsCount =
    queues.pendingAuthorApplications || pendingApplicationsList.length;
  const totalReviewsQueue =
    Number(queues.pendingReviews || 0) + Number(queues.reportedReviews || 0);

  const cards = [
    {
      label: 'Book Review Queue',
      value: pendingBookCount,
      note: 'Awaiting approval',
      icon: FiBookOpen,
      to: '/dashboard/book-review',
    },
    {
      label: 'Manuscripts Queue',
      value: pendingManuscriptsCount,
      note: 'In editorial review',
      icon: FiClipboard,
      to: '/dashboard/manuscripts',
    },
    {
      label: 'Review Moderation',
      value: totalReviewsQueue,
      note: `${queues.reportedReviews} reported · ${queues.pendingReviews} pending`,
      icon: FiFileText,
      to: '/dashboard/review-moderation',
    },
    {
      label: 'Magazine Reviews',
      value: queues.pendingMagazines,
      note: 'Pending submissions',
      icon: FiFileText,
      to: '/dashboard/magazine-review',
    },
    {
      label: 'Messages & Live Chat',
      value: queues.openInquiries + totalStaffUnreadCount,
      note: `${queues.openInquiries} open inquiries`,
      icon: FiMessageCircle,
      to: '/dashboard/live-chat',
      feature: 'messaging',
    },
    {
      label: "Today's Follow-Ups",
      value: `${followUpStats.completed}/${followUpStats.dailyTarget}`,
      note: `${followUpStats.remaining} remaining today`,
      icon: FiPhoneCall,
      to: '/dashboard/follow-ups',
    },
  ].filter(card => isFeatureEnabled(card.feature));

  const queueItems = [
    {
      title: 'Book Submissions Waiting Review',
      count: pendingBookCount,
      to: '/dashboard/book-review',
      cta: 'Open Queue',
    },
    {
      title: 'Manuscripts Requiring Editorial Decision',
      count: pendingManuscriptsCount,
      to: '/dashboard/manuscripts',
      cta: 'Review Manuscripts',
    },
    {
      title: 'Reader Reviews & Reports',
      count: totalReviewsQueue,
      to: '/dashboard/review-moderation',
      cta: 'Moderate Reviews',
    },
    {
      title: 'Pending Author Applications',
      count: pendingApplicationsCount,
      to: '/dashboard/authors?tab=applications',
      cta: 'Review Applications',
    },
    {
      title: 'Open Customer Inquiries',
      count: queues.openInquiries,
      to: '/dashboard/live-chat',
      cta: 'Open Inquiries',
      feature: 'messaging',
    },
  ].filter(item => isFeatureEnabled(item.feature));

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-dark/10 bg-white p-4 sm:p-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-dark-muted">
            Moderator Overview
          </p>
          <h2 className="mt-0.5 font-heading text-xl font-bold text-dark sm:text-2xl">
            Welcome, {currentUser?.name}
          </h2>
          <p className="mt-0.5 text-xs text-dark-muted">
            Monitor review queues, manuscript screening, reader follow-ups, and live customer support.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadOverview}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-dark/15 bg-white px-3 py-2 text-xs font-semibold text-dark transition hover:bg-slate-50 disabled:opacity-60"
          >
            <FiRefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
          {FEATURES.messaging && (
            <Link
              to="/dashboard/live-chat"
              className="inline-flex items-center gap-1.5 rounded-lg border border-dark/15 bg-white px-3.5 py-2 text-xs font-semibold text-dark transition hover:bg-slate-50"
            >
              <FiMessageSquare size={14} />
              Live Chat
            </Link>
          )}
          <Link
            to="/dashboard/follow-ups"
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-dark transition hover:bg-primary-hover"
          >
            <FiPhoneCall size={14} />
            Start Follow-Ups
          </Link>
        </div>
      </div>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadOverview}
            className="rounded-lg bg-rose-600 px-3 py-1 font-semibold text-white hover:bg-rose-700"
          >
            Retry
          </button>
        </div>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        {cards.map(card => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              to={card.to}
              className="group rounded-xl border border-dark/10 bg-white p-3.5 transition hover:border-primary/60 sm:p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-xs text-dark-muted">{card.label}</p>
                <Icon
                  size={15}
                  className="shrink-0 text-slate-400 transition group-hover:text-dark"
                />
              </div>
              <p className="mt-1.5 truncate font-heading text-lg font-bold text-dark sm:text-xl">
                {loading && card.label !== "Today's Follow-Ups"
                  ? <Skeleton className="h-6 w-16 bg-slate-200/80" />
                  : card.value}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-slate-500">
                {card.note}
              </p>
            </Link>
          );
        })}
      </div>

      {/* Moderation Work Queues + Pending Manuscripts & Applications */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-dark/10 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="font-heading text-base font-bold text-dark">
                Moderation Work Queue
              </h3>
              <p className="text-xs text-dark-muted">
                Priority tasks across publishing and community review
              </p>
            </div>
            <FiCheckCircle className="text-slate-400" size={18} />
          </div>

          <div className="space-y-2.5">
            {queueItems.map(item => (
              <div
                key={item.title}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50/70 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-dark">
                    {item.title}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {loading ? (
                      <Skeleton className="mt-1 h-3.5 w-20 bg-slate-200/80" />
                    ) : (
                      <>
                        {item.count} item{item.count === 1 ? '' : 's'} pending
                      </>
                    )}
                  </p>
                </div>
                <Link
                  to={item.to}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-dark transition hover:bg-slate-100"
                >
                  {item.cta}
                  <FiArrowRight size={12} />
                </Link>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-dark/10 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="font-heading text-base font-bold text-dark">
                Pending Manuscripts &amp; Applications
              </h3>
              <p className="text-xs text-dark-muted">
                Latest items awaiting editorial verification
              </p>
            </div>
            <Link
              to="/dashboard/manuscripts"
              className="text-xs font-semibold text-dark hover:underline"
            >
              View All
            </Link>
          </div>

          <div className="space-y-2">
            {pendingManuscriptsList.slice(0, 3).map(ms => (
              <Link
                key={ms.id}
                to="/dashboard/manuscripts"
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 px-3 py-2 transition hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-dark">
                    {ms.title}
                  </p>
                  <p className="truncate text-[11px] text-slate-500">
                    Manuscript · {ms.authorName || 'Author'}
                  </p>
                </div>
                <StatusBadge status={ms.status} />
              </Link>
            ))}

            {pendingApplicationsList.slice(0, 3).map(app => {
              const applicantName =
                app.fullName || app.applicant?.name || 'Applicant';
              const genreOrEmail =
                app.primaryGenre ||
                app.email ||
                app.applicant?.email ||
                'Author Application';
              return (
                <Link
                  key={app.id}
                  to="/dashboard/authors?tab=applications"
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 px-3 py-2 transition hover:bg-slate-50"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <FiUserCheck
                      size={14}
                      className="shrink-0 text-slate-400"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-dark">
                        {applicantName}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        Author Application · {genreOrEmail}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={app.status} />
                </Link>
              );
            })}

            {!loading &&
              pendingManuscriptsList.length === 0 &&
              pendingApplicationsList.length === 0 && (
                <p className="py-6 text-center text-xs text-slate-500">
                  All manuscripts and applications are up to date.
                </p>
              )}

            {loading &&
              pendingManuscriptsList.length === 0 &&
              pendingApplicationsList.length === 0 && (
                <div aria-hidden="true" className="space-y-2 py-1">
                  {Array.from({ length: 4 }, (_, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 px-3 py-2.5">
                      <div className="flex-1 space-y-1.5">
                        <Skeleton className="h-3.5 w-2/3 bg-slate-200/80" />
                        <Skeleton className="h-3 w-1/2 bg-slate-200/80" />
                      </div>
                      <Skeleton className="h-5 w-16 rounded-full bg-slate-200/80" />
                    </div>
                  ))}
                </div>
              )}
          </div>
        </section>
      </div>
    </div>
  );
}
