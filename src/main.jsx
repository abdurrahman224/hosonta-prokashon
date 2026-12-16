import { StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import './index.css'
import App from './App.jsx'
import store from './store/store.js'
import { applyThemeCssVariables } from './theme/theme.js'
import ErrorBoundary from './components/common/ErrorBoundary'
import { HelmetProvider } from 'react-helmet-async'
import { RoutePageSkeleton } from './components/common/Skeleton'

applyThemeCssVariables()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Provider store={store}>
      <HelmetProvider>
        <Suspense fallback={<RoutePageSkeleton />}>
          <ErrorBoundary>
            <App />
          </ErrorBoundary>
        </Suspense>
      </HelmetProvider>
    </Provider>
  </StrictMode>,
)
