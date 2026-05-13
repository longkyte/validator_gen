import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['packages/**/*.test.ts', 'services/**/*.test.ts', 'tests/api/**/*.test.ts'],
  },
  resolve: {
    alias: {
      '@': new URL('./src', import.meta.url).pathname,
      '@core': new URL('./packages/core/src', import.meta.url).pathname,
      '@db': new URL('./packages/db/src', import.meta.url).pathname,
      '@genlayer-adapter': new URL('./packages/genlayer-adapter/src', import.meta.url).pathname,
    },
  },
});
