import { describe, expect, it } from 'vitest'
import { TOLERANCIA_CHECK } from '../engine/mensal'
import { anosDe } from '../engine/longoprazo'
import { premissasDemo, premissasServicos } from './demo'
import { calcularPlano, consolidarPlanos, gerarRealizado } from './plano'

describe('Plano de demonstração', () => {
  const p = premissasDemo()

  it('CA-11 / CA-14: 30 anos (360 meses), Check zero em todos os meses', () => {
    const plano = calcularPlano({ ...p, meses: 360 })
    expect(plano.resultado.check).toHaveLength(360)
    expect(plano.resultado.check.every((c) => Math.abs(c) < TOLERANCIA_CHECK)).toBe(true)
  })

  it('resultados plausíveis: margem EBITDA entre 30% e 85% e caixa nunca abaixo do mínimo', () => {
    const plano = calcularPlano({ ...p, meses: 120 })
    const m = plano.resultado.margemEbitda
    expect(m.every((x) => x !== null && x > 0.3 && x < 0.85)).toBe(true)
    plano.resultado.fluxo.saldoFinal.forEach((s) => expect(s).toBeGreaterThanOrEqual(p.caixaMinimo - 1e-6))
  })

  it('CA-14: DRE anual igual à soma dos meses; saldo anual igual ao de dezembro', () => {
    const plano = calcularPlano({ ...p, meses: 36 })
    const r = plano.resultado
    const anual = anosDe(r.dre.DRE900, 'soma')
    for (let a = 0; a < 3; a++) {
      expect(anual[a]).toBeCloseTo(r.dre.DRE900.slice(a * 12, a * 12 + 12).reduce((x, y) => x + y, 0), 9)
    }
    expect(anosDe(r.fluxo.saldoFinal, 'ultimo')[0]).toBe(r.fluxo.saldoFinal[11])
  })

  it('CA-04 e CA-05: tarifa reajustada no aniversário e fevereiro bissexto com 29 dias', () => {
    const plano = calcularPlano({ ...p, anoInicial: 2027, meses: 24 })
    // Mesma receita por dia em fev/2027 (28) e fev/2028 (29), exceto crescimento e reajuste
    const r = plano.resultado.dre.DRE111
    const porDia27 = r[1] / 28
    const porDia28 = r[13] / 29
    expect(porDia28 / porDia27).toBeGreaterThan(1) // cresce, e não cai por ter 29 dias
    expect(plano.tarifaLeve[0]).toBeCloseTo(p.tarifaLeve, 9)
    const mesAniv = p.mesReajuste - 1
    expect(plano.tarifaLeve[mesAniv]).toBeCloseTo(p.tarifaLeve * (1 + p.indiceTarifa), 9)
  })

  it('RN-TRI-03: a alíquota de cada tributo segue a vigência do mês (reforma tributária)', () => {
    const plano = calcularPlano({ ...p, anoInicial: 2027, meses: 120 })
    const d = plano.resultado.dre
    expect(d.DRE131[0]).toBe(0) // PIS extinto em 2027
    expect(d.DRE134[0]).toBeGreaterThan(0) // CBS cobrada
    expect(d.DRE133[12 * 2]).toBeGreaterThan(0) // 2029: ISS em redução
    expect(d.DRE133[12 * 6]).toBe(0) // 2033: ISS deixa de existir
    expect(d.DRE133[12 * 2]).toBeLessThan(d.DRE133[0] * 1.5)
  })

  it('RN-REC-06 / RN-REC-05: ajuste manual do VDM guarda calculado, ajustado, motivo e autor', () => {
    const base = calcularPlano({ ...p, meses: 12 })
    const ajustado = calcularPlano({
      ...p, meses: 12,
      ajustesVdm: [{ praca: p.pracas[0].id, mes: 2, fator: 1.1, motivo: 'Feriado prolongado', autor: 'controladoria' }],
    })
    expect(ajustado.resultado.dre.DRE111[2]).toBeGreaterThan(base.resultado.dre.DRE111[2])
    expect(ajustado.ajustes[0]).toMatchObject({ motivo: 'Feriado prolongado', autor: 'controladoria' })
    expect(ajustado.ajustes[0].valorAjustado).toBeGreaterThan(ajustado.ajustes[0].valorCalculado)
  })

  it('RN-OPX-06: OBZ digitado na linha prevalece e muda o resultado', () => {
    const linhas = p.opex.map((l, k) => (k === 0 ? { ...l, manual: Array(12).fill(0) } : l))
    const base = calcularPlano({ ...p, meses: 12 })
    const obz = calcularPlano({ ...p, meses: 12, opex: linhas })
    expect(obz.resultado.dre[p.opex[0].rubrica][0]).toBeLessThan(base.resultado.dre[p.opex[0].rubrica][0])
  })

  it('RF-42 / RN-SIM-01 e 03: simular não altera a premissa de origem e usa o mesmo motor', () => {
    const copia = structuredClone(p)
    const sim = calcularPlano({ ...p, meses: 24, pracas: p.pracas.map((x) => ({ ...x, vdm: x.vdm * 1.1 })) })
    const base = calcularPlano({ ...p, meses: 24 })
    expect(p).toEqual(copia)
    expect(anosDe(sim.resultado.dre.DRE910, 'soma')[0]).toBeGreaterThan(anosDe(base.resultado.dre.DRE910, 'soma')[0])
  })

  it('RN-FC-09: dividendos seguem o payout sobre o lucro do mês anterior, e o Check segue zero', () => {
    const plano = calcularPlano({ ...p, meses: 36, payoutDividendos: 0.9 })
    const d = plano.resultado.dividendosDeclarados
    const l = plano.resultado.dre.DRE900
    expect(d[0]).toBe(p.dividendoMensal) // sem mês anterior, vale o valor mensal digitado
    for (let i = 1; i < 36; i++) expect(d[i]).toBeCloseTo(0.9 * Math.max(l[i - 1], 0), 6)
    expect(plano.resultado.check.every((c) => Math.abs(c) < TOLERANCIA_CHECK)).toBe(true)
  })

  it('o caixa de 30 anos não explode quando há política de dividendos', () => {
    const plano = calcularPlano({ ...p, meses: 360, payoutDividendos: 0.9 })
    const final = plano.resultado.fluxo.saldoFinal[359]
    const semPolitica = calcularPlano({ ...p, meses: 360, payoutDividendos: undefined }).resultado.fluxo.saldoFinal[359]
    expect(final).toBeLessThan(semPolitica / 5)
  })

  it('rejeita premissas inválidas (horizonte acima de 30 anos, participação fora de 0 a 1)', () => {
    expect(() => calcularPlano({ ...p, meses: 361 })).toThrow()
    expect(() => calcularPlano({ ...p, participacaoPesado: 1.5 })).toThrow()
  })
})

describe('Realizado sintético e consolidação', () => {
  const p = premissasDemo()

  it('o realizado só existe até o mês de corte e difere do orçado', () => {
    const orc = calcularPlano({ ...p, meses: 24 })
    const real = gerarRealizado(p, 24, 6)
    expect(real.meses).toBe(6)
    expect(real.resultado.dre.DRE100[0]).not.toBe(orc.resultado.dre.DRE100[0])
    expect(real.resultado.check.every((c) => Math.abs(c) < TOLERANCIA_CHECK)).toBe(true)
  })

  it('CA-13: o detalhe por CC e conta soma a linha da DRE', () => {
    const plano = calcularPlano({ ...p, meses: 12 })
    for (const rub of ['DRE212', 'DRE214', 'DRE215']) {
      const linhas = plano.detalheCustos.filter((l) => l.rubrica === rub)
      const soma = linhas.reduce((a, l) => a + l.valores[0], 0)
      expect(soma).toBeCloseTo(plano.resultado.dre[rub][0], 9)
    }
  })

  it('RN-CON: consolidar duas empresas elimina a operação entre elas sem diferença', () => {
    const a = calcularPlano({ ...premissasDemo(), meses: 12 })
    const b = calcularPlano({ ...premissasServicos(), meses: 12 })
    const c = consolidarPlanos(a, b, 0.6, 12)
    expect(c.fechado).toBe(true)
    expect(c.diferencas).toHaveLength(0)
    expect(c.valores.receita).toBeLessThan(a.resultado.dre.DRE100.reduce((x, y) => x + y, 0) + b.resultado.dre.DRE100.reduce((x, y) => x + y, 0))
  })
})

describe('Novo contrato de financiamento (RF-20)', () => {
  const p = premissasDemo()
  const novo = { id: 'N1', nome: 'Novo contrato', principal: 6000, taxaAnual: 0.12, prazoMeses: 12, carenciaMeses: 0, sistema: 'SAC' as const, inicio: 6 }
  it('entra como captação no mês de início, rende juros só no mês seguinte e amortiza até zerar', () => {
    const base = calcularPlano({ ...p, meses: 36 })
    const com = calcularPlano({ ...p, meses: 36, contratos: [...p.contratos, novo] })
    expect(com.resultado.fluxo.captacao[6] - base.resultado.fluxo.captacao[6]).toBeCloseTo(6000, 6)
    expect(com.resultado.dre.DRE601[6]).toBeCloseTo(base.resultado.dre.DRE601[6], 6) // sem juros no mês da captação
    expect(com.resultado.dre.DRE601[7]).toBeGreaterThan(base.resultado.dre.DRE601[7])
    const t = com.entrada.emprestimo.tranches!.at(-1)!
    const soma = (x: number[]) => x.reduce((a, b) => a + b, 0)
    expect(soma(t.captacao) - soma(t.amortizacao)).toBeCloseTo(0, 6) // 12 parcelas depois, o saldo do novo contrato é zero
    expect(t.amortizacao[6]).toBe(0) // a 1ª parcela só vem depois do mês da captação
    expect(t.amortizacao[7]).toBeGreaterThan(0)
    expect(com.resultado.check.every((c) => Math.abs(c) < TOLERANCIA_CHECK)).toBe(true)
  })
  it('contrato que começa no mês 0 entra como saldo inicial, como antes', () => {
    const c = calcularPlano({ ...p, meses: 12, contratos: [{ ...novo, inicio: 0 }] })
    expect(c.entrada.emprestimo.saldoInicial).toBe(6000 + 0)
  })
})

describe('Desempenho (RNF-04)', () => {
  it('recalcular 1 ano leva menos de 90 s e 30 anos menos de 10 min (medido em milissegundos)', () => {
    const p = premissasDemo()
    let t = performance.now()
    calcularPlano({ ...p, meses: 12 })
    expect(performance.now() - t).toBeLessThan(90_000)
    t = performance.now()
    calcularPlano({ ...p, meses: 360 })
    expect(performance.now() - t).toBeLessThan(600_000)
  })
})
