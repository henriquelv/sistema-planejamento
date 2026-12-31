export interface EntradaContrato {
  principal: number
  taxaAnual: number
  prazoMeses: number
  /** Na carência só se pagam juros (RN-FIN-03). */
  carenciaMeses: number
  sistema: 'SAC' | 'PRICE'
}

/** Cronograma mensal do contrato, a partir do primeiro mês. Juros sobre o saldo do mês anterior. */
export function cronogramaContrato(e: EntradaContrato) {
  if (!Number.isInteger(e.prazoMeses) || e.prazoMeses < 1) throw new RangeError('prazo inválido')
  if (!Number.isInteger(e.carenciaMeses) || e.carenciaMeses < 0 || e.carenciaMeses >= e.prazoMeses) {
    throw new RangeError('a carência deve ser menor que o prazo')
  }
  const i = Math.pow(1 + e.taxaAnual, 1 / 12) - 1
  const n = e.prazoMeses - e.carenciaMeses
  const parcela = i === 0 ? e.principal / n : (e.principal * i) / (1 - Math.pow(1 + i, -n))
  const juros: number[] = [], amortizacao: number[] = [], saldo: number[] = []
  let s = e.principal
  for (let k = 0; k < e.prazoMeses; k++) {
    const j = s * i
    let a = 0
    if (k >= e.carenciaMeses) a = e.sistema === 'SAC' ? e.principal / n : parcela - j
    if (k === e.prazoMeses - 1) a = s // fecha o saldo sem resíduo de ponto flutuante
    s -= a
    juros.push(j); amortizacao.push(a); saldo.push(s)
  }
  return { juros, amortizacao, saldo }
}
