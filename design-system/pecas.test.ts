import { expect, it } from 'vitest'
import { abrirDegrau, ate, CORTE, plano, real } from './catalogo/dados'
import { escala } from './graficos'
import { LIMITE_APROVAR, passouDoLimite, par } from './pecas'
import { ponteEbitda } from '../src/analise/pontes'

it('deslizar antes de 85% volta; em 85% aprova', () => {
  expect(LIMITE_APROVAR).toBe(0.85)
  expect([0, 150, 254].some((x) => passouDoLimite(x, 300))).toBe(false)
  expect([255, 300].every((x) => passouDoLimite(x, 300))).toBe(true)
  expect(passouDoLimite(10, 0)).toBe(false)
})

it('a escala cobre o dado inteiro, também negativo e vazio', () => {
  for (const [a, b] of [[0, 7.4], [-3, 12], [0, 0], [-50, -10], [0, 173_587]]) { const e = escala(a, b); expect(e.min).toBeLessThanOrEqual(a); expect(e.max).toBeGreaterThanOrEqual(b); expect(e.marcas.length).toBeLessThan(12) }
})

it('cada degrau da ponte abre em partes que somam o próprio degrau', () => {
  const abertos = ponteEbitda(plano, real, 0, CORTE, 'Orçado', 'Realizado').filter((e) => !e.total).map((e) => abrirDegrau(e.rotulo)).filter((d) => d !== null && d !== undefined)
  expect(abertos.length).toBeGreaterThan(2)
  for (const d of abertos) { const meio = d.slice(1, -1).reduce((t, x) => t + x.valor, 0); expect(d[0].valor + meio).toBeCloseTo(d[d.length - 1].valor, 4) }
})

it('o par de barras nunca passa da régua, nem com valor negativo', () => {
  for (const [r, o] of [[30, 32], [40, 32], [-5, 10], [0, 0]]) for (const m of par(r, o, String).matchAll(/width:([\d.]+)%/g)) { expect(Number(m[1])).toBeGreaterThanOrEqual(0); expect(Number(m[1])).toBeLessThanOrEqual(100) }
  expect(ate(real, 'DRE910')).toBeLessThan(ate(plano, 'DRE910'))
})
