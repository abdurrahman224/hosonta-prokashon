import { useCallback, useMemo } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import {
  authorCommissionAdded,
  authorCommissionDeleted,
  bookCostAdded,
  bookCostDeleted,
  clearSelectedAuthor,
  clearSelectedUser,
  createAdminUser,
  directPayoutCreated,
  duePaymentRecorded,
  employeeExpenseAdded,
  employeeExpenseDeleted,
  fetchAdminAuthorById,
  fetchAdminAuthors,
  fetchAdminAuthorsSummary,
  fetchAdminDashboardData,
  fetchAdminOverview,
  fetchAdminUserById,
  fetchAdminUsers,
  fetchAdminUsersSummary,
  marketingCostAdded,
  marketingCostDeleted,
  payoutStatusUpdated,
  selectAdminDashboard,
  shopAdded,
  shopUpdated,
  updateAdminAuthorStatus,
  updateAdminUserRole,
  updateAdminUserStatus,
} from './adminSlice'

export function useAdmin() {
  const dispatch = useDispatch()
  const adminState = useSelector(selectAdminDashboard)

  const loadOverview = useCallback(
    (year) => dispatch(fetchAdminOverview(year)).unwrap(),
    [dispatch],
  )

  const loadAuthors = useCallback(
    (params) => dispatch(fetchAdminAuthors(params)).unwrap(),
    [dispatch],
  )
  const loadAuthorsSummary = useCallback(
    () => dispatch(fetchAdminAuthorsSummary()).unwrap(),
    [dispatch],
  )
  const loadAuthorById = useCallback(
    (id) => dispatch(fetchAdminAuthorById(id)).unwrap(),
    [dispatch],
  )
  const changeAuthorStatus = useCallback(
    (id, status) => dispatch(updateAdminAuthorStatus({ id, status })).unwrap(),
    [dispatch],
  )
  const resetSelectedAuthor = useCallback(() => dispatch(clearSelectedAuthor()), [dispatch])

  const loadUsers = useCallback(
    (params) => dispatch(fetchAdminUsers(params)).unwrap(),
    [dispatch],
  )
  const loadUsersSummary = useCallback(
    () => dispatch(fetchAdminUsersSummary()).unwrap(),
    [dispatch],
  )
  const loadUserById = useCallback(
    (id) => dispatch(fetchAdminUserById(id)).unwrap(),
    [dispatch],
  )
  const addUser = useCallback(
    (payload) => dispatch(createAdminUser(payload)).unwrap(),
    [dispatch],
  )
  const changeUserStatus = useCallback(
    (id, status) => dispatch(updateAdminUserStatus({ id, status })).unwrap(),
    [dispatch],
  )
  const changeUserRole = useCallback(
    (id, role) => dispatch(updateAdminUserRole({ id, role })).unwrap(),
    [dispatch],
  )
  const resetSelectedUser = useCallback(() => dispatch(clearSelectedUser()), [dispatch])

  const refreshAdminData = useCallback(() => dispatch(fetchAdminDashboardData()), [dispatch])
  const createShop = useCallback((shopInput) => dispatch(shopAdded(shopInput)), [dispatch])
  const editShop = useCallback((id, updates) => dispatch(shopUpdated({ id, updates })), [dispatch])
  const recordShopDue = useCallback((receipt) => dispatch(duePaymentRecorded(receipt)), [dispatch])

  const createBookCost = useCallback((payload) => dispatch(bookCostAdded(payload)), [dispatch])
  const removeBookCost = useCallback((id) => dispatch(bookCostDeleted(id)), [dispatch])
  const createAuthorCommission = useCallback(
    (payload) => dispatch(authorCommissionAdded(payload)),
    [dispatch],
  )
  const removeAuthorCommission = useCallback(
    (id) => dispatch(authorCommissionDeleted(id)),
    [dispatch],
  )
  const createEmployeeExpense = useCallback(
    (payload) => dispatch(employeeExpenseAdded(payload)),
    [dispatch],
  )
  const removeEmployeeExpense = useCallback(
    (id) => dispatch(employeeExpenseDeleted(id)),
    [dispatch],
  )
  const createMarketingCost = useCallback(
    (payload) => dispatch(marketingCostAdded(payload)),
    [dispatch],
  )
  const removeMarketingCost = useCallback(
    (id) => dispatch(marketingCostDeleted(id)),
    [dispatch],
  )

  const reviewPayout = useCallback(
    (id, status, adminNote = '') => dispatch(payoutStatusUpdated({ id, status, adminNote })),
    [dispatch],
  )
  const addDirectPayout = useCallback((payload) => dispatch(directPayoutCreated(payload)), [dispatch])

  return useMemo(
    () => ({
      ...adminState,
      loadOverview,
      loadAuthors,
      loadAuthorsSummary,
      loadAuthorById,
      changeAuthorStatus,
      resetSelectedAuthor,
      loadUsers,
      loadUsersSummary,
      loadUserById,
      addUser,
      changeUserStatus,
      changeUserRole,
      resetSelectedUser,
      refreshAdminData,
      createShop,
      editShop,
      recordShopDue,
      createBookCost,
      removeBookCost,
      createAuthorCommission,
      removeAuthorCommission,
      createEmployeeExpense,
      removeEmployeeExpense,
      createMarketingCost,
      removeMarketingCost,
      reviewPayout,
      addDirectPayout,
    }),
    [
      addDirectPayout,
      addUser,
      adminState,
      changeAuthorStatus,
      changeUserRole,
      changeUserStatus,
      createAuthorCommission,
      createBookCost,
      createEmployeeExpense,
      createMarketingCost,
      createShop,
      editShop,
      loadAuthorById,
      loadAuthors,
      loadAuthorsSummary,
      loadOverview,
      loadUserById,
      loadUsers,
      loadUsersSummary,
      recordShopDue,
      refreshAdminData,
      removeAuthorCommission,
      removeBookCost,
      removeEmployeeExpense,
      removeMarketingCost,
      resetSelectedAuthor,
      resetSelectedUser,
      reviewPayout,
    ],
  )
}

export default useAdmin
