import { readFileSync } from 'node:fs'
import { expect, loginDemo, test } from './fixtures'

/** Data (AAAA-MM-DD) do primeiro dia de semana (seg–sex) a pelo menos `min` dias de hoje, no fuso da clínica */
function nextWeekday(min: number) {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza' }).format(new Date())
  const d = new Date(`${today}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + min)
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

/** "Segunda-feira, 7 de dezembro de 2026" — igual ao site */
function longDate(iso: string) {
  const text = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(
    new Date(`${iso}T12:00:00Z`),
  )
  return text.charAt(0).toUpperCase() + text.slice(1)
}

test.describe('Painel (computador)', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'computador', 'fluxos completos do painel no computador; o celular tem o teste de navegação')
    await loginDemo(page)
  })

  test('entra com o usuário de demonstração e mostra o aviso', async ({ page }) => {
    await expect(page.getByText('Versão de demonstração').first()).toBeVisible()
    await expect(page).toHaveTitle(/Painel \| Sorrir\.com/)
  })

  test('novo agendamento pela agenda entra na ficha do paciente', async ({ page }) => {
    const date = nextWeekday(2)
    await page.getByRole('button', { name: 'Novo agendamento' }).first().click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Paciente').fill('Joana Painel Teste')
    await dialog.getByLabel('WhatsApp').fill('83988887777')
    await dialog.locator('#ap-procedure').click()
    await page.getByRole('option', { name: /Avaliação/ }).click()
    await dialog.locator('#ap-date').fill(date)
    await dialog.locator('#ap-time').click()
    await page.getByRole('option').first().click()
    await dialog.getByRole('button', { name: 'Criar agendamento' }).click()
    await expect(page.getByText('Agendamento criado.')).toBeVisible()

    await page.goto('admin/pacientes')
    await page.getByLabel('Buscar paciente').fill('Joana Painel')
    await page.getByRole('link', { name: 'Joana Painel Teste', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Joana Painel Teste', level: 1 })).toBeVisible()
    await expect(page.getByRole('tab', { name: /Agendamentos \(1\)/ })).toBeVisible()
    await expect(page.getByText('Avaliação').first()).toBeVisible()
  })

  test('bloquear um dia tira a data do agendamento online', async ({ page }) => {
    const date = nextWeekday(3)
    await page.goto('admin/bloqueios')
    await page.locator('#block-date').fill(date)
    await page.getByLabel('Motivo (opcional)').fill('Congresso (teste)')
    await page.getByRole('button', { name: 'Bloquear dia inteiro' }).click()
    await expect(page.getByText('Dia bloqueado.')).toBeVisible()
    await expect(page.getByRole('listitem').filter({ hasText: longDate(date) }).filter({ hasText: 'Congresso (teste)' }).first()).toBeVisible()

    // no site, o dia aparece indisponível
    await page.goto('agendar')
    await page.getByRole('radiogroup', { name: 'Serviços' }).getByRole('radio', { name: /Avaliação/ }).click()
    const grid = page.getByRole('grid', { name: 'Escolha a data' })
    await expect(grid).not.toHaveClass(/opacity-60/)
    const day = grid.getByRole('button', { name: new RegExp(`^${longDate(date)}`) })
    if ((await day.count()) === 0) {
      await page.getByRole('button', { name: 'Próximo mês' }).click()
      await expect(grid).not.toHaveClass(/opacity-60/)
    }
    await expect(day).toBeDisabled()

    // e volta a ficar livre ao remover o bloqueio
    await page.goto('admin/bloqueios')
    await page.getByRole('button', { name: 'Remover bloqueio' }).first().click()
    await page.getByRole('button', { name: 'Remover', exact: true }).click()
    await expect(page.getByText('Bloqueio removido.')).toBeVisible()
  })

  test('novo serviço aparece no agendamento online', async ({ page }) => {
    await page.goto('admin/servicos')
    await page.getByRole('button', { name: 'Novo serviço' }).click()
    await page.locator('#proc-name').fill('Serviço de Teste Automatizado')
    await page.locator('#proc-duration').fill('45')
    await page.getByRole('button', { name: 'Salvar', exact: true }).click()
    await expect(page.getByText('Serviço de Teste Automatizado').first()).toBeVisible()

    await page.goto('agendar')
    await expect(page.getByRole('radiogroup', { name: 'Serviços' }).getByRole('radio', { name: /Serviço de Teste Automatizado/ })).toBeVisible()
  })

  test('comanda: itens, pagamento, impressão A4 e 80 mm', async ({ page }) => {
    await page.goto('admin/comandas/nova')
    await page.locator('#cmd-name').fill('Carlos Comanda Teste')
    await page.locator('#cmd-phone').fill('83977776666')
    await page.getByRole('combobox', { name: /^Item 1/ }).click()
    await page.getByRole('option').first().click()
    await page.getByRole('radiogroup', { name: 'Forma de pagamento' }).getByRole('radio', { name: 'Pix' }).click()
    await page.getByRole('button', { name: 'A4', exact: true }).click()

    await expect(page).toHaveURL(/\/imprimir\?formato=a4/)
    await expect(page.getByText('Carlos Comanda Teste').first()).toBeVisible()
    await expect(page.getByText('Sorrir.com').first()).toBeVisible()
    await expect.poll(() => page.evaluate(() => (window as unknown as { printCalls: number }).printCalls)).toBeGreaterThan(0)

    await page.goto('admin/comandas')
    await expect(page.getByText('Carlos Comanda Teste')).toBeVisible()
    await page.getByRole('link', { name: '80mm' }).first().click()
    await expect(page).toHaveURL(/formato=80mm/)
    await expect(page.getByText('Carlos Comanda Teste').first()).toBeVisible()
  })

  test('relatório do mês exporta CSV para o Excel', async ({ page }) => {
    await page.goto('admin/relatorios')
    await expect(page.getByRole('heading', { name: 'Agendamentos por status' })).toBeVisible()
    const downloading = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Agendamentos (CSV)' }).click()
    const download = await downloading
    expect(download.suggestedFilename()).toMatch(/^agendamentos-\d{4}-\d{2}\.csv$/)
    const csv = readFileSync((await download.path())!, 'utf8')
    expect(csv.charCodeAt(0)).toBe(0xfeff) // BOM: acentos certos no Excel
    expect(csv).toContain('Data;Horário;Paciente;WhatsApp;Serviço')
  })

  test('salvar os horários publica o horário no site', async ({ page }) => {
    await page.goto('contato')
    await expect(page.getByText('[PREENCHER]').first()).toBeVisible()

    await page.goto('admin/horarios')
    await expect(page.getByText('Horário ainda não confirmado.')).toBeVisible()
    await page.getByRole('button', { name: 'Salvar e publicar' }).click()
    await expect(page.getByText('Horários salvos.')).toBeVisible()

    await page.goto('contato')
    await expect(page.getByText('08h às 12h · 14h às 18h').first()).toBeVisible()
  })

  test('paleta de comandos (Ctrl+K) leva às páginas', async ({ page }) => {
    await page.keyboard.press('Control+k')
    const input = page.getByPlaceholder('Buscar paciente, ação ou página…')
    await expect(input).toBeVisible()
    await input.fill('Horários')
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/\/admin\/horarios$/)
    await expect(page.getByRole('heading', { name: 'Horários', level: 1 })).toBeVisible()
  })
})

test.describe('Painel (celular)', () => {
  test('abas inferiores e "Mais" levam a todas as páginas', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'celular', 'navegação do celular')
    await loginDemo(page)
    const tabs = page.getByRole('navigation', { name: 'Painel' }).filter({ visible: true })
    await tabs.getByRole('link', { name: 'Pacientes' }).click()
    await expect(page.getByRole('heading', { name: 'Pacientes', level: 1 })).toBeVisible()
    await tabs.getByRole('link', { name: 'Relatórios' }).click()
    await expect(page.getByRole('heading', { name: 'Relatórios', level: 1 })).toBeVisible()
    await tabs.getByRole('button', { name: 'Mais' }).click()
    await page.getByRole('dialog').getByRole('link', { name: 'Horários' }).click()
    await expect(page.getByRole('heading', { name: 'Horários', level: 1 })).toBeVisible()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow).toBeLessThanOrEqual(1)
  })
})
