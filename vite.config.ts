import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: './', build: { outDir: 'dist/app' },
  test: { include: ['src/**/*.test.ts', 'design-system/**/*.test.ts', 'telas/**/*.test.ts'], css: { include: [/tokens\.css/] } },
})
