import { defineConfig, devices } from '@playwright/test'

// Roda no Microsoft Edge instalado, sem baixar navegador. O servidor de desenvolvimento é reaproveitado se já estiver ligado.
export default defineConfig({
  testDir: 'e2e',
  testIgnore: '**/_*', // roteiros locais de captura de tela, sem verificação
  timeout: 45_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  workers: 2,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: 'http://127.0.0.1:5173', channel: 'msedge', trace: 'retain-on-failure' },
  projects: [{ name: 'Edge', use: { ...devices['Desktop Edge'], channel: 'msedge', viewport: { width: 1440, height: 900 } } }],
  webServer: { command: 'npm run dev -- --port 5173 --host 127.0.0.1', url: 'http://127.0.0.1:5173', reuseExistingServer: true, stdout: 'ignore', stderr: 'pipe', timeout: 60_000 },
})
