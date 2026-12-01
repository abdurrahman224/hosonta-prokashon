import { useMemo } from 'react';
import {
  FiArrowRight,
  FiBookOpen,
  FiCheckCircle,
  FiClipboard,
  FiFileText,
  FiMessageCircle,
  FiMessageSquare,
  FiPhoneCall,
  FiUserCheck,
} from 'react-icons/fi';
import { Link } from 'react-router-dom';
import StatusBadge from '../../../components/dashboard/StatusBadge';
import { useAuth } from '../../../features/auth/useAuth';
import { useChat } from '../../../features/chat/useChat';
import { useData } from '../../../features/data/useData';
import { getStoredManuscripts } from '../../../utils/authorStorage';
import { getTodayFollowUpStats } from '../../../utils/followUpStorage';
import {
  getActivityLog,
  getStoredBooks,
  getStoredMagazines,
  getStoredMessages,
} from '../../../utils/moderationStorage';
import { getAuthorApplications } from '../../../utils/userStorage';

export default function ModeratorDashboard() {
  const { currentUser } = useAuth();
  const { reviews = [] } = useData();
  const { totalStaffUnreadCount } = useChat();

  const {
    pendingBooks,
    pendingManuscripts,
    pendingReviewsCount,
    reportedReviewsCount,
    pendingMagazines,
    openMessagesCount,
    pendingApplications,
    followUpStats,
    recentActivities,
  } = useMemo(() => {
    const books = getStoredBooks();
    const manuscripts = getStoredManuscripts();
    const magazines = getStoredMagazines();
    const messages = getStoredMessages();
    const applications = getAuthorApplications();
    const activity = getActivityLog();
    const todayFollowUps = getTodayFollowUpStats(currentUser?.id);

    return {
      pendingBooks: books.filter(b => b.status === 'pending'),
      pendingManuscripts: manuscripts.filter(m =>
        ['submitted', 'screening', 'in_review', 'resubmitted'].includes(
          m.status,
        ),
      ),
      pendingReviewsCount: reviews.filter(r => r.status === 'pending').length,
      reportedReviewsCount: reviews.filter(r => Boolean(r.reported)).length,
      pendingMagazines: magazines.filter(m => m.status === 'pending'),
      openMessagesCount: messages.filter(m => m.status === 'open').length,
      pendingApplications: applications.filter(a => a.status === 'pending'),
      followUpStats: todayFollowUps,
      recentActivities: [...activity].reverse().slice(0, 6),
    };
  }, [currentUser?.id, reviews]);

  const cards = [
    {
      label: 'Book Review Queue',
      value: pendingBooks.length,
      note: 'Awaiting approval',
      icon: FiBookOpen,
      to: '/dashboard/book-review',
    },
    {
      label: 'Manuscripts Queue',
      value: pendingManuscripts.length,
      note: 'In editorial review',
      icon: FiClipboard,
      to: '/dashboard/manuscripts',
    },
    {
      label: 'Review Moderation',
      value: pendingReviewsCount + reportedReviewsCount,
      note: `${reportedReviewsCount} reported · ${pendingReviewsCount} pending`,
      icon: FiFileText,
      to: '/dashboard/review-moderation',
    },
    {
      label: 'Magazine Reviews',
      value: pendingMagazines.length,
      note: 'Pending submissions',
      icon: FiFileText,
      to: '/dashboard/magazine-review',
    },
    {
      label: 'Messages & Live Chat',
      value: openMessagesCount + totalStaffUnreadCount,
      note: `${totalStaffUnreadCount} unread live chats`,
      icon: FiMessageCircle,
      to: '/dashboard/live-chat',
    },
    {
      label: "Today's Follow-Ups",
      value: `${followUpStats.completed}/${followUpStats.dailyTarget}`,
      note: `${followUpStats.remaining} remaining today`,
      icon: FiPhoneCall,
      to: '/dashboard/follow-ups',
    },
  ];

  const queueItems = [
    {
      title: 'Book Submissions Waiting Review',
      count: pendingBooks.length,
      to: '/dashboard/book-review',
      cta: 'Open Queue',
    },
    {
      title: 'Manuscripts Requiring Editorial Decision',
      count: pendingManuscripts.length,
      to: '/dashboard/manuscripts',
      cta: 'Review Manuscripts',
    },
    {
      title: 'Reader Reviews & Reports',
      count: pendingReviewsCount + reportedReviewsCount,
      to: '/dashboard/review-moderation',
      cta: 'Moderate Reviews',
    },
    {
      title: 'Pending Author Applications',
      count: pendingApplications.length,
      to: '/dashboard/authors?tab=applications',
      cta: 'Review Applications',
    },
    {
      title: 'Open Customer Inquiries',
      count: openMessagesCount,
      to: '/dashboard/message-moderation',
      cta: 'Open Inquiries',
    },
  ];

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
          <Link
            to="/dashboard/live-chat"
            className="inline-flex items-center gap-1.5 rounded-lg border border-dark/15 bg-white px-3.5 py-2 text-xs font-semibold text-dark transition hover:bg-slate-50"
          >
            <FiMessageSquare size={14} />
            Live Chat
          </Link>
          <Link
            to="/dashboard/follow-ups"
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-dark transition hover:bg-primary-hover"
          >
            <FiPhoneCall size={14} />
            Start Follow-Ups
          </Link>
        </div>
      </div>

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
                {card.value}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-slate-500">
                {card.note}
              </p>
            </Link>
          );
        })}
      </div>

      {/* Moderation Work Queues + Pending Books / Activity */}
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
                    {item.count} item{item.count === 1 ? '' : 's'} pending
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
            {pendingManuscripts.slice(0, 3).map(ms => (
              <div
                key={ms.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 px-3 py-2"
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
              </div>
            ))}

            {pendingApplications.slice(0, 2).map(app => (
              <div
                key={app.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 px-3 py-2"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <FiUserCheck size={14} className="shrink-0 text-slate-400" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-dark">
                      {app.name}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      Author Application
                    </p>
                  </div>
                </div>
                <StatusBadge status={app.status} />
              </div>
            ))}

            {pendingManuscripts.length === 0 &&
              pendingApplications.length === 0 && (
                <p className="py-6 text-center text-xs text-slate-500">
                  All manuscripts and applications are up to date.
                </p>
              )}
          </div>

          {recentActivities.length > 0 && (
            <div className="mt-4 border-t border-slate-100 pt-3">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Recent Moderation Activity
              </p>
              <div className="space-y-1.5">
                {recentActivities.slice(0, 3).map(act => (
                  <div
                    key={act.id}
                    className="flex items-center justify-between text-xs text-slate-600"
                  >
                    <span className="truncate capitalize">
                      {act.action} {act.entity} #{act.entityId}
                    </span>
                    <span className="shrink-0 text-[11px] text-slate-400">
                      {act.createdAt
                        ? new Date(act.createdAt).toLocaleDateString('en-GB', {
                            day: '2-digit',
                            month: 'short',
                          })
                        : ''}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
