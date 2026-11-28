/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    // `npm run cf:dev` serves the API (Pages Functions + local D1) on 8788
    proxy: { '/api': { target: 'http://localhost:8788', changeOrigin: true } },
  },
  test: { include: ['tests/**/*.test.ts'] },
});
