import { defineConfig } from 'vitest/config'

export default defineConfig({ test: { include: ['src/**/*.test.ts', 'design-system/**/*.test.ts'], css: { include: [/tokens\.css/] } } })
