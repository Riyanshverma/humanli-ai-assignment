import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    // Fallback for local development when VITE_API_URL is blank.
    proxy: {
      '/api/v1': 'http://127.0.0.1:3000',
    },
  },
})
