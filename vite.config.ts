import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative base so the build works from a subpath (GitHub Pages: /ParkingGameWeb/).
  base: './',
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Tests that build whole scenes in every quality take 10 s or more, and over 30 s while the machine is also drawing; a shorter limit turns them red at random.
    testTimeout: 60_000,
  },
});
