import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    assetsInlineLimit: 0,
    // Phaser 3 is a large bundle by nature; we'll code-split in Task 11.
    chunkSizeWarningLimit: 2000,
  },
});
