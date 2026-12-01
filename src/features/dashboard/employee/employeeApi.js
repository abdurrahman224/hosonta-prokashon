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
// Future REST replacement: import { apiRequest } from '../../../services/apiClient'

export const employeeApi = {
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
