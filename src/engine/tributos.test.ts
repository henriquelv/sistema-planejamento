import { describe, expect, it } from 'vitest'
import { aliquotaEfetiva, aliquotasPorMes } from './tributos'

describe('Tributos com vigência (RN-TRI-03)', () => {
  it('usa a alíquota vigente em cada mês projetado', () => {
    const r = aliquotasPorMes(
      [
        { inicio: '2026-01', fim: '2027-06', aliquota: 0.05 },
        { inicio: '2027-07', aliquota: 0.04 },
      ],
      2027, 12,
    )
    expect(r.slice(0, 6).every((a) => a === 0.05)).toBe(true)
    expect(r.slice(6).every((a) => a === 0.04)).toBe(true)
  })

  it('a vigência inclui o mês de início e o mês de fim', () => {
    const r = aliquotasPorMes([{ inicio: '2027-03', fim: '2027-03', aliquota: 0.1 }, { inicio: '2027-01', fim: '2027-02', aliquota: 0 }, { inicio: '2027-04', aliquota: 0 }], 2027, 5)
    expect(r).toEqual([0, 0, 0.1, 0, 0])
  })

  it('atravessa a virada do ano (reforma tributária em passos anuais)', () => {
    const r = aliquotasPorMes(
      [{ inicio: '2027-01', fim: '2027-12', aliquota: 0.001 }, { inicio: '2028-01', aliquota: 0.002 }],
      2027, 24,
    )
    expect(r[11]).toBe(0.001)
    expect(r[12]).toBe(0.002)
  })

  it('recusa mês sem vigência, em vez de calcular com zero em silêncio', () => {
    expect(() => aliquotasPorMes([{ inicio: '2027-03', aliquota: 0.1 }], 2027, 12)).toThrow(/2027-01/)
  })

  it('recusa vigências que se sobrepõem', () => {
    expect(() =>
      aliquotasPorMes([{ inicio: '2027-01', fim: '2027-06', aliquota: 0.1 }, { inicio: '2027-06', aliquota: 0.2 }], 2027, 12),
    ).toThrow(/sobrep/)
  })

  it('recusa data malformada, fim antes do início e alíquota fora de 0 a 1', () => {
    expect(() => aliquotasPorMes([{ inicio: '2027/01', aliquota: 0.1 }], 2027, 1)).toThrow()
    expect(() => aliquotasPorMes([{ inicio: '2027-05', fim: '2027-02', aliquota: 0.1 }], 2027, 1)).toThrow()
    expect(() => aliquotasPorMes([{ inicio: '2027-01', aliquota: 1.5 }], 2027, 1)).toThrow()
    expect(() => aliquotasPorMes([{ inicio: '2027-13', aliquota: 0.1 }], 2027, 1)).toThrow()
  })
})

describe('ISS por município (RN-TRI-04)', () => {
  it('alíquota efetiva = média das alíquotas ponderada pela receita de cada praça', () => {
    // 600 a 2% e 400 a 5% => (12 + 20) / 1000 = 3,2%
    expect(aliquotaEfetiva([600, 400], [0.02, 0.05])).toBeCloseTo(0.032, 12)
  })
  it('sem receita, a alíquota efetiva é zero', () => {
    expect(aliquotaEfetiva([0, 0], [0.02, 0.05])).toBe(0)
  })
  it('recusa listas de tamanhos diferentes', () => {
    expect(() => aliquotaEfetiva([1, 2], [0.1])).toThrow()
  })
})
