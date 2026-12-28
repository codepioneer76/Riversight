import { defineConfig } from '@playwright/test';
import base from './playwright.config';

/** Speed checks, apart from the other tests because they take a quiet computer. Run `npm run test:performance`. Chromium only. */
export default defineConfig({ ...base, testDir: 'perf', timeout: 180_000 });
