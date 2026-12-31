// Motor de cálculo do planejamento. Funções puras, sem arredondamento intermediário
// (RNF-06): quem exibe é que arredonda. Alíquotas e índices entram sempre como
// parâmetro, nunca fixos aqui (seção 4 do documento).

const entre01 = (v: number, nome: string) => {
  if (!Number.isFinite(v) || v < 0 || v > 1) throw new RangeError(`${nome} deve estar entre 0 e 1`)
}

// ---------- Receita (4.2) ----------

/** RN-REC-07: tarifa do ano = tarifa do ano anterior x (1 + índice da tarifa). */
export function reajustarTarifa(tarifaAnterior: number, indice: number): number {
  return tarifaAnterior * (1 + indice)
}

/** Dias do mês (CA-05: fevereiro bissexto tem 29). Mês de 1 a 12. */
export function diasNoMes(ano: number, mes: number): number {
  if (!Number.isInteger(mes) || mes < 1 || mes > 12) throw new RangeError('mês deve ser de 1 a 12')
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate()
}

export interface EntradaReceita {
  vdmReal: number
  crescimento: number
  sazonalidade: number
  dias: number
  participacaoCanal: number
  tarifa: number
  descontoCanal: number
}

/** RN-REC-04: Receita = VDM x (1+g) x S x Dias x P x Tarifa x (1-D). */
export function receitaPedagio(e: EntradaReceita): number {
  entre01(e.participacaoCanal, 'participação do canal')
  entre01(e.descontoCanal, 'desconto do canal')
  return e.vdmReal * (1 + e.crescimento) * e.sazonalidade * e.dias * e.participacaoCanal * e.tarifa * (1 - e.descontoCanal)
}

// ---------- Opex (4.5) ----------

export interface EntradaOpex {
  realizadoAcumulado: number
  /** Número de meses do período, mesmo que haja mês sem lançamento (RN-OPX-02). */
  mesesDoPeriodo: number
  indice: number
}

/** RN-OPX-01 e 03: média do realizado no período, corrigida pelo índice da conta. */
export function projetarOpex(e: EntradaOpex): number {
  if (!Number.isInteger(e.mesesDoPeriodo) || e.mesesDoPeriodo < 1) {
    throw new RangeError('o período deve ter ao menos 1 mês')
  }
  return (e.realizadoAcumulado / e.mesesDoPeriodo) * (1 + e.indice)
}

// ---------- Folha (4.4) ----------

export interface EntradaFolha {
  quantidade: number
  salarioMedio: number
  /** Dissídio do sindicato, já só se a data-base passou (RN-FOL-06). */
  dissidio: number
  /** Soma dos percentuais de encargos. */
  encargos: number
  beneficios: number
}

/** Folha = Q x Sal x (1+Diss) x (1+Enc) + Benef. */
export function folhaMensal(e: EntradaFolha): number {
  return e.quantidade * e.salarioMedio * (1 + e.dissidio) * (1 + e.encargos) + e.beneficios
}

// ---------- IR e CSLL / LALUR (4.9) ----------

export interface EntradaLalur {
  lucroAcumulado: number
  adicoes: number
  exclusoes: number
  /** Meses decorridos no ano (1 a 12): o limite do adicional cresce com eles. */
  mesesNoAno: number
  /** Prejuízo fiscal de anos anteriores (IR). */
  prejuizoAnterior: number
  /** Base negativa de anos anteriores (CSLL). Se omitida, usa o prejuízo do IR. */
  baseNegativaAnterior?: number
  jaReconhecidoNoAno: number
  aliquotaIR: number
  aliquotaAdicional: number
  /** Parcela mensal isenta do adicional (R$ mil, na mesma unidade do lucro). */
  limiteAdicionalMensal: number
  aliquotaCSLL: number
  /** RN-LAL-03: limite de compensação sobre o lucro ajustado. Padrão 30%. */
  limiteCompensacao?: number
}

export interface ResultadoLalur {
  lucroAjustado: number
  compensacao: number
  base: number
  ir: number
  adicional: number
  compensacaoCSLL: number
  baseCSLL: number
  csll: number
  total: number
  despesaDoMes: number
}

export function apurarLalur(e: EntradaLalur): ResultadoLalur {
  const limite = e.limiteCompensacao ?? 0.3
  const lucroAjustado = e.lucroAcumulado + e.adicoes - e.exclusoes
  const positivo = Math.max(lucroAjustado, 0)
  const compensar = (estoque: number) => Math.min(Math.max(estoque, 0), limite * positivo)

  const compensacao = compensar(e.prejuizoAnterior)
  const base = positivo - compensacao
  const compensacaoCSLL = compensar(e.baseNegativaAnterior ?? e.prejuizoAnterior)
  const baseCSLL = positivo - compensacaoCSLL

  const ir = base * e.aliquotaIR
  const adicional = Math.max(0, base - e.limiteAdicionalMensal * e.mesesNoAno) * e.aliquotaAdicional
  const csll = baseCSLL * e.aliquotaCSLL
  const total = ir + adicional + csll
  return {
    lucroAjustado, compensacao, base, ir, adicional, compensacaoCSLL, baseCSLL, csll,
    total, despesaDoMes: total - e.jaReconhecidoNoAno,
  }
}

// ---------- Fluxo de caixa (4.11) ----------

export interface EntradaRecebimento {
  receitaMes: number
  receitaMesAnterior: number
  dias: number
  diasMesAnterior: number
  /** Prazo D+N, de 0 até o número de dias do mês. */
  prazoDias: number
}

/** RN-FC-01: Receb = Rec x (d-N)/d + RecAnt x N/dAnt, para prazos de até um mês. */
export function recebimentoComPrazo(e: EntradaRecebimento) {
  if (e.prazoDias < 0 || e.prazoDias > e.dias || e.prazoDias > e.diasMesAnterior) {
    throw new RangeError('prazo D+N deve ficar entre 0 e os dias do mês')
  }
  const noMes = e.receitaMes * (e.dias - e.prazoDias) / e.dias
  const proximoMes = e.receitaMes * e.prazoDias / e.dias
  const doMesAnterior = e.receitaMesAnterior * e.prazoDias / e.diasMesAnterior
  return { noMes, proximoMes, recebido: noMes + doMesAnterior }
}

/** RN-FC-03: o tributo apurado no mês é pago no mês seguinte. */
export function pagamentoMesSeguinte(apurado: readonly number[], saldoMesAnterior: number): number[] {
  return apurado.map((_, i) => (i === 0 ? saldoMesAnterior : apurado[i - 1]))
}

// ---------- Visão anual (4.17) ----------

export type TipoTotal = 'soma' | 'primeiro' | 'ultimo'

/** RN-LP: o ano é sempre obtido a partir dos 12 meses. Percentuais não passam por aqui. */
export function totalAnual(meses: readonly number[], tipo: TipoTotal): number {
  if (meses.length !== 12) throw new RangeError('o ano precisa de exatamente 12 meses')
  if (tipo === 'soma') return meses.reduce((a, b) => a + b, 0)
  return tipo === 'primeiro' ? meses[0] : meses[11]
}
