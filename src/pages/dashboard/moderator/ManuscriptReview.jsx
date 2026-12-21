import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  LuArrowDown as ArrowDown,
  LuArrowRight as ArrowRight,
  LuArrowUp as ArrowUp,
  LuArrowUpDown as ArrowUpDown,
  LuBookOpen as BookOpen,
  LuCheck as CheckIcon,
  LuClock as ClockIcon,
  LuDownload as Download,
  LuExternalLink as ExternalLink,
  LuFileText as FileText,
  LuPenTool as PenTool,
  LuRefreshCw as RefreshIcon,
  LuSearch as Search,
  LuUpload as Upload,
  LuX as XIcon,
} from 'react-icons/lu';
import Pagination from '../../../components/common/Pagination';
import Skeleton, { TableSkeletonRows } from '../../../components/common/Skeleton';
import PageHeader from '../../../components/dashboard/PageHeader';
import { useAuth } from '../../../features/auth/useAuth';
import { moderatorApi } from '../../../features/dashboard/moderator/moderatorApi';
import { booksApi, flattenCategories } from '../../../features/dashboard/books/booksApi';
import { PERMISSIONS } from '../../../utils/roles';
import { getKpiTone } from '../../../utils/statCardTones';

const STATUS_META = {
  SUBMITTED: {
    label: 'Submitted',
    tone: 'bg-sky-50 text-sky-700 ring-sky-200',
    dot: 'bg-sky-500',
  },
  IN_REVIEW: {
    label: 'In Review',
    tone: 'bg-amber-50 text-amber-700 ring-amber-200',
    dot: 'bg-amber-500',
  },
  REVISION_REQUESTED: {
    label: 'Revision Requested',
    tone: 'bg-orange-50 text-orange-700 ring-orange-200',
    dot: 'bg-orange-500',
  },
  APPROVED: {
    label: 'Approved',
    tone: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    dot: 'bg-emerald-500',
  },
  REJECTED: {
    label: 'Rejected',
    tone: 'bg-rose-50 text-rose-700 ring-rose-200',
    dot: 'bg-rose-500',
  },
};

const formatDay = d => {
  if (!d) return '—';
  const parsed = new Date(d);
  if (Number.isNaN(parsed.getTime())) return String(d);
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const formatDateTime = d => {
  if (!d) return '—';
  const parsed = new Date(d);
  if (Number.isNaN(parsed.getTime())) return String(d);
  return parsed.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

const formatFileSize = bytes => {
  if (!bytes) return '';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
};

function StatusPill({ status }) {
  const key = String(status || 'SUBMITTED').toUpperCase();
  const meta = STATUS_META[key] ?? {
    label: key.replace(/_/g, ' '),
    tone: 'bg-slate-50 text-slate-700 ring-slate-200',
    dot: 'bg-slate-500',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${meta.tone}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

function ManuscriptModal({
  manuscript,
  canReview,
  canConvert,
  editors,
  editorsLoading,
  editorsError,
  onClose,
  onDecisionUpdated,
}) {
  const [feedback, setFeedback] = useState(manuscript?.feedback || '');
  const [busy, setBusy] = useState(false);
  const currentEditorId = String(
    manuscript?.editorId || manuscript?.assignedEditor?.id || '',
  );
  const [editorId, setEditorId] = useState(currentEditorId);
  // Keep the current editor selectable even if they are not in the loaded list.
  const editorOptions =
    currentEditorId && !editors.some(editor => String(editor.id) === currentEditorId)
      ? [
          {
            id: currentEditorId,
            name: manuscript?.editorName || manuscript?.editor?.name || 'Current editor',
          },
          ...editors,
        ]
      : editors;
  const [categories, setCategories] = useState([]);
  const [publishers, setPublishers] = useState([]);
  const [categoryId, setCategoryId] = useState('');
  const [publisherId, setPublisherId] = useState('');
  const [converting, setConverting] = useState(false);

  useEffect(() => {
    const onKeyDown = e => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    // GET /publishers is STAFF-only and convert-to-book is ADMIN-only.
    if (!canConvert || String(manuscript?.status || '').toUpperCase() !== 'APPROVED') return;
    let active = true;
    Promise.all([
      booksApi.getCategories(),
      booksApi.getPublishers({ page: 1, limit: 100 }),
    ])
      .then(([categoryResponse, publisherResponse]) => {
        if (!active) return;
        setCategories(flattenCategories(categoryResponse.data));
        setPublishers(publisherResponse.data);
      })
      .catch(error => {
        if (active) {
          toast.error(error.message || 'Failed to load book conversion options.');
        }
      });
    return () => {
      active = false;
    };
  }, [canConvert, manuscript?.status]);

  if (!manuscript) return null;

  const isFileSubmission = manuscript.submitMode === 'file' || Boolean(manuscript.fileUrl);
  const readableContent =
    manuscript.text || manuscript.content || manuscript.summary || '';
  const estimatedWords =
    manuscript.wordCount ||
    (readableContent ? readableContent.trim().split(/\s+/).length : 0);

  const handleDecision = async nextStatus => {
    if ((nextStatus === 'REJECTED' || nextStatus === 'REVISION_REQUESTED') && !feedback.trim()) {
      toast.error('Please add feedback for the author.');
      return;
    }
    setBusy(true);
    let statusUpdated = false;
    try {
      const priority = ['LOW', 'NORMAL', 'HIGH'].includes(
        String(manuscript.priority || '').toUpperCase(),
      )
        ? String(manuscript.priority).toUpperCase()
        : 'NORMAL';
      const res = await moderatorApi.updateManuscriptStatus(manuscript.id, {
        status: nextStatus,
        priority,
      });
      statusUpdated = true;
      if (feedback.trim()) {
        await moderatorApi.sendManuscriptFeedback(manuscript.id, feedback);
      }
      toast.success(
        nextStatus === 'APPROVED'
          ? 'Manuscript approved.'
          : nextStatus === 'REVISION_REQUESTED'
            ? 'Revision requested from author.'
            : 'Manuscript rejected.',
      );
      onDecisionUpdated(res?.data || { ...manuscript, status: nextStatus, feedback });
      onClose();
    } catch (err) {
      if (statusUpdated) {
        onDecisionUpdated({ ...manuscript, status: nextStatus, feedback });
        toast.error(
          `Decision saved, but feedback failed: ${err?.message || 'Unknown error.'}`,
        );
      } else {
        toast.error(err?.message || 'Failed to submit manuscript decision.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleAssignEditor = async () => {
    // PATCH /manuscripts/:id/assign requires an editor; unassigning is not supported.
    if (!editorId) {
      toast.error('Select an editor to assign.');
      return;
    }
    setBusy(true);
    try {
      await moderatorApi.assignManuscript(manuscript.id, editorId);
      toast.success('Manuscript assigned.');
      onDecisionUpdated();
    } catch (error) {
      toast.error(error.message || 'Failed to update manuscript assignment.');
    } finally {
      setBusy(false);
    }
  };

  const handleConvertToBook = async () => {
    if (!publisherId || !categoryId) {
      toast.error('Select a publisher and category first.');
      return;
    }
    setConverting(true);
    try {
      await moderatorApi.convertManuscriptToBook(manuscript.id, {
        publisherId,
        categoryId,
      });
      toast.success('Manuscript converted to a book.');
      onDecisionUpdated();
      onClose();
    } catch (error) {
      toast.error(error.message || 'Failed to convert manuscript to a book.');
    } finally {
      setConverting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-2.5 backdrop-blur-xs sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-start gap-3.5">
            <div className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/20 text-dark sm:flex">
              <BookOpen size={22} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-heading text-lg font-bold text-slate-900 sm:text-xl">
                  {manuscript.title}
                </h2>
                <StatusPill status={manuscript.status} />
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                <span className="font-semibold text-slate-700">
                  {manuscript.authorName}
                </span>
                <span>•</span>
                <span>Category: {manuscript.type || 'General'}</span>
                <span>•</span>
                <span>Submitted {formatDay(manuscript.submittedAt)}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <XIcon size={20} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto bg-slate-50/70 p-4 sm:p-6">
          <div className="grid gap-5 lg:grid-cols-[1.55fr_1fr]">
            {/* Left Column: Manuscript Viewer */}
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 sm:grid-cols-4">
                <div>
                  <p className="text-[11px] font-medium text-slate-500">Book Name</p>
                  <p className="mt-0.5 truncate text-xs font-bold text-slate-900 sm:text-sm">
                    {manuscript.title}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-slate-500">Category</p>
                  <p className="mt-0.5 truncate text-xs font-bold text-slate-900 sm:text-sm">
                    {manuscript.type || 'General'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-slate-500">Submit as</p>
                  <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-bold text-slate-900 sm:text-sm">
                    {isFileSubmission ? (
                      <>
                        <Upload size={13} className="text-blue-600" />
                        Upload File
                      </>
                    ) : (
                      <>
                        <PenTool size={13} className="text-amber-600" />
                        Write Text
                      </>
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-slate-500">
                    {isFileSubmission && manuscript.pagesCount
                      ? 'Length'
                      : 'Word Count'}
                  </p>
                  <p className="mt-0.5 text-xs font-bold text-slate-900 sm:text-sm">
                    {manuscript.pagesCount
                      ? `${manuscript.pagesCount} pages`
                      : estimatedWords
                        ? `${estimatedWords.toLocaleString()} words`
                        : '—'}
                  </p>
                </div>
              </div>

              {isFileSubmission && manuscript.fileUrl && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-200/80 bg-blue-50/40 px-4 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                      <FileText size={18} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">
                        {manuscript.fileName || 'Manuscript File'}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatFileSize(manuscript.fileSize) || 'Manuscript document'}
                        {manuscript.wordCount
                          ? ` • ${manuscript.wordCount.toLocaleString()} words`
                          : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={manuscript.fileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                    >
                      <ExternalLink size={13} />
                      Open File
                    </a>
                    <a
                      href={manuscript.fileUrl}
                      download={manuscript.fileName || undefined}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-dark px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      <Download size={13} />
                      Download
                    </a>
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-amber-900/15 bg-white p-3 shadow-inner sm:p-4">
                {isFileSubmission &&
                manuscript.fileUrl &&
                manuscript.fileType === 'application/pdf' ? (
                  <iframe
                    src={manuscript.fileUrl}
                    title={manuscript.title}
                    className="h-[380px] w-full rounded-xl"
                  />
                ) : (
                  <div className="space-y-4">
                    {manuscript.summary &&
                      manuscript.summary !== readableContent && (
                        <div className="rounded-xl p-3.5 text-xs leading-relaxed text-slate-600 ring-1 ring-amber-900/10">
                          <span className="font-bold text-slate-800">
                            Summary:{' '}
                          </span>
                          {manuscript.summary}
                        </div>
                      )}

                    <div className="max-h-[340px] overflow-y-auto pr-1 text-sm leading-7 text-slate-800 whitespace-pre-line">
                      {readableContent ||
                        'File attached above. No plain-text preview was included with this upload.'}
                    </div>
                  </div>
                )}

                {manuscript.comments && (
                  <div className="mt-4 rounded-xl border border-amber-200/70 bg-amber-50/70 px-4 py-3 text-xs text-amber-950">
                    <span className="font-bold">Author Note: </span>
                    {manuscript.comments}
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Author Profile & Decision */}
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5">
                <p className="text-[11px] font-bold tracking-wider text-slate-500">
                  Author Details
                </p>
                <div className="mt-3 flex items-center gap-3">
                  {manuscript.authorAvatar ? (
                    <img
                      src={manuscript.authorAvatar}
                      alt={manuscript.authorName}
                      className="h-11 w-11 rounded-full object-cover ring-2 ring-primary/30"
                    />
                  ) : (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-bold text-primary ring-2 ring-primary/30">
                      {String(manuscript.authorName || 'A')
                        .charAt(0)
                        .toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate font-heading text-sm font-bold text-slate-900">
                      {manuscript.authorName}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {manuscript.authorEmail || 'No email'}
                    </p>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-xs">
                  <div>
                    <p className="text-slate-400">Submitted</p>
                    <p className="font-semibold text-slate-700">
                      {formatDateTime(manuscript.submittedAt)}
                    </p>
                  </div>
                  {manuscript.reviewedAt && (
                    <div>
                      <p className="text-slate-400">Reviewed</p>
                      <p className="font-semibold text-slate-700">
                        {formatDateTime(manuscript.reviewedAt)}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {canReview && (
                <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 sm:p-4">
                  <div className="mb-4 border-b border-slate-100 pb-4">
                    <label className="block">
                      <span className="text-xs font-semibold text-slate-700">
                        Assign Editor
                      </span>
                      <select
                        value={editorId}
                        onChange={event => setEditorId(event.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-primary"
                      >
                        <option value="" disabled>
                          {currentEditorId ? 'Select editor' : 'Unassigned — select editor'}
                        </option>
                        {editorOptions.map(editor => (
                          <option key={editor.id} value={editor.id}>
                            {editor.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    {editorsLoading && (
                      <p className="mt-1 text-xs text-slate-500">Loading editors…</p>
                    )}
                    {editorsError && (
                      <p role="alert" className="mt-1 text-xs text-rose-600">
                        {editorsError}
                      </p>
                    )}
                    <button
                      type="button"
                      disabled={busy || !editorId || editorId === currentEditorId}
                      onClick={handleAssignEditor}
                      className="mt-2 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      Save assignment
                    </button>
                  </div>

                  {canConvert && String(manuscript.status).toUpperCase() === 'APPROVED' && (
                    <div className="mb-4 space-y-2 border-b border-slate-100 pb-4">
                      <p className="text-xs font-semibold text-slate-700">
                        Convert to book
                      </p>
                      <select
                        value={publisherId}
                        onChange={event => setPublisherId(event.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-primary"
                      >
                        <option value="">Select publisher</option>
                        {publishers.map(publisher => (
                          <option key={publisher.id} value={publisher.id}>
                            {publisher.name}
                          </option>
                        ))}
                      </select>
                      <select
                        value={categoryId}
                        onChange={event => setCategoryId(event.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-primary"
                      >
                        <option value="">Select category</option>
                        {categories.map(category => (
                          <option key={category.id} value={category.id}>
                            {category.nameBn || category.nameEn}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={converting || !categories.length || !publishers.length}
                        onClick={handleConvertToBook}
                        className="w-full rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        {converting ? 'Converting...' : 'Convert to book'}
                      </button>
                    </div>
                  )}

                  <p className="text-[11px] font-bold tracking-wider text-slate-400">
                    Decision
                  </p>

                  <label className="mt-3 block">
                    <span className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Feedback for Author
                    </span>
                    <textarea
                      rows={4}
                      value={feedback}
                      onChange={e => setFeedback(e.target.value)}
                      placeholder="Write review remarks or publishing instructions for the author..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm outline-none transition focus:border-primary focus:bg-white"
                    />
                  </label>

                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDecision('APPROVED')}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <CheckIcon size={15} />
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDecision('REJECTED')}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-rose-700 disabled:opacity-50"
                    >
                      <XIcon size={15} />
                      <span>Reject</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleDecision('REVISION_REQUESTED')}
                      className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 transition hover:bg-amber-100 disabled:opacity-50"
                    >
                      <ClockIcon size={14} />
                      <span>Request Revision</span>
                    </button>
                  </div>

                  {manuscript.feedback && (
                    <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs text-slate-600">
                      <p className="font-semibold text-slate-800">
                        Last Sent Feedback
                      </p>
                      <p className="mt-1 leading-relaxed">{manuscript.feedback}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SortButton({ field, sort, onToggle, children }) {
  return (
    <button
      type="button"
      onClick={() => onToggle(field)}
      className="inline-flex items-center gap-1 hover:text-slate-900"
    >
      {children}
      {sort.key === field ? (
        sort.dir === 'asc' ? (
          <ArrowUp size={12} />
        ) : (
          <ArrowDown size={12} />
        )
      ) : (
        <ArrowUpDown size={12} className="text-slate-300" />
      )}
    </button>
  );
}

function ManuscriptReview() {
  const { can, currentUser } = useAuth();
  const canReview = can(PERMISSIONS.MANUSCRIPTS_REVIEW);
  // Super admins are normalized to 'admin'; convert-to-book is ADMIN_ROLES only.
  const isAdmin = currentUser?.role === 'admin';

  const [editors, setEditors] = useState([]);
  const [editorsLoading, setEditorsLoading] = useState(canReview);
  const [editorsError, setEditorsError] = useState('');
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [stats, setStats] = useState(null);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedManuscript, setSelectedManuscript] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'pending' | 'approved' | 'rejected'
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sort, setSort] = useState({ key: 'submittedAt', dir: 'desc' });

  // Editors: GET /employees is admin-only, so moderators use
  // GET /follow-ups/assignees (active workers & moderators) instead.
  useEffect(() => {
    if (!canReview) return undefined;
    let active = true;
    Promise.allSettled([
      isAdmin
        ? moderatorApi.getEmployees({ page: 1, limit: 100 })
        : Promise.resolve({ data: [] }),
      moderatorApi.getFollowUpAssignees(),
    ])
      .then(([employeesResult, assigneesResult]) => {
        if (!active) return;
        const byId = new Map();
        if (employeesResult.status === 'fulfilled') {
          employeesResult.value.data
            .filter(editor => String(editor.status || 'ACTIVE').toUpperCase() === 'ACTIVE')
            .forEach(editor => byId.set(String(editor.id), editor));
        }
        if (assigneesResult.status === 'fulfilled') {
          assigneesResult.value.forEach(staff => {
            if (!byId.has(String(staff.id))) {
              byId.set(String(staff.id), {
                id: staff.id,
                name: staff.name,
                role: staff.apiRole || staff.role,
                status: 'ACTIVE',
              });
            }
          });
        }
        setEditors(
          Array.from(byId.values()).sort((a, b) =>
            String(a.name || '').localeCompare(String(b.name || '')),
          ),
        );
        if (
          employeesResult.status === 'rejected' &&
          assigneesResult.status === 'rejected'
        ) {
          setEditorsError(
            assigneesResult.reason?.message || 'Failed to load editors.',
          );
        }
      })
      .finally(() => {
        if (active) setEditorsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [canReview, isAdmin]);

  const loadManuscripts = useCallback(
    async (targetPage = page, targetLimit = limit) => {
      setLoading(true);
      setError('');
      try {
        const res = await moderatorApi.getManuscripts({
          page: targetPage,
          limit: targetLimit,
        });
        setItems(Array.isArray(res?.data) ? res.data : []);
        setMeta(res?.meta || null);
        setStats(res?.stats || res?.meta?.stats || null);
      } catch (err) {
        setError(err?.message || 'Failed to load manuscripts.');
      } finally {
        setLoading(false);
      }
    },
    [limit, page],
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadManuscripts(page, limit);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [limit, loadManuscripts, page]);

  const openManuscriptDetail = async manuscript => {
    setSelectedManuscript(manuscript);
    try {
      const res = await moderatorApi.getManuscriptById(manuscript.id);
      if (res?.data) {
        setSelectedManuscript(curr =>
          curr && String(curr.id) === String(manuscript.id) ? res.data : curr,
        );
      }
    } catch {
      // Keep row data if detail endpoint is unavailable
    }
  };

  const statCounts = useMemo(() => {
    if (stats) {
      return {
        all: Number(stats.total ?? meta?.total ?? items.length),
        pending:
          Number(stats.submitted ?? 0) +
          Number(stats.inReview ?? 0) +
          Number(stats.revisionRequested ?? 0),
        approved: Number(stats.approved ?? 0),
        rejected: Number(stats.rejected ?? 0),
      };
    }
    return {
      all: meta?.total ?? items.length,
      pending: items.filter(
        m =>
        !['APPROVED', 'REJECTED'].includes(
            String(m.status || '').toUpperCase(),
          ),
      ).length,
      approved: items.filter(m =>
      String(m.status || '').toUpperCase() === 'APPROVED',
      ).length,
      rejected: items.filter(m =>
      String(m.status || '').toUpperCase() === 'REJECTED',
      ).length,
    };
  }, [items, meta?.total, stats]);

  const statCards = [
    { key: 'all', label: 'Total Manuscripts', icon: BookOpen, count: statCounts.all },
    { key: 'pending', label: 'Pending Review', icon: ClockIcon, count: statCounts.pending },
    { key: 'approved', label: 'Approved', icon: CheckIcon, count: statCounts.approved },
    { key: 'rejected', label: 'Rejected', icon: XIcon, count: statCounts.rejected },
  ];

  const categories = useMemo(
    () => [...new Set(items.map(m => m.type).filter(Boolean))],
    [items],
  );

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();

    const filtered = items
      .filter(m => {
        const upper = String(m.status || '').toUpperCase();
        if (statusFilter === 'pending') {
          return !['APPROVED', 'REJECTED'].includes(upper);
        }
        if (statusFilter === 'approved') {
          return upper === 'APPROVED';
        }
        if (statusFilter === 'rejected') {
          return upper === 'REJECTED';
        }
        return true;
      })
      .filter(m => !categoryFilter || m.type === categoryFilter)
      .filter(m => {
        if (!q) return true;
        return [m.title, m.type, m.id, m.authorName, m.authorEmail, m.fileName].some(v =>
          String(v ?? '')
            .toLowerCase()
            .includes(q),
        );
      });

    return [...filtered].sort((a, b) => {
      const getVal = item => {
        if (sort.key === 'title') return item.title || '';
        if (sort.key === 'author') return item.authorName || '';
        if (sort.key === 'type') return item.type || '';
        if (sort.key === 'status') return item.status || '';
        return item.submittedAt ? new Date(item.submittedAt).toISOString() : '';
      };
      const x = getVal(a);
      const y = getVal(b);
      return (x > y ? 1 : x < y ? -1 : 0) * (sort.dir === 'asc' ? 1 : -1);
    });
  }, [items, search, statusFilter, categoryFilter, sort]);

  const toggleSort = key =>
    setSort(s => ({
      key,
      dir: s.key === key && s.dir === 'asc' ? 'desc' : 'asc',
    }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageHeader
          title="Author Manuscripts"
          description="Browse author manuscripts, inspect submissions, and record editorial decisions."
        />
        <button
          type="button"
          onClick={() => loadManuscripts(page, limit)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshIcon size={14} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => loadManuscripts(page, limit)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100/50"
          >
            <RefreshIcon size={12} />
            Retry
          </button>
        </div>
      )}

      {/* Clickable Summary Stat Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {statCards.map((card, idx) => {
          const Icon = card.icon;
          const isActive = statusFilter === card.key;
          const tone = getKpiTone(idx);
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setStatusFilter(card.key)}
              className={`rounded-2xl border p-4 text-left transition ${tone.card} ${
                isActive ? 'ring-2 ring-dark ring-offset-1' : 'hover:opacity-95'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className={`text-xs font-semibold ${tone.label}`}>
                    {card.label}
                  </p>
                  <p className={`mt-1 font-heading text-2xl font-bold ${tone.value}`}>
                    {loading && !stats ? '...' : card.count}
                  </p>
                </div>
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-xl ${tone.icon}`}
                >
                  <Icon size={18} />
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Directory Table */}
      <section className="rounded-2xl border border-slate-200/80 bg-white shadow-xs">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="relative w-full sm:max-w-xs">
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search book name, author, category..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2 pl-9 pr-3 text-sm outline-none transition focus:border-primary focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={categoryFilter}
              onChange={e => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-primary"
            >
              <option value="">All Categories</option>
              {categories.map(cat => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
              {[
                { key: 'all', label: 'All' },
                { key: 'pending', label: 'Pending' },
                { key: 'approved', label: 'Approved' },
                { key: 'rejected', label: 'Rejected' },
              ].map(tab => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                    statusFilter === tab.key
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">
                  <SortButton field="title" sort={sort} onToggle={toggleSort}>
                    Book Name
                  </SortButton>
                </th>
                <th className="px-4 py-3.5">
                  <SortButton field="author" sort={sort} onToggle={toggleSort}>
                    Author
                  </SortButton>
                </th>
                <th className="px-4 py-3.5">
                  <SortButton field="type" sort={sort} onToggle={toggleSort}>
                    Category
                  </SortButton>
                </th>
                <th className="px-4 py-3.5">Submit as</th>
                <th className="px-4 py-3.5">
                  <SortButton field="submittedAt" sort={sort} onToggle={toggleSort}>
                    Submitted
                  </SortButton>
                </th>
                <th className="px-4 py-3.5">
                  <SortButton field="status" sort={sort} onToggle={toggleSort}>
                    Status
                  </SortButton>
                </th>
                <th className="px-5 py-3.5 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && rows.length === 0 ? (
                <TableSkeletonRows rows={5} columns={7} />
              ) : (
                rows.map(m => {
                const isFile = m.submitMode === 'file';
                return (
                  <tr
                    key={m.id}
                    onClick={() => openManuscriptDetail(m)}
                    className="group cursor-pointer transition hover:bg-amber-50/40"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-dark">
                          <BookOpen size={17} />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-heading text-sm font-bold text-slate-900">
                            {m.title}
                          </p>
                          <p className="line-clamp-1 text-xs text-slate-500">
                            {m.summary || m.comments || m.id}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2.5">
                        {m.authorAvatar ? (
                          <img
                            src={m.authorAvatar}
                            alt={m.authorName}
                            className="h-8 w-8 rounded-full object-cover ring-1 ring-slate-200"
                          />
                        ) : (
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-primary">
                            {String(m.authorName || 'A')
                              .charAt(0)
                              .toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold sm:text-sm">
                            {m.authorName}
                          </p>
                          <p className="truncate text-[11px] text-slate-500">
                            {m.authorEmail || '—'}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="whitespace-nowrap px-4 py-4">
                      <span className="inline-flex rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold">
                        {m.type || 'General'}
                      </span>
                    </td>

                    <td className="px-4 py-4">
                      <div className="space-y-0.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            isFile
                              ? 'bg-blue-50 text-blue-700'
                              : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {isFile ? (
                            <>
                              <Upload size={11} /> Upload File
                            </>
                          ) : (
                            <>
                              <PenTool size={11} /> Write Text
                            </>
                          )}
                        </span>
                        <p className="max-w-[160px] truncate text-[11px] text-slate-500">
                          {isFile
                            ? m.fileName || 'Document'
                            : m.wordCount
                              ? `${m.wordCount.toLocaleString()} words`
                              : 'Written manuscript'}
                        </p>
                      </div>
                    </td>

                    <td className="whitespace-nowrap px-4 py-4 text-xs font-medium text-slate-600">
                      {formatDay(m.submittedAt)}
                    </td>

                    <td className="whitespace-nowrap px-4 py-4">
                      <StatusPill status={m.status} />
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-right">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 transition group-hover:text-dark">
                        <span>Read</span>
                        <ArrowRight
                          size={14}
                          className="transition group-hover:translate-x-0.5"
                        />
                      </span>
                    </td>
                  </tr>
                );
              })
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards */}
        <div className="grid gap-3 p-4 md:hidden">
          {rows.map(m => {
            const isFile = m.submitMode === 'file';
            return (
              <div
                key={m.id}
                onClick={() => openManuscriptDetail(m)}
                className="cursor-pointer rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-primary"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-heading text-sm font-bold text-slate-900">
                      {m.title}
                    </p>
                    <p className="text-xs text-slate-500">
                      {m.authorName} · {m.type}
                    </p>
                  </div>
                  <StatusPill status={m.status} />
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                    {isFile ? (
                      <>
                        <Upload size={12} /> Upload File
                      </>
                    ) : (
                      <>
                        <PenTool size={12} /> Write Text
                      </>
                    )}
                  </span>
                  <span>Submitted {formatDay(m.submittedAt)}</span>
                </div>
              </div>
            );
          })}
        </div>

        {loading && rows.length === 0 && (
          <div aria-hidden="true" className="divide-y divide-slate-100 md:hidden">
            {Array.from({ length: 4 }, (_, idx) => (
              <div key={idx} className="space-y-3 p-4">
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-5 w-44 bg-slate-200/80" />
                  <Skeleton className="h-5 w-16 rounded-full bg-slate-200/80" />
                </div>
                <Skeleton className="h-3.5 w-32 bg-slate-200/80" />
                <Skeleton className="h-3.5 w-full bg-slate-200/80" />
              </div>
            ))}
          </div>
        )}

        {!loading && rows.length === 0 && (
          <div className="py-14 text-center">
            <BookOpen size={36} className="mx-auto text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-slate-700">
              No manuscripts found
            </p>
          </div>
        )}
      </section>

      {meta && (
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
          <Pagination
            currentPage={meta.page ?? page}
            totalPages={meta.totalPages ?? 1}
            totalItems={meta.total ?? items.length}
            pageSize={limit}
            pageSizeOptions={[10, 20, 50]}
            itemLabel="manuscripts"
            onPageChange={setPage}
            onPageSizeChange={size => {
              setLimit(size);
              setPage(1);
            }}
          />
        </div>
      )}

      {selectedManuscript && (
        <ManuscriptModal
          key={selectedManuscript.id}
          manuscript={selectedManuscript}
          canReview={canReview}
          canConvert={isAdmin}
          editors={editors}
          editorsLoading={editorsLoading}
          editorsError={editorsError}
          onClose={() => setSelectedManuscript(null)}
          onDecisionUpdated={updated => {
            if (updated) setSelectedManuscript(updated);
            return loadManuscripts(page, limit);
          }}
        />
      )}
    </div>
  );
}

export default ManuscriptReview;
