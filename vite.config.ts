import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Preserve the browser Origin. The Bun server checks it on every upgrade.
const port = process.env.PORT ?? '4000'
if (!/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535) {
  throw new Error('PORT must be the local WebSocket port (1–65535)')
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: { assetsInlineLimit: 0 },
  server: {
    strictPort: true,
    proxy: { '^/ws$': { target: `ws://127.0.0.1:${port}`, ws: true } },
  },
  preview: {
    strictPort: true,
    headers: {
      'Content-Security-Policy':
        "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    },
  },
})
