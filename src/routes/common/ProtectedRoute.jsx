import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../features/auth/useAuth'

function ProtectedRoute({ allowedRoles = [], children }) {
  const { isAuthenticated, hasRole } = useAuth()
  const location = useLocation()

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  if (allowedRoles.length > 0 && !hasRole(...allowedRoles)) {
    return <Navigate to="/unauthorized" replace />
  }

  return children
}

export default ProtectedRoute
