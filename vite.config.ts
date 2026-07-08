import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    target: 'es2020',
    sourcemap: false,
    // three.js + Tone.js are inherently large; this is a single-page film, so a
    // single bundle is fine. Raise the warning ceiling rather than code-split.
    chunkSizeWarningLimit: 1500,
  },
});
