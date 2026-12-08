import { defineConfig, devices } from '@playwright/test'
import dotenv from 'dotenv'

// โหลด Supabase keys ของแอป และบัญชีทดสอบ (ดู .env.e2e.example)
dotenv.config({ path: '.env.local' })
dotenv.config({ path: '.env.e2e' })

const PORT = Number(process.env.E2E_PORT || 3000)

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1, // ใช้ Supabase จริงร่วมกัน รันทีละเทสเพื่อไม่ให้ข้อมูลชนกัน
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    viewport: { width: 1440, height: 900 },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } }],
  webServer: {
    command: `npm run dev -- -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
})
