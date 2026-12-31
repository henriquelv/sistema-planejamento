import { describe, expect, it } from 'vitest'
import {
  reajustarTarifa,
  diasNoMes,
  receitaPedagio,
  projetarOpex,
  folhaMensal,
  apurarLalur,
  recebimentoComPrazo,
  pagamentoMesSeguinte,
  totalAnual,
} from './index'

// Cada teste cita o critério de aceite (CA) ou a regra (RN) do documento.

describe('Receita', () => {
  it('CA-04 / RN-REC-07: tarifa 10,00 com índice 5% vira 10,50', () => {
    expect(reajustarTarifa(10, 0.05)).toBeCloseTo(10.5, 10)
  })

  it('CA-05 / RN-REC-05: fevereiro de ano bissexto tem 29 dias', () => {
    expect(diasNoMes(2028, 2)).toBe(29)
    expect(diasNoMes(2027, 2)).toBe(28)
  })

  it('RN-REC-04: receita = VDM x (1+g) x S x dias x P x tarifa x (1-D)', () => {
    const r = receitaPedagio({
      vdmReal: 1000, crescimento: 0.1, sazonalidade: 1.2, dias: 29,
      participacaoCanal: 0.5, tarifa: 10, descontoCanal: 0.1,
    })
    expect(r).toBeCloseTo(1000 * 1.1 * 1.2 * 29 * 0.5 * 10 * 0.9, 6)
  })

  it('RN-REC-04: rejeita participação ou desconto fora de 0 a 1', () => {
    const base = { vdmReal: 1, crescimento: 0, sazonalidade: 1, dias: 30, tarifa: 1 }
    expect(() => receitaPedagio({ ...base, participacaoCanal: 1.2, descontoCanal: 0 })).toThrow()
    expect(() => receitaPedagio({ ...base, participacaoCanal: 1, descontoCanal: -0.1 })).toThrow()
  })
})

describe('Opex', () => {
  it('CA-06 / RN-OPX-01 e 03: 900 em jan-set com índice 4% projeta 104 por mês', () => {
    expect(projetarOpex({ realizadoAcumulado: 900, mesesDoPeriodo: 9, indice: 0.04 })).toBeCloseTo(104, 10)
  })

  it('RN-OPX-02: divide pelo número de meses do período mesmo com mês sem lançamento', () => {
    // 3 meses, só 2 com lançamento: a média ainda divide por 3
    expect(projetarOpex({ realizadoAcumulado: 600, mesesDoPeriodo: 3, indice: 0 })).toBe(200)
  })

  it('rejeita período sem meses', () => {
    expect(() => projetarOpex({ realizadoAcumulado: 1, mesesDoPeriodo: 0, indice: 0 })).toThrow()
  })
})

describe('Folha', () => {
  it('CA-07 / RN-FOL-05: cada sindicato recebe o seu dissídio', () => {
    const a = folhaMensal({ quantidade: 10, salarioMedio: 1000, dissidio: 0.04, encargos: 0, beneficios: 0 })
    const b = folhaMensal({ quantidade: 10, salarioMedio: 1000, dissidio: 0.06, encargos: 0, beneficios: 0 })
    expect(a).toBeCloseTo(10400, 8)
    expect(b).toBeCloseTo(10600, 8)
  })

  it('RN-FOL: Folha = Q x Sal x (1+Diss) x (1+Enc) + Benef', () => {
    expect(folhaMensal({ quantidade: 2, salarioMedio: 100, dissidio: 0.1, encargos: 0.5, beneficios: 30 }))
      .toBeCloseTo(2 * 100 * 1.1 * 1.5 + 30, 10)
  })
})

describe('LALUR (IR e CSLL)', () => {
  const premissas = {
    aliquotaIR: 0.15, aliquotaAdicional: 0.10, limiteAdicionalMensal: 20, aliquotaCSLL: 0.09,
  }

  it('CA-08 / RN-LAL-02 a 06: fevereiro acumulado dá IR+CSLL de 43,6', () => {
    const jan = apurarLalur({
      lucroAcumulado: -100, adicoes: 0, exclusoes: 0, mesesNoAno: 1,
      prejuizoAnterior: 500, jaReconhecidoNoAno: 0, ...premissas,
    })
    expect(jan.total).toBe(0)
    expect(jan.base).toBe(0)

    const fev = apurarLalur({
      lucroAcumulado: 200, adicoes: 0, exclusoes: 0, mesesNoAno: 2,
      prejuizoAnterior: 500, jaReconhecidoNoAno: jan.total, ...premissas,
    })
    expect(fev.compensacao).toBeCloseTo(60, 10)
    expect(fev.base).toBeCloseTo(140, 10)
    expect(fev.ir).toBeCloseTo(21, 10)
    expect(fev.adicional).toBeCloseTo(10, 10)
    expect(fev.csll).toBeCloseTo(12.6, 10)
    expect(fev.total).toBeCloseTo(43.6, 10)
    expect(fev.despesaDoMes).toBeCloseTo(43.6, 10)
  })

  it('RN-LAL-04: o limite de 30% incide sobre o lucro, não sobre o estoque de prejuízo', () => {
    const r = apurarLalur({
      lucroAcumulado: 1000, adicoes: 0, exclusoes: 0, mesesNoAno: 12,
      prejuizoAnterior: 10_000, jaReconhecidoNoAno: 0, ...premissas,
    })
    expect(r.compensacao).toBe(300)
    expect(r.base).toBe(700)
  })

  it('lucro ajustado zero ou negativo: base e imposto são zero', () => {
    const r = apurarLalur({
      lucroAcumulado: 50, adicoes: 0, exclusoes: 50, mesesNoAno: 6,
      prejuizoAnterior: 100, jaReconhecidoNoAno: 0, ...premissas,
    })
    expect(r.base).toBe(0)
    expect(r.total).toBe(0)
  })

  it('RN-LAL-06: despesa do mês = imposto acumulado menos o já reconhecido', () => {
    const r = apurarLalur({
      lucroAcumulado: 300, adicoes: 0, exclusoes: 0, mesesNoAno: 3,
      prejuizoAnterior: 0, jaReconhecidoNoAno: 40, ...premissas,
    })
    expect(r.despesaDoMes).toBeCloseTo(r.total - 40, 10)
  })
})

describe('Fluxo de caixa', () => {
  it('CA-09 / RN-FC-01: receita 3.000, D+10, mês de 30 dias: 2.000 no mês e 1.000 no seguinte', () => {
    const r = recebimentoComPrazo({ receitaMes: 3000, receitaMesAnterior: 0, dias: 30, diasMesAnterior: 30, prazoDias: 10 })
    expect(r.noMes).toBeCloseTo(2000, 10)
    expect(r.proximoMes).toBeCloseTo(1000, 10)
  })

  it('RN-FC-01: o que sobra do mês anterior entra no mês corrente', () => {
    const r = recebimentoComPrazo({ receitaMes: 3000, receitaMesAnterior: 3000, dias: 30, diasMesAnterior: 30, prazoDias: 10 })
    expect(r.recebido).toBeCloseTo(2000 + 1000, 10)
  })

  it('CA-10 / RN-FC-03: ISS apurado em março é pago em abril', () => {
    const iss = [0, 0, 500, 0, 0, 0, 0, 0, 0, 0, 0, 0] // índice 2 = março
    const pago = pagamentoMesSeguinte(iss, 0)
    expect(pago[2]).toBe(0)
    expect(pago[3]).toBe(500)
  })

  it('RN-FC-03: o pagamento de janeiro vem do saldo de dezembro do ano anterior', () => {
    expect(pagamentoMesSeguinte([10, 20], 99)).toEqual([99, 10])
  })
})

describe('Visão mensal e anual', () => {
  const meses = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]

  it('CA-14 / RN-LP: DRE soma os 12 meses', () => {
    expect(totalAnual(meses, 'soma')).toBe(78)
  })
  it('CA-14 / RN-LP: saldo final de caixa e balanço usam dezembro', () => {
    expect(totalAnual(meses, 'ultimo')).toBe(12)
  })
  it('RN-LP: saldo inicial usa janeiro', () => {
    expect(totalAnual(meses, 'primeiro')).toBe(1)
  })
  it('exige exatamente 12 meses', () => {
    expect(() => totalAnual([1, 2], 'soma')).toThrow()
  })
})
