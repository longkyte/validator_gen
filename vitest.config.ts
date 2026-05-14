import { defineConfig } from 'vitest/config';

export default defineConfig({
  oxc: false,
  esbuild: {
    tsconfigRaw: {
      compilerOptions: {
        jsx: 'react-jsx',
      },
    },
  },
  test: {
    environment: 'node',
    globals: true,
    include: ['packages/**/*.test.ts', 'services/**/*.test.ts', 'tests/api/**/*.test.ts', 'tests/components/**/*.test.tsx'],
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
