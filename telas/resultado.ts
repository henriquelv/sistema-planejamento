// Resultado: por que o EBITDA mudou, os três demonstrativos e para onde vai a receita.
import type { Plano } from '../src/dominio/plano'
import { fmt, fmtPct, mesCurto, nomeMes } from '../src/analise/format'
import { BALANCO, DRE, FLUXO, serieAnual, serieMensal } from '../src/analise/relatorio'
import { baixarXlsx } from '../src/exportar/baixar'
import { ic } from '../design-system/icones'
import { abas, el, esc, natureza, situacao } from '../design-system/pecas'
import type { App } from './app'
import { $, ligarAbre, limites, paraOndeVai, ponteDoEbitda, tabelaRubricas, type Rubrica } from './blocos'
import { desvios, folhasDe, linhaDe, nomeDe, valorDe, type Contas } from './contas'
import { chaveDesvio, justificativaDe } from './regras'

type Demo = 'dre' | 'fluxo' | 'balanco'
const NOMES: Record<Demo, string> = { dre: 'Resultado (DRE)', fluxo: 'Fluxo de caixa', balanco: 'Balanço' }
/** Linhas de cada demonstrativo, com as partes penduradas no total. Linha zerada no plano inteiro não aparece. */
function rubricas(c: Contas, d: Demo): Rubrica[] {
  const viva = (cod: string) => [c.plano, c.real].some((p) => serieMensal(p, linhaDe(cod)).some((v) => Math.abs(v) > 0.05)), com = (pai: string, cods: string[]): Rubrica[] => [{ cod: pai }, ...cods.filter(viva).map((cod) => ({ cod, pai }))]
  if (d === 'dre') return [...com('DRE100', folhasDe('DRE100')), ...com('DRE130', folhasDe('DRE130')), ...com('DRE200', folhasDe('DRE200')), { cod: 'DRE910' }, { cod: 'DRE300' }, ...com('DRE700', ['DRE501', ...folhasDe('DRE600')]), { cod: 'DRE810' }, { cod: 'DRE821' }, { cod: 'DRE823' }, { cod: 'DRE900' }, { cod: 'DRE920' }]
  if (d === 'fluxo') return FLUXO.filter((l) => l.total || viva(l.cod)).map((l) => ({ cod: l.cod }))
  return BALANCO.filter((l) => l.cod !== 'check' && (l.total || viva(l.cod))).map((l) => ({ cod: l.cod, grupo: l.grupo, ...(l.cod === 'emprestimosCurto' || l.cod === 'emprestimosLongo' ? { pai: 'emprestimos' } : {}) }))
}

interface Coluna { nome: string; de: number; fim: number; plano: Plano; tipo: 'real' | 'projetado' | 'orcado' }
function tabelaSerie(linhas: Rubrica[], colunas: Coluna[], grupos: { html: string; n: number }[]) {
  const t = el(`<div class="rm-rola"><table class="rm-tabela serie"><thead><tr><td></td>${grupos.map((g) => `<th scope="colgroup" colspan="${g.n}">${g.html}</th>`).join('')}</tr><tr><th scope="col">R$ mil</th>${colunas.map((k) => `<th scope="col">${esc(k.nome)}</th>`).join('')}</tr></thead><tbody>${linhas.map(({ cod, pai, grupo }) => { const filhas = linhas.some((l) => l.pai === cod); return `${grupo ? `<tr class="grupo"><th colspan="${colunas.length + 1}">${esc(grupo)}</th></tr>` : ''}<tr class="${pai ? 'filha' : linhaDe(cod).total ? 'total' : ''}"${pai ? ` data-pai="${pai}" hidden` : ''}><th scope="row">${filhas ? `<button type="button" class="abre" aria-expanded="false" data-abre="${cod}">${ic('adiante', 14)}${nomeDe(cod)}</button>` : nomeDe(cod)}</th>${colunas.map((k) => { const v = valorDe(k.plano, cod, k.de, k.fim); return `<td><button type="button" class="rm-numero" data-origem="${cod}" data-tipo="${k.tipo}" data-de="${k.de}" data-fim="${k.fim}" aria-haspopup="dialog">${cod === 'DRE920' ? fmtPct(v) : fmt(v)}</button></td>` }).join('')}</tr>` }).join('')}</tbody></table></div>`)
  ligarAbre(t)
  return t
}

function exportar(app: App) {
  const { plano, ano0 } = app.c, anos = Array.from({ length: Math.floor(plano.meses / 12) }, (_, i) => String(ano0 + i)), meses = Array.from({ length: plano.meses }, (_, i) => mesCurto(i, ano0))
  const folhas = ([['DRE', DRE], ['Fluxo de caixa', FLUXO], ['Balanço', BALANCO]] as const).flatMap(([nome, ls]) => [{ nome: `${nome} por ano`, linhas: [['R$ mil', ...anos], ...ls.map((l) => [l.rotulo, ...serieAnual(plano, l)])] }, { nome: `${nome} por mês`, linhas: [['R$ mil', ...meses], ...ls.map((l) => [l.rotulo, ...serieMensal(plano, l)])] }])
  baixarXlsx(`${app.v.nome.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-')}.xlsx`, folhas)
}

let demo: Demo = 'dre', periodo = 'ate'
export function telaResultado(app: App, s: HTMLElement) {
  const { c } = app, { ano0, corte } = c, ponte = ponteDoEbitda(c), vai = paraOndeVai(c), lim = limites(c)
  s.append(app.cabeca(`Resultado de ${ano0}`, { corte: true }), ponte.raiz)
  ponte.pintar()

  // Quantas contas de cada rubrica ainda esperam justificativa: o selo leva para Custos.
  const porRubrica = new Map<string, number>()
  for (const d of desvios(c)) if (d.pede && !justificativaDe(app.e, chaveDesvio(app.v.id, d.chave, ano0, corte))) for (const k of [d.rubrica, 'DRE200']) porRubrica.set(k, (porRubrica.get(k) ?? 0) + 1)
  const p = el(`<div class="rm-painel"><div class="sub dem"><div id="d-qual"></div><div id="d-quando"></div><button type="button" class="rm-bt neutro" id="d-xlsx">${ic('baixar', 18)}Excel</button></div><div id="d-tab"></div><p class="t-legenda t-2" id="d-pe"></p></div>`), lugar = $('#d-tab', p)
  const pintar = () => {
    const ls = rubricas(c, demo), anos = Math.floor(c.plano.meses / 12)
    const bate = (demo === 'balanco' ? c.plano.resultado.check : []).every((x) => Math.abs(x) < 0.01)
    $('#d-pe', p).innerHTML = demo === 'balanco' ? situacao(bate ? 'aprovado' : 'divergente', bate ? `Ativo e passivo conferem nos ${c.plano.meses} meses` : 'Ativo e passivo não conferem') : 'Valores em R$ mil'
    lugar.replaceChildren(periodo === 'ate' ? tabelaRubricas(c, ls, { cor: demo, estado: demo === 'dre' ? (cod) => { const n = porRubrica.get(cod); return n ? `<button type="button" class="como-selo" data-custos>${situacao('pendente', `${n} a justificar`)}</button>` : '' } : undefined })
      : periodo === 'mes' ? tabelaSerie(ls, [...Array.from({ length: 12 }, (_, i): Coluna => ({ nome: nomeMes(i), de: i, fim: i + 1, plano: c.previsto, tipo: i < corte ? 'real' : 'projetado' })), { nome: String(ano0), de: 0, fim: 12, plano: c.previsto, tipo: 'projetado' }], [{ html: natureza('real'), n: corte }, { html: natureza('projetado'), n: 13 - corte }])
        : tabelaSerie(ls, Array.from({ length: anos }, (_, i): Coluna => ({ nome: String(ano0 + i), de: i * 12, fim: i * 12 + 12, plano: c.plano, tipo: 'orcado' })), [{ html: natureza('orcado'), n: anos }]))
  }
  $('#d-qual', p).append(abas((Object.keys(NOMES) as Demo[]).map((v) => ({ v, nome: NOMES[v] })), { rotulo: 'Demonstrativo', valor: demo, aoMudar: (v) => { demo = v as Demo; pintar() } }))
  $('#d-quando', p).append(abas([{ v: 'ate', nome: `Até ${nomeMes(corte - 1)}` }, { v: 'mes', nome: 'Por mês' }, { v: 'ano', nome: 'Por ano' }], { rotulo: 'Período', valor: periodo, escolha: true, aoMudar: (v) => { periodo = v; pintar() } }))
  $('#d-xlsx', p).onclick = () => app.tentar(() => exportar(app))
  lugar.onclick = (e) => { if ((e.target as Element).closest('[data-custos]')) app.ir('custos') }
  s.append(p); pintar()

  const g = el('<div class="g g32"></div>'); g.append(vai.raiz, lim.raiz); s.append(g); vai.pintar(); lim.pintar()
}
