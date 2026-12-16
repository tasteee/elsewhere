import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'

const isServe = process.env.npm_lifecycle_event === 'serve'

export default defineConfig({
  base: './',
  plugins: [svelte()],
  server: isServe
    ? {
        hmr: false,
        strictPort: false
      }
    : undefined,
  worker: {
    format: 'es'
  },
  optimizeDeps: {
    exclude: ['@tasteee/zest']
  },
  build: {
    target: 'esnext',
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        lookTest: resolve(import.meta.dirname, 'look-test.html'),
        deviceProbe: resolve(import.meta.dirname, 'device-probe.html'),
        privacy: resolve(import.meta.dirname, 'privacy.html')
      }
    }
  }
})
