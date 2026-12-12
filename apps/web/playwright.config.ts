import { defineConfig, devices } from '@playwright/test'

// As datas calculadas nos testes usam o mesmo fuso do navegador dos testes.
process.env.TZ = 'America/Sao_Paulo'

/**
 * Testes de ponta a ponta no app publicado de verdade (`vite build` + `vite preview`),
 * no modo deste aparelho (sem variáveis do Supabase). Rodar: `npm run e2e`.
 * Banco e regras de segurança têm testes próprios (`npm run test:db`).
 */
const PORT = 4174
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    trace: 'off',
  },
  projects: [
    { name: 'celular', use: { ...devices['Pixel 7'] } },
    { name: 'computador', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 860 } } },
  ],
  webServer: {
    command: `npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
})
