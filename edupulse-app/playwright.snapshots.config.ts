import { defineConfig, devices } from '@playwright/test'

// Documentation snapshots: the production build with synthetic provider transports,
// deterministic PostgreSQL retrieval, and readable fixture documents. No local models run.
// Run with `npm run snapshots` (builds dist-capture first).
const web = process.env.SNAPSHOT_WEB_PORT || '5186', api = process.env.SNAPSHOT_API_PORT || '3016'
export default defineConfig({
  testDir: './tests/snapshots', timeout: 600_000, retries: 0, workers: 1, reporter: [['list'], ['./tests/snapshots/reporter.ts']], outputDir: '.data/snapshot-results',
  use: { baseURL: `http://127.0.0.1:${web}`, viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: 'light', locale: 'en-US', timezoneId: 'Asia/Manila', trace: 'off' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }, testIgnore: /mobile|authenticated/ },
    { name: 'mobile', use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium' }, testMatch: /mobile/ },
  ],
  webServer: {
    command: 'node scripts/serve-preview.mjs', url: `http://127.0.0.1:${web}/api/ai?action=health`, reuseExistingServer: !process.env.CI, timeout: 120_000,
    env: { AI_PROVIDER: 'retrieval', AI_DATA_DIR: process.env.SNAPSHOT_DATA_DIR || '.data/snapshots-db', AI_PORT: api, VITE_PORT: web },
  },
})
