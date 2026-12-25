import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  reporter: 'list',

  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
  },

  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        channel: process.env.CI ? undefined : 'chrome',
      },
    },
  ],

  webServer: {
    command:
'npm run dev -- --host 127.0.0.1 --port 4173 --strictPort --bypass-lock',    
url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
    timeout: 60000,

    env: {
      VITE_FIREBASE_API_KEY: 'demo123',
      VITE_FIREBASE_AUTH_DOMAIN: 'demo-lab6.firebaseapp.com',
      VITE_FIREBASE_PROJECT_ID: 'demo-lab6',
      VITE_FIREBASE_STORAGE_BUCKET: 'demo-lab6.appspot.com',
      VITE_FIREBASE_MESSAGING_SENDER_ID: '123456789',
      VITE_FIREBASE_APP_ID: 'demo-app',
      VITE_PUSHER_KEY: '',
      VITE_SENTRY_DSN: '',
      VITE_API_URL: 'http://localhost:3001',
    },
  },
})