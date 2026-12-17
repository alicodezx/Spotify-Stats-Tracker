import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

const require = createRequire(import.meta.url)

// libarchive.js's worker loads libarchive.wasm from its own folder (/assets). Vite doesn't
// copy it, so production imports failed with a 404. Emit it next to the worker bundle.
function libarchiveWasm(): Plugin {
  return {
    name: 'libarchive-wasm',
    apply: 'build',
    generateBundle() {
      const wasmPath = require.resolve('libarchive.js/dist/libarchive.wasm')
      this.emitFile({ type: 'asset', fileName: 'assets/libarchive.wasm', source: readFileSync(wasmPath) })
    },
  }
}

export default defineConfig({
  plugins: [react(), libarchiveWasm()],
  server: {
    port: 5173,
    host: '127.0.0.1',
  },
  preview: {
    port: 4173,
    host: '127.0.0.1',
  },
  build: {
    sourcemap: false,
    target: 'es2022',
    chunkSizeWarningLimit: 900,
  },
})
