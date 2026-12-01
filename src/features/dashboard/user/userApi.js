import {
  getAddresses,
  getAuthorApplications,
  getOrderIssues,
  saveAddresses,
  saveAuthorApplications,
  saveOrderIssue,
} from '../../../utils/userStorage'
import { getStoredMagazines, saveStoredMagazines } from '../../../utils/moderationStorage'
// Future REST replacement: import { apiRequest } from '../../../services/apiClient'

export const userApi = {
  getSnapshot: (userId) => ({
    addresses: userId ? getAddresses(userId) : [],
    orderIssues: userId ? getOrderIssues(userId) : {},
    myAuthorApplication: userId
      ? getAuthorApplications().find((app) => String(app.userId) === String(userId)) || null
      : null,
    myMagazines: userId
      ? getStoredMagazines().filter((mag) => String(mag.userId) === String(userId))
      : [],
  }),
  saveAddresses: (userId, addresses) => {
    saveAddresses(userId, addresses)
    return addresses
  },
  saveOrderIssue: (userId, orderId, issue) => saveOrderIssue(userId, orderId, issue),
  submitAuthorApplication: (userId, application) => {
    const others = getAuthorApplications().filter(
      (item) => String(item.userId) !== String(userId),
    )
    saveAuthorApplications([...others, application])
    return application
  },
  submitMagazine: (magazine) => {
    const existing = getStoredMagazines()
    saveStoredMagazines([magazine, ...existing])
    return magazine
  },
}
