import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60000,
  workers: 2,
  use: { baseURL: 'http://localhost:4173/', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
  webServer: { command: 'npx http-server -p 4173 -c-1 -s .', url: 'http://localhost:4173/index.html', reuseExistingServer: true },
});
