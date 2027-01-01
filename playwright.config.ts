import { defineConfig, devices } from '@playwright/test';

// Tests the production build. Playwright's WebKit is close to Safari, but not the same.
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  // More browsers than this slow each other down until tests time out.
  workers: 4,
  forbidOnly: !!process.env.CI,
  use: { baseURL: 'http://localhost:4173' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'iphone', use: { ...devices['iPhone 15'] } },
  ],
  webServer: {
    command:
      'npm run build && npm run build:extension && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
  },
});
