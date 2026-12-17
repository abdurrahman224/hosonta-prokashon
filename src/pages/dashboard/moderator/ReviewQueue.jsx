import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { FiRefreshCw } from 'react-icons/fi';
import DataTable from '../../../components/dashboard/DataTable';
import PageHeader from '../../../components/dashboard/PageHeader';
import ReviewModal from '../../../components/dashboard/ReviewModal';
import StatusBadge from '../../../components/dashboard/StatusBadge';
import Pagination from '../../../components/common/Pagination';
import { useAuth } from '../../../features/auth/useAuth';
import { booksApi } from '../../../features/dashboard/books/booksApi';
import { PERMISSIONS } from '../../../utils/roles';

function ReviewQueue() {
  const { can } = useAuth();
  const [submissions, setSubmissions] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedSubmission, setSelectedSubmission] = useState(null);

  const loadSubmissions = useCallback(
    async (targetPage = page, targetLimit = limit) => {
      setLoading(true);
      setError('');
      try {
        const res = await booksApi.getBookSubmissions({
          page: targetPage,
          limit: targetLimit,
        });
        setSubmissions(res?.data || []);
        setMeta(res?.meta || null);
      } catch (err) {
        setError(err?.message || 'Failed to load book submissions.');
      } finally {
        setLoading(false);
      }
    },
    [limit, page],
  );

  useEffect(() => {
    loadSubmissions(page, limit);
  }, [limit, loadSubmissions, page]);

  const categories = useMemo(
    () => [...new Set(submissions.map(item => item.category).filter(Boolean))],
    [submissions],
  );

  const authorOptions = useMemo(
    () =>
      [...new Set(submissions.map(item => item.authorName).filter(Boolean))].map(
        name => ({ value: name, label: name }),
      ),
    [submissions],
  );

  const waitingLabel = dateStr => {
    if (!dateStr) return 'Just now';
    const days = Math.floor(
      (Date.now() - new Date(dateStr).getTime()) / 86400000,
    );
    return days <= 0 ? 'Today' : `${days} days ago`;
  };

  const reviewBook = async (submission, decision, comment) => {
    if (!can(PERMISSIONS.BOOKS_UPDATE)) {
      toast.error('You do not have permission to review submissions.');
      return;
    }

    const statusMap = {
      approve: 'APPROVED',
      revision: 'REVISION_REQUESTED',
      reject: 'REJECTED',
    };
    const nextStatus = statusMap[decision];
    if (!nextStatus) return;

    try {
      await booksApi.reviewBookSubmission(submission.id, {
        status: nextStatus,
        reviewNote: comment,
      });
      setSelectedSubmission(null);
      toast.success(
        decision === 'approve'
          ? 'Book approved.'
          : decision === 'revision'
            ? 'Revision requested.'
            : 'Submission rejected.',
      );
      await loadSubmissions(page, limit);
    } catch (err) {
      toast.error(err?.message || 'Failed to save review decision.');
    }
  };

  return (
    <>
      <PageHeader
        title="Book Review Queue"
        description="Review pending book submissions and approve or request revisions."
      />

      {error && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => loadSubmissions(page, limit)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100/50"
          >
            <FiRefreshCw size={12} />
            Retry
          </button>
        </div>
      )}

      <DataTable
        title="Pending Book Reviews"
        subtitle="Catalog submissions awaiting editorial review"
        data={submissions}
        loading={loading}
        pagination={false}
        selectable={false}
        searchKeys={['title', 'authorName', 'category']}
        searchPlaceholder="Search by book or author name..."
        filters={[
          {
            key: 'status',
            label: 'All Statuses',
            options: [
              { value: 'PENDING', label: 'Pending' },
              { value: 'REVISION_REQUESTED', label: 'Revision Requested' },
              { value: 'APPROVED', label: 'Approved' },
              { value: 'REJECTED', label: 'Rejected' },
            ],
            predicate: (item, selectedStatus) =>
              String(item.status || '').toUpperCase() ===
              String(selectedStatus).toUpperCase(),
          },
          {
            key: 'category',
            label: 'All Categories',
            options: categories.map(value => ({ value, label: value })),
          },
          {
            key: 'authorName',
            label: 'All Authors',
            options: authorOptions,
          },
        ]}
        onRowClick={setSelectedSubmission}
        columns={[
          {
            key: 'title',
            header: 'Book Title',
            sortable: true,
            render: item => (
              <div>
                <span className="font-semibold text-slate-800">
                  {item.title}
                </span>
                {item.reviewNote && (
                  <p className="mt-0.5 text-xs text-slate-500">
                    Note: {item.reviewNote}
                  </p>
                )}
              </div>
            ),
          },
          { key: 'authorName', header: 'Author', sortable: true },
          { key: 'category', header: 'Category' },
          {
            key: 'submittedAt',
            header: 'Waiting Time',
            sortable: true,
            sortValue: item => new Date(item.submittedAt ?? 0).getTime(),
            render: item => waitingLabel(item.submittedAt),
          },
          {
            key: 'status',
            header: 'Status',
            render: item => <StatusBadge status={item.status} />,
          },
        ]}
        emptyMessage="No book submissions found."
      />

      {meta && (
        <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
          <Pagination
            currentPage={meta.page ?? page}
            totalPages={meta.totalPages ?? 1}
            totalItems={meta.total ?? submissions.length}
            pageSize={limit}
            pageSizeOptions={[10, 20, 50]}
            itemLabel="submissions"
            onPageChange={setPage}
            onPageSizeChange={size => {
              setLimit(size);
              setPage(1);
            }}
          />
        </div>
      )}

      {selectedSubmission && (
        <ReviewModal
          item={selectedSubmission}
          kind="book"
          onClose={() => setSelectedSubmission(null)}
          onDecision={(decision, comment) =>
            reviewBook(selectedSubmission, decision, comment)
          }
        />
      )}
    </>
  );
}

export default ReviewQueue;
