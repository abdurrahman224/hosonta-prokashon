import { useCallback, useMemo } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import {
  authorCommissionAdded,
  authorCommissionDeleted,
  bookCostAdded,
  bookCostDeleted,
  directPayoutCreated,
  duePaymentRecorded,
  employeeExpenseAdded,
  employeeExpenseDeleted,
  fetchAdminDashboardData,
  marketingCostAdded,
  marketingCostDeleted,
  payoutStatusUpdated,
  selectAdminDashboard,
  shopAdded,
  shopUpdated,
} from './adminSlice'

export function useAdmin() {
  const dispatch = useDispatch()
  const adminState = useSelector(selectAdminDashboard)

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
      adminState,
      createAuthorCommission,
      createBookCost,
      createEmployeeExpense,
      createMarketingCost,
      createShop,
      editShop,
      recordShopDue,
      refreshAdminData,
      removeAuthorCommission,
      removeBookCost,
      removeEmployeeExpense,
      removeMarketingCost,
      reviewPayout,
    ],
  )
}

export default useAdmin
