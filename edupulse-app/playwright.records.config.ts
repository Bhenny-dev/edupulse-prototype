import { defineConfig } from '@playwright/test'
import browser from './playwright.config'
export default defineConfig({ ...browser, testMatch: 'automatic-records.spec.ts', outputDir: '.data/records-browser-results' })
