// Faixas de risco: sorteia as premissas incertas muitas vezes, recalcula o plano e mede com que frequência cada resultado acontece.
import { anosDe } from '../engine/longoprazo'
import { ALAVANCAS, aplicarCenario, NEUTRO, type Alavanca } from './cenario'
import { calcularPlano } from './plano'
import type { Premissas } from './premissas'

/** Desvio-padrão de cada alavanca, na mesma unidade do cenário. Zero deixa a premissa fixa. */
export type Incerteza = Partial<Record<Alavanca, number>>
export const INCERTEZA_INICIAL: Incerteza = Object.fromEntries(ALAVANCAS.map((a) => [a.id, a.passo]))
export const FAIXAS = [0.05, 0.25, 0.5, 0.75, 0.95] as const
export interface FaixaAno { base: number; /** Valores nos percentis de FAIXAS. */ p: number[] }
export interface ResultadoRisco { rodadas: number; anos: number; ebitda: FaixaAno[]; liquido: FaixaAno[]; caixa: FaixaAno[]; chanceCaptar: number[]; /** Captação total no período, ordenada, uma por rodada. */ captacao: number[]; captacaoBase: number }

/** Sorteio repetível: a mesma semente dá sempre o mesmo resultado. */
function sorteador(semente: number) {
  let s = semente >>> 0
  const u = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  return () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u())
}
export function percentil(ordenado: readonly number[], q: number) {
  const k = (ordenado.length - 1) * q, i = Math.floor(k)
  return ordenado[i] + (ordenado[Math.min(i + 1, ordenado.length - 1)] - ordenado[i]) * (k - i)
}

export function simularRisco(p: Premissas, inc: Incerteza, op: { rodadas: number; anos: number; semente?: number; aoAvancar?: (feitas: number) => void }): ResultadoRisco {
  if (!Number.isInteger(op.rodadas) || op.rodadas < 1 || op.rodadas > 2000) throw new RangeError('o número de rodadas vai de 1 a 2.000')
  if (Object.values(inc).some((v) => !(v >= 0))) throw new RangeError('a incerteza não pode ser negativa')
  const anos = Math.min(op.anos, Math.floor(p.meses / 12)), curto = { ...p, meses: anos * 12 }, normal = sorteador(op.semente ?? 7)
  const medir = (x: Premissas) => {
    const r = calcularPlano(x).resultado
    return { ebitda: anosDe(r.dre.DRE910, 'soma'), liquido: anosDe(r.dre.DRE900, 'soma'), caixa: anosDe(r.fluxo.saldoFinal, 'ultimo'), capt: anosDe(r.captacaoAutomatica, 'soma') }
  }
  const base = medir(curto), rodadas: ReturnType<typeof medir>[] = []
  for (let k = 0; k < op.rodadas; k++) {
    const c = { ...NEUTRO }
    // Corta em 3 desvios e nos limites da alavanca: um sorteio extremo não pode virar tráfego negativo.
    for (const a of ALAVANCAS) c[a.id] = Math.min(a.max, Math.max(a.min, Math.min(3, Math.max(-3, normal())) * (inc[a.id] ?? 0)))
    rodadas.push(medir(aplicarCenario(curto, c)))
    if ((k + 1) % 20 === 0) op.aoAvancar?.(k + 1)
  }
  const faixa = (m: 'ebitda' | 'liquido' | 'caixa'): FaixaAno[] => base[m].map((b, i) => { const o = rodadas.map((r) => r[m][i]).sort((x, y) => x - y); return { base: b, p: FAIXAS.map((q) => percentil(o, q)) } })
  const total = (s: number[]) => s.reduce((a, b) => a + b, 0)
  return {
    rodadas: op.rodadas, anos, ebitda: faixa('ebitda'), liquido: faixa('liquido'), caixa: faixa('caixa'),
    chanceCaptar: base.capt.map((_, i) => rodadas.filter((r) => r.capt[i] > 0.5).length / rodadas.length),
    captacao: rodadas.map((r) => total(r.capt)).sort((x, y) => x - y), captacaoBase: total(base.capt),
  }
}
