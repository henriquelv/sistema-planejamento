import { describe, expect, it } from 'vitest'
import { responder } from './calculo'
import { calcularPlano, gerarRealizado } from './plano'
import { premissasDemo } from './demo'

describe('Cálculo fora da tela (Web Worker)', () => {
  it('a resposta traz o mesmo plano e o mesmo realizado que o cálculo direto', () => {
    const p = { ...premissasDemo(), meses: 24 }
    const r = responder({ id: 7, premissas: p, mesCorte: 6 })
    expect(r.id).toBe(7)
    if (!r.ok) throw new Error('esperava sucesso')
    expect(r.plano.resultado.dre.DRE900).toEqual(calcularPlano(p).resultado.dre.DRE900)
    expect(r.real.resultado.dre.DRE100).toEqual(gerarRealizado(p, 12, 6).resultado.dre.DRE100)
  })
  it('premissas que não fecham um cálculo voltam como erro com o motivo, sem lançar exceção', () => {
    const r = responder({ id: 3, premissas: { ...premissasDemo(), meses: 361 }, mesCorte: 6 })
    expect(r).toMatchObject({ id: 3, ok: false })
    if (r.ok) throw new Error('esperava erro')
    expect(r.erro).toMatch(/360|30 anos/)
  })
  it('o resultado atravessa o structuredClone do worker sem perder dados', () => {
    const r = responder({ id: 1, premissas: { ...premissasDemo(), meses: 12 }, mesCorte: 6 })
    expect(() => structuredClone(r)).not.toThrow()
  })
})
