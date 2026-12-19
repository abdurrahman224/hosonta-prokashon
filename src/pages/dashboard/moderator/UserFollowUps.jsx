import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  FiEye,
  FiHeart,
  FiList,
  FiPhoneCall,
  FiSearch,
  FiUsers,
} from 'react-icons/fi';
import FollowUpModal from '../../../components/dashboard/FollowUpModal';
import PageHeader from '../../../components/dashboard/PageHeader';
import { useAuth } from '../../../features/auth/useAuth';
import { moderatorApi } from '../../../features/dashboard/moderator/moderatorApi';
import { UserDetailsView } from '../admin/UsersManagement';

const formatCurrency = (value) =>
  `৳${Number(value || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;

const formatDate = (isoString) => {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const toEnDigits = (value) => {
  const bnDigits = '০১২৩৪৫৬৭৮৯';
  return String(value ?? '').replace(/[০-৯]/g, (d) =>
    String(bnDigits.indexOf(d))
  );
};

function formatFollowUpStatus(status) {
  const upper = String(status || '').toUpperCase();
  const labels = {
    PENDING: 'Pending',
    INTERESTED: 'Interested',
    HOT_LEAD: 'Hot Lead',
    CALLBACK_REQUESTED: 'Callback Requested',
    ORDERED: 'Placed Order',
    PLACED_ORDER: 'Placed Order',
  };
  return labels[upper] || status || 'Pending';
}

// FollowUpModal stores one note per call as "Channel: …\nRetargeted books: …\nOutcome: …\nUpdate: …".
function parseFollowUpNote(note) {
  const parsed = { channel: '', retargetBooks: '', update: '' };
  const freeText = [];
  String(note || '')
    .split(/\r?\n/)
    .forEach((line) => {
      const match = line.match(/^(Channel|Retargeted books|Outcome|Update):\s*(.*)$/);
      if (!match) {
        if (line.trim()) freeText.push(line);
        return;
      }
      if (match[1] === 'Channel') parsed.channel = match[2];
      else if (match[1] === 'Retargeted books') parsed.retargetBooks = match[2];
      else if (match[1] === 'Update') parsed.update = match[2];
    });
  if (!parsed.update) parsed.update = freeText.join(' ');
  return parsed;
}

export default function UserFollowUps() {
  const { currentUser } = useAuth();
  const isModerator = currentUser?.role === 'moderator';

  const [refreshTick, setRefreshTick] = useState(0);
  const triggerRefresh = () => {
    setApiLoading(true);
    setRefreshTick(t => t + 1);
  };

  const [activeTab, setActiveTab] = useState('queue'); // 'queue' | 'history'
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [scopeFilter, setScopeFilter] = useState(isModerator ? 'mine' : 'all');
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [quickFollowUpUser, setQuickFollowUpUser] = useState(null);
  const [apiCustomers, setApiCustomers] = useState([]);
  const [apiFollowUps, setApiFollowUps] = useState([]);
  const [apiLoaded, setApiLoaded] = useState(false);
  const [apiLoading, setApiLoading] = useState(true);
  const [followUpStats, setFollowUpStats] = useState(null);

  // Employees only see follow-ups assigned to them; browsing every customer
  // (GET /follow-ups/customers) is restricted to moderators and admins.
  const canBrowseCustomers = currentUser?.role !== 'employee';

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      moderatorApi.getFollowUps({ page: 1, limit: 100 }),
      canBrowseCustomers
        ? moderatorApi.getFollowUpCustomers({ page: 1, limit: 100 })
        : Promise.resolve({ data: [] }),
      moderatorApi.getFollowUpStats(),
    ])
      .then(([followUpsResult, customersResult, statsResult]) => {
        if (!active) return;
        const getRows = (response) => (Array.isArray(response?.data) ? response.data : []);
        setApiFollowUps(
          followUpsResult.status === 'fulfilled' ? getRows(followUpsResult.value) : [],
        );
        setApiCustomers(
          customersResult.status === 'fulfilled' ? getRows(customersResult.value) : [],
        );
        if (statsResult.status === 'fulfilled') setFollowUpStats(statsResult.value);
        const failed = [followUpsResult, customersResult].find(
          result => result.status === 'rejected',
        );
        if (failed) {
          toast.error(failed.reason?.message || 'Failed to load follow-up data.');
        }
        setApiLoaded(true);
      })
      .finally(() => {
        if (active) setApiLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshTick, canBrowseCustomers]);

  // Assignable staff come from GET /follow-ups/assignees (moderators/admins only).
  const [staffUsers, setStaffUsers] = useState([]);
  useEffect(() => {
    if (!canBrowseCustomers) return undefined;
    let active = true;
    moderatorApi
      .getFollowUpAssignees()
      .then((rows) => {
        if (active) setStaffUsers(rows);
      })
      .catch(() => {
        if (active) setStaffUsers([]);
      });
    return () => {
      active = false;
    };
  }, [canBrowseCustomers]);

  const { logs, processedUsers } = useMemo(() => {
    const staffName = (id) =>
      staffUsers.find((s) => String(s.id) === String(id))?.name || '';

    // GET /follow-ups returns one record per customer with its latest note.
    const mapLog = record => {
      const customer = record.customer || {};
      const parsedNote = parseFollowUpNote(record.latestNote);
      const assignedToId = record.assignedToId || record.assignedTo?.id || '';
      return {
        id: record.id,
        userId: record.customerId || customer.id || '',
        userName: customer.name || '',
        userPhone: toEnDigits(customer.phone || ''),
        followedByName:
          record.assignedTo?.name || staffName(assignedToId) || (assignedToId ? 'Staff member' : ''),
        followedById: assignedToId,
        outcome: formatFollowUpStatus(record.status),
        channel: parsedNote.channel,
        retargetBooks: parsedNote.retargetBooks,
        note: parsedNote.update,
        createdAt: record.updatedAt || record.createdAt || null,
        nextFollowUpDate: record.nextFollowUpAt || '',
        logCount: Number(record._count?.logs ?? 0),
      };
    };
    const allLogs = apiLoaded
      ? apiFollowUps.filter(record => record.latestNote).map(mapLog)
      : [];
    const recordsByCustomer = new Map(
      apiFollowUps.map(item => [String(item.customerId || item.customer?.id || ''), item]),
    );

    // Employees cannot list all customers, so their queue is built from the
    // follow-ups assigned to them (each record embeds its `customer`).
    const customerSource = canBrowseCustomers ? apiCustomers : apiFollowUps;
    const mapped = (apiLoaded ? customerSource : [])
      .map((record) => {
        const user = record.customer || record;
        const userId = user.id || record.customerId;
        if (!userId) return null;
        const followUpRecord =
          recordsByCustomer.get(String(userId)) || record.customerFollowUp || null;
        const assignedToId =
          followUpRecord?.assignedToId || followUpRecord?.assignedTo?.id || '';
        const followUpAssignment = followUpRecord
          ? {
              id: followUpRecord.id,
              assignedToId,
              assignedToName:
                followUpRecord.assignedTo?.name ||
                staffName(assignedToId) ||
                (assignedToId ? 'Staff member' : ''),
              status: formatFollowUpStatus(followUpRecord.status),
              nextFollowUpAt: followUpRecord.nextFollowUpAt || null,
            }
          : null;
        const latestNote = followUpRecord?.latestNote
          ? parseFollowUpNote(followUpRecord.latestNote).update
          : '';

        return {
          ...user,
          id: userId,
          phone: toEnDigits(user.phone || ''),
          orderCount: Number(user.orderCount ?? user._count?.orders ?? 0),
          totalSpent: Number(user.totalSpent ?? record.totalSpent ?? 0),
          wishlistCount: Number(user.wishlistCount ?? user._count?.wishlist ?? 0),
          followUpAssignment,
          latestNote,
        };
      })
      .filter(Boolean);

    return {
      logs: allLogs,
      processedUsers: mapped,
    };
  }, [apiCustomers, apiFollowUps, apiLoaded, canBrowseCustomers, staffUsers]);

  const activeProfileUser = useMemo(() => {
    if (!selectedUserId) return null;
    return processedUsers.find((u) => u.id === selectedUserId) || null;
  }, [selectedUserId, processedUsers]);

  const currentUserId = currentUser?.id;

  const filteredQueue = useMemo(() => {
    const q = search.trim().toLowerCase();
    return processedUsers.filter((u) => {
      if (scopeFilter === 'mine' && currentUserId) {
        if (String(u.followUpAssignment?.assignedToId) !== String(currentUserId)) {
          return false;
        }
      } else if (scopeFilter === 'assigned' && !u.followUpAssignment?.assignedToId) {
        return false;
      }

      if (statusFilter !== 'all') {
        const curStatus = u.followUpAssignment?.status || 'Unassigned';
        if (statusFilter === 'pending' && curStatus !== 'Pending') return false;
        if (
          statusFilter === 'interested' &&
          !['Interested', 'Hot Lead', 'Will Order Soon', 'Callback Requested'].includes(curStatus)
        ) {
          return false;
        }
        if (statusFilter === 'ordered' && curStatus !== 'Placed Order') return false;
      }

      if (!q) return true;
      return [
        u.name,
        u.phone,
        u.email,
        u.followUpAssignment?.assignedToName,
        u.followUpAssignment?.status,
      ]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(q));
    });
  }, [processedUsers, scopeFilter, statusFilter, search, currentUserId]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (scopeFilter === 'mine' && currentUserId) {
        if (String(log.followedById) !== String(currentUserId)) return false;
      }
      if (!q) return true;
      return [
        log.userName,
        log.userPhone,
        log.followedByName,
        log.outcome,
        log.retargetBooks,
        log.note,
      ]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(q));
    });
  }, [logs, scopeFilter, search, currentUserId]);

  if (activeProfileUser) {
    return (
      <UserDetailsView
        user={activeProfileUser}
        onBack={() => setSelectedUserId(null)}
        staffUsers={staffUsers}
        currentUser={currentUser}
        onRefresh={triggerRefresh}
        onAssignFollowUp={(customerId, assignedToId) =>
          // UserDetailsView reloads its history and calls onRefresh afterwards.
          moderatorApi.assignFollowUpCustomer(customerId, assignedToId)
        }
      />
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="User Follow-Ups"
        action={
          followUpStats && (
            <div className="text-xs text-slate-500">
              Customers followed up today:{' '}
              <strong className="text-slate-900">
                {followUpStats.completed}/{followUpStats.dailyTarget}
              </strong>
              {' · '}Due today:{' '}
              <strong className="text-slate-900">{followUpStats.dueToday}</strong>
            </div>
          )
        }
      />

      {/* Tabs + Scope Filter + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('queue')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === 'queue'
                ? 'border border-slate-300 bg-white text-slate-900'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <FiUsers size={14} />
            <span>Follow-Up Queue ({filteredQueue.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === 'history'
                ? 'border border-slate-300 bg-white text-slate-900'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <FiList size={14} />
            <span>Latest Updates ({filteredLogs.length})</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-56">
            <FiSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search user, phone, note..."
              className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 outline-none focus:border-primary"
            />
          </div>

          <select
            value={scopeFilter}
            onChange={(e) => setScopeFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-primary"
          >
            <option value="mine">My Follow-Ups</option>
            <option value="assigned">All Assigned</option>
            <option value="all">All Customers</option>
          </select>

          {activeTab === 'queue' && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-primary"
            >
              <option value="all">All Status</option>
              <option value="pending">Pending</option>
              <option value="interested">Interested / Callback</option>
              <option value="ordered">Placed Order</option>
            </select>
          )}
        </div>
      </div>

      {/* TAB 1: FOLLOW-UP QUEUE TABLE */}
      {activeTab === 'queue' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {apiLoading ? (
            <p className="py-10 text-center text-xs text-slate-500">Loading follow-ups...</p>
          ) : filteredQueue.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">
              No customers match the selected filter.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-white text-slate-500">
                  <tr className="whitespace-nowrap">
                    <th className="px-4 py-3 font-semibold">Customer</th>
                    <th className="px-4 py-3 font-semibold">Phone</th>
                    <th className="px-4 py-3 text-center font-semibold">Orders</th>
                    <th className="px-4 py-3 text-right font-semibold">Spent</th>
                    <th className="px-4 py-3 text-center font-semibold">Wishlist</th>
                    <th className="px-4 py-3 font-semibold">Assigned To</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Latest Note</th>
                    <th className="px-4 py-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredQueue.map((u) => (
                    <tr
                      key={u.id}
                      onClick={() => setSelectedUserId(u.id)}
                      className="cursor-pointer transition hover:bg-slate-50/70"
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900">
                        {u.name}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-slate-600">
                        {u.phone}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-center text-slate-700">
                        {u.orderCount}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-slate-900">
                        {formatCurrency(u.totalSpent)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-center">
                        <span className="inline-flex items-center gap-1 font-semibold text-rose-600">
                          <FiHeart size={12} />
                          <span>{u.wishlistCount}</span>
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                        {u.followUpAssignment?.assignedToName || 'Unassigned'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-semibold text-emerald-700">
                        {u.followUpAssignment?.status || 'Pending'}
                      </td>
                      <td className="max-w-xs truncate px-4 py-3 text-slate-500">
                        {u.latestNote || '—'}
                      </td>
                      <td
                        className="whitespace-nowrap px-4 py-3 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setQuickFollowUpUser(u)}
                            title="Follow Up / Log Note"
                            aria-label="Follow Up / Log Note"
                            className="p-1 text-emerald-600 hover:text-emerald-800 transition"
                          >
                            <FiPhoneCall size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedUserId(u.id)}
                            title="View Customer Data"
                            aria-label="View Customer Data"
                            className="p-1 text-slate-500 hover:text-dark transition"
                          >
                            <FiEye size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: COMPLETE FOLLOW-UP & CALL AUDIT LOG */}
      {activeTab === 'history' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {filteredLogs.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">
              No follow-up logs recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-white text-slate-500">
                  <tr className="whitespace-nowrap">
                    <th className="px-4 py-3 font-semibold">Date</th>
                    <th className="px-4 py-3 font-semibold">Customer</th>
                    <th className="px-4 py-3 font-semibold">Assigned To</th>
                    <th className="px-4 py-3 font-semibold">Channel</th>
                    <th className="px-4 py-3 font-semibold">Outcome</th>
                    <th className="px-4 py-3 font-semibold">Retargeted Books</th>
                    <th className="px-4 py-3 font-semibold">Note</th>
                    <th className="px-4 py-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLogs.map((log) => (
                    <tr
                      key={log.id}
                      onClick={() => setSelectedUserId(log.userId)}
                      className="cursor-pointer transition hover:bg-slate-50/70"
                    >
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {formatDate(log.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900">
                        {log.userName}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                        <strong>{log.followedByName || 'Unassigned'}</strong>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {log.channel || '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-semibold text-emerald-700">
                        {log.outcome}
                      </td>
                      <td className="max-w-[180px] truncate px-4 py-3 text-slate-600">
                        {log.retargetBooks || '—'}
                      </td>
                      <td className="max-w-xs truncate px-4 py-3 text-slate-500">
                        {log.note}
                      </td>
                      <td
                        className="whitespace-nowrap px-4 py-3 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedUserId(log.userId)}
                          title="Open Customer Profile"
                          aria-label="Open Customer Profile"
                          className="p-1 text-slate-500 hover:text-dark transition"
                        >
                          <FiEye size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Quick Follow-Up Modal */}
      <FollowUpModal
        isOpen={Boolean(quickFollowUpUser)}
        user={quickFollowUpUser}
        currentUser={currentUser}
        onClose={() => setQuickFollowUpUser(null)}
        onSaved={() => {
          toast.success('Follow-up update recorded.');
          triggerRefresh();
        }}
      />
    </div>
  );
}
