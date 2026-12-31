import { indiceDoMes } from './util'

export interface EntradaDepreciacao {
  custo: number
  taxaAnual: number
  /** Mês de entrada em operação, AAAA-MM. A despesa começa no mês seguinte (RN-DEP-04). */
  entradaOperacao: string
  anoInicial: number
  meses: number
  /** RN-DEP-05: a amortização de bens da concessão termina no máximo neste mês. */
  fimConcessao?: string
}

export function depreciacaoLinear(e: EntradaDepreciacao): number[] {
  const inicio = indiceDoMes(e.entradaOperacao, e.anoInicial) + 1
  let mensal = (e.custo * e.taxaAnual) / 12
  let ultimo = Infinity
  if (e.fimConcessao) {
    const restantes = indiceDoMes(e.fimConcessao, e.anoInicial) - inicio + 1
    if (restantes < 1) throw new RangeError('a concessão termina antes de o bem começar a amortizar')
    mensal = Math.max(mensal, e.custo / restantes)
    ultimo = inicio + restantes - 1
  }
  const saida = new Array<number>(e.meses).fill(0)
  let acumulado = 0
  // Simula desde o início real, mesmo antes da janela, para o teto do custo valer (RN-DEP-06).
  for (let k = inicio; k < e.meses && k <= ultimo && acumulado < e.custo; k++) {
    // No último mês da concessão o saldo restante fecha exato, sem resíduo de ponto flutuante.
    const v = k === ultimo ? e.custo - acumulado : Math.min(mensal, e.custo - acumulado)
    acumulado += v
    if (k >= 0) saida[k] = v
  }
  return saida
}

export interface Investimento {
  classe: string
  valor: number
  taxaAnual: number
  entradaOperacao: string
  cronograma: readonly { mes: string; valor: number }[]
}

/** RN-CPX-01: soma dos desembolsos por mês; o cronograma tem de fechar com o valor do investimento. */
export function serieCapex(investimentos: readonly Investimento[], anoInicial: number, meses: number): number[] {
  const saida = new Array<number>(meses).fill(0)
  for (const inv of investimentos) {
    const total = inv.cronograma.reduce((a, c) => a + c.valor, 0)
    if (Math.abs(total - inv.valor) > 1e-9 * Math.max(1, Math.abs(inv.valor))) {
      throw new RangeError(`o cronograma de ${inv.classe} soma ${total}, mas o valor é ${inv.valor}`)
    }
    for (const c of inv.cronograma) {
      const i = indiceDoMes(c.mes, anoInicial)
      if (i >= 0 && i < meses) saida[i] += c.valor
    }
  }
  return saida
}

export interface Veiculo { id: string; tipo: string; idadeAnos: number; km: number }
export type LimitesFrota = Record<string, { idadeMax?: number; kmMax?: number }>

/** RN-CPX-02: o critério (idade, quilometragem) é cadastrado por tipo; sem limite, não renova. */
export function frotaARenovar(frota: readonly Veiculo[], limites: LimitesFrota): Veiculo[] {
  return frota.filter((v) => {
    const l = limites[v.tipo]
    if (!l) return false
    return (l.idadeMax !== undefined && v.idadeAnos >= l.idadeMax) || (l.kmMax !== undefined && v.km >= l.kmMax)
  })
}
