import { fileURLToPath, URL } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  /*
   * Relative, because deployment is a person copying `dist/` onto a server over
   * FTP. An absolute base bakes in an assumption about which directory the files
   * will land in, and the failure — a white page with 404s in the console — only
   * shows up after the upload, on the live domain.
   */
  base: './',
  plugins: [vue(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    include: ['tests/unit/**/*.test.ts'],
  },
})
