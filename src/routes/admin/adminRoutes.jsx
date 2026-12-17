import { lazy } from 'react'
import { Route, Navigate } from 'react-router-dom'
import ProtectedRoute from '../common/ProtectedRoute'

const UsersManagement = lazy(() => import('../../pages/dashboard/admin/UsersManagement'))
const EmployeeManagement = lazy(() => import('../../pages/dashboard/admin/EmployeeManagement'))
const ShopManagement = lazy(() => import('../../pages/dashboard/admin/ShopManagement'))
const PublishersManagement = lazy(() => import('../../pages/dashboard/admin/PublishersManagement'))
const AuthorManagement = lazy(() => import('../../pages/dashboard/admin/AuthorManagement'))
const TotalCost = lazy(() => import('../../pages/dashboard/admin/TotalCost'))
const MagazineManagement = lazy(() => import('../../pages/dashboard/admin/MagazineManagement'))
const Reports = lazy(() => import('../../pages/dashboard/admin/Reports'))
const Settings = lazy(() => import('../../pages/dashboard/admin/Settings'))
const BookPackagesManagement = lazy(
  () => import('../../pages/dashboard/admin/BookPackagesManagement'),
)
const BookPackageForm = lazy(
  () => import('../../pages/dashboard/admin/BookPackageForm'),
)
const CourierSettings = lazy(() => import('../../pages/dashboard/admin/CourierSettings'))
const EmailSettings = lazy(() => import('../../pages/dashboard/admin/EmailSettings'))
const ExpenseProfiles = lazy(() => import('../../pages/dashboard/common/ExpenseProfiles'))

export const adminRoutes = (
  <>
    <Route
      path="/dashboard/all-users"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <Navigate to="/dashboard/all-users/authors" replace />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/all-users/authors"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AuthorManagement />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/all-users/authors/:id"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AuthorManagement />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/all-users/users"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <UsersManagement scope="users" />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/all-users/users/:userName"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <UsersManagement scope="users" />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/all-users/shops"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <ShopManagement />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/all-users/shops/:shopName"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <ShopManagement />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/all-users/employees"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <EmployeeManagement />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/all-users/employees/:employeeName"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <EmployeeManagement />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/all-users/expense-profiles"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <ExpenseProfiles />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/all-users/expense-profiles/:profileSlug"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <ExpenseProfiles />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/all-users/roles"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <Navigate to="/dashboard/all-users/employees" replace />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/publishers"
      element={
        <ProtectedRoute allowedRoles={['admin', 'employee']}>
          <PublishersManagement />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/users"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <Navigate to="/dashboard/all-users" replace />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/author-payouts"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <Navigate to="/dashboard/authors?tab=payouts" replace />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/payouts"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <Navigate to="/dashboard/authors?tab=payouts" replace />
        </ProtectedRoute>
      }
    />
    {/* /dashboard/authors and /dashboard/author-applications live in moderatorRoutes (admin + moderator). */}
    <Route
      path="/dashboard/total-cost"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <TotalCost />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/costs"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <TotalCost />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/magazine"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <MagazineManagement />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/reports"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <Reports />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/courier-settings"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <CourierSettings />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/email-settings"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <EmailSettings />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/settings"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <Settings />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/book-packages/new"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <BookPackageForm />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/book-packages/:id/edit"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <BookPackageForm />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/book-packages"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <BookPackagesManagement />
        </ProtectedRoute>
      }
    />
  </>
)

export default adminRoutes
