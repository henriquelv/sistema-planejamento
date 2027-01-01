// Analisar: a pessoa monta a pergunta em uma frase; a conclusão, o gráfico e a tabela respondem.
import { DIMENSOES, type Dimensao, type Medida } from '../src/dominio/analise'
import { fmt, fmtPct, nomeMes, semQuebra } from '../src/analise/format'
import { reais } from '../src/analise/alertas'
import { baixarXlsx } from '../src/exportar/baixar'
import { cascata, colunas as desenharColunas } from '../design-system/graficos'
import { ic } from '../design-system/icones'
import { barras, el, esc, natureza, seletor } from '../design-system/pecas'
import type { App } from './app'
import { $, ligarAbre, mi } from './blocos'
import { nomeDe as nomeDaLinha } from './contas'
import { analisar, type Visao } from './regras'

const NOME: Partial<Record<Dimensao, string>> = { rubrica: 'tipo de custo', conta: 'conta', cc: 'centro de custo', praca: 'praça', canal: 'forma de cobrança', ano: 'ano', trimestre: 'trimestre', mes: 'mês' }
const POR_PAGINA = 300, NADA = '-', NO_GRAFICO = 8, TEMPO = ['ano', 'trimestre', 'mes']
let medida: Medida = 'custo', linha: Dimensao = 'cc', dentro: Dimensao | typeof NADA = 'conta', coluna: Dimensao | typeof NADA = 'trimestre', ano = 0, visao: Visao = 'orcado'

export function telaAnalisar(app: App, s: HTMLElement) {
  const { c } = app, anos = Array.from({ length: Math.floor(c.plano.meses / 12) }, (_, i) => c.ano0 + i)
  if (!c.macro) medida = 'custo'
  if (ano && !anos.includes(ano)) ano = 0
  // A pergunta fica na faixa de abertura e a resposta é a conclusão da tela.
  const topo = app.cabeca('Analisar', ''), resposta = $('.frase', topo), pergunta = el('<div class="frase-montada"></div>'), q = el('<div class="g"><article class="rm-painel rm-cartao" id="a-graf"></article><div class="rm-painel"><div id="a-saida"></div></div></div>'); resposta.setAttribute('aria-live', 'polite'); topo.append(pergunta); s.append(topo, q)
  const nomeDe = (d: Dimensao | typeof NADA, chave: string) => (d === 'rubrica' ? nomeDaLinha(chave) : chave)
  let quantas = POR_PAGINA

  const pintar = () => {
    const dims = DIMENSOES[medida].filter((d) => NOME[d]), usadas = (menos: string) => [linha, dentro, coluna].filter((d) => d !== menos)
    // Trocar de medida pode deixar para trás uma quebra que ela não tem.
    if (!dims.includes(linha)) linha = dims[0]
    if (dentro !== NADA && (!dims.includes(dentro) || dentro === linha)) dentro = dims.find((d) => d !== linha && d !== coluna)!
    if (coluna !== NADA && (!dims.includes(coluna) || coluna === linha || coluna === dentro)) coluna = NADA
    const escolha = (rotulo: string, valor: string, nada: string, aoMudar: (v: string) => void) => seletor({ rotulo, valor, opcoes: [...(nada ? [{ v: NADA, nome: nada }] : []), ...dims.filter((d) => !usadas(valor).includes(d)).map((d) => ({ v: d, nome: NOME[d]! }))], aoMudar: (v) => { aoMudar(v); quantas = POR_PAGINA; pintar() } })
    const palavra = (t: string) => el(`<span>${t}</span>`), genero = medida === 'receita' ? 'a' : 'os', ate = nomeMes(c.corte - 1)
    pergunta.replaceChildren(
      palavra('Quero ver'), ...(c.macro ? [seletor({ rotulo: 'O que somar', valor: medida, opcoes: [{ v: 'custo', nome: 'os custos' }, { v: 'receita', nome: 'a receita' }], aoMudar: (v) => { medida = v as Medida; pintar() } })] : [palavra('os seus custos')]),
      seletor({ rotulo: 'Orçado ou realizado', valor: visao, opcoes: [{ v: 'orcado', nome: `orçad${genero}` }, { v: 'real', nome: `realizad${genero} até ${ate}` }, { v: 'dif', nome: `longe do orçado até ${ate}` }], aoMudar: (v) => { visao = v as Visao; quantas = POR_PAGINA; pintar() } }),
      palavra('por'), escolha('Linhas', linha, '', (v) => { linha = v as Dimensao }), palavra('e, dentro, por'), escolha('Dentro de cada linha', dentro, 'nada mais', (v) => { dentro = v as Dimensao }),
      palavra('lado a lado por'), escolha('Colunas', coluna, 'nada mais', (v) => { coluna = v as Dimensao }),
      palavra('em'), visao !== 'orcado' ? palavra(String(c.ano0)) : seletor({ rotulo: 'Ano', icone: 'calendario', valor: String(ano || c.ano0), opcoes: [...anos.map((a) => ({ v: String(a), nome: String(a) })), { v: '-1', nome: `todos os ${anos.length} anos` }].slice(0, anos.length > 1 ? undefined : 1), aoMudar: (v) => { ano = Number(v); pintar() } }))
    responder()
  }
  const responder = () => {
    const doAno = visao !== 'orcado' ? c.ano0 : ano === -1 ? null : ano || c.ano0, linhas = [linha, ...(dentro === NADA ? [] : [dentro])], t = analisar(c, { medida, linhas, coluna: coluna === NADA ? null : coluna, ano: doAno, visao }), saida = $('#a-saida', q), graf = $('#a-graf', q)
    graf.hidden = !t.linhas.length
    if (!t.linhas.length) { resposta.textContent = `Nada para somar em ${doAno ?? 'nenhum ano'}`; saida.innerHTML = `<div class="rm-vazio">${ic('semdados', 32)}<p>Escolha outro ano ou outra quebra.</p></div>`; return }
    const grupos = new Map<string, { valores: number[]; total: number; filhas: typeof t.linhas }>()
    for (const l of t.linhas) { const g = grupos.get(l.chaves[0]) ?? { valores: t.colunas.map(() => 0), total: 0, filhas: [] }; l.valores.forEach((v, i) => { g.valores[i] += v }); g.total += l.total; if (dentro !== NADA) g.filhas.push(l); grupos.set(l.chaves[0], g) }
    const lista = [...grupos], maior = lista.reduce((a, b) => (b[1].total > a[1].total ? b : a)), uma = t.colunas.length === 1, dif = visao === 'dif', ate = `até ${nomeMes(c.corte - 1)}`, quando = visao !== 'orcado' ? `${ate} de ${c.ano0}` : doAno ? `em ${doAno}` : `em ${anos.length} anos`
    const cel = (v: number) => (Math.abs(v) < 0.5 ? '<span class="t-2">0</span>' : fmt(v)), parte = (v: number) => (dif ? '' : `<td class="parte">${fmtPct(v / t.total)}</td>`)
    const corpo = lista.slice(0, quantas).map(([nome, g], i) => `<tr class="total"><th scope="row">${g.filhas.length ? `<button type="button" class="abre" aria-expanded="false" data-abre="g${i}">${ic('adiante', 14)}${esc(nomeDe(linha, nome))}</button>` : esc(nomeDe(linha, nome))}</th>${uma ? '' : g.valores.map((v) => `<td>${cel(v)}</td>`).join('')}<td>${cel(g.total)}</td>${parte(g.total)}</tr>${g.filhas.map((l) => `<tr class="filha" data-pai="g${i}" hidden><th scope="row">${esc(nomeDe(dentro, l.chaves[1]))}</th>${uma ? '' : l.valores.map((v) => `<td>${cel(v)}</td>`).join('')}<td>${cel(l.total)}</td>${parte(l.total)}</tr>`).join('')}`).join('')
    const nome = nomeDe(linha, maior[0]).replace(/^\d{4} (?=\D)/, '') // na frase o centro de custo vai sem o código
    // Na diferença o que interessa é o lado ruim: custo que passou ou receita que faltou.
    const ruim = medida === 'custo' ? maior : lista.reduce((a, b) => (b[1].total < a[1].total ? b : a)), lado = (v: number) => `${semQuebra(reais(Math.abs(v)))} ${v > 0 ? 'acima' : 'abaixo'} do orçado`, curto = (n: string) => nomeDe(linha, n).replace(/^\d{4} (?=\D)/, '')
    const orcado = visao === 'orcado' ? ' orçados' : ' realizados'
    resposta.textContent = dif ? (ruim[1].total * (medida === 'custo' ? 1 : -1) < 0.5 ? `Nada ${medida === 'custo' ? 'passou' : 'ficou abaixo'} do orçado ${quando}` : `${curto(ruim[0])}: ${lado(ruim[1].total)} ${quando}`) : lista.length === 1 ? `${nome}: ${semQuebra(reais(t.total))}${orcado} ${quando}` : `${nome} é o maior: ${semQuebra(reais(maior[1].total))} de ${semQuebra(reais(t.total))}${orcado} ${quando}`
    desenhar(graf, lista.map(([n, g]) => ({ nome: curto(n), chave: n, valor: g.total })), t.total, quando, doAno === c.ano0)
    saida.innerHTML = `<div class="sub dem"><h2 class="t-destaque">Linha a linha</h2><button type="button" class="rm-bt neutro" id="a-xlsx">${ic('baixar', 18)}Excel</button></div>
      <div class="rm-rola"><table class="rm-tabela serie pivo"><thead><tr><th scope="col">R$ mil</th>${uma ? '' : t.colunas.map((k) => `<th scope="col">${esc(nomeDe(coluna, k))}</th>`).join('')}<th scope="col">Total</th>${dif ? '' : '<th scope="col">Parte</th>'}</tr></thead><tbody>${corpo}<tr class="total soma"><th scope="row">Total</th>${uma ? '' : t.totais.map((v) => `<td>${cel(v)}</td>`).join('')}<td>${cel(t.total)}</td>${dif ? '' : '<td></td>'}</tr></tbody></table></div><p class="t-legenda t-2">Valores em R$ mil${dif ? ', realizado menos orçado' : ''}.</p>`
    if (lista.length > quantas) { const b = el<HTMLButtonElement>(`<button type="button" class="rm-bt neutro pequeno" style="margin-top:12px">Mostrar mais ${Math.min(POR_PAGINA, lista.length - quantas)} de ${fmt(lista.length - quantas)}</button>`); b.onclick = () => { quantas += POR_PAGINA; responder() }; saida.append(b) }
    ligarAbre(saida)
    $('#a-xlsx', saida).onclick = () => app.tentar(() => baixarXlsx(`analise-${medida}-${visao}-${doAno ?? 'todos'}.xlsx`, [{ nome: 'Análise', linhas: [[...linhas.map((d) => NOME[d]!), ...(uma ? [] : t.colunas.map((k) => nomeDe(coluna, k))), 'Total (R$ mil)'], ...t.linhas.map((l) => [...l.chaves.map((k, i) => nomeDe(linhas[i], k)), ...(uma ? [] : l.valores), l.total])] }]))
  }
  /** O gráfico segue a pergunta: diferença em cascata, tempo em colunas e o resto em barras, da maior à menor. */
  const desenhar = (r: HTMLElement, itens: { nome: string; chave: string; valor: number }[], total: number, quando: string, doAnoAtual: boolean) => {
    const dif = visao === 'dif', tempo = TEMPO.includes(linha), fixos = tempo || itens.length <= NO_GRAFICO ? itens : [...itens].sort((a, b) => Math.abs(b.valor) - Math.abs(a.valor)).slice(0, NO_GRAFICO - 1).sort((a, b) => b.valor - a.valor), resto = total - fixos.reduce((t, x) => t + x.valor, 0), vistos = fixos.length < itens.length ? [...fixos, { nome: `Outros ${itens.length - fixos.length}`, chave: '', valor: resto }] : fixos
    // No orçado do ano em curso, o contorno já vai cheio até onde se realizou.
    const jaFoi = visao === 'orcado' && doAnoAtual && !tempo ? analisar(c, { medida, linhas: [linha], coluna: null, ano: c.ano0, visao: 'real' }) : null, feito = (x: (typeof vistos)[number]) => { if (!jaFoi) return undefined; const r = (k: string) => jaFoi.linhas.find((l) => l.chaves[0] === k)?.total ?? 0; return (x.chave ? r(x.chave) : jaFoi.total - fixos.reduce((t, f) => t + r(f.chave), 0)) / x.valor }
    r.innerHTML = `<header><div><h3>${dif ? `O que ficou longe do orçado, por ${NOME[linha]}?` : medida === 'receita' ? `De onde vem a receita, por ${NOME[linha]}?` : `Onde estão os custos, por ${NOME[linha]}?`}</h3><p class="resposta">${dif ? (Math.abs(total) < 0.5 ? 'No total, igual ao orçado' : `No total, ${esc(mi(Math.abs(total)))} ${total > 0 ? 'acima' : 'abaixo'} do orçado`) : `${esc(mi(total))} ${quando}`}${jaFoi ? `; ${fmt((jaFoi.total / total) * 100)}% já se realizaram até ${nomeMes(c.corte - 1)}` : ''}.</p></div>${dif ? '' : `<div class="rm-legenda">${visao === 'real' || jaFoi ? natureza('real') : ''}${visao === 'orcado' ? natureza('orcado') : ''}</div>`}</header><div></div>`
    const lugar = r.lastElementChild as HTMLElement
    if (dif) { const o = analisar(c, { medida, linhas: [linha], coluna: null, ano: c.ano0, visao: 'real' }).total - total; cascata(lugar, [{ rotulo: 'Orçado', valor: o, total: true, natureza: 'orcado' }, ...vistos.filter((x) => Math.abs(x.valor) > 0.05).map((x) => ({ rotulo: x.nome, valor: x.valor, ajuda: (x.valor > 0) === (medida === 'receita') })), { rotulo: 'Realizado', valor: o + total, total: true, natureza: 'real' }], { fmt: mi, titulo: 'Do orçado ao realizado' }) }
    else if (tempo) desenharColunas(lugar, vistos.map((x) => ({ rotulo: x.nome, valor: x.valor, natureza: visao === 'real' ? 'real' : 'orcado' })), { fmt: mi, titulo: 'Valor no tempo', nomeBase: '', altura: 260 })
    else lugar.innerHTML = barras(vistos.map((x) => ({ ...x, natureza: visao === 'real' ? 'real' : 'orcado', cheio: feito(x), parte: fmtPct(x.valor / total) })), mi)
  }
  pintar()
}
