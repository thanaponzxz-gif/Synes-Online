import { defineConfig } from 'vitest/config';
export default defineConfig({
  cacheDir: 'spike/reborn-s01/.cache/vite',
  test: { include: ['tests/rebornS01*.test.ts'], maxWorkers: 1, fileParallelism: false, cache: false },
});
