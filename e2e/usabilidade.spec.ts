import { expect, test, type Page } from '@playwright/test'

// Regras US-01 a US-05 de docs/usabilidade.md.
const abrir = async (page: Page) => { await page.goto('/'); await expect(page.getByRole('heading', { level: 1, name: 'Visão geral' })).toBeVisible() }
const irNoCelular = async (page: Page, nome: string) => {
  await page.getByRole('button', { name: 'Abrir menu' }).click()
  await page.locator('.gaveta .nav', { hasText: new RegExp(`^${nome}$`) }).click()
  await expect(page.locator('main h1')).toBeVisible()
}
/** Lista os controles visíveis menores que 44 px, com o nome de cada um, para o erro dizer qual é. */
const pequenos = (page: Page) => page.evaluate(() => {
  const sel = 'header.topo :is(button, select, input), main :is(button, select, a.btn, input:not([type=checkbox]):not([type=radio]):not([type=file]))'
  return [...document.querySelectorAll<HTMLElement>(sel)].filter((el) => {
    const r = el.getBoundingClientRect(), st = getComputedStyle(el)
    if (r.width === 0 || r.height === 0 || st.visibility === 'hidden') return false
    if (el.closest('.tab')) return false // células da tabela: o alvo é a linha inteira
    const icone = el.tagName === 'BUTTON' && !(el.textContent ?? '').trim()
    return r.height < 43.5 || (icone && r.width < 43.5)
  }).map((el) => `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 40)}" ${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)}`)
})

test.describe('tela de toque, 390 px', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('CA-US-01: nenhum controle do Painel, das Premissas e do Orçado x real é menor que 44 px', async ({ page }) => {
    await abrir(page)
    expect(await pequenos(page)).toEqual([])
    await irNoCelular(page, 'Premissas')
    expect(await pequenos(page)).toEqual([])
    await irNoCelular(page, 'Orçado x real')
    expect(await pequenos(page)).toEqual([])
    for (const t of ['Acompanhamento', 'Assistente', 'Cenários', 'Faixas de risco']) { await irNoCelular(page, t); expect(await pequenos(page), t).toEqual([]) }
  })

  test('CA-US-04: o botão + da tarifa leve sobe R$ 0,10 e o plano recalcula', async ({ page }) => {
    await abrir(page)
    await irNoCelular(page, 'Premissas')
    const campo = page.getByLabel('Tarifa leve (R$)')
    const antes = Number((await campo.inputValue()).replace(',', '.'))
    await page.locator('label.campo', { has: campo }).getByRole('button', { name: 'Aumentar', exact: true }).click()
    await expect(campo).toHaveValue((antes + 0.1).toFixed(2).replace('.', ','))
    await expect(page.getByRole('button', { name: 'Desfazer', exact: true })).toHaveAttribute('title', /Desfazer: Tarifa leve/)
  })

  test('CA-US-01: nenhuma tela passa da largura do celular (sem rolagem para o lado)', async ({ page }) => {
    test.setTimeout(120_000)
    await abrir(page)
    await page.getByRole('button', { name: 'Abrir menu' }).click()
    const nomes = (await page.locator('.gaveta .nav').allTextContents()).map((t) => t.trim())
    await page.keyboard.press('Escape')
    const largas: string[] = []
    for (const nome of nomes) {
      await irNoCelular(page, nome)
      const sobra = await page.evaluate(() => document.documentElement.scrollWidth) - page.viewportSize()!.width // innerWidth cresce junto com o conteúdo no celular
      if (sobra > 0) largas.push(`${nome} (+${sobra} px)`)
    }
    expect(largas).toEqual([])
  })

  test('CA-US-05: no Orçado x real a variação de cada conta cabe na tela', async ({ page }) => {
    await abrir(page)
    await irNoCelular(page, 'Orçado x real')
    const fora = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('main .var')]
      .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && (r.right > window.screen.width || r.left < 0) }).length)
    expect(fora).toBe(0)
  })
})

test('CA-US-02: Letras maiores aumenta o texto, continua depois de recarregar e volta ao normal', async ({ page }) => {
  await abrir(page)
  const altura = async () => (await page.locator('main h1').boundingBox())!.height
  const normal = await altura()
  const botao = page.getByRole('button', { name: 'Letras maiores' })
  await botao.click()
  await expect(botao).toHaveAttribute('aria-pressed', 'true')
  expect(await altura()).toBeGreaterThan(normal * 1.1)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Letras maiores' })).toHaveAttribute('aria-pressed', 'true')
  expect(await altura()).toBeGreaterThan(normal * 1.1)
  await page.getByRole('button', { name: 'Letras maiores' }).click()
  await expect(page.getByRole('button', { name: 'Letras maiores' })).toHaveAttribute('aria-pressed', 'false')
  expect(Math.abs((await altura()) - normal)).toBeLessThan(2)
})

test('CA-US-03: o ? ao lado de EBITDA explica o termo em palavras simples e fecha com Esc', async ({ page }) => {
  await abrir(page)
  await page.getByRole('button', { name: 'O que é EBITDA?' }).first().click()
  const explica = page.getByText('Resultado da operação antes de juros, impostos sobre o lucro, depreciação e amortização')
  await expect(explica.first()).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(explica.first()).toBeHidden()
})

test.describe('tablet de toque, 1024 px', () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true })
  test('CA-US-01: no tablet os controles do Painel e das Premissas também têm 44 px', async ({ page }) => {
    await abrir(page)
    expect(await pequenos(page)).toEqual([])
    await irNoCelular(page, 'Premissas')
    expect(await pequenos(page)).toEqual([])
  })
})
