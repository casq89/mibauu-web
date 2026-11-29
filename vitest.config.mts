import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('.', import.meta.url)) },
  },
  test: {
    include: ['tests/api/**/*.test.ts'],
    globalSetup: ['tests/api/global-setup.ts'],
    // All files share one database and one server: run them one at a time.
    fileParallelism: false,
    // `next dev` compiles each route on its first request.
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
