import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FiActivity,
  FiArrowLeft,
  FiCheck,
  FiClock,
  FiCopy,
  FiCreditCard,
  FiDollarSign,
  FiEdit2,
  FiEye,
  FiGlobe,
  FiMail,
  FiPhone,
  FiSearch,
  FiShield,
  FiUserCheck,
  FiUserPlus,
  FiUsers,
  FiX,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import { useNavigate, useParams } from 'react-router-dom';
import ConfirmModal from '../../../components/dashboard/ConfirmModal';
import PageHeader from '../../../components/dashboard/PageHeader';
import {
  createSalaryCost,
  getEmployeeSalaryCosts,
} from '../../../features/dashboard/admin/costsApi';
import { employeeApi } from '../../../features/dashboard/employee/employeeApi';
import { getKpiTone } from '../../../utils/statCardTones';

const PHONE_PATTERN = /^01[3-9]\d{8}$/;
const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/;

const formatCurrency = (value) => {
  const num = Number(value || 0);
  return `৳${num.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
};

const formatDate = (dateStr) => {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
};

function getTodayDateStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatTime12h(isoOrDate) {
  if (!isoOrDate) return '—';
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function formatDateTimeReadable(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function calculateShiftDuration(inAt, outAt) {
  if (!inAt) return '—';
  const start = new Date(inAt).getTime();
  const end = outAt ? new Date(outAt).getTime() : Date.now();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return '—';
  const totalMinutes = Math.floor((end - start) / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return outAt ? `${hours}h ${mins}m` : `${hours}h ${mins}m (Live)`;
}

function calculateTenure(joinedDate) {
  if (!joinedDate) return 'Not set';
  const start = new Date(joinedDate);
  if (Number.isNaN(start.getTime())) return '—';
  const now = new Date();
  let months =
    (now.getFullYear() - start.getFullYear()) * 12 +
    (now.getMonth() - start.getMonth());
  if (now.getDate() < start.getDate()) months -= 1;
  if (months < 0) return 'Upcoming';
  if (months === 0) {
    const days = Math.max(1, Math.floor((now - start) / 86400000));
    return `${days} ${days === 1 ? 'day' : 'days'}`;
  }
  const years = Math.floor(months / 12);
  const remMonths = months % 12;
  if (years === 0) return `${remMonths} ${remMonths === 1 ? 'mo' : 'mos'}`;
  if (remMonths === 0) return `${years} ${years === 1 ? 'yr' : 'yrs'}`;
  return `${years}y ${remMonths}m`;
}

function toEmployeeRouteParam(name = '') {
  return encodeURIComponent(String(name).trim().replace(/\s+/g, '-'));
}

function formatShiftRange(start = '09:00', end = '18:00') {
  const toLabel = (hhmm) => {
    if (!hhmm || !hhmm.includes(':')) return hhmm || '—';
    const [h, m] = hhmm.split(':').map(Number);
    const period = h >= 12 ? 'PM' : 'AM';
    const hr = h % 12 || 12;
    return `${String(hr).padStart(2, '0')}:${String(m || 0).padStart(2, '0')} ${period}`;
  };
  return `${toLabel(start)} – ${toLabel(end)}`;
}

function normalizePhone(value) {
  return String(value || '').replace(/[\s-]/g, '');
}

function attendanceStatus(record) {
  if (!record?.inAt) return 'Not Checked In';
  return record.outAt ? 'Checked Out' : 'On Duty';
}

// Shape one GET /employees row for this page.
function toEmployeeView(raw) {
  const todayAttendance = raw.todayAttendance || null;
  const joinedDate = raw.joinedAt ? String(raw.joinedAt).slice(0, 10) : '';
  return {
    ...raw,
    id: String(raw.id),
    status: String(raw.status || 'ACTIVE').toLowerCase(),
    phone: raw.phone || '',
    designation: raw.jobTitle || 'Staff Member',
    department: raw.department || '',
    joinedDate,
    tenure: calculateTenure(joinedDate),
    monthlySalary: raw.monthlySalary,
    shiftStart: raw.shiftStart || '09:00',
    shiftEnd: raw.shiftEnd || '18:00',
    todayAttendance,
    todayStatus: attendanceStatus(todayAttendance),
    totalPaid: Number(raw.totalSalaryPaid || 0),
  };
}

function EmployeeAvatar({ employee, className }) {
  if (employee.avatarUrl) {
    return (
      <img
        src={employee.avatarUrl}
        alt={employee.name}
        className={`shrink-0 object-cover ${className}`}
      />
    );
  }
  const initials =
    String(employee.name || '?')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('') || '?';
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center bg-primary/15 font-heading font-bold text-slate-700 ${className}`}
    >
      {initials}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Modals                                                              */
/* ------------------------------------------------------------------ */

function AddOrEditEmployeeModal({ mode, initialEmployee, onClose, onSave }) {
  const isEdit = mode === 'edit';
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: initialEmployee?.name || '',
    email: initialEmployee?.email || '',
    password: '',
    phone: initialEmployee?.phone || '',
    designation: initialEmployee?.jobTitle || '',
    department: initialEmployee?.department || '',
    joinedDate: initialEmployee?.joinedDate || getTodayDateStr(),
    monthlySalary:
      initialEmployee?.monthlySalary !== null &&
      initialEmployee?.monthlySalary !== undefined
        ? String(initialEmployee.monthlySalary)
        : '',
    shiftStart: initialEmployee?.shiftStart || '09:00',
    shiftEnd: initialEmployee?.shiftEnd || '18:00',
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const phone = normalizePhone(form.phone);
    if (phone && !PHONE_PATTERN.test(phone)) {
      toast.error('Phone must be a valid Bangladesh mobile number (01XXXXXXXXX).');
      return;
    }
    if (!isEdit && form.password && !PASSWORD_PATTERN.test(form.password)) {
      toast.error('Password must be 8+ characters with at least one letter and one number.');
      return;
    }
    if (form.monthlySalary !== '' && !(Number(form.monthlySalary) >= 0)) {
      toast.error('Enter a valid monthly salary.');
      return;
    }
    setSaving(true);
    try {
      await onSave({ mode, form: { ...form, phone } });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-xs sm:p-4">
      <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="font-heading text-lg font-bold text-slate-900">
              {isEdit ? 'Edit Employee Profile' : 'Add Employee'}
            </h3>
            <p className="text-xs text-slate-500">
              {isEdit
                ? 'Update phone, designation, joining date, base salary, and shift hours.'
                : 'Create a new employee account. They sign in with this email and password.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <FiX />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Full Name *
              </label>
              <input
                type="text"
                required
                disabled={isEdit}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Tariqul Islam"
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-primary disabled:bg-slate-50 disabled:text-slate-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Email Address *
              </label>
              <input
                type="email"
                required
                disabled={isEdit}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="employee@hosontoprokashon.com"
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-primary disabled:bg-slate-50 disabled:text-slate-500"
              />
            </div>
            {!isEdit && (
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Temporary Password
                </label>
                <input
                  type="text"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Leave blank to auto-generate"
                  autoComplete="new-password"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-primary"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Phone Number
              </label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="01XXXXXXXXX"
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-primary"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Designation *
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
                placeholder="e.g. Sales & Counter Executive"
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Department
              </label>
              <input
                type="text"
                maxLength={120}
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                placeholder="e.g. Showroom & Online Orders"
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Joined Date *
              </label>
              <input
                type="date"
                required
                value={form.joinedDate}
                onChange={(e) => setForm({ ...form, joinedDate: e.target.value })}
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Monthly Base Salary (৳)
              </label>
              <input
                type="number"
                min="0"
                value={form.monthlySalary}
                onChange={(e) => setForm({ ...form, monthlySalary: e.target.value })}
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Shift In Time
              </label>
              <input
                type="time"
                value={form.shiftStart}
                onChange={(e) => setForm({ ...form, shiftStart: e.target.value })}
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Shift Out Time
              </label>
              <input
                type="time"
                value={form.shiftEnd}
                onChange={(e) => setForm({ ...form, shiftEnd: e.target.value })}
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-primary"
              />
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-primary px-5 py-2 text-xs font-bold text-dark transition hover:bg-primary-hover disabled:opacity-50"
            >
              {saving ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Employee'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Shown once after creating an account with an auto-generated password.
function CredentialsModal({ credentials, onClose }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(credentials.password);
      setCopied(true);
      toast.success('Password copied.');
    } catch {
      toast.error('Copy failed. Select the password and copy it manually.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-xs sm:p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
        <h3 className="font-heading text-lg font-bold text-slate-900">
          Employee account created
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Share these sign-in details with {credentials.name}. The password is shown
          only once; ask them to change it after signing in.
        </p>
        <div className="mt-4 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm">
          <div className="flex justify-between gap-3">
            <span className="text-slate-500">Email</span>
            <span className="font-medium text-slate-900">{credentials.email}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-500">Temporary password</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="select-all font-mono text-xs font-semibold text-slate-900">
                {credentials.password}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                title="Copy password"
                aria-label="Copy password"
                className="rounded-md p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-800"
              >
                {copied ? <FiCheck className="text-emerald-600" /> : <FiCopy />}
              </button>
            </span>
          </div>
        </div>
        {credentials.emailSent ? (
          <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            These details were also emailed to {credentials.email}.
          </p>
        ) : (
          <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            The welcome email was not sent (email service not set up or failed) — share these details yourself.
          </p>
        )}
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-primary px-5 py-2 text-xs font-bold text-dark hover:bg-primary-hover"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

function PaySalaryModal({ employee, onClose, onPaid }) {
  const [expenseType, setExpenseType] = useState('Salary');
  const [amount, setAmount] = useState(
    employee?.monthlySalary ? String(employee.monthlySalary) : '',
  );
  const [date, setDate] = useState(getTodayDateStr());
  const [note, setNote] = useState('Monthly salary disbursement');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      toast.error('Enter a valid payment amount.');
      return;
    }
    setSaving(true);
    try {
      await createSalaryCost({
        employeeId: employee.id,
        amount: numericAmount,
        date,
        title: expenseType,
        note: note.trim() || undefined,
      });
      toast.success(`${expenseType} payment recorded for ${employee.name}.`);
      onPaid();
      onClose();
    } catch (error) {
      toast.error(error.message || 'Failed to record the payment.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-xs sm:p-4">
      <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="font-heading text-lg font-bold text-slate-900">
              Record Salary / Payout
            </h3>
            <p className="text-xs text-slate-500">{employee.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <FiX />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Payment Type
            </label>
            <select
              value={expenseType}
              onChange={(e) => setExpenseType(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-primary"
            >
              <option value="Salary">Monthly Salary</option>
              <option value="Bonus">Performance Bonus</option>
              <option value="Transport">Transport / Conveyance</option>
              <option value="Allowance">Overtime / Allowance</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Amount (৳) *
              </label>
              <input
                type="number"
                min="1"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Payment Date *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-primary"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Note
            </label>
            <textarea
              rows={2}
              maxLength={2000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-primary"
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-primary px-5 py-2 text-xs font-bold text-dark hover:bg-primary-hover disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Confirm Payment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ManualAttendanceModal({ employee, onClose, onSaved }) {
  const today = getTodayDateStr();
  const [date, setDate] = useState(today);
  const [inTime, setInTime] = useState(employee?.shiftStart || '09:00');
  const [outTime, setOutTime] = useState(employee?.shiftEnd || '18:00');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!inTime) {
      toast.error('Enter the check-in time.');
      return;
    }
    if (outTime && outTime <= inTime) {
      toast.error('Out time must be later than in time.');
      return;
    }
    setSaving(true);
    try {
      await employeeApi.saveEmployeeAttendance(employee.id, {
        date,
        checkIn: inTime,
        checkOut: outTime || undefined,
        note,
      });
      toast.success(`Attendance saved for ${formatDate(date)}.`);
      onSaved();
      onClose();
    } catch (error) {
      toast.error(error.message || 'Failed to save attendance.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-xs sm:p-4">
      <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="font-heading text-lg font-bold text-slate-900">
              Log / Adjust Attendance
            </h3>
            <p className="text-xs text-slate-500">{employee.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <FiX />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Date *
            </label>
            <input
              type="date"
              required
              max={today}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-primary"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                In Time *
              </label>
              <input
                type="time"
                required
                value={inTime}
                onChange={(e) => setInTime(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Out Time
              </label>
              <input
                type="time"
                value={outTime}
                onChange={(e) => setOutTime(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-primary"
              />
            </div>
          </div>
          <p className="text-[11px] text-slate-500">
            Saving replaces any existing in/out times for this date.
          </p>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Remarks / Note
            </label>
            <textarea
              rows={2}
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional attendance note..."
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-primary"
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-primary px-5 py-2 text-xs font-bold text-dark hover:bg-primary-hover disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save Attendance'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Dedicated Employee Summary View                                     */
/* ------------------------------------------------------------------ */

function EmployeeSummaryView({
  employee,
  history,
  historyLoading,
  onBack,
  onEdit,
  onOpenPayModal,
  onOpenAttendanceModal,
  onToggleStatus,
}) {
  const [activeTab, setActiveTab] = useState('attendance');
  const attendanceLogs = history?.attendance || [];
  const activities = history?.activities || [];
  const salaryRecords = history?.salaryRecords || [];
  const emptyMessage = (text) => (historyLoading ? 'Loading…' : text);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
        >
          <FiArrowLeft />
          <span>Back to Employees</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenAttendanceModal}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <FiClock />
            <span>Log Attendance</span>
          </button>
          <button
            type="button"
            onClick={onOpenPayModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-dark transition hover:bg-primary-hover"
          >
            <FiDollarSign />
            <span>Pay Salary / Bonus</span>
          </button>
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <FiEdit2 />
            <span>Edit Info</span>
          </button>
          <button
            type="button"
            onClick={onToggleStatus}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              employee.status === 'active'
                ? 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                : 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
            }`}
          >
            <FiShield />
            <span>{employee.status === 'active' ? 'Suspend' : 'Activate'}</span>
          </button>
        </div>
      </div>

      {/* Employee Profile Summary Banner */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-4">
            <EmployeeAvatar
              employee={employee}
              className="h-16 w-16 rounded-2xl text-xl ring-2 ring-primary/30 sm:h-20 sm:w-20"
            />
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-heading text-xl font-bold text-slate-900 sm:text-2xl">
                  {employee.name}
                </h2>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    employee.status === 'active'
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      employee.status === 'active' ? 'bg-emerald-500' : 'bg-rose-500'
                    }`}
                  />
                  {employee.status === 'active' ? 'Active' : 'Suspended'}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    employee.todayStatus === 'On Duty'
                      ? 'bg-blue-50 text-blue-700'
                      : employee.todayStatus === 'Checked Out'
                        ? 'bg-slate-100 text-slate-700'
                        : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  {employee.todayStatus}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                <span>
                  {employee.designation}
                  {employee.department ? ` · ${employee.department}` : ''}
                </span>
                <span className="inline-flex items-center gap-1">
                  <FiMail className="text-slate-400" /> {employee.email}
                </span>
                {employee.phone && (
                  <span className="inline-flex items-center gap-1">
                    <FiPhone className="text-slate-400" /> {employee.phone}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs sm:text-right">
            <p className="text-slate-500">Shift: <strong className="text-slate-800">{formatShiftRange(employee.shiftStart, employee.shiftEnd)}</strong></p>
            <p className="mt-1 text-slate-500">
              Base Salary:{' '}
              <strong className="text-slate-900">
                {employee.monthlySalary !== null && employee.monthlySalary !== undefined
                  ? formatCurrency(employee.monthlySalary)
                  : 'Not set'}
              </strong>
            </p>
          </div>
        </div>
      </section>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">Joined Date & Tenure</p>
          <p className="mt-1.5 font-heading text-lg font-bold text-slate-900 sm:text-xl">
            {formatDate(employee.joinedDate)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Tenure: <strong className="text-slate-700">{employee.tenure}</strong>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">Today&apos;s In / Out</p>
          <p className="mt-1.5 font-heading text-base font-bold text-slate-900 sm:text-lg">
            {employee.todayAttendance?.inAt
              ? `${formatTime12h(employee.todayAttendance.inAt)} → ${
                  employee.todayAttendance.outAt
                    ? formatTime12h(employee.todayAttendance.outAt)
                    : 'Active'
                }`
              : 'Not Checked In'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Duration:{' '}
            <strong className="text-slate-700">
              {employee.todayAttendance?.inAt
                ? calculateShiftDuration(
                    employee.todayAttendance.inAt,
                    employee.todayAttendance.outAt,
                  )
                : '—'}
            </strong>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">Attendance Days</p>
          <p className="mt-1.5 font-heading text-lg font-bold text-slate-900 sm:text-xl">
            {employee.attendanceDays} days logged
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Activities:{' '}
            <strong className="text-slate-700">{employee.activityCount}</strong>{' '}
            recorded
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">Total Salary Paid</p>
          <p className="mt-1.5 font-heading text-lg font-bold text-emerald-700 sm:text-xl">
            {formatCurrency(employee.totalPaid)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {employee.salaryPaymentCount} payment{' '}
            {employee.salaryPaymentCount === 1 ? 'record' : 'records'}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <section className="rounded-2xl border border-slate-200/80 bg-white shadow-xs">
        <div className="flex flex-wrap gap-1 border-b border-slate-100 p-2 sm:px-4">
          {[
            { id: 'attendance', label: 'Daily In / Out Log', icon: FiClock },
            { id: 'activity', label: 'Activity Log', icon: FiActivity },
            { id: 'salary', label: 'Salary & Payouts', icon: FiCreditCard },
            { id: 'summary', label: 'Profile & Summary', icon: FiUserCheck },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  active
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

        {/* Tab 1: Daily Attendance */}
        {activeTab === 'attendance' && (
          <div className="p-4 sm:p-5">
            {attendanceLogs.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500">
                {emptyMessage('No attendance logs recorded yet.')}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-xs sm:text-sm">
                  <thead className="border-b border-slate-200 bg-white text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr className="whitespace-nowrap">
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Check In</th>
                      <th className="px-4 py-3">Check Out</th>
                      <th className="px-4 py-3">Hours</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {attendanceLogs.map((row) => {
                      const rowStatus = attendanceStatus(row);
                      return (
                        <tr key={row.id} className="hover:bg-slate-50/70">
                          <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900">
                            {formatDate(row.date)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 font-semibold text-emerald-700">
                            {formatTime12h(row.inAt)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-800">
                            {row.outAt ? formatTime12h(row.outAt) : '—'}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                            {calculateShiftDuration(row.inAt, row.outAt)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                rowStatus === 'On Duty'
                                  ? 'bg-blue-50 text-blue-700'
                                  : rowStatus === 'Checked Out'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {rowStatus}
                            </span>
                          </td>
                          <td className="max-w-xs truncate px-4 py-3 text-xs text-slate-500">
                            {row.note || '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Activity Log */}
        {activeTab === 'activity' && (
          <div className="p-4 sm:p-5">
            {activities.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500">
                {emptyMessage('No activity logs recorded yet.')}
              </div>
            ) : (
              <div className="space-y-3">
                {activities.map((act) => (
                  <div
                    key={act.id}
                    className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3.5 sm:flex-row sm:items-center"
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={`mt-0.5 shrink-0 text-base ${
                          act.type === 'attendance'
                            ? 'text-emerald-600'
                            : act.type === 'website'
                              ? 'text-blue-600'
                              : act.type === 'expense'
                                ? 'text-amber-600'
                                : 'text-slate-600'
                        }`}
                      >
                        {act.type === 'attendance' ? (
                          <FiClock />
                        ) : act.type === 'website' ? (
                          <FiGlobe />
                        ) : act.type === 'expense' ? (
                          <FiDollarSign />
                        ) : (
                          <FiActivity />
                        )}
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {act.title}
                        </p>
                        {act.description && (
                          <p className="mt-0.5 text-xs text-slate-500">
                            {act.description}
                          </p>
                        )}
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-medium text-slate-500">
                      {formatDateTimeReadable(act.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Salary & Payouts */}
        {activeTab === 'salary' && (
          <div className="p-4 sm:p-5">
            {salaryRecords.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500">
                {emptyMessage('No salary payments recorded yet.')}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-xs sm:text-sm">
                  <thead className="border-b border-slate-200 bg-white text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr className="whitespace-nowrap">
                      <th className="px-4 py-3">Ref ID</th>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Note</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {salaryRecords.map((rec) => (
                      <tr key={rec.id} className="hover:bg-slate-50/70">
                        <td
                          className="px-4 py-3 font-mono text-xs font-semibold text-slate-700"
                          title={rec.id}
                        >
                          {String(rec.id).slice(-8).toUpperCase()}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                          {formatDate(rec.date)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                            {rec.title || 'Salary'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">
                          {rec.note || '—'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-heading font-bold text-slate-900">
                          {formatCurrency(rec.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Tab 4: Profile & Summary */}
        {activeTab === 'summary' && (
          <div className="grid gap-4 p-4 sm:p-5 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <h4 className="font-heading text-xs font-bold uppercase tracking-wider text-slate-500">
                Employment & Shift Summary
              </h4>
              <div className="mt-3 space-y-2.5 text-sm">
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Employee ID</span>
                  <span className="font-mono text-xs font-semibold text-slate-900">
                    {employee.id}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Designation</span>
                  <span className="text-right font-medium text-slate-900">
                    {employee.designation}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Department</span>
                  <span className="text-right font-medium text-slate-900">
                    {employee.department || 'Not set'}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Joined Date</span>
                  <span className="font-medium text-slate-900">
                    {formatDate(employee.joinedDate)} ({employee.tenure})
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Standard Shift</span>
                  <span className="font-medium text-slate-900">
                    {formatShiftRange(employee.shiftStart, employee.shiftEnd)}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Monthly Base Salary</span>
                  <span className="font-bold text-emerald-700">
                    {employee.monthlySalary !== null && employee.monthlySalary !== undefined
                      ? formatCurrency(employee.monthlySalary)
                      : 'Not set'}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <h4 className="font-heading text-xs font-bold uppercase tracking-wider text-slate-500">
                Contact & Presence Summary
              </h4>
              <div className="mt-3 space-y-2.5 text-sm">
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Email</span>
                  <span className="font-medium text-slate-900">{employee.email}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Phone</span>
                  <span className="font-medium text-slate-900">
                    {employee.phone || 'Not provided'}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Last Login</span>
                  <span className="text-right font-medium text-slate-900">
                    {employee.lastLoginAt
                      ? formatDateTimeReadable(employee.lastLoginAt)
                      : 'Never'}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Latest Activity</span>
                  <span className="text-right font-medium text-slate-900">
                    {employee.latestActivity?.title || 'No recent activity'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Main Employee Management Component                                  */
/* ------------------------------------------------------------------ */

function EmployeeManagement() {
  const { employeeName: routeEmployeeName } = useParams();
  const navigate = useNavigate();

  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'active' | 'on-duty' | 'suspended'
  const [employeeModal, setEmployeeModal] = useState(null); // null | { mode: 'add' | 'edit', employee }
  const [payModalEmployee, setPayModalEmployee] = useState(null);
  const [attendanceModalEmployee, setAttendanceModalEmployee] = useState(null);
  const [statusTarget, setStatusTarget] = useState(null);
  const [createdCredentials, setCreatedCredentials] = useState(null);
  const [history, setHistory] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyTick, setHistoryTick] = useState(0);

  const loadEmployees = useCallback(async () => {
    try {
      const response = await employeeApi.getEmployees({ page: 1, limit: 100 });
      setEmployees(response.data.map(toEmployeeView));
    } catch (error) {
      toast.error(error.message || 'Failed to load employees.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(loadEmployees, 0);
    return () => window.clearTimeout(timer);
  }, [loadEmployees]);

  // Reload the list and the open employee's history after a change.
  const refresh = useCallback(() => {
    loadEmployees();
    setHistoryTick((tick) => tick + 1);
  }, [loadEmployees]);

  const selectedEmployee = useMemo(() => {
    if (!routeEmployeeName) return null;
    let decoded = routeEmployeeName;
    try {
      decoded = decodeURIComponent(routeEmployeeName);
    } catch {
      decoded = routeEmployeeName;
    }
    const normalized = decoded.trim().toLowerCase();
    return (
      employees.find((emp) => {
        const nameLower = emp.name.trim().toLowerCase();
        const hyphenated = emp.name.trim().replace(/\s+/g, '-').toLowerCase();
        return (
          hyphenated === normalized ||
          nameLower === normalized ||
          toEmployeeRouteParam(emp.name).toLowerCase() === routeEmployeeName.toLowerCase() ||
          String(emp.id).toLowerCase() === normalized
        );
      }) || null
    );
  }, [routeEmployeeName, employees]);

  const selectedEmployeeId = selectedEmployee?.id || '';

  useEffect(() => {
    if (!selectedEmployeeId) return undefined;
    let active = true;
    const timer = window.setTimeout(() => {
      setHistoryLoading(true);
      Promise.allSettled([
        employeeApi.getEmployeeAttendance(selectedEmployeeId, { page: 1, limit: 100 }),
        employeeApi.getEmployeeActivities(selectedEmployeeId, { page: 1, limit: 100 }),
        getEmployeeSalaryCosts(selectedEmployeeId),
      ]).then(([attendanceResult, activityResult, salaryResult]) => {
        if (!active) return;
        const failed = [attendanceResult, activityResult, salaryResult].find(
          (result) => result.status === 'rejected',
        );
        if (failed) {
          toast.error(failed.reason?.message || 'Failed to load employee history.');
        }
        setHistory({
          employeeId: selectedEmployeeId,
          attendance:
            attendanceResult.status === 'fulfilled' ? attendanceResult.value.data : [],
          activities:
            activityResult.status === 'fulfilled' ? activityResult.value.data : [],
          salaryRecords: salaryResult.status === 'fulfilled' ? salaryResult.value : [],
        });
        setHistoryLoading(false);
      });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [selectedEmployeeId, historyTick]);

  const selectedHistory = history?.employeeId === selectedEmployeeId ? history : null;

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((emp) => {
      if (statusFilter === 'active' && emp.status !== 'active') return false;
      if (statusFilter === 'suspended' && emp.status !== 'suspended') return false;
      if (statusFilter === 'on-duty' && emp.todayStatus !== 'On Duty') return false;

      if (!q) return true;
      return (
        emp.name.toLowerCase().includes(q) ||
        String(emp.email || '').toLowerCase().includes(q) ||
        emp.designation.toLowerCase().includes(q) ||
        emp.department.toLowerCase().includes(q) ||
        emp.phone.toLowerCase().includes(q)
      );
    });
  }, [employees, search, statusFilter]);

  const summary = useMemo(() => {
    const total = employees.length;
    const onDutyToday = employees.filter(
      (e) => e.todayStatus === 'On Duty' || e.todayStatus === 'Checked Out',
    ).length;
    const totalSalaryPaid = employees.reduce((s, e) => s + e.totalPaid, 0);
    const totalActivities = employees.reduce((s, e) => s + e.activityCount, 0);
    return { total, onDutyToday, totalSalaryPaid, totalActivities };
  }, [employees]);

  const handleSaveEmployee = async ({ mode, form }) => {
    const monthlySalary =
      form.monthlySalary === '' ? undefined : Number(form.monthlySalary);

    if (mode === 'add') {
      try {
        const response = await employeeApi.createEmployee({
          name: form.name,
          email: form.email,
          phone: form.phone,
          password: form.password || undefined,
          jobTitle: form.designation.trim(),
          department: form.department.trim(),
          joinedAt: form.joinedDate,
          shiftStart: form.shiftStart,
          shiftEnd: form.shiftEnd,
          monthlySalary,
        });
        const created = response?.data || {};
        toast.success(`${created.name || form.name} added as an employee.`);
        setEmployeeModal(null);
        if (!created.temporaryPassword && created.emailSent) {
          toast.success(`Login details were emailed to ${created.email || form.email}.`);
        }
        if (created.temporaryPassword) {
          setCreatedCredentials({
            name: created.name || form.name,
            email: created.email || form.email,
            password: created.temporaryPassword,
            emailSent: Boolean(created.emailSent),
          });
        }
        refresh();
      } catch (error) {
        toast.error(error.message || 'Failed to create employee.');
      }
      return;
    }

    const employee = employeeModal?.employee;
    if (!employee) return;
    try {
      await employeeApi.updateEmployeeProfile(employee.id, {
        phone: form.phone || null,
        joinedAt: form.joinedDate,
        jobTitle: form.designation.trim(),
        department: form.department.trim(),
        shiftStart: form.shiftStart,
        shiftEnd: form.shiftEnd,
        ...(monthlySalary !== undefined ? { monthlySalary } : {}),
      });
      toast.success('Employee profile updated.');
      setEmployeeModal(null);
      refresh();
    } catch (error) {
      toast.error(error.message || 'Failed to update employee profile.');
    }
  };

  const handleConfirmStatusChange = async () => {
    const employee = statusTarget;
    if (!employee) return;
    const nextStatus = employee.status === 'active' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await employeeApi.updateEmployeeStatus(employee.id, nextStatus);
      toast.success(
        nextStatus === 'SUSPENDED'
          ? `${employee.name} has been suspended.`
          : `${employee.name} is active again.`,
      );
      refresh();
    } catch (error) {
      toast.error(error.message || 'Failed to update employee status.');
    } finally {
      setStatusTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Employee Management"
        action={
          !selectedEmployee ? (
            <button
              type="button"
              onClick={() => setEmployeeModal({ mode: 'add', employee: null })}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-3.5 py-2 text-xs font-bold text-dark transition hover:bg-primary-hover"
            >
              <FiUserPlus className="text-sm" />
              <span>Add Employee</span>
            </button>
          ) : null
        }
      />

      {selectedEmployee ? (
        <EmployeeSummaryView
          employee={selectedEmployee}
          history={selectedHistory}
          historyLoading={historyLoading || !selectedHistory}
          onBack={() => navigate('/dashboard/all-users/employees')}
          onEdit={() =>
            setEmployeeModal({ mode: 'edit', employee: selectedEmployee })
          }
          onOpenPayModal={() => setPayModalEmployee(selectedEmployee)}
          onOpenAttendanceModal={() => setAttendanceModalEmployee(selectedEmployee)}
          onToggleStatus={() => setStatusTarget(selectedEmployee)}
        />
      ) : (
        <>
          {/* Summary KPI Grid */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <div className={`rounded-xl border p-4 ${getKpiTone(0).card}`}>
              <div className="flex items-start justify-between">
                <div>
                  <p className={`text-xs font-semibold ${getKpiTone(0).label}`}>Employees</p>
                  <p className={`mt-1 font-heading text-xl font-bold ${getKpiTone(0).value}`}>
                    {summary.total}
                  </p>
                </div>
                <FiUsers className={`text-base ${getKpiTone(0).iconPlain}`} />
              </div>
            </div>

            <div className={`rounded-xl border p-4 ${getKpiTone(1).card}`}>
              <div className="flex items-start justify-between">
                <div>
                  <p className={`text-xs font-semibold ${getKpiTone(1).label}`}>Present Today</p>
                  <p className={`mt-1 font-heading text-xl font-bold ${getKpiTone(1).value}`}>
                    {summary.onDutyToday} / {summary.total}
                  </p>
                </div>
                <FiClock className={`text-base ${getKpiTone(1).iconPlain}`} />
              </div>
            </div>

            <div className={`rounded-xl border p-4 ${getKpiTone(2).card}`}>
              <div className="flex items-start justify-between">
                <div>
                  <p className={`text-xs font-semibold ${getKpiTone(2).label}`}>Salary Paid</p>
                  <p className={`mt-1 font-heading text-xl font-bold ${getKpiTone(2).value}`}>
                    {formatCurrency(summary.totalSalaryPaid)}
                  </p>
                </div>
                <FiDollarSign className={`text-base ${getKpiTone(2).iconPlain}`} />
              </div>
            </div>

            <div className={`rounded-xl border p-4 ${getKpiTone(3).card}`}>
              <div className="flex items-start justify-between">
                <div>
                  <p className={`text-xs font-semibold ${getKpiTone(3).label}`}>Activity Logs</p>
                  <p className={`mt-1 font-heading text-xl font-bold ${getKpiTone(3).value}`}>
                    {summary.totalActivities}
                  </p>
                </div>
                <FiActivity className={`text-base ${getKpiTone(3).iconPlain}`} />
              </div>
            </div>
          </div>

          {/* Directory Card */}
          <section className="rounded-2xl border border-slate-200/80 bg-white shadow-xs">
            <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div className="relative w-full sm:max-w-xs">
                <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search employee name, role, phone..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2 pl-9 pr-3 text-sm outline-none transition focus:border-primary focus:bg-white"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'active', label: 'Active' },
                  { id: 'on-duty', label: 'On Duty' },
                  { id: 'suspended', label: 'Suspended' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStatusFilter(f.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      statusFilter === f.id
                        ? 'bg-dark text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-white text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr className="whitespace-nowrap">
                    <th className="px-5 py-3.5">Employee Name</th>
                    <th className="px-4 py-3.5">Check-In / Out</th>
                    <th className="px-4 py-3.5">Last Login</th>
                    <th className="px-4 py-3.5 text-right">Salary Paid</th>
                    <th className="px-4 py-3.5 text-center">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredEmployees.map((emp) => (
                    <tr
                      key={emp.id}
                      onClick={() =>
                        navigate(
                          `/dashboard/all-users/employees/${toEmployeeRouteParam(emp.name)}`,
                        )
                      }
                      className="cursor-pointer transition hover:bg-slate-50/70"
                    >
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <EmployeeAvatar
                            employee={emp}
                            className="h-9 w-9 rounded-full border border-slate-200 text-xs"
                          />
                          <div>
                            <span className="block font-heading text-sm font-semibold text-slate-900">
                              {emp.name}
                            </span>
                            <span className="block text-xs text-slate-500">
                              {emp.designation}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-xs">
                        <span className="font-semibold text-emerald-700">
                          In: {formatTime12h(emp.todayAttendance?.inAt)}
                        </span>{' '}
                        <span className="text-slate-300">|</span>{' '}
                        <span className="font-semibold text-slate-700">
                          Out: {formatTime12h(emp.todayAttendance?.outAt)}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-600">
                        {emp.lastLoginAt ? formatDateTimeReadable(emp.lastLoginAt) : 'Never'}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-heading text-sm font-bold text-slate-900">
                        {formatCurrency(emp.totalPaid)}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-center">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${
                            emp.status === 'active'
                              ? 'text-emerald-700'
                              : 'text-rose-600'
                          }`}
                        >
                          {emp.status === 'active' ? 'Active' : 'Suspended'}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPayModalEmployee(emp);
                            }}
                            title="Pay Salary / Expense"
                            aria-label="Pay Salary / Expense"
                            className="p-1 text-emerald-600 hover:text-emerald-800 transition"
                          >
                            <FiDollarSign size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(
                                `/dashboard/all-users/employees/${toEmployeeRouteParam(emp.name)}`,
                              );
                            }}
                            title="View Profile"
                            aria-label="View Profile"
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

            {/* Mobile & Tablet Cards */}
            <div className="grid gap-3 p-4 lg:hidden">
              {filteredEmployees.map((emp) => (
                <div
                  key={emp.id}
                  onClick={() =>
                    navigate(
                      `/dashboard/all-users/employees/${toEmployeeRouteParam(emp.name)}`,
                    )
                  }
                  className="cursor-pointer rounded-xl border border-slate-200 bg-white p-4 transition hover:border-primary"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <EmployeeAvatar
                        employee={emp}
                        className="h-10 w-10 rounded-full border border-slate-200 text-xs"
                      />
                      <div>
                        <p className="font-heading text-sm font-bold text-slate-900">
                          {emp.name}
                        </p>
                        <p className="text-xs text-slate-500">{emp.designation}</p>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-semibold ${
                        emp.status === 'active'
                          ? 'text-emerald-700'
                          : 'text-rose-600'
                      }`}
                    >
                      {emp.status === 'active' ? 'Active' : 'Suspended'}
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-2.5 text-xs">
                    <div>
                      <p className="text-slate-500">In / Out</p>
                      <p className="font-semibold text-slate-800">
                        {formatTime12h(emp.todayAttendance?.inAt)} /{' '}
                        {formatTime12h(emp.todayAttendance?.outAt)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-slate-500">Salary Paid</p>
                      <p className="font-bold text-slate-900">
                        {formatCurrency(emp.totalPaid)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {filteredEmployees.length === 0 && (
              <div className="py-14 text-center">
                <FiUsers className="mx-auto text-4xl text-slate-300" />
                <p className="mt-2 text-sm font-semibold text-slate-700">
                  {loading ? 'Loading employees…' : 'No employees found'}
                </p>
                {!loading && (
                  <p className="text-xs text-slate-400">
                    Try another search keyword or add a new employee.
                  </p>
                )}
              </div>
            )}
          </section>
        </>
      )}

      {employeeModal && (
        <AddOrEditEmployeeModal
          mode={employeeModal.mode}
          initialEmployee={employeeModal.employee}
          onClose={() => setEmployeeModal(null)}
          onSave={handleSaveEmployee}
        />
      )}

      {createdCredentials && (
        <CredentialsModal
          credentials={createdCredentials}
          onClose={() => setCreatedCredentials(null)}
        />
      )}

      {payModalEmployee && (
        <PaySalaryModal
          employee={payModalEmployee}
          onClose={() => setPayModalEmployee(null)}
          onPaid={refresh}
        />
      )}

      {attendanceModalEmployee && (
        <ManualAttendanceModal
          employee={attendanceModalEmployee}
          onClose={() => setAttendanceModalEmployee(null)}
          onSaved={refresh}
        />
      )}

      <ConfirmModal
        isOpen={Boolean(statusTarget)}
        title={statusTarget?.status === 'active' ? 'Suspend employee?' : 'Activate employee?'}
        message={
          statusTarget?.status === 'active'
            ? `${statusTarget?.name} will no longer be able to sign in until reactivated.`
            : `${statusTarget?.name} will be able to sign in again.`
        }
        confirmLabel={statusTarget?.status === 'active' ? 'Suspend' : 'Activate'}
        onConfirm={handleConfirmStatusChange}
        onCancel={() => setStatusTarget(null)}
      />
    </div>
  );
}

export default EmployeeManagement;
