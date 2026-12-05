import { expect, test } from './fixtures'

test.describe('Apresentação de abertura', () => {
  test.use({ skipIntro: false })

  test('toca na 1ª visita, pode ser pulada e não repete na mesma sessão', async ({ page }) => {
    await page.goto('./')
    const intro = page.getByRole('dialog', { name: 'Apresentação Sorrir.com' })
    await expect(intro).toBeVisible()
    await page.getByRole('button', { name: 'Pular' }).click()
    await expect(intro).toHaveCount(0, { timeout: 8_000 })
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

    await page.reload()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.waitForTimeout(600)
    await expect(intro).toHaveCount(0)
  })

  test('termina sozinha e libera a página', async ({ page }) => {
    await page.goto('./')
    const intro = page.getByRole('dialog', { name: 'Apresentação Sorrir.com' })
    await expect(intro).toBeVisible()
    // limite de segurança da apresentação: 9 s
    await expect(intro).toHaveCount(0, { timeout: 12_000 })
    await expect(page.getByRole('link', { name: /Agendar avaliação/i }).first()).toBeVisible()
  })

  test('não toca com "reduzir movimento" nem fora da página inicial', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('./')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.waitForTimeout(600)
    await expect(page.getByRole('dialog', { name: 'Apresentação Sorrir.com' })).toHaveCount(0)

    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.evaluate(() => sessionStorage.clear())
    await page.goto('servicos')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.waitForTimeout(600)
    await expect(page.getByRole('dialog', { name: 'Apresentação Sorrir.com' })).toHaveCount(0)
  })
})
