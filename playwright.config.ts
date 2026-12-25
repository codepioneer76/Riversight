import { defineConfig } from '@playwright/test';

/**
 * Tests in a real browser against the production build. Run `npx playwright install chromium` once, then `npm run test:e2e`.
 * CHROMIUM_PATH points to a browser that is already installed.
 */
const PORT = Number(process.env.E2E_PORT ?? 3111);
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  expect: { timeout: 8000 },
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1440, height: 900 },
    timezoneId: 'Asia/Kolkata',
    locale: 'en-IN',
    actionTimeout: 8000,
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-proxy-server', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] },
  },
  webServer: { command: `npm run build && npm run start -- -p ${PORT}`, port: PORT, reuseExistingServer: true, timeout: 240_000 },
});
