import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

const resolve = { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } };

export default defineConfig({
  resolve,
  // The JSX setting that Next.js uses, so that components need no React import.
  oxc: { jsx: { runtime: 'automatic' } },
  test: {
    projects: [
      { extends: true, test: { name: 'logic', environment: 'node', include: ['src/**/*.test.ts'] } },
      { extends: true, test: { name: 'components', environment: 'jsdom', include: ['src/**/*.test.tsx'], setupFiles: ['./src/test/setup.ts'] } },
    ],
    // Calculations, data rules, stores and the server. Whole workspaces are covered by the browser tests in e2e/, which this does not count.
    coverage: { provider: 'v8', include: ['src/lib/**/*.ts', 'src/data/**/*.ts', 'src/hooks/**/*.ts', 'src/server/**/*.ts', 'src/app/api/**/*.ts', 'src/components/ui/**/*.tsx'], exclude: ['**/*.test.ts', '**/*.test.tsx'], reporter: ['text-summary', 'html'],
      // A little below what was reached on 27 December 2026, so that a loss is noticed.
      thresholds: { lines: 93, branches: 82, functions: 90 } },
  },
});
