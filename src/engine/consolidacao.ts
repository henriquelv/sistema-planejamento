export interface EmpresaConsolidavel {
  id: string
  /** RN-CON-04: percentual de participação, de 0 a 1. */
  participacao: number
  metodo: 'integral' | 'equivalencia'
  valores: Record<string, number>
}

export interface Eliminacao {
  de: string
  para: string
  contaDe: string
  contaPara: string
  valorDe: number
  valorPara: number
}

export function consolidar(empresas: readonly EmpresaConsolidavel[], eliminacoes: readonly Eliminacao[]) {
  const ids = new Set<string>()
  for (const e of empresas) {
    if (ids.has(e.id)) throw new RangeError(`empresa repetida: ${e.id}`)
    ids.add(e.id)
    if (!(e.participacao >= 0 && e.participacao <= 1)) throw new RangeError(`participação de ${e.id} fora de 0 a 1`)
  }
  const valores: Record<string, number> = {}
  let minoritarios = 0, equivalencia = 0
  for (const e of empresas) {
    if (e.metodo === 'equivalencia') {
      equivalencia += (e.valores.resultadoLiquido ?? 0) * e.participacao // RN-CON-06
      continue
    }
    for (const [k, v] of Object.entries(e.valores)) valores[k] = (valores[k] ?? 0) + v // RN-CON-05: 100%
    minoritarios += (e.valores.resultadoLiquido ?? 0) * (1 - e.participacao)
  }
  const diferencas: { de: string; para: string; diferenca: number }[] = []
  for (const x of eliminacoes) {
    if (!ids.has(x.de) || !ids.has(x.para)) throw new RangeError(`eliminação cita empresa desconhecida: ${x.de} / ${x.para}`)
    valores[x.contaDe] = (valores[x.contaDe] ?? 0) - x.valorDe
    valores[x.contaPara] = (valores[x.contaPara] ?? 0) - x.valorPara
    const d = Math.abs(x.valorDe - x.valorPara)
    if (d > 1e-9) diferencas.push({ de: x.de, para: x.para, diferenca: d }) // RN-CON-08
  }
  return { valores, minoritarios, equivalencia, diferencas, fechado: diferencas.length === 0 }
}
