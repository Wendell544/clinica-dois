import { readFileSync } from 'node:fs'
import { confirmButton, expect, fillBooking, test } from './fixtures'

test.describe('Agendamento online', () => {
  test('do serviço à confirmação, com resumo no WhatsApp e arquivo de agenda', async ({ page }) => {
    const { dateLabel, timeLabel } = await fillBooking(page, { name: 'Maria Teste da Silva', phone: '83999990001' })
    expect(dateLabel).not.toBe('')
    expect(timeLabel).toMatch(/^\d{2}h(\d{2})?$/)

    await confirmButton(page).click()
    await expect(page.getByRole('heading', { name: /Agendamento solicitado/ })).toBeVisible()
    // versão de demonstração avisa que nada chega à clínica
    await expect(page.getByText(/Versão de demonstração: este agendamento ficou salvo apenas neste navegador/)).toBeVisible()

    const whatsapp = page.getByRole('link', { name: /Enviar resumo no WhatsApp/ })
    const href = (await whatsapp.getAttribute('href')) ?? ''
    expect(href).toContain('https://wa.me/')
    expect(decodeURIComponent(href)).toContain('Maria Teste da Silva')
    expect(decodeURIComponent(href)).toContain(timeLabel)

    const downloading = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Adicionar à agenda' }).click()
    const download = await downloading
    expect(download.suggestedFilename()).toMatch(/\.ics$/)
    const ics = readFileSync((await download.path())!, 'utf8')
    expect(ics).toContain('BEGIN:VCALENDAR')
    expect(ics).toContain('Avaliação')
  })

  test('pede nome, WhatsApp válido e o aceite da privacidade', async ({ page }) => {
    await page.goto('agendar')
    await page.getByRole('radiogroup', { name: 'Serviços' }).getByRole('radio', { name: /Avaliação/ }).click()
    const grid = page.getByRole('grid', { name: 'Escolha a data' })
    await expect(grid).not.toHaveClass(/opacity-60/)
    await grid.locator('button:not([disabled])').first().click()
    await page.getByRole('radiogroup', { name: /^Horários/ }).first().getByRole('radio').first().click()
    await expect(page.getByLabel('Nome completo')).toBeVisible()

    await page.getByLabel('WhatsApp (com DDD)').fill('8399')
    await page.getByRole('button', { name: 'Revisar agendamento' }).filter({ visible: true }).click()
    await expect(page.getByText('Informe seu nome completo.')).toBeVisible()
    await expect(page.getByText('Informe um WhatsApp válido com DDD.')).toBeVisible()
    await expect(page.getByText(/é preciso concordar com o uso dos seus dados/)).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Seus dados' })).toBeVisible()
  })

  test('horário tomado por outra pessoa: avisa e sugere os próximos livres', async ({ page, context }, testInfo) => {
    test.skip(testInfo.project.name !== 'computador', 'um tamanho de tela basta para a regra de conflito')
    // A pessoa A chega à revisão, mas ainda não confirmou…
    const a = await fillBooking(page, { name: 'Pessoa A Teste', phone: '83999990002' })

    // …enquanto a pessoa B (outra aba, mesmo "banco") reserva o mesmo horário
    const other = await context.newPage()
    await other.goto('agendar')
    await other.getByRole('radiogroup', { name: 'Serviços' }).getByRole('radio', { name: /Avaliação/ }).click()
    const grid = other.getByRole('grid', { name: 'Escolha a data' })
    await expect(grid).not.toHaveClass(/opacity-60/)
    await grid.getByRole('button', { name: a.dateLabel, exact: true }).click()
    await other.getByRole('radio', { name: a.timeLabel, exact: true }).click()
    await other.getByLabel('Nome completo').fill('Pessoa B Teste')
    await other.getByLabel('WhatsApp (com DDD)').fill('83999990003')
    await other.getByLabel(/Concordo com o uso/).check()
    await other.getByRole('button', { name: 'Revisar agendamento' }).filter({ visible: true }).click()
    await confirmButton(other).click()
    await expect(other.getByRole('heading', { name: /Agendamento solicitado/ })).toBeVisible()
    await other.close()

    // A confirma: o sistema recusa, explica e oferece os próximos horários livres
    await confirmButton(page).click()
    const alert = page.getByRole('alert').filter({ hasText: /horário/i })
    await expect(alert).toBeVisible()
    await expect(alert.getByText('Próximos horários livres:')).toBeVisible()
    await expect(page.getByRole('radio', { name: a.timeLabel, exact: true })).toHaveCount(0)
    await alert.getByRole('button').first().click()
    await expect(page.getByRole('heading', { name: 'Confira e confirme' })).toBeVisible()
    await confirmButton(page).click()
    await expect(page.getByRole('heading', { name: /Agendamento solicitado/ })).toBeVisible()
  })
})
