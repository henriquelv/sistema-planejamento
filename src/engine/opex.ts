import { projetarOpex } from './index'

export interface EntradaConta {
  realizadoNoPeriodo: number
  mesesDoPeriodo: number
  indice: number
  mesesProjetados: number
  /** OBZ ou digitação: prevalece sobre a média quando o mês tem valor (RN-OPX-06). */
  manual?: readonly (number | null | undefined)[]
  /** Conta de exceção: regra própria, recebe o índice do mês (RN-OPX-04). */
  excecao?: (mes: number) => number
}

export function projetarConta(e: EntradaConta): number[] {
  const media = projetarOpex({ realizadoAcumulado: e.realizadoNoPeriodo, mesesDoPeriodo: e.mesesDoPeriodo, indice: e.indice })
  return Array.from({ length: e.mesesProjetados }, (_, m) => {
    const digitado = e.manual?.[m]
    if (digitado !== undefined && digitado !== null) return digitado // o backup em JSON grava mês vazio como null
    return e.excecao ? e.excecao(m) : media
  })
}

/** RN-OPX-08: a justificativa é obrigatória quando o desvio sobre a média passa do limite. */
export function exigeJustificativa(valor: number, media: number, limite: number): boolean {
  if (media === 0) return valor !== 0
  return Math.abs(valor - media) / Math.abs(media) > limite
}
