import { lazy } from 'react'

const AdminLiveChat = lazy(() => import('../../pages/dashboard/admin/LiveChat'))

export default function LiveChatRoute() {
  return <AdminLiveChat />
}
