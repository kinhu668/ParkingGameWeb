import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative base so the build works from a subpath (GitHub Pages: /ParkingGameWeb/).
  base: './',
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // The heavy geometry tests (opening cameras, one-sweep scans) take 2-8 s each on a busy machine; the default 5 s turns them red at random.
    testTimeout: 30_000,
  },
});
