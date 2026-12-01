import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  server: {
    // sends the app's /api requests to the real API started with npm run api
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Put the Supabase library in its own file so the main app file stays smaller
        manualChunks(id) {
          if (id.includes('/node_modules/@supabase/')) return 'supabase'
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/__tests__/setup.js'],
  },
})
