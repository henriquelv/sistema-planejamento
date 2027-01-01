import { errorFunction, sampleCorrelation, sampleRankCorrelation } from 'simple-statistics'

/** Sorteio com semente: a mesma entrada dá sempre o mesmo resultado (MD-11). */
export function sorteador(semente: number) {
  let s = semente >>> 0
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
export function embaralhar<T>(xs: readonly T[], rnd: () => number): T[] {
  const r = [...xs]
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [r[i], r[j]] = [r[j], r[i]] }
  return r
}
export const media = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length

export interface Correlacao { r: number; postos: number; de: number; ate: number; p: number; n: number }
/** Pearson com intervalo de 95% e p pela transformação de Fisher. Série constante não tem correlação: devolve nulo. */
export function correlacao(xs: number[], ys: number[]): Correlacao | null {
  const n = xs.length
  if (n < 5 || xs.every((v) => v === xs[0]) || ys.every((v) => v === ys[0])) return null
  const r = Math.max(-0.999999, Math.min(0.999999, sampleCorrelation(xs, ys))), z = Math.atanh(r), e = 1 / Math.sqrt(n - 3)
  return { r, postos: sampleRankCorrelation(xs, ys), de: Math.tanh(z - 1.96 * e), ate: Math.tanh(z + 1.96 * e), p: Math.max(0, 1 - errorFunction(Math.abs(z) / e / Math.SQRT2)), n }
}

/** Correção de Holm: p ajustado de cada teste, na ordem recebida. */
export function holm(ps: number[]): number[] {
  const ordem = ps.map((p, i) => ({ p, i })).sort((a, b) => a.p - b.p), saida = new Array<number>(ps.length)
  let maior = 0
  ordem.forEach(({ p, i }, k) => { maior = Math.max(maior, Math.min(1, p * (ps.length - k))); saida[i] = maior })
  return saida
}

/** Mínimos quadrados com intercepto. Devolve nulo se as entradas forem redundantes. */
export function regressao(X: number[][], y: number[]): number[] | null {
  const L = X.map((l) => [1, ...l]), k = L[0].length
  const A = Array.from({ length: k }, (_, i) => [...Array.from({ length: k }, (_, j) => L.reduce((t, l) => t + l[i] * l[j], 0)), L.reduce((t, l, m) => t + l[i] * y[m], 0)])
  for (let c = 0; c < k; c++) {
    let piv = c
    for (let i = c + 1; i < k; i++) if (Math.abs(A[i][c]) > Math.abs(A[piv][c])) piv = i
    if (Math.abs(A[piv][c]) < 1e-12) return null
    ;[A[c], A[piv]] = [A[piv], A[c]]
    for (let i = 0; i < k; i++) if (i !== c) { const f = A[i][c] / A[c][c]; for (let j = c; j <= k; j++) A[i][j] -= f * A[c][j] }
  }
  return A.map((l, i) => l[k] / l[i])
}
export const prever = (b: number[], x: number[]) => b[0] + x.reduce((t, v, i) => t + v * b[i + 1], 0)

/** Intervalo de 95% da média, por reamostragem. */
export function intervaloMedia(xs: number[], vezes: number, rnd: () => number): [number, number] {
  const ms = Array.from({ length: vezes }, () => media(xs.map(() => xs[Math.floor(rnd() * xs.length)]))).sort((a, b) => a - b)
  return [ms[Math.floor(vezes * 0.025)], ms[Math.ceil(vezes * 0.975) - 1]]
}
