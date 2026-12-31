import { describe, expect, it } from 'vitest'
import { TOLERANCIA_CHECK } from '../engine/mensal'
import { premissasDemo } from './demo'
import { calcularPlano, gerarRealizado } from './plano'
import { preverIntegrado } from './projecao'

const p = premissasDemo(), plano = calcularPlano(p), real = gerarRealizado(p, 12, 6)
const fecha = (x: typeof plano) => x.resultado.check.every((c) => Math.abs(c) < TOLERANCIA_CHECK)

describe('Previsão integrada (RF-35, RN-FOR-01 a 05)', () => {
  it('até o corte é igual ao realizado nos três demonstrativos; depois recalcula 24 meses e o Balanço fecha', () => {
    const f = preverIntegrado(plano, real, 6)
    expect(f.meses).toBe(24)
    for (let i = 0; i < 6; i++) {
      expect(f.resultado.dre.DRE900[i]).toBeCloseTo(real.resultado.dre.DRE900[i], 6)
      expect(f.resultado.fluxo.saldoFinal[i]).toBeCloseTo(real.resultado.fluxo.saldoFinal[i], 6)
      expect(f.resultado.balanco.ativoTotal[i]).toBeCloseTo(real.resultado.balanco.ativoTotal[i], 6)
    }
    expect(f.resultado.dre.DRE111[8]).toBeCloseTo(plano.resultado.dre.DRE111[8], 9)
    expect(fecha(f)).toBe(true)
  })
  it('rever a receita muda tributos, contas por regra, EBITDA, lucro e caixa', () => {
    const base = preverIntegrado(plano, real, 6), i = 8
    const rec = base.resultado.dre.DRE111[i] + base.resultado.dre.DRE112[i], revisao = Array(24).fill(null)
    revisao[i] = rec * 1.1
    const f = preverIntegrado(plano, real, 6, { pedagio: revisao })
    const d = (cod: string) => f.resultado.dre[cod][i] - base.resultado.dre[cod][i]
    expect(d('DRE111') + d('DRE112')).toBeCloseTo(rec * 0.1, 6)
    expect(d('DRE130')).toBeGreaterThan(0)
    expect(d('DRE223')).toBeCloseTo(rec * 0.1 * 0.03, 6) // outorga variável: 3% da receita
    expect(d('DRE910')).toBeGreaterThan(0)
    expect(f.resultado.fluxo.saldoFinal[i + 2]).not.toBeCloseTo(base.resultado.fluxo.saldoFinal[i + 2], 0)
    expect(fecha(f)).toBe(true)
  })
  it('mês realizado não aceita revisão', () => {
    const r = Array(24).fill(null); r[2] = 1
    expect(() => preverIntegrado(plano, real, 6, { pedagio: r })).toThrow(/realizado/)
  })
  it('folha e investimento revistos também fecham, e o detalhe por conta soma a linha', () => {
    const folha = Array(24).fill(null), capex = Array(24).fill(null), conta = Array(24).fill(null)
    folha[7] = 3000; capex[9] = 5000; conta[10] = 900
    const f = preverIntegrado(plano, real, 6, { DRE211: folha, capex, DRE214: conta })
    expect(f.resultado.dre.DRE211[7]).toBeCloseTo(3000, 6)
    expect(f.resultado.fluxo.investimentos[9]).toBe(5000)
    expect(f.detalheCustos.filter((d) => d.rubrica === 'DRE214').reduce((t, d) => t + d.valores[10], 0)).toBeCloseTo(900, 6)
    expect(fecha(f)).toBe(true)
  })
  it('horizonte de 12 meses prevê só 12', () => {
    const q = { ...p, meses: 12 }
    expect(preverIntegrado(calcularPlano(q), gerarRealizado(q, 12, 6), 6).meses).toBe(12)
  })
})

describe('Realizado importado (RF-02, RF-18)', () => {
  it('substitui os meses informados e recalcula os totais; os demais ficam como estavam', () => {
    const realizado = { DRE111: [6000, null], DRE501: [null, 77], '3.4.01': [700], '3.1.01/2100': [1500] }
    const r = gerarRealizado({ ...p, realizado }, 12, 6)
    expect(r.resultado.dre.DRE111[0]).toBe(6000)
    expect(r.resultado.dre.DRE111[1]).toBeCloseTo(real.resultado.dre.DRE111[1], 9)
    expect(r.resultado.dre.DRE501[1]).toBe(77)
    expect(r.detalheCustos.find((d) => d.conta === '3.4.01')!.valores[0]).toBe(700)
    const soma = (rub: string) => r.detalheCustos.filter((d) => d.rubrica === rub).reduce((t, d) => t + d.valores[0], 0)
    expect(r.resultado.dre.DRE214[0]).toBeCloseTo(soma('DRE214'), 6)
    expect(r.resultado.dre.DRE211[0]).toBeCloseTo(soma('DRE211'), 6)
    expect(fecha(r)).toBe(true)
  })
})
