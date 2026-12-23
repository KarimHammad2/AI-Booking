import { existsSync } from 'node:fs'
import { defineConfig } from '@playwright/test'

if (existsSync('.env.supabase-local')) process.loadEnvFile('.env.supabase-local')
else if (existsSync('.env.local')) process.loadEnvFile('.env.local')

export default defineConfig({
  testDir: 'tests/e2e',
  use: { baseURL: 'http://localhost:3000' },
  webServer: {
    command: 'corepack pnpm dev',
    url: 'http://localhost:3000',
    reuseExistingServer: true,
  },
})
