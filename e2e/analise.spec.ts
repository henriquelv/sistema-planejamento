import { expect, test, type Page } from '@playwright/test'

const abrir = async (page: Page, tela: string) => { await page.goto(`/#/${tela}`); await expect(page.locator('main h1')).toBeVisible() }
const comoUsuario = async (page: Page, nome: string) => { const s = page.locator('.topo-user select'); await s.selectOption({ label: await s.locator('option', { hasText: nome }).innerText() }) }

test('estrada: mudar o ano atualiza a frase, os números e o seletor', async ({ page }) => {
  await abrir(page, 'painel')
  const estrada = page.getByRole('slider', { name: 'Ano da concessão' })
  await estrada.focus(); await page.keyboard.press('ArrowRight')
  await expect(page.locator('.manchete')).toContainText('Em 2028')
  await expect(page.locator('.tit-fatos')).toContainText('sobre 2027')
  await expect(page.locator('.heroi select')).toHaveValue('1')
  await estrada.fill('29')
  await expect(page.locator('.manchete')).toContainText('Em 2056')
})

test('assistente: responde com o número da DRE, simula e assume quando não entende', async ({ page }) => {
  await abrir(page, 'assistente')
  const perguntar = async (q: string) => { await page.getByLabel('Sua pergunta').fill(q); await page.keyboard.press('Enter') }
  await perguntar('Quanto é o EBITDA de 2027?')
  await expect(page.locator('.fala').last()).toContainText('R$ 71,5 mi')
  await perguntar('E se o tráfego cair 10%?')
  await expect(page.locator('.fala').last()).toContainText('A versão de origem não foi alterada')
  await perguntar('receita de bolo de cenoura com cobertura')
  await expect(page.locator('.fala')).toHaveCount(3)
  await perguntar('qual a previsão do tempo')
  await expect(page.locator('.fala').last()).toContainText('Não entendi')
})

test('assistente: a área de negócio não recebe números dos demonstrativos e não herda a conversa (RNF-01)', async ({ page }) => {
  await abrir(page, 'assistente')
  await page.getByRole('button', { name: 'Quanto é o EBITDA de 2030?' }).click()
  await expect(page.locator('.fala')).toContainText('R$ 89,7 mi')
  await comoUsuario(page, 'Aldo Ferraz')
  await page.goto('/#/assistente')
  await expect(page.locator('.fala')).toHaveCount(0)
  await page.getByLabel('Sua pergunta').fill('Quanto é o EBITDA de 2030?'); await page.keyboard.press('Enter')
  await expect(page.locator('.fala')).toHaveCount(1)
  await expect(page.locator('main')).not.toContainText('89,7')
})

test('busca: texto que não é tela vira pergunta ao assistente', async ({ page }) => {
  await abrir(page, 'painel')
  await page.keyboard.press('Control+k')
  await page.getByPlaceholder('Buscar uma tela ou perguntar um número').fill('quais são os maiores custos')
  await page.keyboard.press('Enter')
  await expect(page.locator('.fala h2')).toHaveText('quais são os maiores custos')
})

test('acompanhamento: criar e excluir limite guarda e registra na auditoria', async ({ page }) => {
  await abrir(page, 'acompanhamento')
  await expect(page.getByText('Os limites abaixo são exemplos')).toBeVisible()
  await page.getByRole('textbox', { name: 'Nome' }).fill('Margem de teste')
  await page.getByRole('textbox', { name: 'Valor' }).fill('99')
  await page.getByRole('button', { name: 'Criar limite' }).click()
  const novo = page.locator('.limites li', { hasText: 'Margem de teste' })
  await expect(novo).toContainText('30 anos fora')
  await expect(page.getByText('Os limites abaixo são exemplos')).toHaveCount(0)
  await page.getByRole('button', { name: 'Excluir o limite Margem de teste' }).click()
  await expect(novo).toHaveCount(0)
  await page.goto('/#/auditoria')
  await expect(page.locator('main')).toContainText('Margem de teste')
})

test('cenários: três no máximo, recalculam, ficam guardados e são de cada pessoa', async ({ page }) => {
  await abrir(page, 'cenarios')
  const criar = page.getByRole('button', { name: 'Novo cenário' })
  await criar.click(); await criar.click(); await criar.click()
  await expect(criar).toBeDisabled()
  await page.getByLabel('Tráfego').first().fill('-10'); await page.keyboard.press('Tab')
  const ebitda = page.getByRole('table', { name: 'Resultado dos cenários' }).getByRole('row', { name: /^EBITDA/ }).getByRole('cell')
  await expect(ebitda.nth(1)).toContainText('56,3 mi')
  await expect(ebitda.nth(2)).toContainText('igual')
  await page.reload()
  await expect(ebitda.nth(1)).toContainText('56,3 mi')
  await comoUsuario(page, 'Davi Rocha'); await page.goto('/#/cenarios')
  await expect(page.getByText('Comece por uma pergunta')).toBeVisible()
  await expect(page.getByRole('table')).toHaveCount(0)
})

test('faixas de risco: a simulação termina e mostra a faixa e a chance de captar', async ({ page }) => {
  await abrir(page, 'risco')
  await expect(page.getByRole('button', { name: 'Simular de novo' })).toBeEnabled({ timeout: 60_000 })
  await expect(page.locator('.manchete')).toContainText('Em 9 de cada 10 rodadas')
  await expect(page.locator('.chances li')).toHaveCount(10)
})

test('usuários: só o Administrador edita; acesso encerrado sai da lista de entrada', async ({ page }) => {
  await abrir(page, 'usuarios')
  await expect(page.getByRole('button', { name: 'Novo usuário' })).toHaveCount(0)
  await comoUsuario(page, 'Ana Souza')
  await expect(page.locator('main h1')).toHaveText('Usuários e perfis')
  await page.getByRole('button', { name: 'Novo usuário' }).click()
  const g = page.getByRole('dialog', { name: 'Novo usuário' })
  await g.getByLabel('Nome').fill('Pessoa Teste')
  await g.getByLabel(/Administrativo/).check()
  await g.getByRole('button', { name: 'Criar usuário' }).click()
  await expect(page.locator('.topo-user option', { hasText: 'Pessoa Teste' })).toHaveCount(1)
  await page.getByRole('button', { name: 'Editar Pessoa Teste' }).click()
  await page.getByRole('button', { name: 'Encerrar o acesso' }).click()
  await expect(page.locator('.topo-user option', { hasText: 'Pessoa Teste' })).toHaveCount(0)
})

test('meu perfil: a tela escolhida abre primeiro', async ({ page }) => {
  await abrir(page, 'painel')
  await page.getByRole('button', { name: 'Meu perfil' }).click()
  await page.getByLabel('Tela que abre primeiro').selectOption('acompanhamento')
  await page.goto('about:blank'); await page.goto('/')
  await expect(page.locator('main h1')).toHaveText('Acompanhamento')
})

test('gráfico: a legenda esconde e mostra a série', async ({ page }) => {
  await abrir(page, 'painel')
  const b = page.locator('[data-id="mensal"]').getByRole('button', { name: 'EBITDA' })
  await b.click(); await expect(b).toHaveAttribute('aria-pressed', 'false')
  await b.click(); await expect(b).toHaveAttribute('aria-pressed', 'true')
})

test('acesso encerrado: a pessoa vê o aviso e não assume a identidade de outra', async ({ page }) => {
  await page.addInitScript(() => { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', '1'); localStorage.setItem('rotta.usuario', 'u-encerrado') } })
  await page.goto('/#/dre')
  await expect(page.getByRole('heading', { name: 'Acesso encerrado' })).toBeVisible()
  await expect(page.locator('body')).not.toContainText('R$')
  await page.getByLabel('Entrar como').selectOption({ label: 'Carla Duarte' })
  await expect(page.locator('main h1')).toHaveText('DRE')
})

test('Opex: em 1440 px os 12 meses cabem inteiros, sem cortar dezembro', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 }); await abrir(page, 'opex')
  const sobra = await page.locator('.grade-rolagem').first().evaluate((e) => e.scrollWidth - e.clientWidth)
  expect(sobra).toBeLessThanOrEqual(0)
})

test('apresentação: se o navegador recusa a tela cheia, o quadro ocupa a janela e Esc volta', async ({ page }) => {
  await page.addInitScript(() => { Element.prototype.requestFullscreen = () => Promise.reject(new TypeError('not granted')) })
  await abrir(page, 'apresentacao')
  await page.getByRole('button', { name: 'Tela cheia', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Sair da tela cheia' })).toBeVisible()
  const caixa = await page.locator('.palco').boundingBox()
  expect(caixa).toMatchObject({ x: 0, y: 0 })
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Sair da tela cheia' })).toHaveCount(0)
})

test('celular: o botão Voltar fecha o menu aberto', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await abrir(page, 'painel')
  await page.evaluate(() => { location.hash = '#/dre' }); await expect(page.locator('main h1')).toHaveText('DRE')
  await page.getByRole('button', { name: 'Abrir menu' }).click()
  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('dialog', { name: 'Menu' })).toHaveCount(0)
})

test('RNF-01: no Orçado x real a Área de negócio não vê o EBITDA da empresa', async ({ page }) => {
  await abrir(page, 'painel'); await comoUsuario(page, 'Aldo Ferraz'); await page.goto('/#/orcadoreal')
  await expect(page.locator('main h1')).toHaveText('Orçado x real')
  await expect(page.locator('main')).toContainText('Manutenção de pavimento')
  await expect(page.locator('main')).not.toContainText('EBITDA')
})
