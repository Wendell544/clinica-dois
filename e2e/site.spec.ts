import { expect, test } from './fixtures'

const PAGES = [
  { path: './', title: /Sorrir\.com/ },
  { path: 'servicos', title: /Serviços/ },
  { path: 'sobre', title: /Sobre/ },
  { path: 'contato', title: /Contato/ },
  { path: 'agendar', title: /Agend/ },
  { path: 'privacidade', title: /Privacidade/ },
  { path: 'esta-pagina-nao-existe', title: /Página não encontrada/ },
]

test.describe('Site', () => {
  for (const { path, title } of PAGES) {
    test(`abre ${path === './' ? 'o início' : path} sem nada sair da tela`, async ({ page }) => {
      await page.goto(path)
      await expect(page).toHaveTitle(title)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      // percorre a página inteira (as seções entram com a rolagem)
      const height = await page.evaluate(() => document.documentElement.scrollHeight)
      for (let y = 0; y < height; y += 700) await page.evaluate((top) => window.scrollTo(0, top), y)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      expect(overflow, 'largura extra (rolagem lateral)').toBeLessThanOrEqual(1)
    })
  }

  test('link de serviço com # abre o item certo', async ({ page }) => {
    await page.goto('servicos#implantes-dentarios')
    await expect(page.locator('#implantes-dentarios [aria-expanded="true"]')).toBeVisible()
    await expect(page.getByRole('region', { name: /Implantes/ })).toBeVisible()
  })

  test('menu de celular em tela cheia', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'celular', 'menu do celular')
    await page.goto('./')
    await page.getByRole('button', { name: 'Abrir menu' }).click()
    const menu = page.getByRole('navigation', { name: 'Menu' })
    await expect(menu).toBeVisible()
    await menu.getByRole('link', { name: /Serviços/ }).click()
    await expect(page).toHaveURL(/\/servicos$/)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  })

  test('sem 3D (?webgl=0): versão desenhada completa, sem baixar o Three.js', async ({ page }) => {
    const engineRequests: string[] = []
    page.on('request', (r) => {
      if (/\/assets\/engine-[^/]+\.js$/.test(r.url())) engineRequests.push(r.url())
    })
    await page.goto('./?webgl=0')
    await expect(page.locator('html')).toHaveAttribute('data-scene', 'off')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    // a camada da cena fica invisível e nunca liga o WebGL
    expect(await page.locator('.scene-layer').evaluate((el) => getComputedStyle(el).opacity)).toBe('0')
    const height = await page.evaluate(() => document.documentElement.scrollHeight)
    for (let y = 0; y < height; y += 700) await page.evaluate((top) => window.scrollTo(0, top), y)
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await expect(page.getByRole('contentinfo')).toBeVisible()
    expect(engineRequests, 'o pacote 3D não deve ser baixado').toEqual([])
  })

  test('"reduzir movimento": conteúdo aparece sem depender de animação', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('./')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const team = page.getByText('Quem cuida de você').first()
    await team.scrollIntoViewIfNeeded()
    await page.waitForTimeout(400)
    const opacity = await team.evaluate((el) => {
      let o = 1
      for (let n: HTMLElement | null = el as HTMLElement; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity)
      return o
    })
    expect(opacity).toBeGreaterThan(0.95)
  })
})
