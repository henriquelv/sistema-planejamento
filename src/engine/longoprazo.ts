import { indiceDoMes } from './util'
import { totalAnual, type TipoTotal } from './index'

export type ModoRateio = 'igual' | 'proporcional' | 'peso'

/** RF-38: reparte um total pelos meses sem alterá-lo. O último mês absorve o resíduo de ponto flutuante. */
export function ratear(total: number, modo: ModoRateio, base: readonly number[] = new Array(12).fill(1)): number[] {
  const pesos = modo === 'igual' ? base.map(() => 1) : [...base]
  if (pesos.some((p) => !(p >= 0))) throw new RangeError('os pesos não podem ser negativos')
  const soma = pesos.reduce((a, b) => a + b, 0)
  if (!(soma > 0)) throw new RangeError('a soma dos pesos deve ser maior que zero')
  const r = pesos.map((p) => (total * p) / soma)
  r[r.length - 1] = total - r.slice(0, -1).reduce((a, b) => a + b, 0)
  return r
}

/** RN-LP-05: cada conta cresce pelo seu índice sobre o ano anterior. */
export function crescerPorIndice(anoAnterior: readonly number[], indice: number): number[] {
  return anoAnterior.map((v) => v * (1 + indice))
}

export interface Evento { inicio: string; fim?: string; valorMensal: number }

/** RN-LP-06: evento (nova praça, obra, contrato) com mês de início e fim próprios. */
export function serieEvento(e: Evento, anoInicial: number, meses: number): number[] {
  const ini = indiceDoMes(e.inicio, anoInicial)
  const fim = e.fim === undefined ? Infinity : indiceDoMes(e.fim, anoInicial)
  if (fim < ini) throw new RangeError('o fim do evento vem antes do início')
  return Array.from({ length: meses }, (_, i) => (i >= ini && i <= fim ? e.valorMensal : 0))
}

/** RN-LP-01: o ano sempre vem dos meses; serve para qualquer horizonte múltiplo de 12. */
export function anosDe(serie: readonly number[], tipo: TipoTotal): number[] {
  if (serie.length === 0 || serie.length % 12 !== 0) throw new RangeError('a série deve ter múltiplos de 12 meses')
  return Array.from({ length: serie.length / 12 }, (_, a) => totalAnual(serie.slice(a * 12, a * 12 + 12), tipo))
}
