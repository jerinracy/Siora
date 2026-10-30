/* global process */
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // `""` loads every variable, not just the `VITE_`-prefixed ones.
  const env = loadEnv(mode, process.cwd(), '')

  const allowedHosts = (env.VITE_ALLOWED_HOSTS || '')
    .split(',')
    .map((host) => host.trim())
    .filter(Boolean)

  return {
    plugins: [react()],
    server: {
      allowedHosts,
    },
    build: {
      target: 'es2020',
      cssCodeSplit: true,
      chunkSizeWarningLimit: 700,
      rollupOptions: {
        output: {
          /**
           * Keep the heavyweight, rarely-changing libraries in their own
           * long-lived chunks so a storefront-only visit never downloads the
           * charting or editor code.
           */
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined

            // Check these before the generic React rule: paths such as
            // `@tiptap/react` and `swiper/react` also contain `/react/`.
            if (id.includes('react-router')) return 'react-router'
            if (id.includes('@tanstack/react-query')) return 'react-query'
            if (id.includes('swiper')) return 'swiper'
            if (id.includes('recharts') || id.includes('/d3-')) return 'charts'
            if (id.includes('@tiptap') || id.includes('prosemirror')) return 'editor'
            if (
              id.includes('/react-dom/') ||
              id.includes('/react/') ||
              id.includes('/scheduler/')
            ) {
              return 'react-vendor'
            }

            return undefined
          },
        },
      },
    },
  }
})