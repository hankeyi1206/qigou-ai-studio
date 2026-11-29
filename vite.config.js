import { defineConfig } from 'vite';

export default defineConfig({
  root: 'www',
  base: './',
  server: { port: 5173, strictPort: true },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    sourcemap: false,
    target: 'es2022'
  }
});
