import { lazy } from 'react'

const AdminStockManagement = lazy(
  () => import('../../pages/dashboard/admin/StockManagement'),
)

export default function StockRoute() {
  return <AdminStockManagement />
}
