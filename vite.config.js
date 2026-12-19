import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

const DEFAULT_API_ORIGIN = 'https://book-backend-dx0t.onrender.com/';

// The browser always calls the relative /api/v1 on localhost; this proxy sends
// those calls to the backend named in VITE_API_BASE_URL (or VITE_API_PROXY_TARGET).
function resolveProxyTarget(env) {
  const raw = env.VITE_API_PROXY_TARGET || env.VITE_API_BASE_URL || ''
  try {
    return new URL(raw).origin
  } catch {
    return DEFAULT_API_ORIGIN
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const target = resolveProxyTarget(env)
  const proxy = {
    '/api/v1': {
      target,
      changeOrigin: true,
      secure: target.startsWith('https://'),
    },
    // Live chat realtime (socket.io, with WebSocket upgrade).
    '/socket.io': {
      target,
      changeOrigin: true,
      ws: true,
      secure: target.startsWith('https://'),
    },
  }

  return {
    plugins: [react()],
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true,
      proxy,
    },
    preview: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true,
      proxy,
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) return 'react'
            if (id.includes('node_modules/react-router')) return 'router'
            if (id.includes('node_modules/recharts')) return 'recharts'
            if (id.includes('node_modules/framer-motion')) return 'motion'
          },
        },
      },
    },
  }
});
