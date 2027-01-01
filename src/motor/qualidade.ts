import { median } from 'simple-statistics'
import { INDICADORES, type IdIndicador } from './hipoteses'

/** Valores mensais seguidos a partir de `inicio` (AAAA-MM); nulo é mês sem registro (MD-08). */
export interface Historico { inicio: string; series: Partial<Record<IdIndicador, (number | null)[]>> }
export interface Problema { indicador: IdIndicador; tipo: 'lacuna' | 'digitacao' | 'escala' | 'falha' | 'repetido'; meses: number[]; /** O que o arquivo traz em cada um desses meses; nulo é mês sem registro. */ valores: (number | null)[]; /** Mediana dos valores registrados, a ordem de grandeza esperada. */ tipico: number; frase: string }

const FALHAS = new Set([-1, 999, 9999])
const nome = (id: IdIndicador) => INDICADORES.find((x) => x.id === id)!.nome
const n = (q: number, um: string, varios: string) => `${q} ${q === 1 ? um : varios}`

/** Aponta problemas de coleta e devolve as séries sem os valores suspeitos (MD-09). O original não muda. */
export function conferirQualidade(h: Historico): { limpo: Historico; problemas: Problema[] } {
  const problemas: Problema[] = [], series: Historico['series'] = {}
  const ids = Object.keys(h.series) as IdIndicador[]
  for (const id of ids) {
    const s = h.series[id]!, achar = (f: (v: number, i: number) => boolean) => s.flatMap((v, i) => (v !== null && f(v, i) ? [i] : []))
    const validos = s.filter((v): v is number => v !== null), meio = validos.length ? median(validos.map(Math.abs)) : 0, em = (meses: number[]) => ({ meses, valores: meses.map((i) => s[i]), tipico: meio })
    const lacuna = s.flatMap((v, i) => (v === null ? [i] : []))
    if (lacuna.length) problemas.push({ indicador: id, tipo: 'lacuna', ...em(lacuna), frase: `${nome(id)} tem ${n(lacuna.length, 'mês sem registro', 'meses sem registro')} em ${s.length}. O período fica fora das contas.` })
    // Um 999 numa série que vive perto de 999 é valor normal, não código de falha.
    const falha = achar((v) => FALHAS.has(v) && (v < 0 || Math.abs(v - meio) > meio * 0.5))
    if (falha.length) problemas.push({ indicador: id, tipo: 'falha', ...em(falha), frase: `${nome(id)} tem ${n(falha.length, 'código de falha', 'códigos de falha')} no lugar do valor.` })
    const longe = meio > 0 ? achar((v, i) => v !== 0 && !falha.includes(i) && (Math.abs(v) >= meio * 50 || Math.abs(v) <= meio / 50)) : []
    if (longe.length) {
      const escala = longe.length / validos.length >= 0.05
      problemas.push({ indicador: id, tipo: escala ? 'escala' : 'digitacao', ...em(longe), frase: escala ? `${nome(id)} parece ter duas unidades no mesmo campo: ${longe.length} valores estão perto de 100 vezes fora do normal.` : `${nome(id)} tem ${n(longe.length, 'valor', 'valores')} perto de 100 vezes fora do normal, provável erro de digitação.` })
    }
    const fora = new Set([...falha, ...longe])
    series[id] = s.map((v, i) => (fora.has(i) ? null : v))
  }
  ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => {
    const pares = h.series[a]!.flatMap((v, k) => (v !== null && h.series[b]![k] != null ? [[v, h.series[b]![k]]] : [])), iguais = pares.filter(([x, y]) => x === y).length
    if (pares.length >= 12 && iguais / pares.length >= 0.5) problemas.push({ indicador: b, tipo: 'repetido', meses: [], valores: [], tipico: 0, frase: `${nome(b)} repete os valores de ${nome(a)} em ${iguais} de ${pares.length} meses. Confira se o arquivo trouxe a coluna certa.` })
  }))
  return { limpo: { inicio: h.inicio, series }, problemas }
}
