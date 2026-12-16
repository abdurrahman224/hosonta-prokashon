import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { RoutePageSkeleton } from '../components/common/Skeleton'
import { FEATURES } from '../config/features'
import ProtectedRoute from './common/ProtectedRoute'
import { publicRoutes, commonDashboardRoutes, notFoundRoute } from './common/commonRoutes'
import adminRoutes from './admin/adminRoutes'
import moderatorRoutes from './moderator/moderatorRoutes'
import employeeRoutes from './employee/employeeRoutes'
import authorRoutes from './author/authorRoutes'
import userRoutes from './user/userRoutes'

const DashboardLayout = lazy(() => import('../components/dashboard/DashboardLayout'))
const PublicLiveChatPage = lazy(() => import('../pages/public/PublicLiveChatPage'))

function RouteFallback() {
  return <RoutePageSkeleton />
}

function AppRoutes() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        {publicRoutes}
        <Route
          path="/live-chat"
          element={
            FEATURES.messaging ? <PublicLiveChatPage /> : <Navigate to="/contact" replace />
          }
        />
        <Route
          element={
            <ProtectedRoute
              allowedRoles={['admin', 'moderator', 'author', 'employee', 'user']}
            >
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          {commonDashboardRoutes}
          {adminRoutes}
          {moderatorRoutes}
          {employeeRoutes}
          {authorRoutes}
          {userRoutes}
        </Route>
        {notFoundRoute}
      </Routes>
    </Suspense>
  )
}

export default AppRoutes
