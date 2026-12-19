import { apiRequest } from '../../../services/apiClient'
import {
  checkInEmployee,
  checkOutEmployee,
  getAllEmployeeActivities,
  getAllEmployeeAttendance,
  getAllEmployeeProfiles,
  logEmployeeActivity,
  recordEmployeeWebsiteVisit,
  saveManualAttendanceRecord,
  upsertEmployeeProfile,
} from '../../../utils/employeeStorage'

export function normalizeEmployeeProfile(raw) {
  if (!raw || typeof raw !== 'object') return null
  const user = raw.user && typeof raw.user === 'object' ? raw.user : {}
  return {
    ...raw,
    id: raw.id || user.id || raw.employeeId || '',
    name: raw.name || user.name || '',
    email: raw.email || user.email || '',
    phone: raw.phone || user.phone || '',
    role: String(raw.role || 'WORKER').toUpperCase(),
    status: String(raw.status || 'ACTIVE').toUpperCase(),
    jobTitle: raw.jobTitle || raw.designation || '',
    designation: raw.jobTitle || raw.designation || 'Team Member',
    department: raw.department || 'Operations',
    joinedAt: raw.joinedAt || raw.joinedDate || null,
    joinedDate: raw.joinedAt
      ? String(raw.joinedAt).slice(0, 10)
      : raw.joinedDate || null,
    shiftStart: raw.shiftStart || '09:00',
    shiftEnd: raw.shiftEnd || '18:00',
    monthlySalary:
      raw.monthlySalary !== null && raw.monthlySalary !== undefined
        ? Number(raw.monthlySalary)
        : null,
    // Extra fields returned by GET /employees (admin list).
    avatarUrl: raw.avatarUrl || user.avatarUrl || '',
    lastLoginAt: raw.lastLoginAt || null,
    todayAttendance: raw.todayAttendance
      ? normalizeAttendanceRecord(raw.todayAttendance)
      : null,
    latestActivity: raw.latestActivity || null,
    attendanceDays: Number(raw.attendanceDays || 0),
    activityCount: Number(raw.activityCount || 0),
    totalSalaryPaid: Number(raw.totalSalaryPaid || 0),
    salaryPaymentCount: Number(raw.salaryPaymentCount || 0),
  }
}

export function normalizeAttendanceRecord(raw) {
  if (!raw || typeof raw !== 'object') return null
  const workDate = raw.workDate || raw.date || raw.checkInAt || raw.createdAt || ''
  const dateStr = workDate ? String(workDate).slice(0, 10) : ''
  const checkInAt = raw.checkInAt || raw.inAt || null
  const checkOutAt = raw.checkOutAt || raw.outAt || null
  const notes = [raw.checkInNote, raw.checkOutNote, raw.note]
    .filter((v) => typeof v === 'string' && v.trim())
    .join(' • ')

  return {
    ...raw,
    id: raw.id || `${dateStr}-${checkInAt || Math.random()}`,
    employeeId: raw.employeeId || '',
    workDate: workDate || null,
    date: dateStr,
    checkInAt,
    inAt: checkInAt,
    checkOutAt,
    outAt: checkOutAt,
    checkInNote: raw.checkInNote || '',
    checkOutNote: raw.checkOutNote || '',
    note: notes,
    status: checkOutAt ? 'Completed' : checkInAt ? 'On Duty' : 'Absent',
    createdAt: raw.createdAt || checkInAt || null,
    updatedAt: raw.updatedAt || null,
  }
}

export function normalizeActivityRecord(raw) {
  if (!raw || typeof raw !== 'object') return null
  const title = raw.title || raw.action || 'Activity'
  const lower = String(`${raw.type || ''} ${title}`).toLowerCase()
  const inferredType = raw.type
    ? String(raw.type).toLowerCase()
    : lower.includes('check') || lower.includes('shift')
      ? 'attendance'
      : lower.includes('sale') || lower.includes('order') || lower.includes('expense')
        ? 'expense'
        : lower.includes('login') || lower.includes('portal')
          ? 'website'
          : 'task'

  return {
    ...raw,
    id: raw.id || `${Date.now()}-${Math.random()}`,
    title,
    description: raw.description || raw.note || raw.details || '',
    type: inferredType,
    timestamp: raw.createdAt || raw.timestamp || raw.date || null,
  }
}

export function formatShiftTime12h(isoOrDate) {
  if (!isoOrDate) return '—'
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
}

export function formatShiftDuration(inAt, outAt = null) {
  if (!inAt) return '—'
  const start = new Date(inAt).getTime()
  const end = outAt ? new Date(outAt).getTime() : Date.now()
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return '0m'
  const totalMins = Math.floor((end - start) / 60000)
  const hrs = Math.floor(totalMins / 60)
  const mins = totalMins % 60
  if (hrs <= 0) return `${mins}m`
  return `${hrs}h ${mins}m`
}

export function calculateEmployeeTenure(joinedAt) {
  if (!joinedAt) return 'Not set'
  const start = new Date(joinedAt)
  if (Number.isNaN(start.getTime())) return 'Not set'
  const now = new Date()
  const totalMonths =
    (now.getFullYear() - start.getFullYear()) * 12 +
    (now.getMonth() - start.getMonth())
  if (totalMonths < 1) {
    const days = Math.max(0, Math.floor((now - start) / 86400000))
    return `${days} day${days === 1 ? '' : 's'}`
  }
  const years = Math.floor(totalMonths / 12)
  const months = totalMonths % 12
  const parts = []
  if (years > 0) parts.push(`${years} yr${years > 1 ? 's' : ''}`)
  if (months > 0) parts.push(`${months} mo${months > 1 ? 's' : ''}`)
  return parts.join(' ') || 'Just joined'
}

export function formatActivityDateTime(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
}

export const employeeApi = {
  // REST Endpoints
  getDashboardOverview(year = new Date().getFullYear()) {
    return apiRequest(`/dashboard?year=${encodeURIComponent(year)}`, {
      method: 'GET',
    })
  },

  async getEmployees({ page = 1, limit = 20 } = {}) {
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('limit', String(limit))
    const response = await apiRequest(`/employees?${params.toString()}`, {
      method: 'GET',
    })
    const rows = Array.isArray(response?.data)
      ? response.data
      : Array.isArray(response?.data?.items)
        ? response.data.items
        : Array.isArray(response?.data?.employees)
          ? response.data.employees
          : []
    return {
      ...response,
      data: rows.map(normalizeEmployeeProfile).filter(Boolean),
      meta: response?.meta || null,
    }
  },

  async getEmployeeAttendance(employeeId, { page = 1, limit = 20 } = {}) {
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('limit', String(limit))
    const response = await apiRequest(
      `/employees/${encodeURIComponent(employeeId)}/attendance?${params.toString()}`,
      { method: 'GET' },
    )
    const rows = Array.isArray(response?.data) ? response.data : []
    return {
      ...response,
      data: rows.map(normalizeAttendanceRecord).filter(Boolean),
      meta: response?.meta || null,
    }
  },

  async getEmployeeActivities(employeeId, { page = 1, limit = 20 } = {}) {
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('limit', String(limit))
    const response = await apiRequest(
      `/employees/${encodeURIComponent(employeeId)}/activities?${params.toString()}`,
      { method: 'GET' },
    )
    const rows = Array.isArray(response?.data) ? response.data : []
    return {
      ...response,
      data: rows.map(normalizeActivityRecord).filter(Boolean),
      meta: response?.meta || null,
    }
  },

  // PATCH /employees/:id accepts only these keys (forbidNonWhitelisted).
  updateEmployeeProfile(employeeId, updates = {}) {
    const allowed = [
      'phone',
      'joinedAt',
      'jobTitle',
      'department',
      'shiftStart',
      'shiftEnd',
      'monthlySalary',
    ]
    const body = Object.fromEntries(
      allowed
        .filter((key) => updates[key] !== undefined)
        .map((key) => [key, updates[key]]),
    )
    return apiRequest(`/employees/${encodeURIComponent(employeeId)}`, {
      method: 'PATCH',
      body,
    })
  },

  // Admin: create or correct one day's attendance (Dhaka time, HH:mm).
  async saveEmployeeAttendance(employeeId, { date, checkIn, checkOut, note }) {
    const trimmedNote = String(note || '').trim()
    const response = await apiRequest(
      `/employees/${encodeURIComponent(employeeId)}/attendance`,
      {
        method: 'PUT',
        body: {
          date,
          checkIn,
          ...(checkOut ? { checkOut } : {}),
          ...(trimmedNote ? { note: trimmedNote } : {}),
        },
      },
    )
    return {
      ...response,
      data: response?.data ? normalizeAttendanceRecord(response.data) : null,
    }
  },

  // Admin: create a WORKER account. Without a password the response carries
  // a one-time `temporaryPassword`; `emailSent` says whether it was emailed.
  createEmployee({
    name,
    email,
    phone,
    password,
    jobTitle,
    department,
    joinedAt,
    shiftStart,
    shiftEnd,
    monthlySalary,
  }) {
    const trimmedPhone = String(phone || '').replace(/[\s-]/g, '')
    const body = {
      name: String(name || '').trim(),
      email: String(email || '').trim().toLowerCase(),
      role: 'WORKER',
      ...(trimmedPhone ? { phone: trimmedPhone } : {}),
      ...(password ? { password } : {}),
      ...(jobTitle ? { jobTitle } : {}),
      ...(department ? { department } : {}),
      ...(joinedAt ? { joinedAt } : {}),
      ...(shiftStart ? { shiftStart } : {}),
      ...(shiftEnd ? { shiftEnd } : {}),
      ...(monthlySalary !== undefined && monthlySalary !== ''
        ? { monthlySalary: Number(monthlySalary) }
        : {}),
    }
    return apiRequest('/users', { method: 'POST', body })
  },

  // Admin: suspend or reactivate an employee account.
  updateEmployeeStatus(employeeId, status) {
    return apiRequest(`/users/${encodeURIComponent(employeeId)}/status`, {
      method: 'PATCH',
      body: { status: String(status || '').toUpperCase() },
    })
  },

  async getMyEmployeeProfile() {
    const response = await apiRequest('/employees/me', { method: 'GET' })
    return {
      ...response,
      data: response?.data ? normalizeEmployeeProfile(response.data) : null,
    }
  },

  async checkInShift(note = '') {
    const trimmed = String(note || '').trim()
    const response = await apiRequest('/employees/me/check-in', {
      method: 'POST',
      body: trimmed ? { note: trimmed } : {},
    })
    return {
      ...response,
      data: response?.data ? normalizeAttendanceRecord(response.data) : null,
    }
  },

  async checkOutShift(note = '') {
    const trimmed = String(note || '').trim()
    const response = await apiRequest('/employees/me/check-out', {
      method: 'POST',
      body: trimmed ? { note: trimmed } : {},
    })
    return {
      ...response,
      data: response?.data ? normalizeAttendanceRecord(response.data) : null,
    }
  },

  async getMyAttendance({ page = 1, limit = 20 } = {}) {
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('limit', String(limit))
    const response = await apiRequest(`/employees/me/attendance?${params.toString()}`, {
      method: 'GET',
    })
    const rows = Array.isArray(response?.data) ? response.data : []
    return {
      ...response,
      data: rows.map(normalizeAttendanceRecord).filter(Boolean),
      meta: response?.meta || null,
    }
  },

  async getMyActivities({ page = 1, limit = 20 } = {}) {
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('limit', String(limit))
    const response = await apiRequest(`/employees/me/activities?${params.toString()}`, {
      method: 'GET',
    })
    const rows = Array.isArray(response?.data) ? response.data : []
    return {
      ...response,
      data: rows.map(normalizeActivityRecord).filter(Boolean),
      meta: response?.meta || null,
    }
  },

  async createActivity({ title, description = '' }) {
    const response = await apiRequest('/employees/me/activities', {
      method: 'POST',
      body: {
        title: String(title || '').trim(),
        description: String(description || '').trim(),
      },
    })
    return {
      ...response,
      data: response?.data ? normalizeActivityRecord(response.data) : null,
    }
  },

  // Legacy slice compatibility helpers (kept for Redux store/Admin employee view)
  getSnapshot: () => ({
    profiles: getAllEmployeeProfiles(),
    attendance: getAllEmployeeAttendance(),
    activities: getAllEmployeeActivities(),
  }),
  upsertProfile: (employeeId, updates) => upsertEmployeeProfile(employeeId, updates),
  checkIn: (employeeId, note = '') => checkInEmployee(employeeId, note),
  checkOut: (employeeId, note = '') => checkOutEmployee(employeeId, note),
  recordWebsiteVisit: (employeeId, source) => recordEmployeeWebsiteVisit(employeeId, source),
  saveManualAttendance: (employeeId, payload) => saveManualAttendanceRecord(employeeId, payload),
  logActivity: (employeeId, payload) => logEmployeeActivity(employeeId, payload),
}

export default employeeApi
