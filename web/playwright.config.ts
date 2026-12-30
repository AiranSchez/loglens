import { defineConfig } from '@playwright/test'
import { harnessURL, productURL, productPort, probePort } from './tests/urls'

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
    command: `npm run dev -- --port ${productPort}`,
    url: productURL,
    reuseExistingServer: false,
  } : [
    { command: `npm run preview -- --port ${productPort}`, url: productURL, reuseExistingServer: false },
    { command: `npm run preview -- --mode probe --port ${probePort}`, url: harnessURL, reuseExistingServer: false },
  ],
})
