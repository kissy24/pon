import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:44173'
const env = { PORT: '44000', ALLOWED_ORIGINS: baseURL }

export default defineConfig({
  testDir: './e2e',
  workers: 1, // All clients share the same table.
  forbidOnly: Boolean(process.env.CI),
  use: {
    baseURL,
    browserName: 'chromium',
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH },
  },
  webServer: [
    { command: 'bun server.ts', port: Number(env.PORT), env },
    { command: 'bun run preview --host 127.0.0.1 --port 44173', url: baseURL, env },
  ],
})
