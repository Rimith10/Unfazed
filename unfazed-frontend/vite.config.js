import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': { target: 'http://localhost:5000' },
      '/socket.io': { target: 'http://localhost:5000', ws: true },
    },
  },
  plugins: [react(), tailwindcss()],
})
