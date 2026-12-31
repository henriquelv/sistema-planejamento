import { describe, expect, it } from 'vitest'
import { cronogramaProvisao, fatorDissidio } from './folha'
import { exigeJustificativa, projetarConta } from './opex'
import { depreciacaoLinear, frotaARenovar, serieCapex } from './capex'
import { cronogramaContrato } from './emprestimos'
import { consolidar } from './consolidacao'
import { editarForecast, montarForecast, variacao } from './forecast'
import { anosDe, crescerPorIndice, ratear, serieEvento } from './longoprazo'

const soma = (xs: number[]) => xs.reduce((a, b) => a + b, 0)

describe('Folha (4.4)', () => {
  it('CA-07 / RN-FOL-06: dissídio de cada sindicato vale a partir da sua data-base', () => {
    const a = [{ dataBase: '2027-05', percentual: 0.04 }]
    const b = [{ dataBase: '2027-09', percentual: 0.06 }]
    expect(fatorDissidio(a, '2027-04')).toBe(1)
    expect(fatorDissidio(a, '2027-05')).toBeCloseTo(1.04, 12)
    expect(fatorDissidio(b, '2027-08')).toBe(1)
    expect(fatorDissidio(b, '2027-09')).toBeCloseTo(1.06, 12)
  })
  it('reajustes de anos diferentes se acumulam', () => {
    const r = [{ dataBase: '2027-05', percentual: 0.04 }, { dataBase: '2028-05', percentual: 0.05 }]
    expect(fatorDissidio(r, '2028-06')).toBeCloseTo(1.04 * 1.05, 12)
  })
  it('RN-FOL-08: provisão mensal paga nos meses parametrizados, sem perder valor', () => {
    const prov = Array(24).fill(100)
    const r = cronogramaProvisao({ provisaoMensal: prov, mesesPagamento: [12], mesInicial: 1 })
    expect(r.pago[11]).toBeCloseTo(1200, 9)
    expect(r.pago[10]).toBe(0)
    expect(r.saldo[11]).toBeCloseTo(0, 9)
    expect(soma(prov)).toBeCloseTo(soma(r.pago) + r.saldo[23], 9)
  })
  it('rejeita mês de pagamento fora de 1 a 12', () => {
    expect(() => cronogramaProvisao({ provisaoMensal: [1], mesesPagamento: [13], mesInicial: 1 })).toThrow()
  })
})

describe('Opex (4.5)', () => {
  it('CA-06: 900 em jan-set com índice de 4% projeta 104 por mês', () => {
    const r = projetarConta({ realizadoNoPeriodo: 900, mesesDoPeriodo: 9, indice: 0.04, mesesProjetados: 12 })
    expect(r.every((v) => Math.abs(v - 104) < 1e-9)).toBe(true)
  })
  it('RN-OPX-06: valor de OBZ ou digitado prevalece sobre a média', () => {
    const r = projetarConta({
      realizadoNoPeriodo: 900, mesesDoPeriodo: 9, indice: 0.04, mesesProjetados: 3, manual: [50, undefined, 70],
    })
    expect(r[0]).toBe(50)
    expect(r[1]).toBeCloseTo(104, 9)
    expect(r[2]).toBe(70)
  })
  it('RN-OPX-04: conta de exceção usa regra própria, não a média', () => {
    const r = projetarConta({
      realizadoNoPeriodo: 900, mesesDoPeriodo: 9, indice: 0.04, mesesProjetados: 3, excecao: (m) => 10 * (m + 1),
    })
    expect(r).toEqual([10, 20, 30])
  })
  it('RN-OPX-08: justificativa obrigatória acima do limite de desvio', () => {
    expect(exigeJustificativa(130, 100, 0.2)).toBe(true)
    expect(exigeJustificativa(120, 100, 0.2)).toBe(false)
    expect(exigeJustificativa(70, 100, 0.2)).toBe(true)
    expect(exigeJustificativa(5, 0, 0.2)).toBe(true)
    expect(exigeJustificativa(0, 0, 0.2)).toBe(false)
  })
})

describe('Depreciação e Capex (4.6)', () => {
  it('RN-DEP-04: linear, começa no mês seguinte à entrada em operação', () => {
    const d = depreciacaoLinear({ custo: 1200, taxaAnual: 0.1, entradaOperacao: '2027-03', anoInicial: 2027, meses: 12 })
    expect(d[2]).toBe(0)
    expect(d[3]).toBeCloseTo(10, 9) // 1200 x 10% / 12
  })
  it('RN-DEP-06: o acumulado nunca supera o custo', () => {
    const d = depreciacaoLinear({ custo: 100, taxaAnual: 0.5, entradaOperacao: '2027-01', anoInicial: 2027, meses: 60 })
    expect(soma(d)).toBeCloseTo(100, 9)
    expect(d[59]).toBe(0)
  })
  it('RN-DEP-05: a amortização termina no fim da concessão', () => {
    // taxa de 5% levaria 20 anos; a concessão acaba em 2029-12
    const d = depreciacaoLinear({
      custo: 1000, taxaAnual: 0.05, entradaOperacao: '2027-12', anoInicial: 2028, meses: 36, fimConcessao: '2029-12',
    })
    expect(soma(d)).toBeCloseTo(1000, 9)
    expect(d[23]).toBeGreaterThan(0) // dez/2029 é o último mês
    expect(d.slice(24).every((v) => v === 0)).toBe(true)
  })
  it('RN-CPX-01: o cronograma de desembolso precisa somar o valor do investimento', () => {
    const ok = {
      classe: 'Ampliação', valor: 300, taxaAnual: 0.1, entradaOperacao: '2027-06',
      cronograma: [{ mes: '2027-02', valor: 100 }, { mes: '2027-04', valor: 200 }],
    }
    const s = serieCapex([ok], 2027, 12)
    expect(s[1]).toBe(100)
    expect(s[3]).toBe(200)
    expect(() => serieCapex([{ ...ok, valor: 999 }], 2027, 12)).toThrow(/cronograma/)
  })
  it('RN-CPX-02: renovação de frota segue limites parametrizados por tipo', () => {
    const lista = frotaARenovar(
      [
        { id: 'V1', tipo: 'guincho', idadeAnos: 9, km: 100_000 },
        { id: 'V2', tipo: 'guincho', idadeAnos: 3, km: 90_000 },
        { id: 'V3', tipo: 'viatura', idadeAnos: 2, km: 300_000 },
        { id: 'V4', tipo: 'outro', idadeAnos: 99, km: 9e9 },
      ],
      { guincho: { idadeMax: 8 }, viatura: { kmMax: 250_000 } },
    )
    expect(lista.map((v) => v.id)).toEqual(['V1', 'V3'])
  })
})

describe('Empréstimos (4.7)', () => {
  it('SAC com carência: só juros na carência, depois principal constante, saldo zera', () => {
    const c = cronogramaContrato({ principal: 1200, taxaAnual: 0.12, prazoMeses: 14, carenciaMeses: 2, sistema: 'SAC' })
    expect(c.amortizacao[0]).toBe(0)
    expect(c.amortizacao[1]).toBe(0)
    expect(c.amortizacao[2]).toBeCloseTo(100, 9)
    expect(soma(c.amortizacao)).toBeCloseTo(1200, 9)
    expect(c.saldo[13]).toBeCloseTo(0, 9)
    const i = Math.pow(1.12, 1 / 12) - 1
    expect(c.juros[0]).toBeCloseTo(1200 * i, 9)
  })
  it('Price: parcela constante e saldo zera', () => {
    const c = cronogramaContrato({ principal: 1000, taxaAnual: 0.12, prazoMeses: 12, carenciaMeses: 0, sistema: 'PRICE' })
    const parcelas = c.juros.map((j, k) => j + c.amortizacao[k])
    parcelas.forEach((p) => expect(p).toBeCloseTo(parcelas[0], 8))
    expect(c.saldo[11]).toBeCloseTo(0, 8)
  })
  it('rejeita carência igual ou maior que o prazo', () => {
    expect(() => cronogramaContrato({ principal: 1, taxaAnual: 0.1, prazoMeses: 6, carenciaMeses: 6, sistema: 'SAC' })).toThrow()
  })
})

describe('Consolidação (4.13)', () => {
  const empresas = [
    { id: 'A', participacao: 1, metodo: 'integral' as const, valores: { receita: 1000, custo: 600, resultadoLiquido: 400 } },
    { id: 'B', participacao: 0.6, metodo: 'integral' as const, valores: { receita: 500, custo: 300, resultadoLiquido: 200 } },
    { id: 'C', participacao: 0.3, metodo: 'equivalencia' as const, valores: { receita: 900, custo: 800, resultadoLiquido: 100 } },
  ]
  it('RN-CON-05 e 06: controlada entra com 100%, minoritários e equivalência', () => {
    const r = consolidar(empresas, [])
    expect(r.valores.receita).toBe(1500) // C não soma
    expect(r.minoritarios).toBeCloseTo(80, 9) // 40% de 200
    expect(r.equivalencia).toBeCloseTo(30, 9) // 30% de 100
  })
  it('RN-CON-01 e 02: elimina operação entre empresas nos dois lados', () => {
    const r = consolidar(empresas, [{ de: 'A', para: 'B', contaDe: 'receita', contaPara: 'custo', valorDe: 100, valorPara: 100 }])
    expect(r.valores.receita).toBe(1400)
    expect(r.valores.custo).toBe(800)
    expect(r.fechado).toBe(true)
  })
  it('RN-CON-08: diferença entre os dois lados é listada e impede o fechamento', () => {
    const r = consolidar(empresas, [{ de: 'A', para: 'B', contaDe: 'receita', contaPara: 'custo', valorDe: 100, valorPara: 90 }])
    expect(r.fechado).toBe(false)
    expect(r.diferencas).toHaveLength(1)
    expect(r.diferencas[0].diferenca).toBeCloseTo(10, 9)
  })
  it('rejeita participação fora de 0 a 1 e empresa repetida', () => {
    expect(() => consolidar([{ ...empresas[0], participacao: 1.2 }], [])).toThrow()
    expect(() => consolidar([empresas[0], empresas[0]], [])).toThrow()
  })
})

describe('Forecast e acompanhamento (4.14)', () => {
  const real = [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21]
  const orc = Array(24).fill(100)
  it('CA-12 / RN-FOR-04: corte em junho, jan a jun iguais ao realizado e bloqueados', () => {
    const f = montarForecast({ realizado: real, projetado: orc, mesCorte: 6 })
    expect(f.valores.slice(0, 6)).toEqual(real.slice(0, 6))
    expect(f.valores[6]).toBe(100)
    expect(f.bloqueado.slice(0, 6).every(Boolean)).toBe(true)
    expect(f.bloqueado[6]).toBe(false)
    expect(() => editarForecast(f, 2, 999)).toThrow(/realizado/)
    expect(editarForecast(f, 8, 999).valores[8]).toBe(999)
  })
  it('RN-FOR-02: horizonte de até 24 meses', () => {
    expect(montarForecast({ realizado: real, projetado: orc, mesCorte: 6 }).valores).toHaveLength(24)
    expect(() => montarForecast({ realizado: real, projetado: Array(30).fill(1), mesCorte: 6 })).toThrow()
  })
  it('RN-ACO-04: variação = real - orçado; percentual sobre o valor absoluto; sem orçado, vazio', () => {
    expect(variacao(120, 100)).toEqual({ absoluta: 20, percentual: 0.2 })
    expect(variacao(80, -100)).toEqual({ absoluta: 180, percentual: 1.8 })
    expect(variacao(5, 0)).toEqual({ absoluta: 5, percentual: null })
  })
})

describe('Longo prazo (4.17) e rateio (RF-38)', () => {
  it('RN-LP-07: um total digitado é rateado e o total não muda', () => {
    for (const modo of ['igual', 'proporcional', 'peso'] as const) {
      const r = ratear(1000, modo, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
      expect(r).toHaveLength(12)
      expect(soma(r)).toBeCloseTo(1000, 9)
    }
    expect(ratear(120, 'igual')[3]).toBe(10)
    expect(ratear(100, 'proporcional', [1, 1, 2])[2]).toBeCloseTo(50, 9)
  })
  it('rateio recusa pesos negativos ou todos zero', () => {
    expect(() => ratear(10, 'peso', [1, -1, 1])).toThrow()
    expect(() => ratear(10, 'proporcional', [0, 0])).toThrow()
  })
  it('RN-LP-05: do 3º ano em diante, cada conta cresce pelo índice sobre o ano anterior', () => {
    const ano2 = Array(12).fill(100)
    const ano3 = crescerPorIndice(ano2, 0.05)
    expect(ano3.every((v) => Math.abs(v - 105) < 1e-9)).toBe(true)
  })
  it('RN-LP-06: evento com mês de início e fim próprios', () => {
    const s = serieEvento({ inicio: '2027-03', fim: '2027-05', valorMensal: 10 }, 2027, 12)
    expect(s).toEqual([0, 0, 10, 10, 10, 0, 0, 0, 0, 0, 0, 0])
    expect(serieEvento({ inicio: '2027-11', valorMensal: 1 }, 2027, 14).slice(10)).toEqual([1, 1, 1, 1])
  })
  it('CA-14: plano de 30 anos fecha por ano (soma, janeiro, dezembro)', () => {
    const serie = Array.from({ length: 360 }, (_, i) => i + 1)
    const s = anosDe(serie, 'soma')
    expect(s).toHaveLength(30)
    expect(soma(s)).toBe(soma(serie))
    expect(anosDe(serie, 'ultimo')[29]).toBe(360)
    expect(anosDe(serie, 'primeiro')[1]).toBe(13)
  })
  it('anosDe exige meses múltiplos de 12', () => {
    expect(() => anosDe([1, 2, 3], 'soma')).toThrow()
  })
})
