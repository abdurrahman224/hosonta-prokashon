import {
  addExpenseEntry,
  addExpenseProfile,
  addExpenseVendor,
  deleteExpenseEntry,
  deleteExpenseProfile,
  getExpenseLedger,
  getExpenseProfiles,
  getExpenseVendors,
  updateExpenseEntry,
} from '../../../utils/costProfilesStorage'
// Future REST replacement: import { apiRequest } from '../../../services/apiClient'

const DASHBOARD_LANGUAGE_KEY = 'hosonta_dashboard_language'

export const commonApi = {
  getLanguage: () => (localStorage.getItem(DASHBOARD_LANGUAGE_KEY) === 'bn' ? 'bn' : 'en'),
  saveLanguage: (language) => {
    const normalized = language === 'bn' ? 'bn' : 'en'
    localStorage.setItem(DASHBOARD_LANGUAGE_KEY, normalized)
    return normalized
  },
  getExpensesSnapshot: () => ({
    expenseProfiles: getExpenseProfiles(),
    expenseVendors: getExpenseVendors(),
    expenseLedger: getExpenseLedger(),
  }),
  addProfile: (payload) => addExpenseProfile(payload),
  deleteProfile: (profileId) => deleteExpenseProfile(profileId),
  addVendor: (payload) => addExpenseVendor(payload),
  addEntry: (payload) => addExpenseEntry(payload),
  updateEntry: (entryId, patch) => updateExpenseEntry(entryId, patch),
  deleteEntry: (entryId) => deleteExpenseEntry(entryId),
}
