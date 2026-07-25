import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    // Points every suite at its own throwaway database before any module loads.
    setupFiles: ['./tests/setup.js'],
    restoreMocks: true,
  },
});
