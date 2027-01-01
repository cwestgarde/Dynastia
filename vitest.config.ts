import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Some tests draw dozens of full-size posters, which is slow on shared CI machines.
    testTimeout: 30_000,
  },
})
