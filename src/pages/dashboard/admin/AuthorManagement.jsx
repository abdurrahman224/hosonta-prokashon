import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  FiArrowLeft,
  FiBookOpen,
  FiCheck,
  FiCheckCircle,
  FiClock,
  FiCopy,
  FiDollarSign,
  FiEdit2,
  FiEye,
  FiFileText,
  FiPrinter,
  FiUser,
  FiUsers,
  FiX,
} from 'react-icons/fi';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Pagination from '../../../components/common/Pagination';
import InvoiceWatermark from '../../../components/common/InvoiceWatermark';
import Skeleton from '../../../components/common/Skeleton';
import DataTable from '../../../components/dashboard/DataTable';
import PageHeader from '../../../components/dashboard/PageHeader';
import StatusBadge from '../../../components/dashboard/StatusBadge';
import { useAuth } from '../../../features/auth/useAuth';
import { useAdmin } from '../../../features/dashboard/admin/useAdmin';
import { useModerator } from '../../../features/dashboard/moderator/useModerator';
import { adminApi } from '../../../features/dashboard/admin/adminApi';
import { booksApi } from '../../../features/dashboard/books/booksApi';
import {
  getUploadedFileUrl,
  uploadsApi,
} from '../../../features/uploads/uploadsApi';
import { PERMISSIONS, ROLES } from '../../../utils/roles';
import { getKpiTone } from '../../../utils/statCardTones';

const formatDate = iso =>
  new Date(iso).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

const formatTime = iso =>
  new Date(iso).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });

const MAX_AUTHOR_PHOTO_SIZE = 5 * 1024 * 1024;
const ALLOWED_AUTHOR_PHOTO_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

function AuthorProfileEditor({ author, onSaved }) {
  const [form, setForm] = useState(() => ({
    avatarUrl: author.user?.avatarUrl ?? author.avatarUrl ?? author.photo ?? '',
    bio: author.bio || '',
    facebookUrl: author.facebookUrl || '',
    instagramUrl: author.instagramUrl || '',
    websiteUrl: author.websiteUrl || '',
  }));
  const [avatarChanged, setAvatarChanged] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const handleUpload = async event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!ALLOWED_AUTHOR_PHOTO_TYPES.has(file.type)) {
      toast.error('Choose a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > MAX_AUTHOR_PHOTO_SIZE) {
      toast.error('The photo must be 5 MB or smaller.');
      return;
    }

    setUploading(true);
    try {
      const response = await uploadsApi.uploadImage(file);
      setForm(current => ({
        ...current,
        avatarUrl: getUploadedFileUrl(response),
      }));
      setAvatarChanged(true);
    } catch (error) {
      toast.error(error.message || 'Failed to upload photo.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async event => {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await adminApi.updateAuthorProfile(author.id, {
        bio: form.bio.trim(),
        facebookUrl: form.facebookUrl.trim(),
        instagramUrl: form.instagramUrl.trim(),
        websiteUrl: form.websiteUrl.trim(),
        ...(avatarChanged
          ? { avatarUrl: form.avatarUrl.trim() || null }
          : {}),
      });
      const savedAvatar =
        response?.data?.user?.avatarUrl ??
        (avatarChanged ? form.avatarUrl.trim() || '' : form.avatarUrl);
      setForm(current => ({ ...current, avatarUrl: savedAvatar || '' }));
      setAvatarChanged(false);
      toast.success('Author profile updated.');
      onSaved();
    } catch (error) {
      toast.error(error.message || 'Failed to update author profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs"
    >
      <div>
        <h2 className="font-heading text-lg font-semibold text-slate-900">
          Edit author profile
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Update the author photo, biography, and social links.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        {form.avatarUrl ? (
          <img
            src={form.avatarUrl}
            alt=""
            className="h-16 w-16 rounded-xl border border-slate-200 object-cover"
          />
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-slate-100 text-xl font-semibold text-slate-500">
            {String(author.name || 'A').charAt(0).toUpperCase()}
          </div>
        )}
        <label className="cursor-pointer rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
          {uploading ? 'Uploading…' : 'Upload photo'}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleUpload}
            disabled={uploading}
            className="sr-only"
          />
        </label>
        {form.avatarUrl && (
          <button
            type="button"
            onClick={() => {
              setForm(current => ({ ...current, avatarUrl: '' }));
              setAvatarChanged(true);
            }}
            className="text-sm font-medium text-red-600 hover:text-red-700"
          >
            Remove photo
          </button>
        )}
      </div>
      <label className="block space-y-1.5">
        <span className="text-sm font-medium text-slate-700">Biography</span>
        <textarea
          value={form.bio}
          onChange={event =>
            setForm(current => ({ ...current, bio: event.target.value }))
          }
          maxLength={300}
          rows={4}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-primary"
        />
        <span className="text-xs text-slate-500">{form.bio.length}/300</span>
      </label>
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ['facebookUrl', 'Facebook URL'],
          ['instagramUrl', 'Instagram URL'],
          ['websiteUrl', 'Website URL'],
        ].map(([field, label]) => (
          <label key={field} className="block space-y-1.5">
            <span className="text-sm font-medium text-slate-700">{label}</span>
            <input
              type="url"
              value={form[field]}
              onChange={event =>
                setForm(current => ({
                  ...current,
                  [field]: event.target.value,
                }))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </label>
        ))}
      </div>
      <button
        type="submit"
        disabled={saving || uploading}
        className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
      >
        {saving ? 'Saving…' : 'Save profile'}
      </button>
    </form>
  );
}

const formatCurrency = value => {
  const num = Number(value || 0);
  return `৳${num.toLocaleString('en-US', {
    maximumFractionDigits: 2,
  })}`;
};

const formatTaka = formatCurrency;

// Admin payout transitions allowed by PATCH /payouts/:id. Other statuses are final.
const PAYOUT_NEXT_STATUSES = {
  Pending: ['Approved', 'Rejected'],
  Approved: ['Paid', 'Rejected'],
};

function payoutStatusOptions(currentStatus) {
  return [currentStatus, ...(PAYOUT_NEXT_STATUSES[currentStatus] || [])];
}

function CopyableAccountNumber({ account, className = '' }) {
  const [copied, setCopied] = useState(false);

  if (!account) return <span className="text-slate-400">—</span>;

  const handleCopy = e => {
    e.stopPropagation();
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(account);
    } else {
      const textarea = document.createElement('textarea');
      textarea.value = account;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
      } catch (err) {
        console.error('Copy failed:', err);
      }
      document.body.removeChild(textarea);
    }
    setCopied(true);
    toast.success(`কপি করা হয়েছে: ${account}`);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`inline-flex items-center gap-1.5 ${className}`}>
      <span className="font-mono text-xs font-semibold text-slate-800 select-all tracking-wider">
        {account}
      </span>
      <button
        type="button"
        onClick={handleCopy}
        title={copied ? 'Copied!' : 'Copy Account Number'}
        className={`inline-flex h-6 w-6 items-center justify-center rounded-md transition ${
          copied
            ? 'bg-emerald-50 text-emerald-600'
            : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
        }`}
      >
        {copied ? <FiCheck size={13} className="text-emerald-600" /> : <FiCopy size={13} />}
      </button>
    </div>
  );
}

export default function AuthorManagement() {
  const { can, currentUser } = useAuth();
  const {
    authors: apiAuthors,
    authorsSummary,
    selectedAuthor,
    authorsStatus,
    authorsError,
    loadAuthors,
    loadAuthorsSummary,
    loadAuthorById,
    changeAuthorStatus,
  } = useAdmin();
  const {
    authorApplications: applications,
    authorApplicationsMeta,
    applicationsStatus,
    loadAuthorApplications,
    reviewApplication,
  } = useModerator();
  const [appsPage, setAppsPage] = useState(1);
  const [appsLimit, setAppsLimit] = useState(20);
  const [searchParams, setSearchParams] = useSearchParams();
  const { id: routeAuthorId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (can(PERMISSIONS.AUTHORS_READ)) {
      loadAuthors({ page: 1, limit: 20 }).catch(() => {});
      loadAuthorsSummary().catch(() => {});
    }
  }, [can, loadAuthors, loadAuthorsSummary]);

  useEffect(() => {
    loadAuthorApplications({ page: appsPage, limit: appsLimit }).catch(() => {});
  }, [appsLimit, appsPage, loadAuthorApplications]);

  useEffect(() => {
    if (routeAuthorId && can(PERMISSIONS.AUTHORS_READ)) {
      loadAuthorById(routeAuthorId).catch(() => {});
    }
  }, [can, loadAuthorById, routeAuthorId]);

  const isAllUsersRoute = location.pathname.startsWith('/dashboard/all-users/authors');
  const getAuthorUrl = authorId =>
    isAllUsersRoute
      ? `/dashboard/all-users/authors/${authorId}`
      : `/dashboard/authors/${authorId}`;
  const backUrl = isAllUsersRoute
    ? '/dashboard/all-users/authors'
    : '/dashboard/authors';

  // Tab state synced with URL query (?tab=directory | applications | payouts)
  const tabParam = searchParams.get('tab');
  const validTabs = ['directory', 'applications', 'payouts'];
  const activeTab = validTabs.includes(tabParam) ? tabParam : 'directory';

  const handleTabChange = tabKey => {
    setSearchParams({ tab: tabKey });
  };

  // -------------------------------------------------------------
  // 1. DATA: Verified Authors (API)
  // -------------------------------------------------------------
  const visibleAuthors = useMemo(
    () => (can(PERMISSIONS.AUTHORS_READ) ? apiAuthors : []),
    [apiAuthors, can],
  );

  const handleAuthorStatusChange = async (authorId, nextStatus) => {
    try {
      await changeAuthorStatus(authorId, nextStatus);
      toast.success(`Author status updated to ${nextStatus}.`);
      loadAuthorsSummary().catch(() => {});
    } catch (err) {
      toast.error(err?.message || 'Failed to update author status.');
    }
  };

  // -------------------------------------------------------------
  // 2. DATA: Author Applications (API)
  // -------------------------------------------------------------
  const [rejectingApp, setRejectingApp] = useState(null);
  const [selectedApplication, setSelectedApplication] = useState(null);
  const [appFeedback, setAppFeedback] = useState('');
  const [reviewingAppId, setReviewingAppId] = useState(null);

  const normalizedApplications = useMemo(
    () =>
      applications.map(item => ({
        ...item,
        displayName: item.fullName || item.applicant?.name || 'Applicant',
        displayEmail: item.email || item.applicant?.email || '',
        displayUserId: item.applicant?.id || item.userId || item.id,
        displayIdentity: item.introduction || item.shortBio || item.primaryGenre || 'N/A',
        displaySample: item.writingSample || item.motivation || 'No sample provided',
      })),
    [applications],
  );

  const decideApplication = async (application, status, customNote = '') => {
    if (!can(PERMISSIONS.AUTHOR_APPLICATIONS_REVIEW)) {
      toast.error('Permission denied to review applications.');
      return;
    }
    const noteToSend =
      String(customNote || '').trim() ||
      (status === 'REJECTED' ? appFeedback.trim() : 'Approved');
    setReviewingAppId(application.id);
    try {
      await reviewApplication({
        id: application.id,
        status,
        reviewNote: noteToSend,
      });
      setRejectingApp(null);
      setSelectedApplication(null);
      setAppFeedback('');
      loadAuthorApplications({ page: appsPage, limit: appsLimit }).catch(() => {});
      loadAuthorsSummary().catch(() => {});
      if (status === 'APPROVED') {
        loadAuthors({ page: 1, limit: 20 }).catch(() => {});
      }
      toast.success(
        status === 'APPROVED'
          ? 'Author application approved successfully.'
          : 'Author application rejected.',
      );
    } catch (err) {
      toast.error(err?.message || 'Failed to review application.');
    } finally {
      setReviewingAppId(null);
    }
  };

  // -------------------------------------------------------------
  // 3. DATA: Author Payouts & Royalties
  // -------------------------------------------------------------
  const [payoutRequests, setPayoutRequests] = useState([]);
  const [payoutFilterTab, setPayoutFilterTab] = useState('all');
  const [selectedPayout, setSelectedPayout] = useState(null);
  const [invoicePayout, setInvoicePayout] = useState(null);
  const [payoutActionModal, setPayoutActionModal] = useState(null); // { type: 'approve' | 'reject' | 'pay', request }
  const [payoutAdminNote, setPayoutAdminNote] = useState('');
  const [directPayModalOpen, setDirectPayModalOpen] = useState(false);
  const [directPayForm, setDirectPayForm] = useState({
    amount: '',
    method: 'Cash',
    account: '',
    note: '',
  });

  const reloadPayouts = useCallback(async () => {
    const requests = await adminApi.getPayouts();
    setPayoutRequests(requests);
    return requests;
  }, []);

  // Check admin/finance permissions
  const canViewPayouts =
    can(PERMISSIONS.MANAGE_USERS) || currentUser?.role === ROLES.ADMIN;

  // Per-book royalty rows from GET /admin/royalties/books (real sales).
  const [royaltyBooks, setRoyaltyBooks] = useState([]);
  const [royaltyTotals, setRoyaltyTotals] = useState({ totalRoyalty: 0 });
  const reloadBooks = useCallback(async () => {
    if (!canViewPayouts) return;
    try {
      const response = await adminApi.getBookRoyalties({ page: 1, limit: 100 });
      setRoyaltyBooks(Array.isArray(response?.data) ? response.data : []);
      setRoyaltyTotals({ totalRoyalty: Number(response?.meta?.totalRoyalty || 0) });
    } catch (error) {
      toast.error(error.message || 'Failed to load book royalties.');
    }
  }, [canViewPayouts]);

  useEffect(() => {
    const timer = window.setTimeout(reloadBooks, 0);
    return () => window.clearTimeout(timer);
  }, [reloadBooks]);

  // Book royalty editing dialog state & author detail tab
  const [editingBookRoyalty, setEditingBookRoyalty] = useState(null);
  const [authorDetailTab, setAuthorDetailTab] = useState('books'); // 'books' | 'payouts'

  // Royalty is earned per sold copy: unit price x royaltyRate% (see royalty.service).
  const authorCommissions = useMemo(
    () =>
      royaltyBooks.map(book => {
        const price = Number(book.salePrice ?? book.price ?? 0);
        const commissionPercent = Number(book.royaltyRate || 0);
        return {
          id: book.id,
          title: book.title,
          cover: book.coverImageUrl || '',
          author: book.author?.name || 'Author',
          authorId: book.author?.id || null,
          category: book.category?.nameBn || book.category?.nameEn || 'General',
          status: book.status,
          price,
          units: Number(book.copiesSold || 0),
          royaltyType: 'percentage',
          commissionPercent,
          commissionPerCopy: Number(((price * commissionPercent) / 100).toFixed(2)),
          fixedAmount: 0,
          authorCommission: Number(book.authorCommission || 0),
          totalSales: Number(book.totalSales || 0),
        };
      }),
    [royaltyBooks],
  );

  const handleUpdateBookRoyalty = async ({ bookId, percent }) => {
    const royaltyRate = Math.min(100, Math.max(0, Number(percent) || 0));
    try {
      await booksApi.updateBook(bookId, { royaltyRate });
      await reloadBooks();
      setEditingBookRoyalty(null);
      toast.success('Book royalty rate updated successfully.');
    } catch (error) {
      toast.error(error.message || 'Failed to update royalty rate.');
    }
  };

  // Authors with real API Royalty Earnings & Payable Dues
  const authorsWithStats = useMemo(() => {
    return visibleAuthors.map(author => {
      const royalty = author.royalty || {};
      const totalEarned = Number(royalty.earned || 0);
      const paidAmount = Number(royalty.paid || 0);
      const totalDue = Number(royalty.due || 0);
      const pendingAmount = Number(royalty.pendingWithdraw || 0);

      return {
        ...author,
        photo: author.avatarUrl || '',
        booksCount: Number(author.publishedBooksCount ?? 0),
        totalEarned,
        paidAmount,
        pendingAmount,
        totalDue,
      };
    });
  }, [visibleAuthors]);

  // Current author if visiting /dashboard/authors/:id (uses fresh GET /authors/:id response when available)
  const currentAuthor = useMemo(() => {
    if (!routeAuthorId) return null;
    const raw =
      selectedAuthor && String(selectedAuthor.id) === String(routeAuthorId)
        ? selectedAuthor
        : authorsWithStats.find(a => String(a.id) === String(routeAuthorId));
    if (!raw) return null;
    const royalty = raw.royalty || {};
    return {
      ...raw,
      photo: raw.avatarUrl || raw.user?.avatarUrl || raw.photo || '',
      booksCount: Number(raw.publishedBooksCount ?? raw.booksCount ?? 0),
      totalEarned: Number(royalty.earned ?? raw.totalEarned ?? 0),
      paidAmount: Number(royalty.paid ?? raw.paidAmount ?? 0),
      totalDue: Number(royalty.due ?? raw.totalDue ?? 0),
      pendingAmount: Number(royalty.pendingWithdraw ?? raw.pendingAmount ?? 0),
    };
  }, [authorsWithStats, routeAuthorId, selectedAuthor]);

  // Selected author's books list
  const authorBooksList = useMemo(() => {
    if (!currentAuthor) return [];
    return authorCommissions.filter(
      b =>
        String(b.authorId) === String(currentAuthor.id) ||
        b.author?.trim().toLowerCase() === currentAuthor.name?.trim().toLowerCase(),
    );
  }, [currentAuthor, authorCommissions]);

  // Selected author's payout and payment history
  const authorPayoutHistory = useMemo(() => {
    if (!currentAuthor) return [];
    return payoutRequests.filter(
      r =>
        String(r.userId) === String(currentAuthor.id) ||
        r.authorName?.trim().toLowerCase() === currentAuthor.name?.trim().toLowerCase(),
    );
  }, [currentAuthor, payoutRequests]);

  // Overall KPI counts
  const pendingAppsCount = useMemo(
    () => applications.filter(a => String(a.status || '').toUpperCase() === 'PENDING').length,
    [applications],
  );

  const pendingPayoutsCount = useMemo(
    () => payoutRequests.filter(r => r.status?.toLowerCase() === 'pending').length,
    [payoutRequests],
  );

  const payoutStats = useMemo(() => {
    const pendingTotal = payoutRequests
      .filter(r => r.status?.toLowerCase() === 'pending')
      .reduce((sum, r) => sum + r.amount, 0);

    const paidTotal = payoutRequests
      .filter(r => ['paid', 'completed'].includes(r.status?.toLowerCase()))
      .reduce((sum, r) => sum + r.amount, 0);

    // Server total covers every book, not only the rows loaded on this page.
    const totalRoyalties = royaltyTotals.totalRoyalty;

    return {
      pendingTotal,
      paidTotal,
      totalRoyalties,
    };
  }, [payoutRequests, royaltyTotals]);

  // Filtered payout requests by tab
  const filteredPayoutRequests = useMemo(() => {
    if (payoutFilterTab === 'all') return payoutRequests;
    if (payoutFilterTab === 'paid') {
      return payoutRequests.filter(r => ['paid', 'completed'].includes(r.status?.toLowerCase()));
    }
    return payoutRequests.filter(r => r.status?.toLowerCase() === payoutFilterTab.toLowerCase());
  }, [payoutRequests, payoutFilterTab]);

  // Payout tabs config
  const payoutTabsConfig = useMemo(() => {
    const all = payoutRequests.length;
    const pending = payoutRequests.filter(r => r.status?.toLowerCase() === 'pending').length;
    const approved = payoutRequests.filter(r => r.status?.toLowerCase() === 'approved').length;
    const paid = payoutRequests.filter(r => ['paid', 'completed'].includes(r.status?.toLowerCase())).length;
    const rejected = payoutRequests.filter(r => r.status?.toLowerCase() === 'rejected').length;
    const cancelled = payoutRequests.filter(r => r.status?.toLowerCase() === 'cancelled').length;

    return [
      { key: 'all', label: `All Requests (${all})` },
      { key: 'pending', label: `Pending (${pending})` },
      { key: 'approved', label: `Approved (${approved})` },
      { key: 'paid', label: `Paid (${paid})` },
      { key: 'rejected', label: `Rejected (${rejected})` },
      { key: 'cancelled', label: `Cancelled (${cancelled})` },
    ];
  }, [payoutRequests]);

  const handlePayoutStatusChange = async (requestId, newStatus, note = '') => {
    const normalized = newStatus?.toLowerCase() === 'completed' ? 'Paid' : newStatus;
    try {
      await adminApi.updatePayout({
        id: requestId,
        status: normalized,
        adminNote: note,
      });
      const updatedList = await reloadPayouts();
      setPayoutActionModal(null);
      setPayoutAdminNote('');
      toast.success(`Payment request marked as ${normalized}.`);
      if (normalized?.toLowerCase() === 'paid') {
        const targetReq = updatedList.find(r => String(r.id) === String(requestId));
        if (targetReq) setInvoicePayout(targetReq);
      }
    } catch (error) {
      toast.error(error.message || 'Failed to update payout request.');
    }
  };

  const handleDirectAuthorPaySubmit = e => {
    e.preventDefault();
    toast.error('Direct payouts are not supported by the configured API.');
  };

  const getPayoutStatusSelectClass = val => {
    switch (val) {
      case 'Paid':
        return 'border-emerald-200 bg-emerald-50 text-emerald-700 focus:border-emerald-500';
      case 'Approved':
        return 'border-blue-200 bg-blue-50 text-blue-700 focus:border-blue-500';
      case 'Rejected':
        return 'border-rose-200 bg-rose-50 text-rose-700 focus:border-rose-500';
      case 'Cancelled':
        return 'border-slate-200 bg-slate-100 text-slate-600 focus:border-slate-400';
      case 'Pending':
      default:
        return 'border-sky-200 bg-sky-50 text-sky-700 focus:border-sky-500';
    }
  };

  const authorOptions = useMemo(
    () =>
      [...new Set(authorCommissions.map(b => b.author))].map(author => ({
        value: author,
        label: author,
      })),
    [authorCommissions],
  );

  useEffect(() => {
    if (canViewPayouts) {
      reloadPayouts().catch(error => {
        toast.error(error.message || 'Failed to load payout requests.');
      });
    }
  }, [canViewPayouts, reloadPayouts]);

  // Modal Dialog for Editing Book Royalty Rate
  const renderRoyaltyModal = () => {
    if (!editingBookRoyalty) return null;
    const isFixed = editingBookRoyalty.type === 'fixed';
    const numericPrice = Math.max(0, Number(editingBookRoyalty.price) || 0);
    const numericPercent = Math.min(100, Math.max(0, Number(editingBookRoyalty.percent) || 0));
    const numericFixed = Math.max(0, Number(editingBookRoyalty.fixedAmount) || 0);
    const perCopyEarned = Number(((numericPrice * numericPercent) / 100).toFixed(2));
    const totalRoyaltyPreview = isFixed
      ? numericFixed
      : Number((editingBookRoyalty.units * perCopyEarned).toFixed(2));

    return (
      <div
        onClick={() => setEditingBookRoyalty(null)}
        className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-900/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      >
        <div
          onClick={e => e.stopPropagation()}
          className="flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
        >
          {/* Sticky Modal Header */}
          <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-6 sm:py-4">
            <div className="min-w-0">
              <h3 className="font-heading text-base font-bold text-slate-900">
                Update Royalty Rate
              </h3>
              <p className="mt-0.5 line-clamp-1 text-xs text-slate-600">
                Book: <strong>{editingBookRoyalty.title}</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditingBookRoyalty(null)}
              className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
              aria-label="Close"
            >
              <FiX size={18} />
            </button>
          </div>

          {/* Scrollable Modal Body */}
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
            <div className="space-y-1.5 rounded-xl bg-slate-50 p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs sm:text-sm ">Book Retail Price:</span>
                <span className="font-semibold text-xs sm:text-sm text-slate-900">
                  {formatCurrency(numericPrice)}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs sm:text-sm ">Total Sold Copies:</span>
                <span className="font-semibold text-xs sm:text-sm text-slate-900">
                  {isFixed ? 'N/A' : `${editingBookRoyalty.units} copies`}
                </span>
              </div>
            </div>

            <div className="space-y-3">
              {!isFixed ? (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Sale Price (৳)
                      </label>
                      <div className="relative">
                        {/* Price is managed on the book itself; only the rate is saved here. */}
                        <input
                          type="number"
                          readOnly
                          value={editingBookRoyalty.price}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 pr-8 text-sm text-slate-500 outline-none"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                          ৳
                        </span>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Royalty Percentage (%)
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={editingBookRoyalty.percent}
                          onChange={e =>
                            setEditingBookRoyalty(prev => ({
                              ...prev,
                              percent:
                                e.target.value === ''
                                  ? ''
                                  : Math.min(100, Math.max(0, Number(e.target.value))),
                            }))
                          }
                          className="w-full rounded-xl border border-slate-200 px-3 py-2 pr-8 text-sm text-slate-900 outline-none focus:border-primary"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                          %
                        </span>
                      </div>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Calculated author earnings:{' '}
                    <strong>{formatCurrency(perCopyEarned)}</strong> per copy ({numericPercent}% of{' '}
                    {formatCurrency(numericPrice)}).
                  </p>
                </>
              ) : (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Fixed Total Amount (৳)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      placeholder="e.g. 10000"
                      value={editingBookRoyalty.fixedAmount}
                      onChange={e =>
                        setEditingBookRoyalty(prev => ({
                          ...prev,
                          fixedAmount:
                            e.target.value === '' ? '' : Math.max(0, Number(e.target.value)),
                        }))
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 pr-10 text-sm text-slate-900 outline-none focus:border-primary"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                      ৳
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    One-time / total fixed royalty amount for this book (not multiplied by copies sold).
                  </p>
                </div>
              )}

              {/* Live Preview Box */}
              <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="text-slate-600">Applied Rate:</span>
                  <span className="text-right font-bold text-slate-900">
                    {isFixed
                      ? `Fixed Amount (${formatCurrency(numericFixed)})`
                      : `${numericPercent}% of ${formatCurrency(numericPrice)} (${formatCurrency(perCopyEarned)} / copy)`}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-200 pt-1.5">
                  <span className="font-semibold text-slate-800">
                    {isFixed
                      ? 'Total Royalty (Fixed):'
                      : `Total Royalty (${editingBookRoyalty.units} copies):`}
                  </span>
                  <span className="font-heading text-sm font-bold text-emerald-700">
                    {formatCurrency(totalRoyaltyPreview)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Sticky Modal Footer */}
          <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-100 bg-white px-4 py-3 sm:flex-row sm:justify-end sm:px-6 sm:py-4">
            <button
              type="button"
              onClick={() => setEditingBookRoyalty(null)}
              className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition sm:w-auto sm:py-2"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => handleUpdateBookRoyalty(editingBookRoyalty)}
              className="w-full rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-dark hover:bg-primary-hover transition shadow-xs sm:w-auto sm:py-2"
            >
              Save & Update
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Modal Dialogs for Viewing Payout Details & Action Confirmations
  const renderPayoutModals = () => (
    <>
      {/* MODAL: View Payout Request Details */}
      {selectedPayout && (
        <div
          onClick={() => setSelectedPayout(null)}
          className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-6 sm:py-4">
              <h3 className="font-heading text-base font-bold text-slate-900">
                Payment Request Details
              </h3>
              <button
                type="button"
                onClick={() => setSelectedPayout(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close"
              >
                <FiX size={18} />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 text-xs sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 py-1.5">
                <span className="text-xs sm:text-sm text-slate-500">Request ID</span>
                <span className="font-mono font-bold text-slate-800">
                  #{selectedPayout.id}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 py-1.5">
                <span className="text-xs sm:text-sm text-slate-500">Author</span>
                <span className="font-semibold text-slate-800">
                  {selectedPayout.authorName}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 py-1.5">
                <span className="text-xs sm:text-sm text-slate-500">Amount Requested</span>
                <span className="font-heading text-sm font-bold text-slate-900">
                  {formatCurrency(selectedPayout.amount)}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 py-1.5">
                <span className="text-xs sm:text-sm text-slate-500">Payment Method</span>
                <span className="inline-block rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                  {selectedPayout.method}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 py-1.5">
                <span className="text-xs sm:text-sm text-slate-500">Account Number</span>
                <CopyableAccountNumber account={selectedPayout.account} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 py-1.5">
                <span className="text-xs sm:text-sm text-slate-500">Submission Date</span>
                <span className="text-slate-700">
                  {formatDate(
                    selectedPayout.requestDate || selectedPayout.requestedAt,
                  )}{' '}
                  {formatTime(
                    selectedPayout.requestDate || selectedPayout.requestedAt,
                  )}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 py-1.5">
                <span className="text-xs sm:text-sm text-slate-500">Current Status</span>
                <StatusBadge status={selectedPayout.status} />
              </div>
              {selectedPayout.authorNote && (
                <div className="border-b border-slate-100 py-1.5">
                  <span className="mb-1 block text-slate-500">
                    Author's Note
                  </span>
                  <p className="rounded-lg bg-slate-50 p-2 text-slate-700 italic">
                    "{selectedPayout.authorNote}"
                  </p>
                </div>
              )}
              {selectedPayout.adminNote && (
                <div className="py-1.5">
                  <span className="mb-1 block text-slate-500">
                    Admin Note / Feedback
                  </span>
                  <p className="rounded-lg bg-amber-50 p-2 text-amber-800">
                    {selectedPayout.adminNote}
                  </p>
                </div>
              )}
            </div>

            <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-100 px-4 py-3 sm:px-6 sm:py-4">
              <button
                type="button"
                onClick={() => {
                  const target = selectedPayout;
                  setSelectedPayout(null);
                  setInvoicePayout(target);
                }}
                title="Print Invoice"
                aria-label="Print Invoice"
                className="p-2 text-slate-600 hover:text-dark transition"
              >
                <FiPrinter size={17} />
              </button>
              <button
                type="button"
                onClick={() => setSelectedPayout(null)}
                className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 sm:w-auto sm:py-2"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Payout Action Confirmation (Approve / Reject / Pay) */}
      {payoutActionModal && (
        <div
          onClick={() => {
            setPayoutActionModal(null);
            setPayoutAdminNote('');
          }}
          className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-6 sm:py-4">
              <h3 className="font-heading text-base font-bold text-slate-900">
                {payoutActionModal.type === 'approve' &&
                  'Approve Payment Request'}
                {payoutActionModal.type === 'reject' && 'Reject Payment Request'}
                {payoutActionModal.type === 'pay' && 'Confirm Payment Settlement'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setPayoutActionModal(null);
                  setPayoutAdminNote('');
                }}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close"
              >
                <FiX size={18} />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
              <p className="text-xs text-slate-500">
                Author: <strong>{payoutActionModal.request.authorName}</strong> |
                Amount:{' '}
                <strong className="text-slate-900">
                  {formatCurrency(payoutActionModal.request.amount)}
                </strong>
              </p>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {payoutActionModal.type === 'pay'
                    ? 'Transaction Reference / TrxID Note (Optional)'
                    : 'Admin Note / Feedback (Optional)'}
                </label>
                <textarea
                  value={payoutAdminNote}
                  onChange={e => setPayoutAdminNote(e.target.value)}
                  placeholder={
                    payoutActionModal.type === 'pay'
                      ? 'e.g., bKash TrxID: 9X29A8812'
                      : 'Enter note for the author...'
                  }
                  rows={3}
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-xs text-slate-900 outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-100 px-4 py-3 sm:flex-row sm:justify-end sm:px-6 sm:py-4">
              <button
                type="button"
                onClick={() => {
                  setPayoutActionModal(null);
                  setPayoutAdminNote('');
                }}
                className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 sm:w-auto sm:py-2"
              >
                Cancel
              </button>

              {payoutActionModal.type === 'approve' && (
                <button
                  type="button"
                  onClick={() =>
                    handlePayoutStatusChange(
                      payoutActionModal.request.id,
                      'approved',
                      payoutAdminNote,
                    )
                  }
                  className="w-full rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-dark hover:bg-primary-hover shadow-xs sm:w-auto sm:py-2"
                >
                  Approve Request
                </button>
              )}

              {payoutActionModal.type === 'reject' && (
                <button
                  type="button"
                  onClick={() =>
                    handlePayoutStatusChange(
                      payoutActionModal.request.id,
                      'rejected',
                      payoutAdminNote,
                    )
                  }
                  className="w-full rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-rose-700 shadow-xs sm:w-auto sm:py-2"
                >
                  Reject Request
                </button>
              )}

              {payoutActionModal.type === 'pay' && (
                <button
                  type="button"
                  onClick={() =>
                    handlePayoutStatusChange(
                      payoutActionModal.request.id,
                      'completed',
                      payoutAdminNote,
                    )
                  }
                  className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 shadow-xs sm:w-auto sm:py-2"
                >
                  Confirm Paid
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {/* MODAL: Printable Author Payment Invoice */}
      {invoicePayout && (
        <div
          onClick={() => setInvoicePayout(null)}
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/60 p-4 print:static print:bg-white print:p-0"
        >
          <style>{`
            @media print {
              body * { visibility: hidden !important; }
              #author-payment-invoice, #author-payment-invoice * { visibility: visible !important; }
              #author-payment-invoice {
                position: absolute;
                left: 0;
                top: 0;
                width: 100% !important;
                padding: 12mm !important;
                background: white !important;
              }
              @page { margin: 10mm; size: A4 portrait; }
            }
          `}</style>
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-lg rounded-xl bg-white shadow-xl print:rounded-none print:shadow-none"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 print:hidden">
              <span className="text-sm font-bold text-slate-800">Author Payment Invoice</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  title="Print Invoice"
                  aria-label="Print Invoice"
                  className="p-1.5 text-slate-700 hover:text-dark transition"
                >
                  <FiPrinter size={18} />
                </button>
                <button
                  type="button"
                  onClick={() => setInvoicePayout(null)}
                  title="Close"
                  aria-label="Close"
                  className="p-1.5 text-slate-400 hover:text-dark transition"
                >
                  <FiX size={18} />
                </button>
              </div>
            </div>

            <div id="author-payment-invoice" className="invoice-watermark relative isolate p-6 text-xs text-slate-800 space-y-4">
              <InvoiceWatermark />
              <div className="border-b border-slate-300 pb-3 text-center">
                <h2 className="font-heading text-xl font-bold text-slate-900">
                  Hosonta Prokashon
                </h2>
                <p className="text-[11px] text-slate-500">
                  38/2 Mannan Market, Banglabazar, Dhaka-1100 • Hotline: 01628-037591
                </p>
                <p className="mt-1.5 font-bold uppercase tracking-wider text-slate-800">
                  Author Royalty Payment Invoice
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <p><strong>Author:</strong> {invoicePayout.authorName}</p>
                  {invoicePayout.authorEmail && (
                    <p><strong>Email:</strong> {invoicePayout.authorEmail}</p>
                  )}
                  <p><strong>Account:</strong> {invoicePayout.account || '—'}</p>
                </div>
                <div className="space-y-1 text-right">
                  <p><strong>Invoice No:</strong> INV-{invoicePayout.id}</p>
                  <p>
                    <strong>Payment Date:</strong>{' '}
                    {formatDate(invoicePayout.reviewedAt || invoicePayout.requestDate || invoicePayout.requestedAt)}
                  </p>
                  <p><strong>Method:</strong> {invoicePayout.method || 'Cash'}</p>
                  <p><strong>Status:</strong> {invoicePayout.status || 'Paid'}</p>
                </div>
              </div>

              <table className="w-full border border-slate-200 text-left">
                <thead className="border-b border-slate-200 bg-white">
                  <tr className="whitespace-nowrap">
                    <th className="px-3 py-2 font-semibold">Description</th>
                    <th className="px-3 py-2 text-right font-semibold">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="px-3 py-2">
                      Royalty Settlement ({invoicePayout.id})
                      {invoicePayout.adminNote && (
                        <span className="block text-[11px] text-slate-500">
                          Ref: {invoicePayout.adminNote}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right font-bold text-emerald-700">
                      {formatCurrency(invoicePayout.amount)}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="grid grid-cols-2 gap-6 pt-8 text-center text-[11px] text-slate-500">
                <div className="border-t border-dashed border-slate-300 pt-1">
                  Author Signature
                </div>
                <div className="border-t border-dashed border-slate-300 pt-1">
                  Authorized Signature
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Direct Author Payment */}
      {directPayModalOpen && currentAuthor && (
        <div
          onClick={() => setDirectPayModalOpen(false)}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="w-full max-w-md rounded-xl bg-white p-5 sm:p-6 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-heading text-base font-bold text-slate-900">
                Pay Author — {currentAuthor.name}
              </h3>
              <button
                type="button"
                onClick={() => setDirectPayModalOpen(false)}
                className="p-1 text-slate-400 hover:text-dark"
                aria-label="Close"
              >
                <FiX size={18} />
              </button>
            </div>
            <form onSubmit={handleDirectAuthorPaySubmit} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  Payment Amount (৳) *
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={directPayForm.amount}
                  onChange={e => setDirectPayForm(p => ({ ...p, amount: e.target.value }))}
                  placeholder={currentAuthor.totalDue > 0 ? String(currentAuthor.totalDue) : '5000'}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-primary"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Method</label>
                  <select
                    value={directPayForm.method}
                    onChange={e => setDirectPayForm(p => ({ ...p, method: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-primary"
                  >
                    <option value="Cash">Cash</option>
                    <option value="bKash">bKash</option>
                    <option value="Nagad">Nagad</option>
                    <option value="Bank transfer">Bank transfer</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Account / No.</label>
                  <input
                    type="text"
                    value={directPayForm.account}
                    onChange={e => setDirectPayForm(p => ({ ...p, account: e.target.value }))}
                    placeholder="Account or Cash"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 outline-none focus:border-primary"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">Note / TrxID</label>
                <input
                  type="text"
                  value={directPayForm.note}
                  onChange={e => setDirectPayForm(p => ({ ...p, note: e.target.value }))}
                  placeholder="Optional reference..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 outline-none focus:border-primary"
                />
              </div>
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Direct payout creation is not available in the configured API. Use the payout request workflow to record payments.
              </p>
              <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => setDirectPayModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled
                  className="rounded-lg bg-primary px-4 py-2 font-bold text-dark opacity-50"
                >
                  Direct payout unavailable
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );

  // =========================================================
  // DEDICATED PAGE VIEW: /dashboard/authors/:id
  // =========================================================
  if (routeAuthorId) {
    if (!currentAuthor && authorsStatus === 'loading') {
      return (
        <div aria-hidden="true" className="space-y-6">
          <Skeleton className="h-9 w-44 rounded-xl bg-slate-200/80" />
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-4">
              <Skeleton className="h-16 w-16 rounded-full bg-slate-200/80" />
              <div className="space-y-2.5">
                <Skeleton className="h-6 w-48 bg-slate-200/80" />
                <Skeleton className="h-4 w-72 bg-slate-200/80" />
              </div>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {Array.from({ length: 3 }, (_, idx) => (
              <Skeleton key={idx} className="h-24 w-full rounded-xl bg-slate-200/80" />
            ))}
          </div>
        </div>
      );
    }
    if (!currentAuthor) {
      return (
        <div className="space-y-6">
          <button
            type="button"
            onClick={() => navigate(backUrl)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition shadow-2xs"
          >
            <FiArrowLeft size={16} />
            <span>Back to Authors Directory</span>
          </button>
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
            <p className="text-base font-semibold text-slate-700">Author Not Found</p>
            <p className="text-xs text-slate-400 mt-1">Please return to the authors directory and select a valid author.</p>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-6">
        {/* Top Navigation & Status */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigate(backUrl)}
            className="inline-flex items-center gap-2 px-4 py-1 text-xs font-semibold text-slate-700 transition shadow-2xs"
          >
            <FiArrowLeft size={16} />
          </button>
          <div className="flex items-center gap-2">
            <StatusBadge status={currentAuthor.status} />
            <select
              value={String(currentAuthor.status || 'APPROVED').toUpperCase()}
              onChange={e => handleAuthorStatusChange(currentAuthor.id, e.target.value)}
              aria-label="Update author status"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 outline-none focus:border-primary"
            >
              <option value="APPROVED">APPROVED</option>
              <option value="REJECTED">REJECTED</option>
              {/* Shown only for authors still awaiting a decision; the API cannot set it. */}
              <option value="PENDING" disabled>PENDING</option>
            </select>
          </div>
        </div>

        {/* Author Profile Banner Card */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            {currentAuthor.photo ? (
              <img
                src={currentAuthor.photo}
                alt={currentAuthor.name}
                className="h-20 w-20 rounded-2xl object-cover shadow-xs border border-slate-200 shrink-0"
              />
            ) : (
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-slate-900 text-2xl font-bold text-primary">
                {String(currentAuthor.name || 'A').charAt(0).toUpperCase()}
              </div>
            )}
            <div className="space-y-1.5 flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="font-heading text-xl font-semibold text-slate-900">
                  {currentAuthor.name}
                </h1>
                {/* <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 border border-blue-200">
                  Author ID: #{currentAuthor.id}
                </span> */}
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                  {currentAuthor.role || 'Author'}
                </span>
              </div>
              <p className="text-xs text-slate-600 max-w-3xl leading-relaxed">
                {currentAuthor.bio || 'No biography provided for this author.'}
              </p>
            </div>
          </div>
        </div>

        {currentUser?.role === ROLES.ADMIN && (
          <AuthorProfileEditor
            author={currentAuthor}
            onSaved={() =>
              loadAuthorById(currentAuthor.id).catch(() =>
                toast.error('Profile saved, but author details could not refresh.'),
              )
            }
          />
        )}

        {/* 4 Summary Stat Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <span className="text-xs font-medium text-slate-500 block">
              Published Books
            </span>
            <span className="font-heading text-2xl font-bold text-slate-900 mt-1 block">
              {authorBooksList.length} Books
            </span>
            <span className="text-[11px] text-slate-400 mt-1 block">
              Active catalog books
            </span>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <span className="text-xs font-medium text-slate-500 block">
              Sold Copies
            </span>
            <span className="font-heading text-2xl font-bold text-blue-600 mt-1 block">
              {authorBooksList.reduce((sum, b) => sum + (b.units || 0), 0)}{' '}
              copies
            </span>
            <span className="text-[11px] text-slate-400 mt-1 block">
              Total copies ordered
            </span>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <span className="text-xs font-medium text-slate-500 block">
              Total Royalty Earned
            </span>
            <span className="font-heading text-2xl font-bold text-purple-600 mt-1 block">
              {formatCurrency(
                authorBooksList.reduce(
                  (sum, b) => sum + (b.authorCommission || 0),
                  0,
                ),
              )}
            </span>
            <span className="text-[11px] text-slate-400 mt-1 block">
              Earned from book sales
            </span>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <span className="text-xs font-medium text-slate-500 block">
              Total Due Balance
            </span>
            <span className="font-heading text-2xl font-bold text-emerald-700 mt-1 block">
              {formatCurrency(currentAuthor.totalDue)}
            </span>
            <span className="text-[11px] text-slate-500 mt-1 block">
              Earned: {formatCurrency(currentAuthor.totalEarned)} · Paid:{' '}
              {formatCurrency(currentAuthor.paidAmount)}
            </span>
          </div>
        </div>

        {/* Author Details Sub-Tabs (Published Books vs Payment History) */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2">
          <button
            type="button"
            onClick={() => setAuthorDetailTab('books')}
            className={`flex items-center gap-2.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition-all ${
              authorDetailTab === 'books'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-white text-slate-600 border border-slate-200/70 hover:bg-slate-50'
            }`}
          >
            <FiBookOpen size={15} />
            <span>Published Books & Royalty</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                authorDetailTab === 'books'
                  ? 'bg-slate-700 text-white'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {authorBooksList.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setAuthorDetailTab('payouts')}
            className={`flex items-center gap-2.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition-all ${
              authorDetailTab === 'payouts'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-white text-slate-600 border border-slate-200/70 hover:bg-slate-50'
            }`}
          >
            <FiDollarSign size={15} />
            <span>Payment & Payout History</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                authorDetailTab === 'payouts'
                  ? 'bg-slate-700 text-white'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {authorPayoutHistory.length}
            </span>
          </button>
        </div>

        {/* TAB 1: Books & Royalty Rate Table Card */}
        {authorDetailTab === 'books' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
              {/* <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="font-heading text-base font-bold text-slate-900">
                    Published Books & Royalty Settings
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Manage book royalty rates (percentage or fixed rate per copy) and monitor sales performance.
                  </p>
                </div>
                <span className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700">
                  Total Books: {authorBooksList.length}
                </span>
              </div> */}

              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-700">
                    <tr className="whitespace-nowrap">
                      <th className="min-w-[240px] px-4 py-3.5">
                        Book Details
                      </th>
                      <th className="px-4 py-3.5">Unit Price</th>
                      <th className="px-4 py-3.5">Sold Copies</th>
                      <th className="px-4 py-3.5">Royalty Rate</th>
                      <th className="px-4 py-3.5">Total Royalty</th>
                      <th className="px-4 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {authorBooksList.length > 0 ? (
                      authorBooksList.map(book => (
                        <tr
                          key={book.id}
                          className="hover:bg-slate-50/60 transition"
                        >
                          <td className="min-w-[240px] px-4 py-3.5">
                            <div className="flex items-center gap-3.5">
                              <img
                                src={book.cover}
                                alt={book.title}
                                className="h-14 w-10 shrink-0 rounded-lg border border-slate-200 object-cover shadow-2xs"
                              />
                              <div className="min-w-0">
                                <p className="font-semibold text-slate-900 text-sm whitespace-nowrap">
                                  {book.title}
                                </p>
                                <span className="mt-0.5 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                                  {book.category}
                                </span>
                                <span className="mt-0.5 block text-[11px] text-slate-400">
                                  Book ID: #{book.id}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 font-medium text-slate-700">
                            {formatCurrency(book.price)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-slate-800">
                            <span
                              className={`inline-block rounded-md bg-slate-100 px-2 py-1 text-xs ${
                                book.royaltyType === 'fixed' ? 'text-slate-500' : ''
                              }`}
                            >
                              {book.royaltyType === 'fixed' ? 'N/A' : `${book.units} copies`}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5">
                            <div>
                              {book.royaltyType === 'fixed' ? (
                                <>
                                  <span className="inline-block rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 border border-emerald-200">
                                    Fixed Amount
                                  </span>
                                   
                                </>
                              ) : (
                                <>
                                  <span className="inline-block rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 border border-emerald-200">
                                    {book.commissionPercent}%
                                  </span>
                                  
                                </>
                              )}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 font-heading font-bold text-sm text-emerald-600">
                            {formatCurrency(book.authorCommission)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setEditingBookRoyalty({
                                  bookId: book.id,
                                  title: book.title,
                                  price: book.price,
                                  type: book.royaltyType || 'percentage',
                                  percent: book.commissionPercent,
                                  fixedAmount:
                                    book.royaltyType === 'fixed'
                                      ? book.fixedAmount
                                      : book.authorCommission || 10000,
                                  units: book.units,
                                })
                              }
                              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-600 hover:text-white transition shadow-2xs"
                            >
                              <FiEdit2 size={13} />
                              <span>Edit Royalty</span>
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-12 text-center text-slate-400"
                        >
                          No published books found for this author.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Single Author Payment & Payout History Table */}
        {authorDetailTab === 'payouts' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="font-heading text-base font-bold text-slate-900">
                    Payment & Payout History
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    All royalty withdrawal requests, settlement channels,
                    transaction references, and statuses for{' '}
                    {currentAuthor.name}.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-semibold text-emerald-700">
                    Settled: {formatCurrency(currentAuthor.paidAmount)}
                  </span>
                  {currentAuthor.pendingAmount > 0 && (
                    <span className="text-xs font-semibold text-amber-700">
                      Pending: {formatCurrency(currentAuthor.pendingAmount)}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setDirectPayForm({
                        amount: currentAuthor.totalDue > 0 ? String(Math.round(currentAuthor.totalDue)) : '',
                        method: 'Cash',
                        account: '',
                        note: '',
                      });
                      setDirectPayModalOpen(true);
                    }}
                    className="rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-dark hover:bg-primary-hover"
                  >
                    + Pay Author
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] border-collapse text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-700">
                    <tr className="whitespace-nowrap">
                      <th className="px-4 py-3.5">Request ID</th>
                      <th className="px-4 py-3.5">Amount</th>
                      <th className="px-4 py-3.5">Payment Method</th>
                      <th className="px-4 py-3.5">Account Number</th>
                      <th className="px-4 py-3.5">Requested Date</th>
                      <th className="px-4 py-3.5">Note / TrxID</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {authorPayoutHistory.length > 0 ? (
                      authorPayoutHistory.map(request => (
                        <tr
                          key={request.id}
                          className="hover:bg-slate-50/60 transition"
                        >
                          <td className="px-4 py-3.5 font-mono font-semibold text-slate-700">
                            #{request.id}
                          </td>
                          <td className="px-4 py-3.5 font-heading font-bold text-slate-900 text-sm">
                            {formatCurrency(request.amount)}
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                              {request.method}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            <CopyableAccountNumber account={request.account} />
                          </td>
                          <td className="px-4 py-3.5 text-slate-600">
                            <div>
                              <p className="font-medium text-slate-700">
                                {formatDate(
                                  request.requestDate || request.requestedAt,
                                )}
                              </p>
                              <p className="text-[10px] text-slate-400">
                                {formatTime(
                                  request.requestDate || request.requestedAt,
                                )}
                              </p>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 max-w-xs">
                            <span className="line-clamp-2 text-slate-600 text-xs">
                              {request.adminNote ||
                                request.note ||
                                request.authorNote ||
                                '—'}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            {(() => {
                              const currentStatus =
                                request.status?.toLowerCase() === 'completed'
                                  ? 'Paid'
                                  : request.status
                                    ? request.status.charAt(0).toUpperCase() +
                                      request.status.slice(1).toLowerCase()
                                    : 'Pending';
                              return (
                                <select
                                  value={currentStatus}
                                  disabled={!PAYOUT_NEXT_STATUSES[currentStatus]}
                                  onChange={e =>
                                    handlePayoutStatusChange(
                                      request.id,
                                      e.target.value,
                                    )
                                  }
                                  className={`h-7 rounded-lg border px-2 py-0.5 text-xs font-semibold cursor-pointer outline-none transition disabled:cursor-default ${getPayoutStatusSelectClass(
                                    currentStatus,
                                  )}`}
                                >
                                  {payoutStatusOptions(currentStatus).map(option => (
                                    <option key={option} value={option}>
                                      {option}
                                    </option>
                                  ))}
                                </select>
                              );
                            })()}
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedPayout(request)}
                                title="View Details"
                                aria-label="View Details"
                                className="p-1 text-slate-500 hover:text-dark transition"
                              >
                                <FiEye size={16} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setInvoicePayout(request)}
                                title="Print Invoice"
                                aria-label="Print Invoice"
                                className="p-1 text-slate-600 hover:text-dark transition"
                              >
                                <FiPrinter size={15} />
                              </button>

                              {request.status?.toLowerCase() === 'pending' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPayoutActionModal({
                                        type: 'approve',
                                        request,
                                      })
                                    }
                                    title="Approve Request"
                                    aria-label="Approve Request"
                                    className="p-1 text-blue-600 hover:text-blue-800 transition"
                                  >
                                    <FiCheck size={16} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPayoutActionModal({
                                        type: 'reject',
                                        request,
                                      })
                                    }
                                    title="Reject Request"
                                    aria-label="Reject Request"
                                    className="p-1 text-rose-500 hover:text-rose-700 transition"
                                  >
                                    <FiX size={16} />
                                  </button>
                                </>
                              )}

                              {request.status?.toLowerCase() === 'approved' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPayoutActionModal({
                                      type: 'pay',
                                      request,
                                    })
                                  }
                                  className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 transition"
                                >
                                  Mark as Paid
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td
                          colSpan={7}
                          className="py-12 text-center text-slate-400"
                        >
                          No payment requests or payout history found for this
                          author.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Royalty Edit Modal */}
        {renderRoyaltyModal()}

        {/* Payout Details & Action Modals */}
        {renderPayoutModals()}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <PageHeader
        title="Author Management"
        // description="Manage verified author profiles, review author applications, and handle royalties and payout requests."
      />

      {/* Top KPI Summary Cards */}
      {authorsError && (
        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          <span>{authorsError}</span>
          <button
            type="button"
            onClick={() => {
              loadAuthors({ page: 1, limit: 20 }).catch(() => {});
              loadAuthorsSummary().catch(() => {});
            }}
            className="rounded-lg bg-rose-600 px-3 py-1 font-semibold text-white hover:bg-rose-700"
          >
            Retry
          </button>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2.5">
        <div
          onClick={() => handleTabChange('directory')}
          className={`w-[calc(50%-6px)] sm:w-48 cursor-pointer rounded-xl border px-3.5 py-2.5 transition ${getKpiTone(0).card} ${
            activeTab === 'directory' ? 'ring-2 ring-dark ring-offset-1' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className={`text-xs font-medium truncate ${getKpiTone(0).label}`}>
              Authors
            </span>
            <FiUsers size={14} className={`${getKpiTone(0).iconPlain} shrink-0`} />
          </div>
          <span className={`mt-1 block font-heading text-lg font-bold ${getKpiTone(0).value}`}>
            {authorsSummary?.totalRegisteredAuthors ?? visibleAuthors.length}
          </span>
        </div>

        <div
          onClick={() => handleTabChange('applications')}
          className={`w-[calc(50%-6px)] sm:w-48 cursor-pointer rounded-xl border px-3.5 py-2.5 transition ${getKpiTone(1).card} ${
            activeTab === 'applications' ? 'ring-2 ring-dark ring-offset-1' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className={`text-xs font-medium truncate ${getKpiTone(1).label}`}>
              Pending Applications
            </span>
            <FiFileText size={14} className={`${getKpiTone(1).iconPlain} shrink-0`} />
          </div>
          <span className={`mt-1 block font-heading text-lg font-bold ${getKpiTone(1).value}`}>
            {authorsSummary?.pendingApplications ?? pendingAppsCount}
          </span>
        </div>

        {canViewPayouts && (
          <div
            onClick={() => handleTabChange('payouts')}
            className={`w-[calc(50%-6px)] sm:w-48 cursor-pointer rounded-xl border px-3.5 py-2.5 transition ${getKpiTone(2).card} ${
              activeTab === 'payouts' ? 'ring-2 ring-dark ring-offset-1' : ''
            }`}
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className={`text-xs font-medium truncate ${getKpiTone(2).label}`}>
                Pending Payouts
              </span>
              <FiClock size={14} className={`${getKpiTone(2).iconPlain} shrink-0`} />
            </div>
            <span className={`mt-1 block font-heading text-lg font-bold ${getKpiTone(2).value}`}>
              {authorsSummary?.pendingPayoutRequests ?? pendingPayoutsCount}
            </span>
          </div>
        )}

        {canViewPayouts && (
          <div
            onClick={() => handleTabChange('payouts')}
            className={`w-[calc(50%-6px)] sm:w-48 cursor-pointer rounded-xl border px-3.5 py-2.5 transition ${getKpiTone(3).card}`}
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className={`text-xs font-medium truncate ${getKpiTone(3).label}`}>
                Settled
              </span>
              <FiCheckCircle size={14} className={`${getKpiTone(3).iconPlain} shrink-0`} />
            </div>
            <span className={`mt-1 block font-heading text-lg font-bold ${getKpiTone(3).value}`}>
              {formatTaka(authorsSummary?.totalSettledRoyalties ?? payoutStats.paidTotal)}
            </span>
          </div>
        )}
      </div>

      {/* Main Tab Navigation Bar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => handleTabChange('directory')}
          className={`flex items-center gap-2.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition-all ${
            activeTab === 'directory'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white text-slate-600 border border-slate-200/70 hover:bg-slate-50'
          }`}
        >
          <FiUsers size={16} />
          <span>Authors Directory</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
              activeTab === 'directory'
                ? 'bg-slate-700 text-white'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {visibleAuthors.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange('applications')}
          className={`flex items-center gap-2.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition-all ${
            activeTab === 'applications'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white text-slate-600 border border-slate-200/70 hover:bg-slate-50'
          }`}
        >
          <FiFileText size={16} />
          <span>Author Applications</span>
          {pendingAppsCount > 0 ? (
            <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[11px] font-bold text-white animate-pulse">
              {pendingAppsCount} New
            </span>
          ) : (
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                activeTab === 'applications'
                  ? 'bg-slate-700 text-white'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {applications.length}
            </span>
          )}
        </button>

        {canViewPayouts && (
          <button
            type="button"
            onClick={() => handleTabChange('payouts')}
            className={`flex items-center gap-2.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition-all ${
              activeTab === 'payouts'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-white text-slate-600 border border-slate-200/70 hover:bg-slate-50'
            }`}
          >
            <FiDollarSign size={16} />
            <span>Royalties & Payouts</span>
            {pendingPayoutsCount > 0 && (
              <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-white">
                {pendingPayoutsCount} Pending
              </span>
            )}
          </button>
        )}
      </div>

      {/* ========================================================= */}
      {/* TAB 1: AUTHORS DIRECTORY                                  */}
      {/* ========================================================= */}
      {activeTab === 'directory' && (
        <section className="space-y-4">
          <DataTable
            title="Verified Authors Directory"
            subtitle="Catalog of active and approved publishing authors with royalty balances"
            data={authorsWithStats}
            loading={authorsStatus === 'loading'}
            searchKeys={['name', 'bio']}
            searchPlaceholder="Search author name or bio..."
            onRowClick={author => navigate(getAuthorUrl(author.id))}
            selectable={false}
            columns={[
              {
                key: 'name',
                header: 'Author Details',
                width: '240px',
                render: author => (
                  <div className="flex items-center gap-3">
                    {author.photo ? (
                      <img
                        src={author.photo}
                        alt={author.name}
                        className="h-10 w-10 shrink-0 rounded-full object-cover border border-slate-200"
                      />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-900 text-xs font-bold text-primary">
                        {String(author.name || 'A').charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <span className="font-semibold text-slate-900 block text-xs">
                        {author.name}
                      </span>
                    </div>
                  </div>
                ),
              },
              {
                key: 'bio',
                header: 'Biography',
                render: author => (
                  <span
                    className="block truncate max-w-xs text-xs text-slate-600"
                    title={author.bio}
                  >
                    {author.bio || 'No biography provided'}
                  </span>
                ),
              },
              {
                key: 'booksCount',
                header: 'Published Books',
                width: '160px',
                render: author => (
                  <span className="text-xs font-medium text-slate-800">
                    {author.booksCount || 0} Books
                  </span>
                ),
              },
              {
                key: 'totalDue',
                header: 'Total Due',
                render: author => (
                  <span className="text-xs font-semibold text-slate-900">
                    {formatTaka(author.totalDue)}
                  </span>
                ),
              },
              {
                key: 'status',
                header: 'Status',
                width: '160px',
                render: author =>
                  can(PERMISSIONS.AUTHORS_UPDATE) ? (
                    <div onClick={e => e.stopPropagation()}>
                      <select
                        value={String(author.status || 'APPROVED').toUpperCase()}
                        onChange={e => handleAuthorStatusChange(author.id, e.target.value)}
                        aria-label={`Change status for ${author.name}`}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 outline-none focus:border-primary"
                      >
                        <option value="APPROVED">APPROVED</option>
                        <option value="REJECTED">REJECTED</option>
                        {/* Shown only for authors still awaiting a decision; the API cannot set it. */}
                        <option value="PENDING" disabled>PENDING</option>
                      </select>
                    </div>
                  ) : (
                    <StatusBadge status={author.status || 'APPROVED'} />
                  ),
              },
            ]}
            emptyMessage={
              authorsStatus === 'loading' ? 'Loading authors...' : 'No authors found.'
            }
          />
        </section>
      )}

      {/* ========================================================= */}
      {/* TAB 2: AUTHOR APPLICATIONS                                */}
      {/* ========================================================= */}
      {activeTab === 'applications' && (
        <section className="space-y-4">
          <DataTable
            title="Author Applications Queue"
            subtitle="লেখক হওয়ার জন্য পাঠকদের জমাকৃত আবেদনসমূহ পর্যালোচনা ও সিদ্ধান্ত গ্রহণ"
            data={normalizedApplications}
            loading={applicationsStatus === 'loading'}
            pagination={false}
            searchKeys={['displayName', 'displayEmail', 'displayIdentity', 'displaySample', 'phone', 'primaryGenre']}
            searchPlaceholder="Search applicant, email or sample..."
            onRowClick={application => {
              setSelectedApplication(application);
              setAppFeedback(application.reviewNote || '');
            }}
            filters={[
              {
                key: 'status',
                label: 'All Statuses',
                options: [
                  { value: 'PENDING', label: 'Pending' },
                  { value: 'APPROVED', label: 'Approved' },
                  { value: 'REJECTED', label: 'Rejected' },
                ],
              },
            ]}
            columns={[
              {
                key: 'displayName',
                header: 'Applicant',
                sortable: true,
                render: item => (
                  <div>
                    <span className="font-semibold text-slate-800 block">
                      {item.displayName}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {item.displayEmail || `User ID: #${item.displayUserId}`}
                      {item.phone ? ` · ${item.phone}` : ''}
                    </span>
                  </div>
                ),
              },
              {
                key: 'displayIdentity',
                header: 'Introduction / Bio',
                render: item => (
                  <span className="text-xs text-slate-700 line-clamp-2 max-w-xs">
                    {item.displayIdentity}
                  </span>
                ),
              },
              {
                key: 'displaySample',
                header: 'Sample Work / Motivation',
                render: item => (
                  <span className="line-clamp-2 max-w-sm text-xs text-slate-600">
                    {item.displaySample}
                  </span>
                ),
              },
              {
                key: 'createdAt',
                header: 'Submission Date',
                render: item => (
                  <span className="text-xs text-slate-500">
                    {item.createdAt ? formatDate(item.createdAt) : 'Recent'}
                  </span>
                ),
              },
              {
                key: 'status',
                header: 'Status',
                render: item => <StatusBadge status={item.status} />,
              },
            ]}
            rowActions={application =>
              String(application.status || '').toUpperCase() === 'PENDING' &&
              reviewingAppId !== application.id
                ? [
                    {
                      label: 'View',
                      onClick: () => {
                        setSelectedApplication(application);
                        setAppFeedback(application.reviewNote || '');
                      },
                    },
                    {
                      label: 'Approve',
                      onClick: () => decideApplication(application, 'APPROVED'),
                    },
                    {
                      label: 'Reject',
                      danger: true,
                      onClick: () => setRejectingApp(application),
                    },
                  ]
                : [
                    {
                      label: 'View',
                      onClick: () => {
                        setSelectedApplication(application);
                        setAppFeedback(application.reviewNote || '');
                      },
                    },
                  ]
            }
            emptyMessage={
              applicationsStatus === 'loading'
                ? 'Loading author applications...'
                : 'No author applications found.'
            }
          />
          {authorApplicationsMeta && (
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
              <Pagination
                currentPage={authorApplicationsMeta.page ?? appsPage}
                totalPages={authorApplicationsMeta.totalPages ?? 1}
                totalItems={authorApplicationsMeta.total ?? applications.length}
                pageSize={appsLimit}
                pageSizeOptions={[10, 20, 50]}
                itemLabel="applications"
                onPageChange={setAppsPage}
                onPageSizeChange={size => {
                  setAppsLimit(size);
                  setAppsPage(1);
                }}
              />
            </div>
          )}
        </section>
      )}

      {/* ========================================================= */}
      {/* TAB 3: ROYALTIES & PAYOUTS                                */}
      {/* ========================================================= */}
      {activeTab === 'payouts' && canViewPayouts && (
        <section className="space-y-8">
          {/* 3A. Payment Requests Table */}
          <DataTable
            title="Author Payment Requests"
            subtitle="Review and process author royalty withdrawal requests"
            tabs={payoutTabsConfig}
            activeTab={payoutFilterTab}
            onTabChange={setPayoutFilterTab}
            data={filteredPayoutRequests}
            searchKeys={[
              'id',
              'authorName',
              'authorEmail',
              'method',
              'account',
            ]}
            searchPlaceholder="Search author, request ID or account..."
            columns={[
              {
                key: 'authorName',
                header: 'Author Details',
                sortable: true,
                render: request => (
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 font-semibold text-xs">
                      <FiUser size={15} />
                    </span>
                    <div>
                      <span className="font-semibold text-slate-800 block">
                        {request.authorName}
                      </span>
                      <span className="text-xs text-slate-400">
                        {request.authorEmail || `ID: ${request.userId}`}
                      </span>
                    </div>
                  </div>
                ),
              },
              {
                key: 'id',
                header: 'Request ID',
                render: request => (
                  <span className="font-mono text-xs font-semibold text-slate-600">
                    #{request.id}
                  </span>
                ),
              },
              {
                key: 'amount',
                header: 'Amount',
                sortable: true,
                sortValue: request => request.amount,
                render: request => (
                  <span className="font-heading text-sm font-bold text-slate-900">
                    {formatCurrency(request.amount)}
                  </span>
                ),
              },
              {
                key: 'method',
                header: 'Payment Method',
                render: request => (
                  <span className="inline-block rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                    {request.method}
                  </span>
                ),
              },
              {
                key: 'account',
                header: 'Account Number',
                render: request => (
                  <span className="font-mono text-xs font-semibold text-slate-800">
                    {request.account}
                  </span>
                ),
              },
              {
                key: 'requestDate',
                header: 'Requested Date',
                sortable: true,
                render: request => (
                  <div className="text-xs">
                    <p className="font-medium text-slate-700">
                      {formatDate(request.requestDate)}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {formatTime(request.requestDate)}
                    </p>
                  </div>
                ),
              },
              {
                key: 'status',
                header: 'Status',
                render: request => {
                  const currentStatus =
                    request.status?.toLowerCase() === 'completed'
                      ? 'Paid'
                      : request.status
                      ? request.status.charAt(0).toUpperCase() + request.status.slice(1).toLowerCase()
                      : 'Pending';

                  return (
                    <select
                      value={currentStatus}
                      disabled={!PAYOUT_NEXT_STATUSES[currentStatus]}
                      onChange={e => handlePayoutStatusChange(request.id, e.target.value)}
                      className={`h-7 rounded-lg border px-2 py-0.5 text-xs font-semibold cursor-pointer outline-none transition disabled:cursor-default ${getPayoutStatusSelectClass(
                        currentStatus
                      )}`}
                    >
                      {payoutStatusOptions(currentStatus).map(option => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  );
                },
              },
              {
                key: 'actions',
                header: 'Actions',
                align: 'right',
                render: request => (
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedPayout(request)}
                      title="View Details"
                      aria-label="View Details"
                      className="p-1 text-slate-500 hover:text-dark transition"
                    >
                      <FiEye size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setInvoicePayout(request)}
                      title="Print Invoice"
                      aria-label="Print Invoice"
                      className="p-1 text-slate-600 hover:text-dark transition"
                    >
                      <FiPrinter size={15} />
                    </button>

                    {request.status?.toLowerCase() === 'pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setPayoutActionModal({ type: 'approve', request })
                          }
                          title="Approve Request"
                          aria-label="Approve Request"
                          className="p-1 text-blue-600 hover:text-blue-800"
                        >
                          <FiCheck size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPayoutActionModal({ type: 'reject', request })
                          }
                          title="Reject Request"
                          aria-label="Reject Request"
                          className="p-1 text-rose-500 hover:text-rose-700"
                        >
                          <FiX size={16} />
                        </button>
                      </>
                    )}

                    {request.status?.toLowerCase() === 'approved' && (
                      <button
                        type="button"
                        onClick={() =>
                          setPayoutActionModal({ type: 'pay', request })
                        }
                        className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        Mark as Paid
                      </button>
                    )}
                  </div>
                ),
              },
            ]}
            emptyMessage="No payment requests found."
          />

          {/* 3B. Per-Book Author Commission Table */}
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="font-heading text-lg font-bold text-slate-900">
                  Book-wise Author Royalty Breakdown
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Track real-time copies sold and royalty earnings per
                  publication.
                </p>
              </div>
            </div>

            <DataTable
              data={authorCommissions}
              searchKeys={['title', 'author', 'category']}
              searchPlaceholder="Search book title, author, or category..."
              filters={[
                {
                  key: 'author',
                  label: 'All Authors',
                  options: authorOptions,
                },
              ]}
              columns={[
                {
                  key: 'title',
                  header: 'Book Title',
                  sortable: true,
                  render: book => (
                    <div className="flex items-center gap-3">
                      <img
                        src={book.cover}
                        alt={book.title}
                        className="h-10 w-8 rounded object-cover shadow-2xs border border-slate-200"
                      />
                      <div>
                        <span className="font-semibold text-slate-800 line-clamp-1">
                          {book.title}
                        </span>
                        <span className="text-xs text-slate-400">
                          {book.category}
                        </span>
                      </div>
                    </div>
                  ),
                },
                {
                  key: 'author',
                  header: 'Author Name',
                  sortable: true,
                  render: book => (
                    <span className="font-medium text-slate-700 text-xs">
                      {book.author}
                    </span>
                  ),
                },
                {
                  key: 'price',
                  header: 'Unit Price',
                  sortable: true,
                  sortValue: b => b.price,
                  render: book => (
                    <span className="text-xs text-slate-600">
                      {formatCurrency(book.price)}
                    </span>
                  ),
                },
                {
                  key: 'units',
                  header: 'Sold Copies',
                  sortable: true,
                  sortValue: b => (b.royaltyType === 'fixed' ? -1 : b.units),
                  render: book => (
                    <span
                      className={`font-semibold text-xs ${
                        book.royaltyType === 'fixed' ? 'text-slate-400' : 'text-slate-800'
                      }`}
                    >
                      {book.royaltyType === 'fixed' ? 'N/A' : `${book.units} copies`}
                    </span>
                  ),
                },
                {
                  key: 'commissionPercent',
                  header: 'Royalty Rate',
                  render: book => (
                    <div>
                      {book.royaltyType === 'fixed' ? (
                        <>
                          <span className="inline-block rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                            Fixed Amount
                          </span>
                          <span className="block text-[11px] text-slate-400 mt-0.5">
                            Total: {formatCurrency(book.fixedAmount)}
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="inline-block rounded-md bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700">
                            {book.commissionPercent}%
                          </span>
                          <span className="block text-[11px] text-slate-400 mt-0.5">
                            ({formatCurrency(book.commissionPerCopy)} / copy)
                          </span>
                        </>
                      )}
                    </div>
                  ),
                },
                {
                  key: 'totalSales',
                  header: 'Total Book Sales',
                  sortable: true,
                  sortValue: b => b.totalSales,
                  render: book => (
                    <span className="text-xs text-slate-500">
                      {formatCurrency(book.totalSales)}
                    </span>
                  ),
                },
                {
                  key: 'authorCommission',
                  header: 'Author Royalty Earned',
                  sortable: true,
                  sortValue: b => b.authorCommission,
                  render: book => (
                    <span className="font-heading text-sm font-bold text-emerald-600">
                      {formatCurrency(book.authorCommission)}
                    </span>
                  ),
                },
              ]}
              emptyMessage="No book commission records found."
            />
          </section>
        </section>
      )}

      {/* ========================================================= */}
      {/* MODAL 1: Reject Application Reason Modal                  */}
      {/* ========================================================= */}
      {rejectingApp && (
        <div
          onClick={() => {
            setRejectingApp(null);
            setAppFeedback('');
          }}
          className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-6 sm:py-4">
              <div>
                <h2 className="font-heading text-base font-bold text-slate-900 sm:text-lg">
                  Reason for Rejection
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Applicant: <strong>{rejectingApp.displayName}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRejectingApp(null);
                  setAppFeedback('');
                }}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close"
              >
                <FiX size={18} />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
              <textarea
                value={appFeedback}
                onChange={event => setAppFeedback(event.target.value)}
                rows="4"
                placeholder="Enter specific reason for rejecting this application..."
                className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-900 outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500"
              />
            </div>
            <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-100 px-4 py-3 sm:flex-row sm:justify-end sm:px-6 sm:py-4">
              <button
                type="button"
                onClick={() => {
                  setRejectingApp(null);
                  setAppFeedback('');
                }}
                className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 sm:w-auto sm:py-2"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={reviewingAppId === rejectingApp.id}
                onClick={() =>
                  appFeedback.trim()
                    ? decideApplication(rejectingApp, 'REJECTED')
                    : toast.error('Please specify a rejection reason.')
                }
                className="w-full rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-rose-700 shadow-xs sm:w-auto sm:py-2 disabled:opacity-60"
              >
                Reject Application
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Application Details & Review */}
      {selectedApplication && (
        <div
          onClick={() => {
            setSelectedApplication(null);
            setAppFeedback('');
          }}
          className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-heading text-base font-bold text-slate-900 sm:text-lg">
                    {selectedApplication.displayName}
                  </h2>
                  <StatusBadge status={selectedApplication.status} />
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  {selectedApplication.displayEmail}
                  {selectedApplication.phone ? ` · ${selectedApplication.phone}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedApplication(null);
                  setAppFeedback('');
                }}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close"
              >
                <FiX size={18} />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-5 text-xs">
              <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3">
                <div>
                  <p className="text-slate-400">Primary Genre</p>
                  <p className="font-semibold text-slate-800">
                    {selectedApplication.primaryGenre || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Writing Since</p>
                  <p className="font-semibold text-slate-800">
                    {selectedApplication.writingSince || '—'}
                  </p>
                </div>
                <div className="col-span-2">
                  <p className="text-slate-400">Address</p>
                  <p className="font-semibold text-slate-800">
                    {selectedApplication.address || '—'}
                  </p>
                </div>
              </div>

              {(selectedApplication.shortBio || selectedApplication.introduction) && (
                <div>
                  <p className="mb-1 font-semibold text-slate-700">Introduction / Bio</p>
                  <p className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 leading-relaxed text-slate-700">
                    {selectedApplication.introduction || selectedApplication.shortBio}
                  </p>
                </div>
              )}

              {selectedApplication.writingSample && (
                <div>
                  <p className="mb-1 font-semibold text-slate-700">Writing Sample</p>
                  <p className="whitespace-pre-line rounded-xl border border-slate-100 bg-slate-50/60 p-3 leading-relaxed text-slate-700">
                    {selectedApplication.writingSample}
                  </p>
                </div>
              )}

              {selectedApplication.motivation && (
                <div>
                  <p className="mb-1 font-semibold text-slate-700">Motivation</p>
                  <p className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 leading-relaxed text-slate-700">
                    {selectedApplication.motivation}
                  </p>
                </div>
              )}

              {String(selectedApplication.status || '').toUpperCase() === 'PENDING' &&
              can(PERMISSIONS.AUTHOR_APPLICATIONS_REVIEW) ? (
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Review Note (Optional for approval, required for rejection)
                  </label>
                  <textarea
                    value={appFeedback}
                    onChange={e => setAppFeedback(e.target.value)}
                    rows={3}
                    placeholder="Write review note for the applicant..."
                    className="w-full rounded-xl border border-slate-200 p-3 text-xs text-slate-900 outline-none focus:border-primary"
                  />
                </div>
              ) : (
                selectedApplication.reviewNote && (
                  <div>
                    <p className="mb-1 font-semibold text-slate-700">Review Note</p>
                    <p className="rounded-xl bg-amber-50 p-3 text-amber-900">
                      {selectedApplication.reviewNote}
                    </p>
                  </div>
                )
              )}
            </div>

            {String(selectedApplication.status || '').toUpperCase() === 'PENDING' &&
              can(PERMISSIONS.AUTHOR_APPLICATIONS_REVIEW) && (
                <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-slate-100 px-5 py-3.5">
                  <button
                    type="button"
                    disabled={reviewingAppId === selectedApplication.id}
                    onClick={() =>
                      appFeedback.trim()
                        ? decideApplication(selectedApplication, 'REJECTED', appFeedback)
                        : toast.error('Please enter a review note for rejection.')
                    }
                    className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    disabled={reviewingAppId === selectedApplication.id}
                    onClick={() =>
                      decideApplication(selectedApplication, 'APPROVED', appFeedback)
                    }
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    Approve Author
                  </button>
                </div>
              )}
          </div>
        </div>
      )}

      {/* Payout Details & Action Confirmation Modals */}
      {renderPayoutModals()}

      {/* MODAL: Edit Book Royalty Rate Dialog */}
      {renderRoyaltyModal()}
    </div>
  );
}
