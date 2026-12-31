import { exigirAnoMes } from './util'

export interface Reajuste {
  /** Data-base do sindicato, AAAA-MM. O dissídio vale a partir dela (RN-FOL-06). */
  dataBase: string
  percentual: number
}

/** Fator acumulado dos dissídios já vigentes no mês (RN-FOL-05). Cada sindicato tem a sua lista. */
export function fatorDissidio(reajustes: readonly Reajuste[], anoMes: string): number {
  exigirAnoMes(anoMes)
  return reajustes.reduce((f, r) => {
    exigirAnoMes(r.dataBase)
    return r.dataBase <= anoMes ? f * (1 + r.percentual) : f
  }, 1)
}

export interface EntradaProvisao {
  provisaoMensal: readonly number[]
  /** Meses do calendário (1 a 12) em que o saldo provisionado é pago por inteiro. */
  mesesPagamento: readonly number[]
  /** Mês do calendário (1 a 12) do primeiro item da série. */
  mesInicial: number
}

/** RN-FOL-08: provisiona todo mês na DRE e paga o saldo acumulado nos meses parametrizados. */
export function cronogramaProvisao(e: EntradaProvisao) {
  for (const m of [...e.mesesPagamento, e.mesInicial]) {
    if (!Number.isInteger(m) || m < 1 || m > 12) throw new RangeError('mês deve ser de 1 a 12')
  }
  let saldo = 0
  const pago: number[] = []
  const saldos: number[] = []
  e.provisaoMensal.forEach((p, i) => {
    saldo += p
    const mes = ((e.mesInicial - 1 + i) % 12) + 1
    if (e.mesesPagamento.includes(mes)) { pago.push(saldo); saldo = 0 } else pago.push(0)
    saldos.push(saldo)
  })
  return { pago, saldo: saldos }
}
