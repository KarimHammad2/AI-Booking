import { existsSync } from 'node:fs'
import { defineConfig } from 'vitest/config'
import path from 'node:path'

if (existsSync('.env.supabase-local')) process.loadEnvFile('.env.supabase-local')
else if (existsSync('.env.local')) process.loadEnvFile('.env.local')

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    fileParallelism: false,
    maxWorkers: 1,
    env: {
      DAYMARK_TEST_NOW: process.env.DAYMARK_TEST_NOW ?? '',
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
})
