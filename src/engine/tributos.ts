// Alíquotas com vigência (RN-TRI-03). Nenhuma alíquota fica fixa no código: o cadastro de
// premissas fornece as vigências e esta função resolve a alíquota de cada mês projetado.

/** Datas no formato AAAA-MM, inclusive nas duas pontas. Sem fim, a vigência não termina. */
export interface Vigencia {
  inicio: string
  fim?: string
  aliquota: number
}

const FORMATO = /^\d{4}-(0[1-9]|1[0-2])$/

function exigirData(d: string) {
  if (!FORMATO.test(d)) throw new RangeError(`data de vigência inválida: ${d} (use AAAA-MM)`)
}

/** Alíquota de cada mês, a partir de janeiro de anoInicial. Mês sem vigência é erro, nunca zero. */
export function aliquotasPorMes(vigencias: readonly Vigencia[], anoInicial: number, meses: number): number[] {
  for (const v of vigencias) {
    exigirData(v.inicio)
    if (v.fim !== undefined) {
      exigirData(v.fim)
      if (v.fim < v.inicio) throw new RangeError(`vigência com fim ${v.fim} antes do início ${v.inicio}`)
    }
    if (!(v.aliquota >= 0 && v.aliquota <= 1)) throw new RangeError(`alíquota fora de 0 a 1: ${v.aliquota}`)
  }
  const ordenadas = [...vigencias].sort((a, b) => a.inicio.localeCompare(b.inicio))
  for (let i = 1; i < ordenadas.length; i++) {
    const anterior = ordenadas[i - 1]
    if (anterior.fim === undefined || anterior.fim >= ordenadas[i].inicio) {
      throw new RangeError(`vigências se sobrepõem a partir de ${ordenadas[i].inicio}`)
    }
  }
  return Array.from({ length: meses }, (_, i) => {
    const ano = anoInicial + Math.floor(i / 12)
    const mes = `${ano}-${String((i % 12) + 1).padStart(2, '0')}`
    const v = ordenadas.find((x) => x.inicio <= mes && (x.fim === undefined || mes <= x.fim))
    if (!v) throw new RangeError(`sem vigência de alíquota para ${mes}`)
    return v.aliquota
  })
}

/** RN-TRI-04: alíquota única equivalente quando o ISS varia por município da praça. */
export function aliquotaEfetiva(receitas: readonly number[], aliquotas: readonly number[]): number {
  if (receitas.length !== aliquotas.length) throw new RangeError('receitas e alíquotas precisam ter o mesmo tamanho')
  const total = receitas.reduce((a, b) => a + b, 0)
  if (total === 0) return 0
  return receitas.reduce((acc, r, i) => acc + r * aliquotas[i], 0) / total
}
