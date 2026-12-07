import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FiActivity,
  FiCheckCircle,
  FiClock,
  FiCreditCard,
  FiDollarSign,
  FiGlobe,
  FiLock,
  FiLogIn,
  FiLogOut,
  FiPlus,
  FiTrash2,
  FiUser,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import { TableSkeletonRows } from '../../../components/common/Skeleton';
import PageHeader from '../../../components/dashboard/PageHeader';
import { useAuth } from '../../../features/auth/useAuth';
import { getAllCosts } from '../../../features/dashboard/admin/costsApi';
import {
  calculateEmployeeTenure,
  employeeApi,
  formatActivityDateTime,
  formatShiftDuration,
  formatShiftTime12h,
} from '../../../features/dashboard/employee/employeeApi';
import { userApi } from '../../../features/dashboard/user/userApi';

const formatCurrency = (value) =>
  `৳${Number(value || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;

const formatDate = (dateStr) => {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return String(dateStr);
    return d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return String(dateStr);
  }
};

function EmployeeProfile() {
  const { currentUser, syncCurrentUser } = useAuth();
  const [nowTick, setNowTick] = useState(() => new Date());
  const [loading, setLoading] = useState(true);
  const [shiftSubmitting, setShiftSubmitting] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [addingActivity, setAddingActivity] = useState(false);

  const [shiftNote, setShiftNote] = useState('');
  const [activeTab, setActiveTab] = useState('attendance');

  const [userProfile, setUserProfile] = useState(null);
  const [hrProfile, setHrProfile] = useState(null);
  const [attendanceLogs, setAttendanceLogs] = useState([]);
  const [activities, setActivities] = useState([]);
  const [salaryRecords, setSalaryRecords] = useState([]);

  const [activityForm, setActivityForm] = useState({
    title: '',
    description: '',
  });

  const [profileForm, setProfileForm] = useState({
    name: currentUser?.name || '',
    phone: currentUser?.phone || '',
    avatarUrl: currentUser?.avatarUrl || '',
    language: currentUser?.language || 'bn',
  });
  const [passwords, setPasswords] = useState({ current: '', next: '' });

  const loadProfileData = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, empRes, attRes, actRes, costsRes] = await Promise.allSettled([
        userApi.getMyProfile(),
        employeeApi.getMyEmployeeProfile(),
        employeeApi.getMyAttendance({ page: 1, limit: 20 }),
        employeeApi.getMyActivities({ page: 1, limit: 20 }),
        getAllCosts(),
      ]);

      let resolvedEmp = null;
      if (empRes.status === 'fulfilled' && empRes.value?.data) {
        resolvedEmp = empRes.value.data;
        setHrProfile(resolvedEmp);
      }

      let resolvedUser = null;
      if (meRes.status === 'fulfilled' && meRes.value?.data) {
        resolvedUser = meRes.value.data;
        setUserProfile(resolvedUser);
        syncCurrentUser(resolvedUser);
        setProfileForm({
          name: resolvedUser.name || resolvedEmp?.name || '',
          phone: resolvedUser.phone || resolvedEmp?.phone || '',
          avatarUrl: resolvedUser.avatarUrl || '',
          language: resolvedUser.language || 'bn',
        });
      }

      if (attRes.status === 'fulfilled') {
        setAttendanceLogs(Array.isArray(attRes.value?.data) ? attRes.value.data : []);
      }

      if (actRes.status === 'fulfilled') {
        setActivities(Array.isArray(actRes.value?.data) ? actRes.value.data : []);
      }

      if (costsRes.status === 'fulfilled' && Array.isArray(costsRes.value)) {
        const myId = resolvedEmp?.id || resolvedUser?.id || currentUser?.id;
        const myEmail = String(
          resolvedEmp?.email || resolvedUser?.email || currentUser?.email || '',
        ).toLowerCase();
        const myName = String(
          resolvedEmp?.name || resolvedUser?.name || currentUser?.name || '',
        ).toLowerCase();

        const matchedSalaries = costsRes.value.filter((item) => {
          const typeUpper = String(item.type || item.category || '').toUpperCase();
          if (typeUpper !== 'SALARY') return false;
          const empIdMatch = item.employeeId && myId && String(item.employeeId) === String(myId);
          const emailMatch =
            item.employee?.email && myEmail && String(item.employee.email).toLowerCase() === myEmail;
          const nameMatch =
            item.employee?.name && myName && String(item.employee.name).toLowerCase() === myName;
          return empIdMatch || emailMatch || nameMatch;
        });
        setSalaryRecords(matchedSalaries);
      }
    } finally {
      setLoading(false);
    }
  }, [currentUser?.email, currentUser?.id, currentUser?.name, syncCurrentUser]);

  useEffect(() => {
    loadProfileData();
    const timer = window.setInterval(() => setNowTick(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, [loadProfileData]);

  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const todayRecord = useMemo(() => {
    const matchToday = attendanceLogs.find((r) => r.date === todayStr);
    if (matchToday) return matchToday;
    return attendanceLogs.find((r) => r.inAt && !r.outAt) || null;
  }, [attendanceLogs, todayStr]);

  const totalPaid = useMemo(
    () => salaryRecords.reduce((sum, item) => sum + Number(item.amount || 0), 0),
    [salaryRecords],
  );

  const isCheckedIn = Boolean(todayRecord?.inAt);
  const isCheckedOut = Boolean(todayRecord?.outAt);

  const handleCheckIn = async () => {
    setShiftSubmitting(true);
    try {
      await employeeApi.checkInShift(shiftNote);
      setShiftNote('');
      toast.success(`Checked in at ${formatShiftTime12h(new Date())}`);
      await loadProfileData();
    } catch (err) {
      toast.error(err?.message || 'Could not check in.');
    } finally {
      setShiftSubmitting(false);
    }
  };

  const handleCheckOut = async () => {
    setShiftSubmitting(true);
    try {
      await employeeApi.checkOutShift(shiftNote);
      setShiftNote('');
      toast.success(`Checked out at ${formatShiftTime12h(new Date())}`);
      await loadProfileData();
    } catch (err) {
      toast.error(err?.message || 'Could not check out.');
    } finally {
      setShiftSubmitting(false);
    }
  };

  const handleCreateActivity = async (e) => {
    e.preventDefault();
    if (!activityForm.title.trim()) {
      toast.error('Please enter an activity title.');
      return;
    }
    setAddingActivity(true);
    try {
      const res = await employeeApi.createActivity({
        title: activityForm.title,
        description: activityForm.description,
      });
      if (res?.data) {
        setActivities((prev) => [res.data, ...prev]);
      } else {
        await loadProfileData();
      }
      setActivityForm({ title: '', description: '' });
      toast.success('Work activity logged.');
    } catch (err) {
      toast.error(err?.message || 'Failed to log activity.');
    } finally {
      setAddingActivity(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!profileForm.name.trim()) {
      toast.error('Full name is required.');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await userApi.updateMyProfile({
        name: profileForm.name,
        phone: profileForm.phone,
        avatarUrl: profileForm.avatarUrl,
        language: profileForm.language,
      });
      if (res?.data) {
        setUserProfile(res.data);
        syncCurrentUser(res.data);
      }
      toast.success('Profile updated successfully.');
    } catch (err) {
      toast.error(err?.message || 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setSavingProfile(true);
    try {
      const res = await userApi.deleteMyAvatar();
      setProfileForm((prev) => ({ ...prev, avatarUrl: '' }));
      if (res?.data) {
        setUserProfile(res.data);
        syncCurrentUser(res.data);
      } else if (userProfile) {
        const nextUser = { ...userProfile, avatarUrl: null, avatar: '' };
        setUserProfile(nextUser);
        syncCurrentUser(nextUser);
      }
      toast.success('Profile avatar removed.');
    } catch (err) {
      toast.error(err?.message || 'Failed to remove avatar.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePassword = async (e) => {
    e.preventDefault();
    if (!passwords.current) {
      toast.error('Enter your current password.');
      return;
    }
    if (passwords.next.length < 6) {
      toast.error('New password must be at least 6 characters.');
      return;
    }
    setSavingPassword(true);
    try {
      await userApi.changeMyPassword({
        currentPassword: passwords.current,
        newPassword: passwords.next,
      });
      toast.success('Password updated successfully.');
      setPasswords({ current: '', next: '' });
    } catch (err) {
      toast.error(err?.message || 'Failed to update password.');
    } finally {
      setSavingPassword(false);
    }
  };

  const displayName = userProfile?.name || hrProfile?.name || currentUser?.name || 'Employee';
  const displayAvatar = userProfile?.avatarUrl || currentUser?.avatar;
  const displayEmail = hrProfile?.email || userProfile?.email || currentUser?.email || '—';

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Employee Profile & Attendance"
        description="Check in/out for your daily shift, track working hours, and manage your profile details."
      />

      {/* Live Attendance In-Time / Out-Time Hero Card */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
        <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[1.2fr_1fr] lg:items-center">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <img
              src={displayAvatar}
              alt={displayName}
              className="h-16 w-16 rounded-2xl object-cover ring-2 ring-primary/40 sm:h-20 sm:w-20"
            />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-heading text-xl font-bold text-slate-900 sm:text-2xl">
                  {displayName}
                </h2>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    isCheckedIn && !isCheckedOut
                      ? 'bg-emerald-50 text-emerald-700'
                      : isCheckedOut
                        ? 'bg-slate-100 text-slate-700'
                        : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isCheckedIn && !isCheckedOut
                        ? 'bg-emerald-500 animate-pulse'
                        : isCheckedOut
                          ? 'bg-slate-500'
                          : 'bg-amber-500'
                    }`}
                  />
                  {isCheckedIn && !isCheckedOut
                    ? 'On Duty'
                    : isCheckedOut
                      ? 'Shift Completed'
                      : 'Not Checked In'}
                </span>
              </div>
              <p className="text-sm font-medium text-slate-700">
                {hrProfile?.designation || 'Team Member'} •{' '}
                <span className="text-slate-500">{hrProfile?.department || 'Operations'}</span>
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                <span>
                  Shift:{' '}
                  <strong className="text-slate-700">
                    {hrProfile?.shiftStart || '09:00'} – {hrProfile?.shiftEnd || '18:00'}
                  </strong>
                </span>
                <span>
                  Joined:{' '}
                  <strong className="text-slate-700">
                    {formatDate(hrProfile?.joinedAt || hrProfile?.joinedDate)}
                  </strong>{' '}
                  ({calculateEmployeeTenure(hrProfile?.joinedAt || hrProfile?.joinedDate)})
                </span>
              </div>
            </div>
          </div>

          {/* Clock + In/Out Action Controls */}
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Live Time •{' '}
                  {nowTick.toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </p>
                <p className="font-heading text-2xl font-bold text-slate-900">
                  {formatShiftTime12h(nowTick)}
                </p>
              </div>
              <div className="text-right text-xs">
                <p className="text-slate-500">
                  In Time:{' '}
                  <strong className="text-emerald-700">
                    {formatShiftTime12h(todayRecord?.inAt)}
                  </strong>
                </p>
                <p className="text-slate-500">
                  Out Time:{' '}
                  <strong className="text-slate-800">
                    {formatShiftTime12h(todayRecord?.outAt)}
                  </strong>
                </p>
              </div>
            </div>

            {!isCheckedOut && (
              <input
                type="text"
                value={shiftNote}
                onChange={(e) => setShiftNote(e.target.value)}
                placeholder={
                  isCheckedIn
                    ? 'Add handover / work summary before checking out...'
                    : 'Optional shift note before checking in...'
                }
                className="mt-3 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-primary"
              />
            )}

            <div className="mt-3 flex flex-wrap gap-2">
              {!isCheckedIn && (
                <button
                  type="button"
                  disabled={shiftSubmitting}
                  onClick={handleCheckIn}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60"
                >
                  <FiLogIn className="text-sm" />
                  <span>{shiftSubmitting ? 'Checking In...' : 'Check In (In Time)'}</span>
                </button>
              )}

              {isCheckedIn && !isCheckedOut && (
                <button
                  type="button"
                  disabled={shiftSubmitting}
                  onClick={handleCheckOut}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-rose-700 disabled:opacity-60"
                >
                  <FiLogOut className="text-sm" />
                  <span>{shiftSubmitting ? 'Checking Out...' : 'Check Out (Out Time)'}</span>
                </button>
              )}

              {isCheckedOut && (
                <div className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-700">
                  <FiCheckCircle className="text-sm" />
                  <span>
                    Completed ({formatShiftDuration(todayRecord.inAt, todayRecord.outAt)})
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">Joined Date</p>
          <p className="mt-1 font-heading text-lg font-bold text-slate-900">
            {formatDate(hrProfile?.joinedAt || hrProfile?.joinedDate)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Tenure: <strong>{calculateEmployeeTenure(hrProfile?.joinedAt || hrProfile?.joinedDate)}</strong>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">Today&apos;s Working Time</p>
          <p className="mt-1 font-heading text-lg font-bold text-slate-900">
            {todayRecord?.inAt
              ? formatShiftDuration(todayRecord.inAt, todayRecord.outAt)
              : 'Not Started'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            In: {formatShiftTime12h(todayRecord?.inAt)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">Attendance Logged</p>
          <p className="mt-1 font-heading text-lg font-bold text-slate-900">
            {attendanceLogs.length} days
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Activities: <strong>{activities.length}</strong> entries
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">Total Salary Received</p>
          <p className="mt-1 font-heading text-lg font-bold text-emerald-700">
            {formatCurrency(totalPaid)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Base:{' '}
            {hrProfile?.monthlySalary != null
              ? `${formatCurrency(hrProfile.monthlySalary)}/mo`
              : 'Not set'}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <section className="rounded-2xl border border-slate-200/80 bg-white shadow-xs">
        <div className="flex flex-wrap gap-1 border-b border-slate-100 p-2 sm:px-4">
          {[
            { id: 'attendance', label: 'My In / Out Log', icon: FiClock },
            { id: 'activity', label: 'Activity & Salary', icon: FiCreditCard },
            { id: 'profile', label: 'Profile & Password', icon: FiUser },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  activeTab === tab.id
                    ? 'bg-primary text-dark shadow-xs'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className="text-sm" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {activeTab === 'attendance' && (
          <div className="p-4 sm:p-5">
            {loading ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-xs sm:text-sm">
                  <tbody>
                    <TableSkeletonRows rows={5} columns={6} />
                  </tbody>
                </table>
              </div>
            ) : attendanceLogs.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                No attendance records yet. Click &quot;Check In (In Time)&quot; above to start today&apos;s shift.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-xs sm:text-sm">
                  <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Work Date</th>
                      <th className="px-4 py-3">In Time</th>
                      <th className="px-4 py-3">Out Time</th>
                      <th className="px-4 py-3">Hours</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {attendanceLogs.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/60">
                        <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900">
                          {formatDate(row.workDate || row.date)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-semibold text-emerald-700">
                          {formatShiftTime12h(row.inAt)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-800">
                          {row.outAt ? formatShiftTime12h(row.outAt) : '—'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                          {formatShiftDuration(row.inAt, row.outAt)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              row.status === 'On Duty'
                                ? 'bg-blue-50 text-blue-700'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {row.status}
                          </span>
                        </td>
                        <td className="max-w-xs truncate px-4 py-3 text-xs text-slate-500">
                          {row.note || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'activity' && (
          <div className="grid gap-6 p-4 sm:p-5 lg:grid-cols-2">
            <div className="space-y-4">
              <form
                onSubmit={handleCreateActivity}
                className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5"
              >
                <p className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-slate-900">
                  <FiPlus className="text-primary-hover" /> Log New Work Activity
                </p>
                <div className="space-y-2.5">
                  <input
                    type="text"
                    value={activityForm.title}
                    onChange={(e) =>
                      setActivityForm((prev) => ({ ...prev, title: e.target.value }))
                    }
                    placeholder="Activity title (e.g. Packed 15 courier orders)"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-primary"
                  />
                  <input
                    type="text"
                    value={activityForm.description}
                    onChange={(e) =>
                      setActivityForm((prev) => ({
                        ...prev,
                        description: e.target.value,
                      }))
                    }
                    placeholder="Optional details or memo reference..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-primary"
                  />
                  <button
                    type="submit"
                    disabled={addingActivity}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-dark transition hover:bg-primary-hover disabled:opacity-60"
                  >
                    <FiPlus size={13} />
                    <span>{addingActivity ? 'Saving...' : 'Add Activity'}</span>
                  </button>
                </div>
              </form>

              <div>
                <h3 className="mb-3 flex items-center gap-2 font-heading text-sm font-bold text-slate-900">
                  <FiActivity className="text-primary-hover" /> Recent Activity Timeline
                </h3>
                <div className="space-y-2.5">
                  {activities.length === 0 ? (
                    <p className="text-xs text-slate-500">No activities logged yet.</p>
                  ) : (
                    activities.slice(0, 15).map((act) => (
                      <div
                        key={act.id}
                        className="rounded-xl border border-slate-100 bg-slate-50/50 p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-slate-900">{act.title}</p>
                          <span className="text-[11px] text-slate-400">
                            {formatActivityDateTime(act.timestamp)}
                          </span>
                        </div>
                        {act.description && (
                          <p className="mt-1 text-xs text-slate-600">{act.description}</p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div>
              <h3 className="mb-3 flex items-center gap-2 font-heading text-sm font-bold text-slate-900">
                <FiDollarSign className="text-emerald-600" /> Salary & Payout History
              </h3>
              <div className="space-y-2.5">
                {salaryRecords.length === 0 ? (
                  <p className="text-xs text-slate-500">No salary payments recorded yet.</p>
                ) : (
                  salaryRecords.map((rec) => (
                    <div
                      key={rec.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/50 p-3"
                    >
                      <div>
                        <p className="text-xs font-bold text-slate-900">
                          {rec.title || rec.type || 'Salary'} • {formatDate(rec.date || rec.createdAt)}
                        </p>
                        <p className="text-[11px] text-slate-500">{rec.note || '—'}</p>
                      </div>
                      <span className="font-heading text-sm font-bold text-emerald-700">
                        {formatCurrency(rec.amount)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'profile' && (
          <div className="grid gap-6 p-4 sm:p-5 lg:grid-cols-2">
            <form
              onSubmit={handleSaveProfile}
              className="rounded-xl border border-slate-100 bg-slate-50/40 p-4 sm:p-5"
            >
              <h3 className="flex items-center gap-2 font-heading text-base font-bold text-slate-900">
                <FiUser /> Personal Details
              </h3>
              <div className="mt-4 space-y-3">
                <label className="block text-xs font-semibold text-slate-700">
                  Full Name
                  <input
                    value={profileForm.name}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, name: e.target.value })
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-primary"
                  />
                </label>

                <label className="block text-xs font-semibold text-slate-700">
                  Phone Number
                  <input
                    value={profileForm.phone}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, phone: e.target.value })
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-primary"
                  />
                </label>

                <label className="block text-xs font-semibold text-slate-700">
                  Avatar Image URL
                  <input
                    value={profileForm.avatarUrl}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, avatarUrl: e.target.value })
                    }
                    placeholder="https://..."
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-primary"
                  />
                </label>

                <label className="block text-xs font-semibold text-slate-700">
                  Preferred Language
                  <select
                    value={profileForm.language}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, language: e.target.value })
                    }
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-primary"
                  >
                    <option value="bn">Bangla (বাংলা)</option>
                    <option value="en">English</option>
                  </select>
                </label>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-dark transition hover:bg-primary-hover disabled:opacity-60"
                >
                  {savingProfile ? 'Saving...' : 'Save Profile'}
                </button>
                {profileForm.avatarUrl && (
                  <button
                    type="button"
                    disabled={savingProfile}
                    onClick={handleRemoveAvatar}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-60"
                  >
                    <FiTrash2 size={13} />
                    <span>Remove Avatar</span>
                  </button>
                )}
              </div>
            </form>

            <div className="space-y-5">
              <div className="rounded-xl border border-slate-100 bg-slate-50/40 p-4 sm:p-5">
                <h3 className="flex items-center gap-2 font-heading text-base font-bold text-slate-900">
                  <FiGlobe /> Employment Summary
                </h3>
                <div className="mt-3 space-y-2 text-xs sm:text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Email</span>
                    <span className="font-medium text-slate-900">{displayEmail}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Role / Status</span>
                    <span className="font-semibold text-slate-900">
                      {hrProfile?.role || 'WORKER'} · {hrProfile?.status || 'ACTIVE'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Designation</span>
                    <span className="font-semibold text-slate-900">
                      {hrProfile?.designation || 'Team Member'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Department</span>
                    <span className="font-medium text-slate-900">
                      {hrProfile?.department || 'Operations'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Joined Date</span>
                    <span className="font-medium text-slate-900">
                      {formatDate(hrProfile?.joinedAt || hrProfile?.joinedDate)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Monthly Base Salary</span>
                    <span className="font-bold text-emerald-700">
                      {hrProfile?.monthlySalary != null
                        ? formatCurrency(hrProfile.monthlySalary)
                        : 'Not set'}
                    </span>
                  </div>
                </div>
              </div>

              <form
                onSubmit={handleSavePassword}
                className="rounded-xl border border-slate-100 bg-slate-50/40 p-4 sm:p-5"
              >
                <h3 className="flex items-center gap-2 font-heading text-base font-bold text-slate-900">
                  <FiLock /> Change Password
                </h3>
                <div className="mt-3 space-y-3">
                  <label className="block text-xs font-semibold text-slate-700">
                    Current Password
                    <input
                      type="password"
                      value={passwords.current}
                      onChange={(e) =>
                        setPasswords({ ...passwords, current: e.target.value })
                      }
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-primary"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-slate-700">
                    New Password
                    <input
                      type="password"
                      value={passwords.next}
                      onChange={(e) =>
                        setPasswords({ ...passwords, next: e.target.value })
                      }
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-primary"
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="mt-4 rounded-xl bg-dark px-5 py-2.5 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-60"
                >
                  {savingPassword ? 'Updating...' : 'Update Password'}
                </button>
              </form>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

export default EmployeeProfile;
