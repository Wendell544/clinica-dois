import { defineConfig } from '@playwright/test'

/**
 * Testes de ponta a ponta (npm run test:e2e).
 * Rodam contra o site GERADO (vite build + preview) em modo demonstração, dentro de
 * /clinica-dois/ — igual ao GitHub Pages. Cada teste começa com o navegador limpo.
 */
const PORT = 4173
const BASE = '/clinica-dois/'

export default defineConfig({
  testDir: './e2e',
  outputDir: './test-results',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}${BASE}`,
    locale: 'pt-BR',
    timezoneId: 'America/Fortaleza',
    trace: 'off',
  },
  projects: [
    {
      name: 'celular',
      use: { browserName: 'chromium', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
    },
    {
      name: 'computador',
      use: { browserName: 'chromium', viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: {
    command: `npx vite build --outDir dist-e2e --emptyOutDir && npx vite preview --outDir dist-e2e --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}${BASE}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    // sem chaves do Supabase = versão de demonstração (dados só no navegador)
    env: { VITE_BASE_PATH: BASE, VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '', VITE_SITE_URL: '' },
  },
})
