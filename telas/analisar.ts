// Analisar: a pessoa monta a pergunta em uma frase e a tabela responde.
import { DIMENSOES, type Dimensao, type Medida } from '../src/dominio/analise'
import { fmt, fmtPct, semQuebra } from '../src/analise/format'
import { reais } from '../src/analise/alertas'
import { baixarXlsx } from '../src/exportar/baixar'
import { ic } from '../design-system/icones'
import { el, esc, seletor } from '../design-system/pecas'
import type { App } from './app'
import { $, ligarAbre } from './blocos'
import { nomeDe as nomeDaLinha } from './contas'
import { analisar } from './regras'

const NOME: Partial<Record<Dimensao, string>> = { rubrica: 'tipo de custo', conta: 'conta', cc: 'centro de custo', praca: 'praça', canal: 'forma de cobrança', ano: 'ano', trimestre: 'trimestre', mes: 'mês' }
const POR_PAGINA = 300, NADA = '-'
let medida: Medida = 'custo', linha: Dimensao = 'cc', dentro: Dimensao | typeof NADA = 'conta', coluna: Dimensao | typeof NADA = 'trimestre', ano = 0

export function telaAnalisar(app: App, s: HTMLElement) {
  const { c } = app, anos = Array.from({ length: Math.floor(c.plano.meses / 12) }, (_, i) => c.ano0 + i)
  if (!c.macro) medida = 'custo'
  if (ano && !anos.includes(ano)) ano = 0
  // A pergunta fica na faixa de abertura e a resposta é a conclusão da tela.
  const topo = app.cabeca('Analisar', ''), resposta = $('.frase', topo), pergunta = el('<div class="frase-montada"></div>'), q = el('<div class="rm-painel"><div id="a-saida"></div></div>'); resposta.setAttribute('aria-live', 'polite'); topo.append(pergunta); s.append(topo, q)
  const nomeDe = (d: Dimensao | typeof NADA, chave: string) => (d === 'rubrica' ? nomeDaLinha(chave) : chave)
  let quantas = POR_PAGINA

  const pintar = () => {
    const dims = DIMENSOES[medida].filter((d) => NOME[d]), usadas = (menos: string) => [linha, dentro, coluna].filter((d) => d !== menos)
    // Trocar de medida pode deixar para trás uma quebra que ela não tem.
    if (!dims.includes(linha)) linha = dims[0]
    if (dentro !== NADA && (!dims.includes(dentro) || dentro === linha)) dentro = dims.find((d) => d !== linha && d !== coluna)!
    if (coluna !== NADA && (!dims.includes(coluna) || coluna === linha || coluna === dentro)) coluna = NADA
    const escolha = (rotulo: string, valor: string, nada: string, aoMudar: (v: string) => void) => seletor({ rotulo, valor, opcoes: [...(nada ? [{ v: NADA, nome: nada }] : []), ...dims.filter((d) => !usadas(valor).includes(d)).map((d) => ({ v: d, nome: NOME[d]! }))], aoMudar: (v) => { aoMudar(v); quantas = POR_PAGINA; pintar() } })
    const palavra = (t: string) => el(`<span>${t}</span>`)
    pergunta.replaceChildren(
      palavra('Quero ver'), ...(c.macro ? [seletor({ rotulo: 'O que somar', valor: medida, opcoes: [{ v: 'custo', nome: 'os custos' }, { v: 'receita', nome: 'a receita' }], aoMudar: (v) => { medida = v as Medida; pintar() } })] : [palavra('os seus custos')]),
      palavra('por'), escolha('Linhas', linha, '', (v) => { linha = v as Dimensao }), palavra('e, dentro, por'), escolha('Dentro de cada linha', dentro, 'nada mais', (v) => { dentro = v as Dimensao }),
      palavra('lado a lado por'), escolha('Colunas', coluna, 'nada mais', (v) => { coluna = v as Dimensao }),
      palavra('em'), seletor({ rotulo: 'Ano', icone: 'calendario', valor: String(ano || c.ano0), opcoes: [...anos.map((a) => ({ v: String(a), nome: String(a) })), { v: '-1', nome: `todos os ${anos.length} anos` }].slice(0, anos.length > 1 ? undefined : 1), aoMudar: (v) => { ano = Number(v); pintar() } }))
    responder()
  }
  const responder = () => {
    const doAno = ano === -1 ? null : ano || c.ano0, linhas = [linha, ...(dentro === NADA ? [] : [dentro])], t = analisar(c, { medida, linhas, coluna: coluna === NADA ? null : coluna, ano: doAno }), saida = $('#a-saida', q)
    if (!t.linhas.length) { resposta.textContent = `Nada para somar em ${doAno ?? 'nenhum ano'}`; saida.innerHTML = `<div class="rm-vazio">${ic('semdados', 32)}<p>Escolha outro ano ou outra quebra.</p></div>`; return }
    const grupos = new Map<string, { valores: number[]; total: number; filhas: typeof t.linhas }>()
    for (const l of t.linhas) { const g = grupos.get(l.chaves[0]) ?? { valores: t.colunas.map(() => 0), total: 0, filhas: [] }; l.valores.forEach((v, i) => { g.valores[i] += v }); g.total += l.total; if (dentro !== NADA) g.filhas.push(l); grupos.set(l.chaves[0], g) }
    const lista = [...grupos], maior = lista.reduce((a, b) => (b[1].total > a[1].total ? b : a)), uma = t.colunas.length === 1, quando = doAno ? `em ${doAno}` : `em ${anos.length} anos`
    const cel = (v: number) => (Math.abs(v) < 0.5 ? '<span class="t-2">0</span>' : fmt(v)), parte = (v: number) => `<td class="parte"><i style="--p:${Math.max(0, (v / t.total) * 100).toFixed(1)}%"></i><span>${fmtPct(v / t.total)}</span></td>`
    const corpo = lista.slice(0, quantas).map(([nome, g], i) => `<tr class="total"><th scope="row">${g.filhas.length ? `<button type="button" class="abre" aria-expanded="false" data-abre="g${i}">${ic('adiante', 14)}${esc(nomeDe(linha, nome))}</button>` : esc(nomeDe(linha, nome))}</th>${uma ? '' : g.valores.map((v) => `<td>${cel(v)}</td>`).join('')}<td>${cel(g.total)}</td>${parte(g.total)}</tr>${g.filhas.map((l) => `<tr class="filha" data-pai="g${i}" hidden><th scope="row">${esc(nomeDe(dentro, l.chaves[1]))}</th>${uma ? '' : l.valores.map((v) => `<td>${cel(v)}</td>`).join('')}<td>${cel(l.total)}</td>${parte(l.total)}</tr>`).join('')}`).join('')
    const nome = nomeDe(linha, maior[0]).replace(/^\d{4} (?=\D)/, '') // na frase o centro de custo vai sem o código
    resposta.textContent = lista.length === 1 ? `${nome}: ${semQuebra(reais(t.total))} ${quando}` : `${nome} é o maior: ${semQuebra(reais(maior[1].total))} de ${semQuebra(reais(t.total))} ${quando}`
    saida.innerHTML = `<div class="sub dem"><h2 class="t-rotulo t-2">${medida === 'receita' ? 'Receita' : 'Custos'} por ${esc(NOME[linha]!)}, em R$ mil</h2><button type="button" class="rm-bt neutro" id="a-xlsx">${ic('baixar', 18)}Excel</button></div>
      <div class="rm-rola"><table class="rm-tabela serie pivo"><thead><tr><th scope="col">R$ mil</th>${uma ? '' : t.colunas.map((k) => `<th scope="col">${esc(nomeDe(coluna, k))}</th>`).join('')}<th scope="col">Total</th><th scope="col">Parte</th></tr></thead><tbody>${corpo}<tr class="total soma"><th scope="row">Total</th>${uma ? '' : t.totais.map((v) => `<td>${cel(v)}</td>`).join('')}<td>${cel(t.total)}</td><td></td></tr></tbody></table></div>`
    if (lista.length > quantas) { const b = el<HTMLButtonElement>(`<button type="button" class="rm-bt neutro pequeno" style="margin-top:12px">Mostrar mais ${Math.min(POR_PAGINA, lista.length - quantas)} de ${fmt(lista.length - quantas)}</button>`); b.onclick = () => { quantas += POR_PAGINA; responder() }; saida.append(b) }
    ligarAbre(saida)
    $('#a-xlsx', saida).onclick = () => app.tentar(() => baixarXlsx(`analise-${medida}-${doAno ?? 'todos'}.xlsx`, [{ nome: 'Análise', linhas: [[...linhas.map((d) => NOME[d]!), ...(uma ? [] : t.colunas.map((k) => nomeDe(coluna, k))), 'Total (R$ mil)'], ...t.linhas.map((l) => [...l.chaves.map((k, i) => nomeDe(linhas[i], k)), ...(uma ? [] : l.valores), l.total])] }]))
  }
  pintar()
}
