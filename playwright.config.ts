import { defineConfig } from '@playwright/test';

/**
 * Tests in a real browser against the production build. Run `npx playwright install chromium` once, then `npm run test:e2e`.
 * CHROMIUM_PATH points to a browser that is already installed. E2E_BROWSER can be firefox or webkit, once installed the same way.
 */
const BROWSER = (process.env.E2E_BROWSER ?? 'chromium') as 'chromium' | 'firefox' | 'webkit';
/** Opens only the storage that these tests make for themselves. */
export const TEST_TOKEN = 'browser-tests-only-not-a-secret';
const PORT = Number(process.env.E2E_PORT ?? 3111);
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  expect: { timeout: 8000 },
  workers: 1,
  reporter: [['list']],
  use: {
    browserName: BROWSER,
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1440, height: 900 },
    timezoneId: 'Asia/Kolkata',
    locale: 'en-IN',
    actionTimeout: 8000,
    launchOptions: BROWSER !== 'chromium' ? {} : { executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-proxy-server', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] },
  },
  webServer: { command: `npm run build && npm run start -- -p ${PORT}`, port: PORT, reuseExistingServer: true, timeout: 240_000, env: { RIVERSIGHT_DATA_DIR: 'test-storage', RIVERSIGHT_TOKEN: TEST_TOKEN } },
});
