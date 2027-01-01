import { expect, type Locator, type Page } from '@playwright/test'

/** Tela no painel aberto da área (computador). */
export const nav = (page: Page, nome: string) => page.locator('nav .nav', { hasText: new RegExp(`^${nome}$`) })
/** Abre o painel da área em que a tela está. */
export const area = async (page: Page, nome: string) => {
  for (const a of ['Planejar', 'Demonstrativos', 'Acompanhar', 'Gestão', 'Início']) {
    const b = page.getByRole('group', { name: 'Áreas' }).getByRole('button', { name: a })
    if (await b.isEnabled()) { await b.click(); if (await nav(page, nome).count()) return }
  }
}
/** Abre uma das partes em que a tela é dividida. */
export const visao = (page: Page, nome: string) => page.getByRole('group', { name: 'Partes desta tela' }).getByRole('button', { name: nome, exact: true }).click()
export const irPara = async (page: Page, nome: string, parte?: string) => {
  await area(page, nome); await nav(page, nome).click(); await expect(page.locator('main h1')).toBeVisible()
  if (parte) await visao(page, parte)
}
/** Escolhe numa lista do sistema (no lugar do selectOption do navegador), pelo valor ou por parte do texto. */
export const escolher = async (lista: Locator, o: string | { texto: string }) => {
  await lista.click()
  const opcoes = lista.page().locator('.sel-lista [role="option"]')
  await (typeof o === 'string' ? lista.page().locator(`.sel-lista [data-valor="${o}"]`) : opcoes.filter({ hasText: o.texto }).first()).click()
}
/** Troca de usuário pelo painel da conta. */
export const verComo = async (page: Page, o: string | { texto: string }) => {
  await page.getByRole('button', { name: /^Conta de/ }).click(); await escolher(page.getByLabel('Ver como'), o); await page.keyboard.press('Escape')
}
export const abrir = async (page: Page) => { await page.goto('/'); await expect(page.getByRole('heading', { level: 1, name: 'Visão geral' })).toBeVisible() }
