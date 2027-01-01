import { useEffect, useRef } from 'react'
import { BrowserRouter, useLocation } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { MotionConfig } from 'framer-motion'
import { Toaster } from 'react-hot-toast'
import ErrorBoundary from './components/common/ErrorBoundary'
import RouteProgress from './components/common/RouteProgress'
import ScrollToTop from './components/common/ScrollToTop'
import { logoutSuccess } from './features/auth/authSlice'
import AppRoutes from './routes/AppRoutes'
import { track } from './pixel'

function PixelPageView() {
  const location = useLocation()
  const trackedPath = useRef('')

  useEffect(() => {
    if (trackedPath.current === location.pathname) return
    trackedPath.current = location.pathname
    if (
      location.pathname === '/dashboard' ||
      location.pathname.startsWith('/dashboard/')
    ) {
      return
    }
    track('PageView')
  }, [location.pathname])

  return null
}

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
      <PixelPageView />
      <MotionConfig reducedMotion="user">
        <ScrollToTop />
        <RouteProgress />
        <ErrorBoundary>
          <AppRoutes />
        </ErrorBoundary>
      </MotionConfig>
      {/* One container for every page, dashboard included */}
      <Toaster
        position="top-center"
        toastOptions={{
          duration: 3500,
          style: {
            fontFamily: "'Noto Serif Bengali', 'Hind Siliguri', serif",
            background: '#0A0A0A',
            color: '#FAF7F0',
            border: '1px solid #FDB82E',
            boxShadow: '0 12px 30px rgba(10, 10, 10, 0.22)',
          },
        }}
      />
    </BrowserRouter>
  )
}

export default App
