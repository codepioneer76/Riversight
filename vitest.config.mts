import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Calculations, data rules and stores. The interface itself is covered by the browser tests in e2e/.
    coverage: { provider: 'v8', include: ['src/lib/**/*.ts', 'src/data/**/*.ts', 'src/hooks/**/*.ts', 'src/app/api/**/*.ts'], exclude: ['**/*.test.ts'], reporter: ['text-summary', 'html'] },
  },
});
