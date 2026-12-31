/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Os testes de tela (Playwright) ficam em e2e/ e rodam com `npm run e2e`, não no Vitest.
  test: { include: ['src/**/*.test.ts'], exclude: ['e2e/**', 'node_modules/**'] },
})
