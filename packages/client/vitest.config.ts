import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const __dirname = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./setup-tests.ts'],
    include: ['src/**/__tests__/**/*.test.tsx', 'src/**/__tests__/**/*.test.ts'],
    coverage: { provider: 'v8', reporter: ['text', 'json', 'html'], reportsDirectory: '../../coverage/client' },
  },
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
})
