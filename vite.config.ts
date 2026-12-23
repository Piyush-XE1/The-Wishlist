import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

export default defineConfig({
  // Relative asset paths work in the Android app, on GitHub Pages (/The-Wishlist/) and at a domain root.
  base: './',
  plugins: [react()],
  define: { __APP_VERSION__: JSON.stringify(process.env.WISHLIST_VERSION ?? pkg.version) },
  server: { host: '0.0.0.0', allowedHosts: true },
  test: { include: ['src/**/*.test.ts'] },
})
