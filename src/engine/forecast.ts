export interface Forecast {
  valores: number[]
  /** Meses realizados não podem ser editados (RN-FOR-04). */
  bloqueado: boolean[]
}

/** RN-FOR-01 e 02: realizado até o corte mais a projeção dos meses seguintes, até 24 meses. */
export function montarForecast(e: { realizado: readonly number[]; projetado: readonly number[]; mesCorte: number }): Forecast {
  const n = e.projetado.length
  if (n < 1 || n > 24) throw new RangeError('o forecast cobre de 1 a 24 meses')
  if (!Number.isInteger(e.mesCorte) || e.mesCorte < 0 || e.mesCorte > n) throw new RangeError('mês de corte inválido')
  if (e.realizado.length < e.mesCorte) throw new RangeError('faltam meses realizados até o corte')
  return {
    valores: [...e.realizado.slice(0, e.mesCorte), ...e.projetado.slice(e.mesCorte)],
    bloqueado: Array.from({ length: n }, (_, i) => i < e.mesCorte),
  }
}

export function editarForecast(f: Forecast, mes: number, valor: number): Forecast {
  if (mes < 0 || mes >= f.valores.length) throw new RangeError('mês fora do forecast')
  if (f.bloqueado[mes]) throw new RangeError('mês realizado não pode ser editado')
  const valores = [...f.valores]
  valores[mes] = valor
  return { ...f, valores }
}

/** RN-ACO-04: variação = real - orçado; o percentual usa o valor absoluto do orçado. */
export function variacao(real: number, orcado: number) {
  const absoluta = real - orcado
  return { absoluta, percentual: orcado === 0 ? null : absoluta / Math.abs(orcado) }
}
