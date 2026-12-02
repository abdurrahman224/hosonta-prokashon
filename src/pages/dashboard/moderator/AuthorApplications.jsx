import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import DataTable from '../../../components/dashboard/DataTable'
import PageHeader from '../../../components/dashboard/PageHeader'
import StatusBadge from '../../../components/dashboard/StatusBadge'
import { useAuth } from '../../../features/auth/useAuth'
import { useModerator } from '../../../features/dashboard/moderator/useModerator'
import { PERMISSIONS } from '../../../utils/roles'

function AuthorApplications() {
  const { can } = useAuth()
  const {
    authorApplications: applications,
    applicationsStatus,
    applicationsError,
    loadAuthorApplications,
    reviewApplication,
  } = useModerator()
  const [rejecting, setRejecting] = useState(null)
  const [feedback, setFeedback] = useState('')
  const [submittingId, setSubmittingId] = useState(null)

  useEffect(() => {
    loadAuthorApplications({ page: 1, limit: 20 }).catch(() => {})
  }, [loadAuthorApplications])

  const decide = async (application, status) => {
    if (!can(PERMISSIONS.AUTHOR_APPLICATIONS_REVIEW)) return
    setSubmittingId(application.id)
    try {
      await reviewApplication({
        id: application.id,
        status,
        reviewNote: status === 'REJECTED' ? feedback.trim() : 'Approved',
      })
      setRejecting(null)
      setFeedback('')
      toast.success(
        status === 'APPROVED'
          ? 'Author application approved.'
          : 'Author application rejected.',
      )
    } catch (err) {
      toast.error(err?.message || 'Failed to review application.')
    } finally {
      setSubmittingId(null)
    }
  }

  const normalizedRows = applications.map((item) => ({
    ...item,
    displayName: item.fullName || item.applicant?.name || 'Applicant',
    displayEmail: item.email || item.applicant?.email || '',
    displayIntro: item.introduction || item.shortBio || item.primaryGenre || 'N/A',
    displaySample: item.writingSample || item.motivation || 'No sample provided',
  }))

  return (
    <>
      <PageHeader
        title="Author Applications"
        description="Review reader applications to become verified authors."
      />
      {applicationsError && (
        <div className="mb-4 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          <span>{applicationsError}</span>
          <button
            type="button"
            onClick={() => loadAuthorApplications({ page: 1, limit: 20 }).catch(() => {})}
            className="rounded-lg bg-rose-600 px-3 py-1 font-semibold text-white hover:bg-rose-700"
          >
            Retry
          </button>
        </div>
      )}
      <DataTable
        title="Applications Queue"
        data={normalizedRows}
        searchKeys={['displayName', 'displayEmail', 'displayIntro', 'displaySample']}
        searchPlaceholder="Search applicant, email or sample..."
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
            render: (item) => (
              <div>
                <span className="font-semibold text-slate-800 block">{item.displayName}</span>
                {item.displayEmail && (
                  <span className="text-[11px] text-slate-400">{item.displayEmail}</span>
                )}
              </div>
            ),
          },
          { key: 'displayIntro', header: 'Introduction / Bio' },
          {
            key: 'displaySample',
            header: 'Sample Work',
            render: (item) => (
              <span className="line-clamp-1 max-w-xs text-slate-600">
                {item.displaySample}
              </span>
            ),
          },
          {
            key: 'status',
            header: 'Status',
            render: (item) => <StatusBadge status={item.status} />,
          },
        ]}
        rowActions={(application) =>
          String(application.status || '').toUpperCase() === 'PENDING' && submittingId !== application.id
            ? [
                {
                  label: 'Approve',
                  onClick: () => decide(application, 'APPROVED'),
                },
                {
                  label: 'Reject',
                  danger: true,
                  onClick: () => setRejecting(application),
                },
              ]
            : []
        }
        emptyMessage={
          applicationsStatus === 'loading'
            ? 'Loading author applications...'
            : 'No author applications found.'
        }
      />
      {rejecting && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-dark/50 px-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="font-heading text-lg font-bold text-slate-900">
              Reason for Rejection
            </h2>
            <textarea
              value={feedback}
              onChange={(event) => setFeedback(event.target.value)}
              rows="4"
              placeholder="State the reason..."
              className="mt-3 w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-900 outline-none focus:border-blue-500"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setRejecting(null)
                  setFeedback('')
                }}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submittingId === rejecting.id}
                onClick={() =>
                  feedback.trim()
                    ? decide(rejecting, 'REJECTED')
                    : toast.error('Please enter a reason.')
                }
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 shadow-xs disabled:opacity-60"
              >
                Reject Application
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export default AuthorApplications
