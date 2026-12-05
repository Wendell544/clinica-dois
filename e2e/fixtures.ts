import { test as base, expect, type Page } from '@playwright/test'

/** Avisos do próprio navegador sem placa de vídeo (ambiente de teste) — não são erros do site */
const IGNORE = [/GPU stall/i, /KHR_parallel_shader_compile/i, /WebGL/i, /swiftshader/i]

type Fixtures = {
  /** pula a apresentação de abertura (padrão: sim — só os testes da abertura desligam) */
  skipIntro: boolean
  /** erros de console/página: o teste falha se aparecer algum */
  consoleErrors: string[]
}

export const test = base.extend<Fixtures>({
  skipIntro: [true, { option: true }],
  page: async ({ page, skipIntro }, provide) => {
    if (skipIntro) {
      await page.addInitScript(() => {
        try {
          sessionStorage.setItem('sorrir-com-intro-v1', '1')
        } catch {
          /* ignore */
        }
      })
    }
    // a impressão real abriria a janela do sistema: só registra que foi chamada
    await page.addInitScript(() => {
      const w = window as unknown as { printCalls: number; print: () => void }
      w.printCalls = 0
      w.print = () => {
        w.printCalls += 1
      }
    })
    await provide(page)
  },
  consoleErrors: [
    async ({ page }, provide) => {
      const errors: string[] = []
      page.on('console', (m) => {
        if (m.type() === 'error' && !IGNORE.some((r) => r.test(m.text()))) errors.push(m.text())
      })
      page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
      await provide(errors)
      expect(errors, 'erros no console').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

/** Entra no painel com o usuário de demonstração */
export async function loginDemo(page: Page) {
  await page.goto('admin/login')
  await page.getByLabel('E-mail').fill('equipe@sorrir.demo')
  await page.getByLabel('Senha', { exact: true }).fill('demo1234')
  await page.getByRole('button', { name: 'Entrar no painel' }).click()
  await expect(page.getByRole('heading', { name: 'Agenda', level: 1 })).toBeVisible()
}

/** Agendamento pelo site, do serviço à revisão (sem confirmar). Devolve data e horário escolhidos. */
export async function fillBooking(page: Page, opts: { name: string; phone: string; service?: RegExp }) {
  await page.goto('agendar')
  await page
    .getByRole('radiogroup', { name: 'Serviços' })
    .getByRole('radio', { name: opts.service ?? /Avaliação/ })
    .click()
  const grid = page.getByRole('grid', { name: 'Escolha a data' })
  await expect(grid).toBeVisible()
  await expect(grid).not.toHaveClass(/opacity-60/) // terminou de marcar os dias sem vaga
  const day = grid.locator('button:not([disabled])').first()
  const dateLabel = (await day.getAttribute('aria-label')) ?? ''
  await day.click()
  const slot = page.getByRole('radiogroup', { name: /^Horários/ }).first().getByRole('radio').first()
  await expect(slot).toBeVisible()
  const timeLabel = ((await slot.textContent()) ?? '').trim()
  await slot.click()
  await page.getByLabel('Nome completo').fill(opts.name)
  await page.getByLabel('WhatsApp (com DDD)').fill(opts.phone)
  await page.getByLabel(/Concordo com o uso/).check()
  await page.getByRole('button', { name: 'Revisar agendamento' }).filter({ visible: true }).click()
  await expect(page.getByRole('heading', { name: 'Confira e confirme' })).toBeVisible()
  return { dateLabel, timeLabel }
}

export const confirmButton = (page: Page) => page.getByRole('button', { name: 'Confirmar agendamento' }).filter({ visible: true }).first()
