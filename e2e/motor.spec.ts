import { expect, test, type Page } from '@playwright/test'
import { abrir, area, escolher, irPara, nav, verComo, visao } from './ajuda'

const valor = (page: Page) => page.locator('.motor-frase b')

test('motor de dados: trocar a premissa ou tocar numa coluna 3D muda o efeito mostrado', async ({ page }) => {
  await abrir(page); await irPara(page, 'Motor de dados')
  await expect(valor(page)).toContainText('R$', { timeout: 20_000 }); const antes = await valor(page).textContent()
  await page.getByRole('group', { name: 'Premissas' }).getByRole('button').nth(2).click()
  await expect(valor(page)).not.toHaveText(antes!)
  const titulo = page.locator('.motor-frase span').first(), t0 = await titulo.textContent()
  await page.locator('[data-celula="7-7"]').click(); await expect(titulo).not.toHaveText(t0!)
  await page.getByRole('button', { name: 'Quadro', exact: true }).click()
  await expect(page.getByRole('table', { name: 'Efeito de cada premissa em cada resultado' })).toBeVisible()
})

test('motor de dados: histórico fictício avisa que é exemplo e as conferências batem', async ({ page }) => {
  await abrir(page); await irPara(page, 'Motor de dados', 'Histórico')
  await expect(page.getByText('Histórico de exemplo, com números fictícios.')).toBeVisible({ timeout: 20_000 })
  await visao(page, 'Conferências')
  await expect(page.locator('.conf li').first()).toBeVisible(); await expect(page.locator('.conf li.neg')).toHaveCount(0)
})

test('CA-MD-12: o perfil Área de negócio não abre o motor de dados', async ({ page }) => {
  await abrir(page); await verComo(page, 'u4'); await area(page, 'Motor de dados')
  await expect(nav(page, 'Motor de dados')).toHaveAttribute('aria-disabled', 'true')
  await page.goto('/#/motor'); await expect(page.locator('.motor-g')).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1, name: 'Motor de dados' })).toHaveCount(0)
})

test('origem: tocar num número principal abre de onde ele veio', async ({ page }) => {
  await abrir(page); await page.locator('button.origem').first().click()
  await expect(page.getByRole('dialog')).toBeVisible(); await expect(page.getByRole('dialog')).toContainText(/[Ff]órmula|[Cc]omo/)
})

test('lista própria funciona só com o teclado', async ({ page }) => {
  await abrir(page); await irPara(page, 'Motor de dados'); const lista = page.locator('.tit .seletor')
  await expect(lista).toHaveAttribute('data-valor', '0'); await lista.focus()
  await page.keyboard.press('Enter'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter')
  await expect(lista).toHaveAttribute('data-valor', '1'); await expect(lista).toBeFocused()
  await page.keyboard.press('Enter'); await page.keyboard.press('Escape'); await expect(page.locator('.sel-lista')).toHaveCount(0)
})

test('deslizar até o fim aprova; soltar no meio não aprova', async ({ page }) => {
  await abrir(page); await verComo(page, 'u4'); await irPara(page, 'Versões e aprovações')
  await page.getByRole('button', { name: 'Liberar à Controladoria' }).click()
  await verComo(page, 'u1'); await page.getByRole('button', { name: 'Enviar para aprovação' }).click()
  await verComo(page, 'u5')
  const puxa = async (parte: number) => {
    await page.locator('.deslizar b').hover() // espera a alça parar
    const t = (await page.locator('.deslizar').boundingBox())!, y = t.y + t.height / 2
    await page.mouse.move(t.x + 26, y); await page.mouse.down(); await page.mouse.move(t.x + 26 + (t.width - 52) * parte, y, { steps: 8 }); await page.mouse.up()
  }
  await puxa(0.5); await expect(page.locator('.deslizar')).toBeVisible()
  await puxa(1); await expect(page.locator('.deslizar')).toHaveCount(0)
})

test('origem: o EBITDA se abre em receita, tributos e custos, e cada parte se abre de novo', async ({ page }) => {
  await abrir(page); await page.getByRole('button', { name: 'EBITDA: ver a origem', exact: true }).click()
  const painel = page.getByRole('dialog', { name: 'Origem do número' })
  await expect(painel.locator('.partes-t')).toContainText('71,5 mi')
  await painel.getByRole('button', { name: /^Custos/ }).click(); await expect(painel.locator('.partes-t')).toContainText('89,9 mi')
  await painel.getByRole('button', { name: 'EBITDA', exact: true }).click(); await expect(painel.locator('.partes-t')).toContainText('71,5 mi')
})

test('versões: quem não decide vê de quem é a vez e os números em decisão', async ({ page }) => {
  await abrir(page); await irPara(page, 'Versões e aprovações')
  await page.locator('.versao-card', { hasText: 'Em aprovação da Gerência' }).click()
  await expect(page.getByText('Aguardando Gil Amaral, Gerência.')).toBeVisible(); await expect(page.locator('.em-decisao dd')).toHaveCount(4)
})

test('visão geral: trocar para uma versão mais curta com um ano distante escolhido volta ao primeiro ano', async ({ page }) => {
  await abrir(page); await escolher(page.locator('.ferr-campo [role="combobox"]'), '8'); await expect(page.locator('.manchete')).toContainText('Em 2035')
  await page.getByRole('combobox', { name: 'Versão' }).click(); await page.getByRole('option', { name: /Previsão 2027/ }).click()
  await expect(page.locator('.manchete')).toContainText('Em 2027, de cada R$ 100'); await expect(page.locator('.heroi')).not.toContainText('R$ - mil')
})

test('DRE: a barra da cascata abre a origem do número, também pelo teclado', async ({ page }) => {
  await abrir(page); await irPara(page, 'DRE')
  await page.getByRole('button', { name: /^Custos: −89,9 mi/ }).press('Enter')
  await expect(page.getByRole('dialog', { name: 'Origem do número' }).locator('.partes-t')).toContainText('89,9 mi')
})

test('versões: quem decide vê o que mudou desde a última aprovada', async ({ page }) => {
  await abrir(page); await irPara(page, 'Versões e aprovações')
  await expect(page.getByRole('heading', { name: 'O que muda no EBITDA desde Orçamento 2026' })).toBeVisible()
  await expect(page.locator('.mudou li', { hasText: 'Tarifa leve' })).toContainText('9,50')
})
