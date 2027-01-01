// O conjunto de números que toda tela recebe: plano, realizado e previsão de uma versão até o mês de corte.
import { calcularPlano, chaveCusto, gerarRealizado, type LinhaDetalhe, type Plano } from '../src/dominio/plano'
import type { Premissas } from '../src/dominio/premissas'
import { preverIntegrado } from '../src/dominio/projecao'
import { MES_CORTE } from '../src/dominio/importar'
import { NOME_CC } from '../src/dominio/usuarios'
import { reais } from '../src/analise/alertas'
import { semQuebra } from '../src/analise/format'
import { ALERTAS_EXEMPLO } from '../src/analise/tipos'
import { BALANCO, DRE, FLUXO, PARTES, serieMensal } from '../src/analise/relatorio'
import { ponteEbitda } from '../src/analise/pontes'
import type { RegraAlerta, Versao } from '../src/gestao/gestao'
import type { Degrau } from '../design-system/graficos'

/** Variação em relação à base; sobre o módulo, para uma despesa negativa que cresce não parecer melhora. */
export const dif = (v: number, base: number) => (base ? (v - base) / Math.abs(base) : 0)
/** A conclusão que abre uma tela: quanto a linha ficou longe do orçado, e para que lado (TL-20). */
export const desvioEmFrase = (nome: string, real: number, orc: number) => { const d = real - orc; return Math.abs(d) < 0.5 ? `${nome} ${nome.endsWith('s') ? 'iguais' : 'igual'} ao orçado` : `${nome} ${semQuebra(reais(Math.abs(d)))} ${d < 0 ? 'abaixo' : 'acima'} do orçado` }
/** O efeito de uma mudança; vazio quando ela não chega a meio mil reais. */
export const muda = (nome: string, v: number) => (Math.abs(v) < 0.5 ? '' : `${nome} ${v > 0 ? 'sobe' : 'cai'} ${semQuebra(reais(Math.abs(v)))}`)
/** Desvio que pede justificativa: 5% sobre o orçado (resposta 20 de docs/duvidas.md). */
export const LIMITE_DESVIO = 0.05
export const TODOS_CCS = Object.keys(NOME_CC)
export interface Contas { premissas: Premissas; plano: Plano; real: Plano; previsto: Plano; corte: number; ano0: number; regras: readonly RegraAlerta[]; ccs: readonly string[]; /** Vê os demonstrativos da empresa, não só os próprios centros de custo. */ macro: boolean }
export function contasDe(premissas: Premissas, { corte = MES_CORTE, regras = ALERTAS_EXEMPLO, ccs = TODOS_CCS, macro = true }: Partial<Pick<Contas, 'corte' | 'regras' | 'ccs' | 'macro'>> = {}): Contas {
  const plano = calcularPlano(premissas), real = gerarRealizado(premissas, 12, corte)
  return { premissas, plano, real, previsto: preverIntegrado(plano, real, corte), corte, ano0: premissas.anoInicial, regras, ccs, macro }
}

const soma = (s: readonly number[]) => s.reduce((a, b) => a + b, 0)
const LINHAS = new Map([...DRE, ...FLUXO, ...BALANCO].map((l) => [l.cod, l]))
export const linhaDe = (cod: string) => LINHAS.get(cod)!
export const nomeDe = (cod: string) => LINHAS.get(cod)?.rotulo ?? cod
/** Valor de uma linha nos meses [de, fim): movimento soma, saldo pega a ponta e a margem é refeita sobre os totais. */
export function valorDe(p: Plano, cod: string, de: number, fim: number): number {
  const l = LINHAS.get(cod)!
  if (l.anual === 'pct') { const liq = valorDe(p, 'DRE100', de, fim) - valorDe(p, 'DRE130', de, fim); return liq ? valorDe(p, 'DRE910', de, fim) / liq : NaN }
  const s = serieMensal(p, l)
  return l.anual === 'soma' ? soma(s.slice(de, fim)) : s[l.anual === 'primeiro' ? de : fim - 1]
}
/** Linhas que formam um total, com o sinal que entram nele e sem as zeradas. Total de uma parte só abre direto nas partes dela. */
export const partesNoPeriodo = (p: Plano, cod: string, de: number, fim: number): { cod: string; nome: string; v: number }[] => { const q = partesDiretas(p, cod, de, fim); return q.length === 1 && PARTES[q[0].cod] ? partesNoPeriodo(p, q[0].cod, de, fim) : q }
const partesDiretas = (p: Plano, cod: string, de: number, fim: number) => (PARTES[cod] ?? []).map((c) => { const q = c.replace('-', ''); return { cod: q, nome: nomeDe(q), v: valorDe(p, q, de, fim) * (c[0] === '-' ? -1 : 1) } }).filter((x) => Math.abs(x.v) > 0.5)

/** Do início até `fim`, como no gráfico do Painel: o 1º ano é realizado e projetado, os seguintes são os do plano. */
export function naFaixa(c: Contas, cod: string, fim: number) {
  const trechos = [[c.previsto, 0, Math.min(12, fim)], ...(fim > 12 ? [[c.plano, 12, fim]] : [])] as [Plano, number, number][], m = new Map<string, { cod: string; nome: string; v: number }>()
  for (const q of trechos.flatMap(([p, a, b]) => partesNoPeriodo(p, cod, a, b))) m.set(q.cod, { ...q, v: (m.get(q.cod)?.v ?? 0) + q.v })
  return { v: soma(trechos.map(([p, a, b]) => valorDe(p, cod, a, b))), partes: [...m.values()] }
}

export const OPEX = ['DRE212', 'DRE213', 'DRE214', 'DRE215', 'DRE216']
export const opexDe = (p: Plano, fim: number) => OPEX.reduce((t, c) => t + valorDe(p, c, 0, fim), 0)
export const folhasDe = (cod: string): string[] => (PARTES[cod] ? PARTES[cod].flatMap((c) => folhasDe(c.replace('-', ''))) : [cod])

/** Abre um degrau da ponte do EBITDA nas linhas que o formam. Custo que sobe tira resultado, por isso o sinal. */
export function abrirDegrau(c: Contas, rotulo: string): Degrau[] | null {
  const mapa: Record<string, [string[], 1 | -1]> = { Receita: [['DRE111', 'DRE112', 'DRE113'], 1], Tributos: [folhasDe('DRE130'), -1], Operação: [OPEX, -1], 'Custos contratuais': [folhasDe('DRE220'), -1] }
  const m = mapa[rotulo]
  if (!m) return null
  const [cods, sinal] = m, total = (p: Plano) => cods.reduce((t, q) => t + valorDe(p, q, 0, c.corte), 0)
  const partes = cods.map((q) => ({ rotulo: nomeDe(q).replace(/^Pedágio, (.)/, (_, l: string) => l.toUpperCase()), valor: valorDe(c.real, q, 0, c.corte) - valorDe(c.plano, q, 0, c.corte) })).filter((x) => Math.abs(x.valor) > 0.05)
  return [{ rotulo: 'Orçado', valor: total(c.plano), total: true }, ...partes.map((x) => ({ ...x, ajuda: x.valor * sinal > 0 })), { rotulo: 'Realizado', valor: total(c.real), total: true }]
}

/** Do resultado líquido orçado ao realizado: os efeitos do EBITDA e, depois dele, depreciação, juros e imposto. */
export function ponteDoResultado(c: Contas): Degrau[] {
  const d = (cod: string) => valorDe(c.real, cod, 0, c.corte) - valorDe(c.plano, cod, 0, c.corte), [ini, ...resto] = ponteEbitda(c.plano, c.real, 0, c.corte, 'Orçado', 'Realizado'), fim = resto.pop()!
  return [{ ...ini, valor: valorDe(c.plano, 'DRE900', 0, c.corte) }, ...[...resto, { rotulo: 'Depreciação', valor: -d('DRE300') }, { rotulo: 'Juros e rendimentos', valor: d('DRE700') + d('DRE800') }, { rotulo: 'IR e CSLL', valor: -d('DRE821') - d('DRE823') }].filter((x) => Math.abs(x.valor) > 0.05), { ...fim, valor: valorDe(c.real, 'DRE900', 0, c.corte) }]
}
/** O que a versão diz do ano `i`: orçamento é o orçado; previsão é o realizado até o corte e o projetado depois, até onde ela alcança (TL-22). */
export const planoDoAno = (v: Pick<Versao, 'tipo'>, c: Contas, i: number): Plano => (v.tipo === 'forecast' && (i + 1) * 12 <= c.previsto.meses ? c.previsto : c.plano)
/** A praça com a maior falta de receita até o corte; a diferença vem negativa quando falta. */
export const pracaMaisLonge = (c: Contas) => c.premissas.pracas.map((p, k) => ({ p, d: soma(c.real.receitaPraca[k].slice(0, c.corte)) - soma(c.plano.receitaPraca[k].slice(0, c.corte)) })).sort((a, b) => a.d - b.d)[0]

export interface Desvio { chave: string; conta: string; cc: string; nome: string; rubrica: string; orc: number; real: number; dif: number; /** Gastou mais de 5% acima do orçado. */ pede: boolean; linha: LinhaDetalhe; realizado: number[] }
/** Cada conta dos centros de custo visíveis, orçado contra realizado até o corte, do maior estouro à maior economia. */
export function desvios(c: Contas): Desvio[] {
  const porConta = new Map(c.real.detalheCustos.map((d) => [chaveCusto(d), d.valores]))
  return c.plano.detalheCustos.filter((d) => c.ccs.includes(d.cc)).map((d) => {
    const chave = chaveCusto(d), realizado = porConta.get(chave) ?? [], orc = soma(d.valores.slice(0, c.corte)), real = soma(realizado.slice(0, c.corte))
    return { chave, conta: d.conta, cc: d.cc, nome: d.nome, rubrica: d.rubrica, orc, real, dif: real - orc, pede: real > orc * (1 + LIMITE_DESVIO), linha: d, realizado }
  }).sort((a, b) => b.dif - a.dif)
}
/** Quantas contas bastam para explicar 80% do que passou do orçado (TL-24). Economia não entra. */
export function concentracao(ds: Pick<Desvio, 'dif'>[]) {
  const mais = ds.map((d) => d.dif).filter((v) => v > 0.5).sort((a, b) => b - a), total = soma(mais); let n = 0, s = 0
  while (n < mais.length && s < total * 0.8) s += mais[n++]
  return { n, de: mais.length, parte: total ? s / total : 0 }
}
