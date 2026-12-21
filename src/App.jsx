import { useEffect } from 'react'
import { BrowserRouter } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { MotionConfig } from 'framer-motion'
import ErrorBoundary from './components/common/ErrorBoundary'
import RouteProgress from './components/common/RouteProgress'
import ScrollToTop from './components/common/ScrollToTop'
import { logoutSuccess } from './features/auth/authSlice'
import AppRoutes from './routes/AppRoutes'

function App() {
  const dispatch = useDispatch()

  useEffect(() => {
    const handleUnauthorized = () => dispatch(logoutSuccess())
    window.addEventListener('auth:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized)
  }, [dispatch])

  return (
    <BrowserRouter
      future={{
        v7_startTransition: true,
        v7_relativeSplatPath: true,
      }}
    >
      <MotionConfig reducedMotion="user">
        <ScrollToTop />
        <RouteProgress />
        <ErrorBoundary>
          <AppRoutes />
        </ErrorBoundary>
      </MotionConfig>
    </BrowserRouter>
  )
}

export default App
