import { expect, test, type Page } from '@playwright/test'

// Cada teste usa um navegador novo (sem dados guardados), então começa sempre pela demonstração.
const nav = (page: Page, nome: string) => page.locator('nav .nav', { hasText: new RegExp(`^${nome}$`) })
/** Abre a área da tela; as telas da área aparecem nas abas. */
const area = async (page: Page, nome: string) => {
  for (const a of ['Planejar', 'Demonstrativos', 'Acompanhar', 'Gestão', 'Início']) {
    if (await nav(page, nome).count()) return
    const b = page.getByRole('group', { name: 'Áreas' }).getByRole('button', { name: a })
    if (await b.isEnabled()) await b.click()
  }
}
const irPara = async (page: Page, nome: string) => { await area(page, nome); await nav(page, nome).click(); await expect(page.locator('main h1')).toBeVisible() }
const verComo = (page: Page, id: string) => page.getByLabel('Ver como').selectOption(id)
const abrir = async (page: Page) => { await page.goto('/'); await expect(page.getByRole('heading', { level: 1, name: 'Visão geral' })).toBeVisible() }

test('o plano de 30 anos abre com o Balanço fechado (Check zero)', async ({ page }) => {
  await abrir(page)
  await expect(page.getByText('Balanço fecha')).toBeVisible()
  await expect(page.getByText('Ativo e passivo iguais nos 360 meses.')).toBeVisible()
})

test('CA-03: o Conselho reprova com motivo e a versão volta para a Gerência', async ({ page }) => {
  await abrir(page)
  await verComo(page, 'u4'); await irPara(page, 'Versões e aprovações')
  await page.getByRole('button', { name: 'Liberar à Controladoria' }).click()
  await verComo(page, 'u1'); await page.getByRole('button', { name: 'Enviar para aprovação' }).click()
  await verComo(page, 'u5'); await page.getByRole('button', { name: 'Aprovar', exact: true }).click()
  await verComo(page, 'u1'); await page.getByRole('button', { name: 'Enviar para aprovação' }).click()
  await verComo(page, 'u6'); await page.getByRole('button', { name: 'Aprovar', exact: true }).click()
  await verComo(page, 'u7')
  await expect(page.getByText('Etapa 7 de 8')).toBeHidden() // a lista de etapas é a de tela larga
  await page.getByRole('button', { name: 'Reprovar' }).click()
  await page.getByRole('button', { name: 'Confirmar reprovação' }).click() // sem motivo
  await expect(page.locator('.toast', { hasText: 'a reprovação exige o motivo' })).toBeVisible()
  await page.getByLabel('Motivo').fill('Premissa de tarifa agressiva')
  await page.getByRole('button', { name: 'Confirmar reprovação' }).click()
  await expect(page.getByText('Conselho: reprovou')).toBeVisible()
  await expect(page.getByText('Premissa de tarifa agressiva')).toBeVisible()
})

test('durante a aprovação ninguém edita premissas, nem a Controladoria', async ({ page }) => {
  await abrir(page)
  await verComo(page, 'u4'); await irPara(page, 'Versões e aprovações')
  await page.getByRole('button', { name: 'Liberar à Controladoria' }).click()
  await verComo(page, 'u1'); await page.getByRole('button', { name: 'Enviar para aprovação' }).click()
  await irPara(page, 'Premissas')
  const tarifa = page.getByLabel('Tarifa leve (R$)')
  await tarifa.fill('11'); await tarifa.press('Tab')
  await expect(page.getByText(/ninguém edita/)).toBeVisible()
  await expect(tarifa).toHaveValue('9,50') // o campo volta ao valor aceito
})

test('RNF-01 e CA-02: a área de negócio só vê o seu centro de custo e não abre a DRE', async ({ page }) => {
  await abrir(page)
  await verComo(page, 'u2')
  await expect(page.getByRole('group', { name: 'Áreas' }).getByRole('button', { name: 'Demonstrativos' })).toBeDisabled()
  await page.goto('/#/dre')
  await expect(page.getByText('Sem acesso.')).toBeVisible() // o endereço direto também é barrado
  await nav(page, 'DRE').click({ force: true }) // o cadeado usa aria-disabled de propósito: o clique explica o motivo
  await expect(page.getByText(/não acessa o módulo DRE/)).toBeVisible()
  await irPara(page, 'Opex')
  const ccs = await page.locator('main tbody tr').evaluateAll((ls) => ls.map((l) => (l as HTMLElement).dataset.cc))
  expect(ccs.length).toBeGreaterThan(1)
  for (const cc of ccs) expect(cc).toBe('2100')
  await expect(page.getByText(/Valor definido pela Controladoria/)).toBeVisible() // não edita o limite que a controla
})

test('RNF-01: a Visão geral não mostra os demonstrativos à área de negócio, nem ao personalizar', async ({ page }) => {
  await abrir(page)
  await expect(page.locator('main')).toContainText('EBITDA') // a Controladoria vê
  await verComo(page, 'u2')
  await expect(page.locator('.tit-fatos')).toContainText('Custos dos seus centros de custo')
  const texto = await page.locator('main').innerText()
  for (const t of ['EBITDA', 'Receita', 'Resultado líquido', 'Dividendos', 'Folha', 'Caixa', 'Captação']) expect(texto).not.toContain(t)
  await page.getByRole('button', { name: 'Personalizar' }).click()
  await expect(page.locator('.gaveta')).not.toContainText(/EBITDA|Resumo plurianual|premissa ao caixa/)
})

test('RNF-01: Premissas, Folha e Versões também não revelam os totais da empresa à área de negócio', async ({ page }) => {
  await abrir(page)
  await irPara(page, 'Folha')
  const empresa = await page.locator('.tira .val').nth(1).innerText()
  await verComo(page, 'u2')
  await expect(page.locator('.tira .val').nth(1)).not.toHaveText(empresa)
  await irPara(page, 'Premissas')
  await expect(page.getByText(/EBITDA em 2027/)).toHaveCount(0)
  await irPara(page, 'Versões e aprovações')
  await expect(page.getByRole('heading', { name: 'Comparar versões lado a lado' })).toHaveCount(0)
})

test('Opex: valor com desvio alto é preservado, pede justificativa, lança e o Desfazer devolve', async ({ page }) => {
  await abrir(page)
  await irPara(page, 'Opex')
  const celula = page.getByLabel('Serviços de roçada e conservação, jan/27')
  await expect(celula).toHaveValue('543')
  await celula.fill('99999'); await celula.press('Tab')
  const aviso = page.getByRole('alert').filter({ hasText: 'desvia' })
  await expect(aviso).toBeVisible()
  await expect(celula).toHaveValue('99.999') // o valor digitado não se perde
  await aviso.getByLabel('Justificativa').fill('Contrato novo de roçada')
  await aviso.getByRole('button', { name: 'Justificar e lançar' }).click()
  await expect(aviso).toBeHidden()
  await expect(celula).toHaveValue('99.999')
  await page.getByRole('button', { name: /^Desfazer/ }).click()
  await expect(celula).toHaveValue('543')
})

test('as alterações ficam guardadas depois de recarregar a página (IndexedDB)', async ({ page }) => {
  await abrir(page)
  await irPara(page, 'Premissas')
  const tarifa = page.getByLabel('Tarifa leve (R$)')
  await tarifa.fill('10,5'); await tarifa.press('Tab')
  await expect(page.getByText('Alteração desfeita.')).toBeHidden()
  await page.waitForTimeout(900) // a gravação junta alterações seguidas
  await page.reload() // o endereço #/premissas é mantido: reabre na mesma tela
  await expect(page.getByLabel('Tarifa leve (R$)')).toHaveValue('10,50')
})

test('o teclado percorre a DRE com uma só parada de tabulação e Enter abre a origem do número', async ({ page }) => {
  await abrir(page)
  await irPara(page, 'DRE')
  expect(await page.locator('table.tab [tabindex="0"]').count()).toBe(1)
  await page.locator('table.tab td.cel').first().focus()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: 'Origem do número' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Origem do número' })).toBeHidden()
})

test('CA-13: o detalhe por centro de custo soma a linha da DRE', async ({ page }) => {
  await abrir(page)
  await irPara(page, 'DRE')
  await page.locator('table.tab tr', { hasText: /^Manutenção/ }).locator('td.cel').nth(2).click()
  const painel = page.getByRole('dialog', { name: 'Origem do número' })
  await expect(painel.getByText('Soma do detalhe')).toBeVisible()
  const valor = (await painel.locator('div.num').first().innerText()).replace(/[^\d]/g, '')
  const soma = (await painel.locator('tr.tot td').last().innerText()).replace(/[^\d]/g, '')
  expect(soma).toBe(valor)
})

test('RNF-07: a DRE exporta um arquivo .xlsx de verdade', async ({ page }) => {
  await abrir(page)
  await irPara(page, 'DRE')
  const baixando = page.waitForEvent('download')
  await page.getByRole('button', { name: /Excel \(\.xlsx\)/ }).click()
  const arquivo = await baixando
  expect(arquivo.suggestedFilename()).toBe('DRE.xlsx')
  const caminho = await arquivo.path()
  const { readFileSync } = await import('node:fs')
  const bytes = readFileSync(caminho)
  expect(bytes.subarray(0, 2).toString('latin1')).toBe('PK') // assinatura de arquivo zip
  expect(bytes.toString('latin1')).toContain('xl/workbook.xml')
})

test('Indicadores: uma fórmula nova é validada e calcula o mesmo valor da margem do Painel', async ({ page }) => {
  await abrir(page)
  await irPara(page, 'Indicadores')
  await page.getByPlaceholder('Ex.: Custo por real de receita').fill('Margem própria')
  const formula = page.getByRole('textbox', { name: /^Fórmula/ })
  await formula.fill('ZZZ + 1')
  await expect(page.getByText('variável desconhecida: ZZZ')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Adicionar indicador' })).toBeDisabled()
  await formula.fill('DRE910 / (DRE100 - DRE130)')
  await expect(page.getByText(/Em 2027: 44,3%/)).toBeVisible()
  await page.getByRole('button', { name: 'Adicionar indicador' }).click()
  await expect(page.locator('main table').getByText('Margem própria')).toBeVisible()
})

test('Simulador: o cenário muda o resultado, não muda a origem e exige a Controladoria para virar versão', async ({ page }) => {
  await abrir(page)
  await irPara(page, 'Simulador')
  await expect(page.getByRole('button', { name: 'Transformar em versão' })).toBeDisabled()
  const trafego = page.locator('input[type=range]').first()
  await trafego.fill('-0.1')
  await expect(page.getByText('Cenário alterado')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Transformar em versão' })).toBeEnabled()
  await irPara(page, 'Premissas')
  await expect(page.getByLabel('Tarifa leve (R$)')).toHaveValue('9,50')
})

test('celular: a DRE cabe na tela e a coluna de rótulos não esconde os números', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Abrir menu' }).click()
  await page.locator('.gaveta .nav', { hasText: /^DRE$/ }).click()
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(sobra).toBeLessThanOrEqual(0)
  const larguraRotulo = await page.locator('table.tab tbody th').first().evaluate((el) => el.getBoundingClientRect().width)
  expect(larguraRotulo).toBeLessThanOrEqual(390 * 0.45)
})

test('tela grande (1920 px): sem rolagem lateral e o Painel usa a largura', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 })
  await abrir(page)
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(sobra).toBeLessThanOrEqual(0)
  const larguraPagina = await page.locator('main.pagina').evaluate((el) => el.getBoundingClientRect().width)
  expect(larguraPagina).toBeGreaterThan(1400)
})

test('as telas não registram erro no console', async ({ page }) => {
  test.setTimeout(90_000) // abre as 22 telas
  const erros: string[] = []
  page.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()) })
  page.on('pageerror', (e) => erros.push(e.message))
  await abrir(page)
  let vistas = 0
  for (const a of ['Início', 'Planejar', 'Demonstrativos', 'Acompanhar', 'Gestão']) {
    await page.getByRole('group', { name: 'Áreas' }).getByRole('button', { name: a }).click()
    for (const n of await page.locator('nav .nav').allTextContents()) { await nav(page, n.trim()).click(); await expect(page.locator('main h1')).toBeVisible(); vistas++ }
  }
  expect(vistas).toBe(27)
  expect(erros).toEqual([])
})

test('plano guardado que não fecha um cálculo mostra o motivo e permite restaurar, sem ficar preso em "Calculando"', async ({ page }) => {
  await abrir(page)
  await page.evaluate(() => new Promise<void>((ok, erro) => {
    const r = indexedDB.open('rotta-planejamento', 1)
    r.onsuccess = () => {
      const db = r.result
      const estragar = () => {
        const g = db.transaction('kv', 'readonly').objectStore('kv').get('estado')
        g.onsuccess = () => {
          const e = g.result
          if (!e) { setTimeout(estragar, 50); return } // o aplicativo ainda não gravou pela primeira vez
          e.versoes[0].premissas.meses = 999
          const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(e, 'estado')
          t.oncomplete = () => { db.close(); ok() }
        }
      }
      estragar()
    }
    r.onerror = () => erro(r.error)
  }))
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Este plano não pôde ser calculado' })).toBeVisible()
  await expect(page.getByText(/360 meses/)).toBeVisible()
  await page.getByRole('button', { name: 'Restaurar dados de demonstração' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Visão geral' })).toBeVisible()
})

test('sem IndexedDB o aplicativo abre com a demonstração e avisa que não consegue guardar', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true }) })
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Visão geral' })).toBeVisible()
  await irPara(page, 'Premissas')
  const tarifa = page.getByLabel('Tarifa leve (R$)')
  await tarifa.fill('10'); await tarifa.press('Tab')
  await expect(page.getByText(/Não foi possível guardar suas alterações/)).toBeVisible({ timeout: 10_000 })
})

test('backup: baixa o arquivo e a restauração devolve exatamente os dados de antes', async ({ page }) => {
  await abrir(page)
  await verComo(page, 'u1')
  await irPara(page, 'Auditoria e acessos')
  const baixando = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Baixar backup' }).click()
  const arquivo = await baixando
  expect(arquivo.suggestedFilename()).toMatch(/^planejamento-backup-\d{4}-\d{2}-\d{2}\.json$/)
  const caminho = await arquivo.path()
  await irPara(page, 'Premissas')
  const tarifa = page.getByLabel('Tarifa leve (R$)')
  await tarifa.fill('11'); await tarifa.press('Tab')
  await expect(tarifa).toHaveValue('11,00')
  await irPara(page, 'Auditoria e acessos')
  await page.locator('input[type=file][accept=".json"]').setInputFiles(caminho)
  await expect(page.getByText('Substituir os dados atuais por este backup?')).toBeVisible()
  await page.getByRole('button', { name: 'Substituir pelos dados do backup' }).click()
  await expect(page.locator('.toast', { hasText: 'Backup restaurado.' })).toBeVisible()
  await irPara(page, 'Premissas')
  await expect(page.getByLabel('Tarifa leve (R$)')).toHaveValue('9,50')
})

test('backup inválido é recusado com o motivo e não altera nada', async ({ page }) => {
  await abrir(page)
  await irPara(page, 'Auditoria e acessos')
  await page.locator('input[type=file][accept=".json"]').setInputFiles({ name: 'lixo.json', mimeType: 'application/json', buffer: Buffer.from('isto não é json') })
  await expect(page.locator('.toast', { hasText: 'não é um JSON válido' })).toBeVisible()
  await page.locator('input[type=file][accept=".json"]').setInputFiles({ name: 'outro.json', mimeType: 'application/json', buffer: Buffer.from('{"qualquer":"coisa"}') })
  await expect(page.locator('.toast', { hasText: 'não é um backup deste sistema' })).toBeVisible()
  await expect(page.getByText('Substituir os dados atuais por este backup?')).toBeHidden()
})

test('praça nova só entra a partir do mês de entrada e a saída antes da entrada é recusada', async ({ page }) => {
  await abrir(page)
  await irPara(page, 'Receita e tarifa')
  const form = page.locator('form', { hasText: 'Adicionar praça' })
  await form.getByLabel('Nome').fill('Praça 4 - Nova')
  await form.getByLabel('Município', { exact: true }).fill('Mogi Mirim')
  await form.getByLabel('VDM').fill('9000')
  await form.getByLabel('Entra em').fill('2029-01')
  await form.getByRole('button', { name: 'Adicionar praça' }).click()
  await expect(page.getByRole('cell', { name: 'Praça 4 - Nova' })).toBeVisible()
  await irPara(page, 'Visão geral')
  await expect(page.locator('.tit-fatos')).toContainText('R$ 71,5 mi') // 2027 não mudou
  await irPara(page, 'Receita e tarifa')
  await page.getByLabel('Saída da Praça 4 - Nova').fill('2028-06')
  await expect(page.locator('.toast', { hasText: 'não pode ser anterior à entrada' })).toBeVisible()
})

test('importação lê um arquivo .xlsx exportado pelo próprio sistema', async ({ page }) => {
  await abrir(page)
  await irPara(page, 'DRE')
  const baixando = page.waitForEvent('download')
  await page.getByRole('button', { name: /Excel \(\.xlsx\)/ }).click()
  const caminho = await (await baixando).path()
  await irPara(page, 'Importações')
  await page.locator('input[type=file][accept*=".xlsx"]').setInputFiles(caminho)
  await expect(page.getByLabel('Conteúdo')).toHaveValue(/Receita;/)
})

test('comparar versões mostra o que mudou nas premissas', async ({ page }) => {
  await abrir(page)
  await irPara(page, 'Versões e aprovações')
  await expect(page.getByRole('heading', { name: 'O que mudou entre A e B' })).toBeVisible()
  await expect(page.getByRole('row', { name: /Tarifa leve/ })).toBeVisible()
})

test('cada tela tem endereço próprio: o link abre a tela e o botão Voltar do navegador funciona', async ({ page }) => {
  await page.goto('/#/dre')
  await expect(page.getByRole('heading', { level: 1, name: 'DRE', exact: true })).toBeVisible()
  await nav(page, 'Fluxo de caixa').click()
  await expect(page).toHaveURL(/#\/fluxo$/)
  await nav(page, 'Balanço').click()
  await expect(page).toHaveURL(/#\/balanco$/)
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Fluxo de caixa', exact: true })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'DRE', exact: true })).toBeVisible()
})

test('endereço de tela inexistente cai no Painel, sem quebrar', async ({ page }) => {
  await page.goto('/#/nao-existe')
  await expect(page.getByRole('heading', { level: 1, name: 'Visão geral' })).toBeVisible()
})

test('a cascata da DRE termina no resultado líquido e a do Fluxo no saldo final', async ({ page }) => {
  await abrir(page)
  await irPara(page, 'DRE')
  await expect(page.getByRole('img', { name: /Da receita ao resultado líquido em 2027.*Resultado líquido: 39,4 mi/ })).toBeVisible()
  await irPara(page, 'Fluxo de caixa')
  await expect(page.getByRole('img', { name: /Caixa em 2027.*Saldo final: 8,8 mi/ })).toBeVisible()
})

test('Opex: lança os 12 meses só pelo teclado e a seleção mostra contagem, média e soma', async ({ page }) => {
  await abrir(page)
  await irPara(page, 'Opex')
  await page.getByLabel('Materiais de sinalização, jan/27').click()
  for (let i = 0; i < 12; i++) { await page.keyboard.type(String(280 + i)); await page.keyboard.press('Tab') }
  await expect(page.getByLabel('Materiais de sinalização, dez/27')).toHaveValue('291')
  expect(await page.locator('.g tr', { hasText: 'Materiais de sinalização' }).locator('input').evaluateAll((x) => x.map((i) => Number((i as HTMLInputElement).value)))).toEqual(Array.from({ length: 12 }, (_, i) => 280 + i))
  await page.getByLabel('Manutenção de pavimento, mar/27').click()
  await page.keyboard.press('Shift+ArrowRight'); await page.keyboard.press('Shift+ArrowDown')
  await expect(page.locator('.g-calculo')).toContainText('Células 4')
  await expect(page.locator('.g-calculo')).toContainText('Soma 1.887')
})

test('Simulador: a árvore mostra o efeito em cada etapa e o Balanço mostra as duas barras do mesmo tamanho', async ({ page }) => {
  await abrir(page)
  await irPara(page, 'Simulador')
  await expect(page.locator('.no-var')).toHaveCount(0) // sem mudança, sem variação
  await page.locator('input[type=range]').first().fill('-0.1')
  await expect(page.locator('.no', { hasText: 'Tráfego' })).toContainText('−10,0%')
  await expect(page.locator('.no', { hasText: 'EBITDA' }).locator('.no-var')).toContainText('−')
  await irPara(page, 'Balanço')
  const largura = async (i: number) => (await page.locator('.comp-barra').nth(i).locator('span').last().evaluate((e) => e.getBoundingClientRect().right))
  expect(Math.abs((await largura(0)) - (await largura(1)))).toBeLessThan(2)
})

test('previsão: rever um mês da receita recalcula os demonstrativos; o realizado não aceita edição', async ({ page }) => {
  await abrir(page)
  await irPara(page, 'Previsão')
  const grade = page.getByRole('table', { name: /Direcionadores da previsão/ })
  await expect(grade.getByRole('textbox', { name: /Receita de pedágio, jun\/27/ })).toHaveCount(0)
  const lucro = page.getByRole('row', { name: /^Resultado líquido/ }).last()
  const antes = await lucro.innerText()
  const cel = grade.getByRole('textbox', { name: 'Receita de pedágio, set/27' })
  await cel.fill('20000'); await cel.press('Tab')
  await expect(page.getByText('1 mês revisto.')).toBeVisible()
  await expect.poll(() => lucro.innerText()).not.toBe(antes)
  await expect(page.getByText('Balanço fecha')).toBeVisible()
  await page.getByRole('button', { name: 'Descartar revisões' }).click()
  await expect.poll(() => lucro.innerText()).toBe(antes)
})

test('carga do realizado: recusa total e mês futuro com motivo, e o valor chega ao Orçado x real', async ({ page }) => {
  await abrir(page)
  await irPara(page, 'Importações')
  await page.getByRole('button', { name: 'Realizado do ano por linha' }).click()
  await page.getByLabel('Conteúdo').fill('linha;mes;valor\n3.4.01;2027-01;9999\nDRE910;2027-01;1\n3.4.01;2027-09;5')
  await page.getByRole('button', { name: 'Validar' }).click()
  await expect(page.getByRole('heading', { name: 'Rejeitados: 2' })).toBeVisible()
  await expect(page.getByText(/Totais são sempre calculados/)).toBeVisible()
  await page.getByRole('button', { name: 'Importar registros válidos' }).click()
  await expect(page.locator('.toast', { hasText: '1 registro(s) aplicados' })).toBeVisible()
  await irPara(page, 'Orçado x real')
  await page.locator('.tit label', { hasText: 'Mês' }).locator('select').selectOption('0')
  await expect(page.getByRole('cell', { name: '9.999', exact: true })).toBeVisible()
})

test('análise livre: o total bate com a DRE, compara com o realizado e a área só vê os seus centros de custo', async ({ page }) => {
  await abrir(page)
  await irPara(page, 'Análise livre')
  await expect(page.getByRole('row', { name: /^Total/ })).toContainText('89.894') // custos de 2027 na DRE
  await page.getByLabel('Realizado', { exact: true }).check()
  await expect(page.getByRole('columnheader', { name: 'Realizado' })).toBeVisible()
  await expect(page.getByText('entram só os meses que já aconteceram')).toBeVisible()
  await verComo(page, 'u2')
  await expect(page.getByRole('row', { name: /2100/ })).toBeVisible()
  await expect(page.getByRole('row', { name: /4100/ })).toHaveCount(0)
  await expect(page.getByLabel('Medida')).toHaveCount(0) // receita é dos demonstrativos
})

test('gráfico próprio: cria, continua depois de recarregar e some para quem não vê demonstrativos', async ({ page }) => {
  await abrir(page)
  await page.getByRole('button', { name: 'Criar gráfico' }).click()
  await expect(page.getByRole('button', { name: 'Pôr na Visão geral' })).toBeDisabled()
  expect((await page.getByRole('dialog').boundingBox())!.y).toBe(0) // a gaveta encosta no topo
  await page.getByLabel('Nome').fill('Meu EBITDA')
  await page.getByLabel('2ª linha, se quiser comparar').selectOption('DRE900')
  await page.getByRole('button', { name: 'Pôr na Visão geral' }).click()
  await expect(page.getByRole('heading', { name: 'Meu EBITDA' })).toBeInViewport() // a tela vai até o gráfico novo
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Meu EBITDA' })).toBeVisible()
  await verComo(page, 'u2')
  await expect(page.getByRole('heading', { name: 'Meu EBITDA' })).toHaveCount(0)
  await verComo(page, 'u1')
  await page.getByRole('button', { name: 'Apagar Meu EBITDA' }).click()
  await expect(page.getByRole('heading', { name: 'Meu EBITDA' })).toHaveCount(0)
})

test('metas: encontra quanto cada premissa precisa mudar e avisa quando não alcança', async ({ page }) => {
  await abrir(page)
  await irPara(page, 'Sensibilidade e metas')
  await page.getByRole('button', { name: 'Buscar', exact: true }).click()
  const caminhos = page.getByRole('list', { name: 'Caminhos para a meta' })
  await expect(caminhos.getByRole('listitem').filter({ hasText: 'Tráfego' })).toContainText('+')
  await expect(caminhos.getByRole('listitem').filter({ hasText: 'Custo dos investimentos' })).toContainText('Não chega lá')
})

test('apresentação: avança com o teclado e termina no último quadro', async ({ page }) => {
  await abrir(page)
  await irPara(page, 'Apresentação')
  await page.keyboard.press('ArrowRight')
  await expect(page.getByText('2 de 10')).toBeVisible()
  await expect(page.getByRole('heading', { name: /receita de R\$ 173,6 mi/ })).toBeVisible()
  await page.keyboard.press('End')
  await expect(page.getByRole('button', { name: 'Próximo' })).toBeDisabled()
})
