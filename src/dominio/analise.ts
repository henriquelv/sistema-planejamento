// Análise livre: receita e custos quebrados em fatos por mês, somados nas dimensões que a pessoa escolher (RF-36).
import type { Plano } from './plano'
import { NOME_CC } from './usuarios'

export type Dimensao = 'versao' | 'empresa' | 'ano' | 'trimestre' | 'mes' | 'rubrica' | 'conta' | 'cc' | 'praca' | 'canal'
export type Medida = 'receita' | 'custo'
/** `mes` é o índice no plano; os textos das dimensões de tempo saem de `rotuloDe`. */
export interface Fato { versao: string; empresa: string; ano: number; mes: number; rubrica: string; conta: string; cc: string; praca: string; canal: string; valor: number }

export const DIMENSOES: Record<Medida, Dimensao[]> = {
  custo: ['rubrica', 'conta', 'cc', 'ano', 'trimestre', 'mes', 'versao', 'empresa'],
  receita: ['praca', 'canal', 'ano', 'trimestre', 'mes', 'versao', 'empresa'],
}
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

export function fatosDe(plano: Plano, o: { medida: Medida; versao: string; empresa: string; ccs?: string[]; ate?: number }): Fato[] {
  const n = Math.min(o.ate ?? plano.meses, plano.meses), a0 = plano.premissas.anoInicial, r: Fato[] = []
  const vazio = { versao: o.versao, empresa: o.empresa, rubrica: '', conta: '', cc: '', praca: '', canal: '' }
  const por = (serie: readonly number[], dados: Partial<Fato>) => { for (let i = 0; i < n; i++) if (serie[i]) r.push({ ...vazio, ...dados, ano: a0 + Math.floor(i / 12), mes: i, valor: serie[i] }) }
  if (o.medida === 'custo') {
    for (const d of plano.detalheCustos) if (!o.ccs || o.ccs.includes(d.cc)) por(d.valores, { rubrica: d.rubrica, conta: d.nome, cc: `${d.cc} ${NOME_CC[d.cc] ?? ''}`.trim() })
    return r
  }
  const { DRE111: manual, DRE112: avi, DRE113: acess } = plano.resultado.dre
  plano.premissas.pracas.forEach((pr, k) => {
    // Os canais dividem a receita da praça na mesma proporção em todas: a premissa de participação é da concessão inteira.
    const parte = (c: readonly number[]) => plano.receitaPraca[k].map((v, i) => (v * c[i]) / (manual[i] + avi[i] || 1))
    por(parte(manual), { praca: pr.nome, canal: 'Cobrança manual' })
    por(parte(avi), { praca: pr.nome, canal: 'AVI e outros' })
  })
  por(acess, { praca: 'Sem praça', canal: 'Receitas acessórias' })
  return r
}

export function rotuloDe(f: Fato, d: Dimensao): string {
  if (d === 'mes') return `${MESES[f.mes % 12]}/${String(f.ano % 100).padStart(2, '0')}`
  if (d === 'trimestre') return `${Math.floor((f.mes % 12) / 3) + 1}º tri/${String(f.ano % 100).padStart(2, '0')}`
  return String(f[d])
}
const TEMPO: Dimensao[] = ['ano', 'trimestre', 'mes']

export interface Pedido { linhas: Dimensao[]; coluna: Dimensao | null; filtros: Partial<Record<Dimensao, string>> }
export interface Tabela { colunas: string[]; linhas: { chaves: string[]; valores: number[]; total: number }[]; totais: number[]; total: number }

export function pivotar(fatos: readonly Fato[], q: Pedido): Tabela {
  const filtros = Object.entries(q.filtros).filter(([, v]) => v) as [Dimensao, string][]
  const cols = new Map<string, number>(), lin = new Map<string, { chaves: string[]; ordem: number; por: Map<string, number>; total: number }>()
  for (const f of fatos) {
    if (filtros.some(([d, v]) => rotuloDe(f, d) !== v)) continue
    const c = q.coluna ? rotuloDe(f, q.coluna) : 'Total', chaves = q.linhas.map((d) => rotuloDe(f, d)), id = JSON.stringify(chaves)
    cols.set(c, Math.min(cols.get(c) ?? Infinity, f.mes))
    let l = lin.get(id)
    if (!l) lin.set(id, (l = { chaves, ordem: f.mes, por: new Map(), total: 0 }))
    l.ordem = Math.min(l.ordem, f.mes)
    l.por.set(c, (l.por.get(c) ?? 0) + f.valor); l.total += f.valor
  }
  // Tempo segue o calendário; versão e empresa seguem a ordem em que foram escolhidas; o resto vai do maior para o menor.
  const totalCol = (c: string) => [...lin.values()].reduce((t, l) => t + (l.por.get(c) ?? 0), 0)
  const colunas = [...cols.keys()]
  if (q.coluna && TEMPO.includes(q.coluna)) colunas.sort((a, b) => cols.get(a)! - cols.get(b)!)
  else if (q.coluna !== 'versao' && q.coluna !== 'empresa') colunas.sort((a, b) => totalCol(b) - totalCol(a))
  const grupo = new Map<string, number>()
  for (const l of lin.values()) grupo.set(l.chaves[0], (grupo.get(l.chaves[0]) ?? 0) + l.total)
  const tempo = q.linhas.map((d) => TEMPO.includes(d))
  const linhas = [...lin.values()].sort((a, b) => {
    if (a.chaves[0] !== b.chaves[0]) return tempo[0] ? a.ordem - b.ordem : grupo.get(b.chaves[0])! - grupo.get(a.chaves[0])!
    return tempo[1] ? a.ordem - b.ordem : b.total - a.total
  }).map((l) => ({ chaves: l.chaves, valores: colunas.map((c) => l.por.get(c) ?? 0), total: l.total }))
  return { colunas, linhas, totais: colunas.map(totalCol), total: linhas.reduce((t, l) => t + l.total, 0) }
}
