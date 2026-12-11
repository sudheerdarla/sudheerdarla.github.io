import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Built into ../canvas00 so GitHub Pages serves it at /bl/canvas00/.
// Relative base keeps the build working from any path.
export default defineConfig({
  plugins: [react()],
  base: './',
  build: { outDir: '../canvas00', emptyOutDir: true },
  test: { include: ['src/**/*.test.ts'] },
});
