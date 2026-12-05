import { defineConfig } from '@playwright/test'

const root = 'http://127.0.0.1:4173'
const baseURL = root + (process.env.DATAKIT_BASE || '/')

export default defineConfig({
  testDir: './e2e',
  use: { baseURL },
  webServer: {
    command: './node_modules/.bin/vite preview --host 127.0.0.1 --port 4173 --strictPort',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
  },
})
