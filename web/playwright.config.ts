import { defineConfig } from '@playwright/test'
import { harnessURL, productURL } from './tests/urls'

const dev = process.env.LOGLENS_TEST_DEV === '1'

export default defineConfig({
  testDir: './tests',
  use: { baseURL: productURL, serviceWorkers: 'block' },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'firefox', use: { browserName: 'firefox' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
  webServer: dev ? {
    command: 'npm run dev -- --port 5173',
    url: productURL,
    reuseExistingServer: false,
  } : [
    { command: 'npm run preview -- --port 4173', url: productURL, reuseExistingServer: false },
    { command: 'npm run preview -- --mode probe --port 4273', url: harnessURL, reuseExistingServer: false },
  ],
})
