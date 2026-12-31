import { describe, expect, it } from 'vitest'
import { premissasDemo } from './demo'
import { INCERTEZA_INICIAL, percentil, simularRisco } from './risco'

const p = premissasDemo()
describe('faixas de risco', () => {
  it('sem incerteza todas as rodadas dão o plano', () => {
    const r = simularRisco(p, {}, { rodadas: 5, anos: 3 })
    for (const f of r.ebitda) for (const v of f.p) expect(v).toBeCloseTo(f.base, 3)
    expect(r.chanceCaptar.every((x) => x === 0 || x === 1)).toBe(true)
  })
  it('é repetível, as faixas são ordenadas e o plano fica dentro delas', () => {
    const a = simularRisco(p, INCERTEZA_INICIAL, { rodadas: 60, anos: 5 }), b = simularRisco(p, INCERTEZA_INICIAL, { rodadas: 60, anos: 5 })
    expect(a).toEqual(b)
    for (const f of a.ebitda) { expect(f.p).toEqual([...f.p].sort((x, y) => x - y)); expect(f.base).toBeGreaterThan(f.p[0]); expect(f.base).toBeLessThan(f.p[4]) }
    expect(a.ebitda).toHaveLength(5); expect(a.captacao).toHaveLength(60)
  })
  it('mais incerteza alarga a faixa', () => {
    const l = (k: number) => { const f = simularRisco(p, { trafego: k }, { rodadas: 60, anos: 1 }).ebitda[0]; return f.p[4] - f.p[0] }
    expect(l(0.1)).toBeGreaterThan(l(0.02))
  })
  it('recusa entrada inválida', () => {
    expect(() => simularRisco(p, { trafego: -1 }, { rodadas: 10, anos: 1 })).toThrow(/negativa/)
    expect(() => simularRisco(p, {}, { rodadas: 0, anos: 1 })).toThrow(/rodadas/)
  })
  it('percentil interpola', () => { expect(percentil([0, 10], 0.25)).toBe(2.5); expect(percentil([4], 0.9)).toBe(4) })
})
