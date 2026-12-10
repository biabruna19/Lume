import AxeBuilder from '@axe-core/playwright'

import { expect, sampleData, start, test } from './helpers'

/**
 * Todas as telas, nos dois temas: sem erro no console, sem rolagem lateral
 * e sem falhas de acessibilidade (WCAG 2.1 A/AA, pelo axe).
 */
const ROUTES = [
  '/', '/planner', '/planner/habitos', '/planner/rotinas', '/planner/compras', '/planner/notas', '/agenda', '/agenda?ver=semana',
  '/financas', '/financas/ano', '/financas/fechamento', '/financas/bancos', '/financas/cartao/card-1',
  '/metas', '/metas/g-1', '/metas/projetos/p-1', '/perfil', '/perfil/notificacoes', '/perfil/bloqueio', '/financas/dividas', '/compartilhados', '/assistente',
]

for (const mode of ['dark', 'light'] as const) {
  test.describe(`tema ${mode === 'dark' ? 'escuro' : 'claro'}`, () => {
    for (const path of ROUTES) {
      test(`tela ${path}`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' }) // sem animações de entrada no meio da leitura
        await start(page, { mode, data: sampleData(), path })
        await expect(page.locator('main, [role=main]').first()).toBeVisible()
        await page.waitForTimeout(300)
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
        expect(overflow, 'rolagem lateral').toBeLessThanOrEqual(0)
        const a11y = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
        expect(a11y.violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(' ')} ${n.html.slice(0, 120)} ${n.any[0]?.message ?? ''}`).slice(0, 3).join(' || ')}`)).toEqual([])
      })
    }
  })
}

test('telas antes de entrar: abertura, configurar e entrar', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const path of ['/bem-vindo', '/configurar', '/entrar']) {
    await page.goto(path)
    await page.waitForTimeout(300)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
    const a11y = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    expect(a11y.violations.map((v) => `${path} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([])
  }
})

for (const width of [360, 768]) {
  test(`sem rolagem lateral em ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await start(page, { data: sampleData() })
    for (const path of ROUTES) {
      await page.goto(path)
      await page.waitForTimeout(250)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0)
    }
  })
}

for (const mode of ['dark', 'light'] as const) {
  test(`guia de primeiros passos acessível (tema ${mode === 'dark' ? 'escuro' : 'claro'})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await start(page, { mode })
    await page.evaluate(() => localStorage.setItem('lume.tour.v1', 'pending'))
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Boas-vindas ao LUME' })).toBeVisible()
    await page.getByRole('button', { name: 'Vamos lá' }).click()
    await page.waitForTimeout(300)
    const a11y = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    expect(a11y.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([])
  })
}
