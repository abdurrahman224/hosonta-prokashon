import { lazy } from 'react';
import { Navigate, Route } from 'react-router-dom';
import ProtectedRoute from '../common/ProtectedRoute';
import { FEATURES } from '../../config/features';

const MESSAGES_REDIRECT = FEATURES.messaging ? '/dashboard/live-chat' : '/dashboard/overview';

const BooksView = lazy(
  () => import('../../pages/dashboard/employee/BooksView'),
);
const Orders = lazy(() => import('../../pages/dashboard/employee/Orders'));
const CounterOrders = lazy(
  () => import('../../pages/dashboard/employee/counterOrders/CounterOrders'),
);
const CounterOrderEntry = lazy(
  () =>
    import('../../pages/dashboard/employee/counterOrders/CounterOrderEntry'),
);
const StockManagement = lazy(() => import('../common/StockRoute'));
const AddBook = lazy(
  () => import('../../pages/dashboard/employee/AddBook'),
);
const BookDetailsDashboard = lazy(
  () => import('../../pages/dashboard/employee/BookDetailsDashboard'),
);
const CategoryManagement = lazy(
  () => import('../../pages/dashboard/admin/CategoryManagement'),
);
const PublishersManagement = lazy(
  () => import('../../pages/dashboard/admin/PublishersManagement'),
);
const EmployeeProfile = lazy(
  () => import('../../pages/dashboard/employee/EmployeeProfile'),
);
const ExpenseProfiles = lazy(
  () => import('../../pages/dashboard/common/ExpenseProfiles'),
);

export const employeeRoutes = (
  <>
    <Route
      path="/dashboard/categories"
      element={
        <ProtectedRoute allowedRoles={['admin', 'employee']}>
          <CategoryManagement />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/books"
      element={
        <ProtectedRoute allowedRoles={['admin', 'employee']}>
          <BooksView />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/books/new"
      element={
        <ProtectedRoute allowedRoles={['admin', 'employee', 'author']}>
          <AddBook />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/books/edit/:id"
      element={
        <ProtectedRoute allowedRoles={['admin', 'employee', 'author']}>
          <AddBook />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/books/:id"
      element={
        <ProtectedRoute allowedRoles={['admin', 'employee', 'author']}>
          <BookDetailsDashboard />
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
      path="/dashboard/counter-orders"
      element={
        <ProtectedRoute allowedRoles={['admin', 'employee']}>
          <CounterOrders />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/counter-orders/new"
      element={
        <ProtectedRoute allowedRoles={['admin', 'employee']}>
          <CounterOrderEntry />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/counter-order-entry"
      element={
        <ProtectedRoute allowedRoles={['admin', 'employee']}>
          <CounterOrderEntry />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/counter-sales"
      element={
        <ProtectedRoute allowedRoles={['admin', 'employee']}>
          <CounterOrders />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/orders"
      element={
        <ProtectedRoute allowedRoles={['admin', 'employee']}>
          <Orders />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/stock"
      element={
        <ProtectedRoute allowedRoles={['admin', 'employee']}>
          <StockManagement />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/messages"
      element={
        <ProtectedRoute allowedRoles={['admin', 'employee']}>
          <Navigate to={MESSAGES_REDIRECT} replace />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/customer-messages"
      element={
        <ProtectedRoute allowedRoles={['admin', 'employee']}>
          <Navigate to={MESSAGES_REDIRECT} replace />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/employee-profile"
      element={
        <ProtectedRoute allowedRoles={['admin', 'employee']}>
          <EmployeeProfile />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/expense-profiles"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <ExpenseProfiles />
        </ProtectedRoute>
      }
    />
    <Route
      path="/dashboard/expense-profiles/:profileSlug"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <ExpenseProfiles />
        </ProtectedRoute>
      }
    />
  </>
);

export default employeeRoutes;
