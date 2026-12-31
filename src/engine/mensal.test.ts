import { describe, expect, it } from 'vitest'
import { calcularMensal, TOLERANCIA_CHECK, type EntradaMensal } from './mensal'

const zeros = (n: number) => Array.from({ length: n }, () => 0)
const cheia = (n: number, v: number) => Array.from({ length: n }, () => v)

/** Gerador pseudoaleatório com semente fixa, para os testes serem repetíveis. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Cenário base em R$ mil. O patrimônio líquido inicial fecha o balanço de abertura. */
function cenarioBase(meses = 12, anoInicial = 2027): EntradaMensal {
  const inicial = {
    caixa: 2000, contasReceber: 1500, permanente: 20000, fornecedores: 600,
    tributosAPagar: 200, impostoRendaAPagar: 50, dividendosAPagar: 0, patrimonioLiquido: 0,
  }
  const emprestimoInicial = 5000
  inicial.patrimonioLiquido =
    inicial.caixa + inicial.contasReceber + inicial.permanente -
    (inicial.fornecedores + inicial.tributosAPagar + inicial.impostoRendaAPagar + inicial.dividendosAPagar + emprestimoInicial)
  return {
    anoInicial, meses,
    receita: {
      DRE111: cheia(meses, 1000), DRE112: cheia(meses, 3000), DRE113: cheia(meses, 100), DRE120: cheia(meses, 200),
    },
    prazosRecebimento: { DRE111: 10, DRE112: 25, DRE113: 15 },
    aliquotasReceita: { DRE131: cheia(meses, 0.0065), DRE132: cheia(meses, 0.03), DRE133: cheia(meses, 0.03) },
    custos: {
      DRE211: cheia(meses, 800), DRE212: cheia(meses, 400), DRE214: cheia(meses, 300),
      DRE221: cheia(meses, 150), DRE222: cheia(meses, 100), DRE231: cheia(meses, 200),
    },
    pagamentoCustoNoMes: { DRE212: 0.5, DRE214: 0 },
    depreciacao: cheia(meses, 250),
    capex: cheia(meses, 300),
    naoOperacional: zeros(meses),
    outrasDespesasFinanceiras: cheia(meses, 5),
    dividendosDeclarados: zeros(meses),
    emprestimo: {
      saldoInicial: emprestimoInicial, taxaAnual: 0.12,
      amortizacao: cheia(meses, 100), captacao: zeros(meses),
    },
    receitaFinanceira: {
      cdiMensal: cheia(meses, 0.01), percentualCDI: 1, percentualAplicado: 0.9,
      aliquotaPIS: 0.0065, aliquotaCOFINS: 0.04,
    },
    lalur: {
      aliquotaIR: 0.15, aliquotaAdicional: 0.10, limiteAdicionalMensal: 20, aliquotaCSLL: 0.09,
      prejuizoInicial: 0, baseNegativaInicial: 0, adicoes: zeros(meses), exclusoes: zeros(meses),
    },
    caixaMinimo: 0,
    inicial,
  }
}

/** Cenário vazio: só o que o teste preenche existe. */
function cenarioVazio(meses: number, anoInicial = 2027): EntradaMensal {
  const b = cenarioBase(meses, anoInicial)
  return {
    ...b,
    receita: { DRE111: zeros(meses), DRE112: zeros(meses), DRE113: zeros(meses), DRE120: zeros(meses) },
    custos: {}, pagamentoCustoNoMes: {}, depreciacao: zeros(meses), capex: zeros(meses),
    outrasDespesasFinanceiras: zeros(meses),
    emprestimo: { saldoInicial: 0, taxaAnual: 0, amortizacao: zeros(meses), captacao: zeros(meses) },
    receitaFinanceira: { ...b.receitaFinanceira, percentualAplicado: 0 },
    inicial: { caixa: 0, contasReceber: 0, permanente: 0, fornecedores: 0, tributosAPagar: 0, impostoRendaAPagar: 0, dividendosAPagar: 0, patrimonioLiquido: 0 },
  }
}

const todosZero = (check: number[]) => check.every((c) => Math.abs(c) < TOLERANCIA_CHECK)

describe('CA-11 / RN-BAL-05: o Check do Balanço fecha em zero', () => {
  it('cenário base de 24 meses', () => {
    const r = calcularMensal(cenarioBase(24))
    expect(todosZero(r.check)).toBe(true)
  })

  it('invariante: 40 cenários aleatórios, com prejuízo, captação e dividendos', () => {
    const rnd = mulberry32(2027)
    for (let k = 0; k < 40; k++) {
      const n = 12 + Math.floor(rnd() * 36)
      const e = cenarioBase(n)
      const serie = (media: number, vol: number) => Array.from({ length: n }, () => media * (1 + (rnd() - 0.5) * vol))
      e.receita.DRE111 = serie(1000, 1.5)
      e.receita.DRE112 = serie(3000, 1.5)
      e.custos.DRE211 = serie(2500, 1.2) // custo alto: gera meses de prejuízo
      e.custos.DRE212 = serie(900, 1)
      e.capex = serie(400, 2)
      e.depreciacao = serie(250, 0.5)
      e.dividendosDeclarados = serie(rnd() < 0.5 ? 0 : 200, 2)
      e.naoOperacional = serie(0, 400).map((v) => v - 100)
      e.caixaMinimo = rnd() * 3000
      e.lalur.prejuizoInicial = rnd() * 5000
      e.lalur.baseNegativaInicial = rnd() * 5000
      e.lalur.adicoes = serie(30, 1)
      const r = calcularMensal(e)
      expect(todosZero(r.check), `cenário ${k}`).toBe(true)
    }
  })

  it('RN-BAL-07: Disponível + Aplicações é igual ao Saldo Final do Fluxo', () => {
    const r = calcularMensal(cenarioBase(12))
    r.fluxo.saldoFinal.forEach((s, i) => {
      expect(r.balanco.disponivel[i] + r.balanco.aplicacoes[i]).toBeCloseTo(s, 9)
    })
  })

  it('RN-FC-07 / RN-FC-10: saldo inicial seguinte é o saldo final anterior', () => {
    const r = calcularMensal(cenarioBase(6))
    expect(r.fluxo.saldoInicial[0]).toBe(2000)
    for (let i = 1; i < 6; i++) expect(r.fluxo.saldoInicial[i]).toBeCloseTo(r.fluxo.saldoFinal[i - 1], 9)
    r.fluxo.saldoFinal.forEach((s, i) => expect(s).toBeCloseTo(r.fluxo.saldoInicial[i] + r.fluxo.geracaoDeCaixa[i], 9))
  })
})

describe('DRE (4.10)', () => {
  const r = calcularMensal(cenarioBase(12))
  const dre = r.dre
  it('RN-DRE-08: totalizadoras são a soma das linhas', () => {
    for (let i = 0; i < 12; i++) {
      expect(dre.DRE110[i]).toBeCloseTo(dre.DRE111[i] + dre.DRE112[i] + dre.DRE113[i], 9)
      expect(dre.DRE100[i]).toBeCloseTo(dre.DRE110[i] + dre.DRE120[i], 9)
      expect(dre.DRE130[i]).toBeCloseTo(dre.DRE131[i] + dre.DRE132[i] + dre.DRE133[i], 9)
    }
  })
  it('RN-DRE-02 a 06: resultados e EBITDA', () => {
    for (let i = 0; i < 12; i++) {
      expect(dre.DRE400[i]).toBeCloseTo(dre.DRE100[i] - dre.DRE130[i] - dre.DRE200[i] - dre.DRE300[i], 9)
      expect(dre.DRE700[i]).toBeCloseTo(dre.DRE500[i] - dre.DRE600[i], 9)
      expect(dre.DRE810[i]).toBeCloseTo(dre.DRE400[i] + dre.DRE700[i] + dre.DRE800[i], 9)
      expect(dre.DRE900[i]).toBeCloseTo(dre.DRE810[i] - dre.DRE821[i] - dre.DRE823[i], 9)
      expect(dre.DRE910[i]).toBeCloseTo(dre.DRE400[i] + dre.DRE300[i], 9)
    }
  })
  it('RN-DRE-07: Margem EBITDA = EBITDA / Receita Líquida', () => {
    expect(r.margemEbitda[0]).toBeCloseTo(dre.DRE910[0] / (dre.DRE100[0] - dre.DRE130[0]), 9)
  })
  it('Margem EBITDA fica vazia quando a receita líquida é zero', () => {
    expect(calcularMensal(cenarioVazio(1)).margemEbitda[0]).toBeNull()
  })
})

describe('Tributos e Fluxo', () => {
  it('RN-TRI-05: a receita de construção fica fora da base dos tributos', () => {
    const e = cenarioVazio(1)
    e.receita.DRE120 = [500]
    const r = calcularMensal(e)
    expect(r.dre.DRE130[0]).toBe(0)
  })

  it('RF-06 / decisão 12: CBS, IBS e ICMS entram em DRE134 a DRE136, na base da receita e pagos no mês seguinte', () => {
    const e = cenarioBase(12)
    e.aliquotasReceita.DRE134 = cheia(12, 0.088)
    e.aliquotasReceita.DRE135 = cheia(12, 0.001)
    e.aliquotasReceita.DRE136 = cheia(12, 0.02)
    const r = calcularMensal(e)
    const base = r.dre.DRE110[0]
    expect(r.dre.DRE134[0]).toBeCloseTo(base * 0.088, 9)
    expect(r.dre.DRE135[0]).toBeCloseTo(base * 0.001, 9)
    expect(r.dre.DRE136[0]).toBeCloseTo(base * 0.02, 9)
    expect(r.dre.DRE130[0]).toBeCloseTo(r.dre.DRE131[0] + r.dre.DRE132[0] + r.dre.DRE133[0] + r.dre.DRE134[0] + r.dre.DRE135[0] + r.dre.DRE136[0], 9)
    expect(r.fluxo.tributosPagos[1]).toBeCloseTo(r.dre.DRE130[0] + r.dre.DRE610[0] + r.dre.DRE611[0], 9)
    expect(todosZero(r.check)).toBe(true)
  })

  it('CA-10 / RN-FC-03: ISS apurado em março é pago em abril', () => {
    const e = cenarioVazio(6)
    e.aliquotasReceita = { DRE131: zeros(6), DRE132: zeros(6), DRE133: cheia(6, 0.1) }
    e.receita.DRE111 = [0, 0, 1000, 0, 0, 0]
    e.prazosRecebimento = { DRE111: 0, DRE112: 0, DRE113: 0 }
    e.lalur.aliquotaIR = 0; e.lalur.aliquotaAdicional = 0; e.lalur.aliquotaCSLL = 0
    const r = calcularMensal(e)
    expect(r.dre.DRE133[2]).toBeCloseTo(100, 9)
    expect(r.fluxo.tributosPagos[2]).toBe(0)
    expect(r.fluxo.tributosPagos[3]).toBeCloseTo(100, 9)
  })

  it('CA-09 / RN-FC-01: receita de 3.000 com D+10 em abril (30 dias): 2.000 no mês e 1.000 em maio', () => {
    const e = cenarioVazio(6)
    e.receita.DRE111 = [0, 0, 0, 3000, 0, 0]
    e.prazosRecebimento = { DRE111: 10, DRE112: 0, DRE113: 0 }
    e.aliquotasReceita = { DRE131: zeros(6), DRE132: zeros(6), DRE133: zeros(6) }
    const r = calcularMensal(e)
    expect(r.fluxo.recebimentos[3]).toBeCloseTo(2000, 9)
    expect(r.fluxo.recebimentos[4]).toBeCloseTo(1000, 9)
  })

  it('RN-FIN-07: a amortização do principal não passa pela DRE; os juros sim', () => {
    const e = cenarioVazio(3)
    e.emprestimo = { saldoInicial: 1000, taxaAnual: 0.12, amortizacao: [100, 100, 100], captacao: zeros(3) }
    e.inicial.caixa = 1000
    e.inicial.patrimonioLiquido = 0
    const r = calcularMensal(e)
    const i = Math.pow(1.12, 1 / 12) - 1
    expect(r.dre.DRE601[0]).toBeCloseTo(1000 * i, 9)
    expect(r.dre.DRE601[1]).toBeCloseTo(900 * i, 9)
    expect(r.balanco.emprestimos[2]).toBeCloseTo(700, 9)
  })
})

describe('Receita financeira (RN-RFI-03)', () => {
  it('usa o saldo final do mês anterior, sem cálculo circular', () => {
    const e = cenarioVazio(2)
    e.inicial.caixa = 1000; e.inicial.patrimonioLiquido = 1000
    e.receitaFinanceira = { cdiMensal: [0.01, 0.01], percentualCDI: 1, percentualAplicado: 1, aliquotaPIS: 0, aliquotaCOFINS: 0 }
    const r = calcularMensal(e)
    expect(r.dre.DRE501[0]).toBeCloseTo(1000 * 0.01, 9) // saldo inicial digitado
    expect(r.dre.DRE501[1]).toBeCloseTo(r.fluxo.saldoFinal[0] * 0.01, 9)
  })

  it('PIS e COFINS da receita financeira vão para DRE610 e DRE611', () => {
    const e = cenarioVazio(1)
    e.inicial.caixa = 1000; e.inicial.patrimonioLiquido = 1000
    e.receitaFinanceira = { cdiMensal: [0.01], percentualCDI: 1, percentualAplicado: 1, aliquotaPIS: 0.0065, aliquotaCOFINS: 0.04 }
    const r = calcularMensal(e)
    expect(r.dre.DRE610[0]).toBeCloseTo(10 * 0.0065, 9)
    expect(r.dre.DRE611[0]).toBeCloseTo(10 * 0.04, 9)
  })
})

describe('Captação automática (RN-FIN-05 e 06)', () => {
  it('capta o que falta para o caixa mínimo e avisa; juros só no mês seguinte', () => {
    const e = cenarioVazio(3)
    e.inicial.caixa = 100; e.inicial.patrimonioLiquido = 100
    e.custos = { DRE211: [500, 0, 0] }
    e.emprestimo.taxaAnual = 0.12
    e.caixaMinimo = 300
    const r = calcularMensal(e)
    expect(r.alertasCaixaMinimo[0]).toBe(true)
    expect(r.captacaoAutomatica[0]).toBeGreaterThan(0)
    r.fluxo.saldoFinal.forEach((s) => expect(s).toBeGreaterThanOrEqual(300 - 1e-9))
    expect(r.dre.DRE601[0]).toBe(0)
    expect(r.dre.DRE601[1]).toBeGreaterThan(0)
    expect(todosZero(r.check)).toBe(true)
  })

  it('sem necessidade, não capta e não alerta', () => {
    const r = calcularMensal(cenarioBase(12))
    expect(r.captacaoAutomatica.every((c) => c === 0)).toBe(true)
    expect(r.alertasCaixaMinimo.every((a) => !a)).toBe(true)
  })
})

describe('Captação sugerida quitada com a sobra de caixa', () => {
  const cenario = (quitar?: boolean) => {
    const e = cenarioVazio(5)
    e.inicial.caixa = 100; e.inicial.patrimonioLiquido = 100
    e.custos = { DRE211: [500, 0, 0, 0, 0] }
    e.receita.DRE111 = [0, 0, 5000, 0, 0]
    e.prazosRecebimento = { DRE111: 0, DRE112: 0, DRE113: 0 }
    e.aliquotasReceita = { DRE131: zeros(5), DRE132: zeros(5), DRE133: zeros(5) }
    e.lalur.aliquotaIR = 0; e.lalur.aliquotaAdicional = 0; e.lalur.aliquotaCSLL = 0
    e.emprestimo.taxaAnual = 0.12
    e.caixaMinimo = 300
    e.quitarCaptacaoComSobra = quitar
    return e
  }
  it('quando a sobra de caixa aparece, a captação sugerida é quitada e a dívida zera', () => {
    const r = calcularMensal(cenario(true))
    expect(r.captacaoAutomatica[0]).toBeGreaterThan(0)
    expect(r.balanco.emprestimos[1]).toBeGreaterThan(0) // ainda devendo antes da receita
    expect(r.balanco.emprestimos[4]).toBeCloseTo(0, 6) // quitada
    expect(todosZero(r.check)).toBe(true)
    r.fluxo.saldoFinal.forEach((s) => expect(s).toBeGreaterThanOrEqual(300 - 1e-9)) // nunca abaixo do mínimo
  })
  it('a quitação aparece como amortização no Fluxo e não passa pela DRE', () => {
    const r = calcularMensal(cenario(true))
    const quitado = r.fluxo.amortizacao.reduce((a, b) => a + b, 0)
    expect(quitado).toBeCloseTo(r.captacaoAutomatica.reduce((a, b) => a + b, 0), 6)
  })
  it('desligada, a captação fica em aberto, como antes', () => {
    const r = calcularMensal(cenario(false))
    expect(r.balanco.emprestimos[4]).toBeGreaterThan(0)
    expect(todosZero(r.check)).toBe(true)
  })
  it('invariante: Check zero com captação e quitação em cenários aleatórios', () => {
    const rnd = mulberry32(77)
    for (let k = 0; k < 30; k++) {
      const n = 24
      const e = cenarioBase(n)
      e.custos.DRE211 = Array.from({ length: n }, () => 500 + rnd() * 6000)
      e.receita.DRE112 = Array.from({ length: n }, () => rnd() * 9000)
      e.caixaMinimo = 500 + rnd() * 3000
      e.quitarCaptacaoComSobra = true
      const r = calcularMensal(e)
      expect(todosZero(r.check), `cenário ${k}`).toBe(true)
      r.fluxo.saldoFinal.forEach((s) => expect(s).toBeGreaterThanOrEqual(e.caixaMinimo - 1e-6))
    }
  })
})

describe('IR e CSLL integrados ao DRE (4.9)', () => {
  const umMes = (prejIR: number, baseNeg: number) => {
    const e = cenarioVazio(1)
    e.receita.DRE111 = [1000]
    e.aliquotasReceita = { DRE131: [0], DRE132: [0], DRE133: [0] }
    e.lalur.prejuizoInicial = prejIR
    e.lalur.baseNegativaInicial = baseNeg
    return calcularMensal(e)
  }

  it('RN-LAL-03 e 05: IR e CSLL compensam em saldos separados, 30% do lucro', () => {
    const r = umMes(10_000, 0)
    // IR: base 700, 15% = 105, adicional (700 - 20) x 10% = 68
    expect(r.dre.DRE823[0]).toBeCloseTo(173, 9)
    // CSLL: sem base negativa, base cheia de 1.000 x 9%
    expect(r.dre.DRE821[0]).toBeCloseTo(90, 9)
  })

  it('o prejuízo de um ano compensa o ano seguinte (RN-LAL-07)', () => {
    const e = cenarioVazio(24)
    e.receita.DRE111 = [...cheia(12, 0), ...cheia(11, 0), 1000]
    e.custos = { DRE211: [...cheia(12, 100), ...zeros(12)] } // ano 1 em prejuízo de 1.200
    e.prazosRecebimento = { DRE111: 0, DRE112: 0, DRE113: 0 }
    e.aliquotasReceita = { DRE131: zeros(24), DRE132: zeros(24), DRE133: zeros(24) }
    const sem = calcularMensal({ ...e, custos: {} })
    const com = calcularMensal(e)
    expect(com.dre.DRE823[23] + com.dre.DRE821[23]).toBeLessThan(sem.dre.DRE823[23] + sem.dre.DRE821[23])
  })
})

describe('Pagamento com calendário próprio (RN-FOL-08)', () => {
  it('férias e 13º provisionados na DRE todo mês e pagos só em dezembro; Check segue zero', () => {
    const e = cenarioBase(12)
    e.custos.DRE211 = cheia(12, 1000)
    e.pagoEspecifico = { DRE211: [...cheia(11, 800), 800 + 2400] } // 200/mês provisionados, pagos em dez
    const r = calcularMensal(e)
    const semCalendario = calcularMensal({ ...e, pagoEspecifico: undefined })
    expect(r.dre.DRE211[0]).toBe(1000)
    expect(semCalendario.fluxo.custosPagos[5] - r.fluxo.custosPagos[5]).toBeCloseTo(200, 9)
    expect(r.fluxo.custosPagos[11] - semCalendario.fluxo.custosPagos[11]).toBeCloseTo(2400 - 200, 9)
    expect(todosZero(r.check)).toBe(true)
    expect(r.balanco.fornecedores[10]).toBeGreaterThan(r.balanco.fornecedores[0])
  })
  it('rejeita série de pagamento com tamanho errado', () => {
    const e = cenarioBase(12)
    e.pagoEspecifico = { DRE211: [1, 2] }
    expect(() => calcularMensal(e)).toThrow()
  })
})

describe('Entradas inválidas', () => {
  it('rejeita série com tamanho diferente do número de meses', () => {
    const e = cenarioBase(12)
    e.capex = [1, 2]
    expect(() => calcularMensal(e)).toThrow()
  })
  it('rejeita balanço de abertura que não fecha', () => {
    const e = cenarioBase(12)
    e.inicial.patrimonioLiquido += 1
    expect(() => calcularMensal(e)).toThrow(/abertura/)
  })
  it('rejeita código de custo desconhecido', () => {
    const e = cenarioBase(12)
    ;(e.custos as Record<string, number[]>).DRE999 = zeros(12)
    expect(() => calcularMensal(e)).toThrow(/DRE999/)
  })
  it('rejeita prazo de recebimento maior que o mês', () => {
    const e = cenarioBase(12)
    e.prazosRecebimento.DRE111 = 40
    expect(() => calcularMensal(e)).toThrow()
  })
})
