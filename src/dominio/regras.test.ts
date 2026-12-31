import { describe, expect, it } from 'vitest'
import { TOLERANCIA_CHECK } from '../engine/mensal'
import { premissasDemo } from './demo'
import { calcularPlano } from './plano'

const p = { ...premissasDemo(), meses: 48 }
const fecha = (x: ReturnType<typeof calcularPlano>) => x.resultado.check.every((c) => Math.abs(c) < TOLERANCIA_CHECK)

describe('Pagamento fracionado (RN-FC-04 e 05)', () => {
  it('distribui o custo entre o mês e os três seguintes, e o Balanço fecha', () => {
    const base = calcularPlano({ ...p, opex: p.opex.filter((l) => l.rubrica === 'DRE214') })
    const f = calcularPlano({ ...p, opex: p.opex.filter((l) => l.rubrica === 'DRE214'), pagamentoFracionado: { DRE214: [0.25, 0.25, 0.25, 0.25] } })
    const c = f.resultado.dre.DRE214, pago = (x: typeof f) => x.entrada.pagoEspecifico!.DRE214!
    expect(pago(f)[0]).toBeCloseTo(c[0] * 0.25, 9)
    expect(pago(f)[5]).toBeCloseTo((c[5] + c[4] + c[3] + c[2]) * 0.25, 9)
    expect(f.resultado.dre.DRE214).toEqual(base.resultado.dre.DRE214) // a DRE é por competência: não muda
    expect(f.resultado.balanco.fornecedores[5]).toBeGreaterThan(base.resultado.balanco.fornecedores[5])
    expect(fecha(f)).toBe(true)
  })
  it('recusa percentuais que não somam 100% ou negativos', () => {
    expect(() => calcularPlano({ ...p, pagamentoFracionado: { DRE214: [0.5, 0.4, 0, 0] } })).toThrow(/somar 100%/)
    expect(() => calcularPlano({ ...p, pagamentoFracionado: { DRE214: [1.2, -0.2, 0, 0] } })).toThrow(/negativ/)
  })
})

describe('Numerário em trânsito (RN-FC-02)', () => {
  it('é a cobrança manual do mês ainda não creditada, separada dos demais recebíveis', () => {
    const r = calcularPlano({ ...p, prazos: { manual: 3, avi: 0, acessoria: 0 } }).resultado
    expect(r.balanco.numerarioTransito[0]).toBeCloseTo((r.dre.DRE111[0] * 3) / 31, 6) // janeiro: 3 dos 31 dias
    expect(r.balanco.contasReceber[0]).toBeCloseTo(0, 9)
    const b = r.balanco
    expect(b.disponivel[7] + b.aplicacoes[7] + b.numerarioTransito[7] + b.contasReceber[7] + b.permanente[7]).toBeCloseTo(b.ativoTotal[7], 6)
  })
})

describe('Dívida de curto e longo prazo (RN-BAL-03)', () => {
  it('curto prazo é o principal que vence nos 12 meses seguintes, inclusive no fim do horizonte', () => {
    const r = calcularPlano({ ...p, caixaMinimo: 0 }).resultado, b = r.balanco
    expect(b.emprestimosCurto[0]).toBeCloseTo((80000 / 216) * 12, 6)
    expect(b.emprestimosCurto[47]).toBeCloseTo((80000 / 216) * 12, 6)
    b.emprestimos.forEach((v, i) => expect(b.emprestimosCurto[i] + b.emprestimosLongo[i]).toBeCloseTo(v, 6))
  })
  it('o ajuste do usuário muda a divisão a partir do mês, nunca o total, e não passa do saldo', () => {
    const base = calcularPlano(p).resultado.balanco
    const a = calcularPlano({ ...p, ajustesPrazo: [{ id: 'A1', mes: '2027-03', valor: 1000, motivo: 'Renegociação', autor: 'Carla' }] }).resultado.balanco
    expect(a.emprestimosCurto[1]).toBeCloseTo(base.emprestimosCurto[1], 9)
    expect(a.emprestimosCurto[2]).toBeCloseTo(base.emprestimosCurto[2] + 1000, 6)
    expect(a.emprestimos).toEqual(base.emprestimos)
    const muito = calcularPlano({ ...p, ajustesPrazo: [{ id: 'A1', mes: '2027-03', valor: 1e9, motivo: 'x', autor: 'x' }] }).resultado.balanco
    expect(muito.emprestimosLongo[5]).toBe(0)
  })
})

describe('Premissas próprias por ano (RN-FOL-07, RN-OPX-09, RN-LP-04)', () => {
  const base = calcularPlano(p)
  it('vazio usa o valor padrão: o resultado é idêntico', () => {
    const v = calcularPlano({ ...p, porAno: { indiceTarifa: [null, null, null], encargos: [] } })
    expect(v.resultado.dre.DRE900).toEqual(base.resultado.dre.DRE900)
  })
  it('o 2º ano da folha usa os seus encargos, quadro e dissídio; os outros anos seguem o padrão', () => {
    const v = calcularPlano({ ...p, porAno: { encargos: [null, 0.5], 'dissidio:S1': [null, 0.1] } })
    expect(v.resultado.dre.DRE211.slice(0, 12)).toEqual(base.resultado.dre.DRE211.slice(0, 12))
    expect(v.resultado.dre.DRE211[12]).toBeGreaterThan(base.resultado.dre.DRE211[12] * 1.05)
    expect(v.resultado.dre.DRE211[24]).toBeGreaterThan(base.resultado.dre.DRE211[24]) // o dissídio maior fica na base salarial
    expect(calcularPlano({ ...p, porAno: { encargos: [null, 0.5] } }).resultado.dre.DRE211[24]).toBeCloseTo(base.resultado.dre.DRE211[24], 6)
  })
  it('tarifa e tráfego por ano compõem com os anos vizinhos', () => {
    const v = calcularPlano({ ...p, porAno: { indiceTarifa: [null, 0.1], crescimentoVegetativo: [null, 0, 0.05] } })
    expect(v.tarifaLeve[23]).toBeCloseTo(9.5 * 1.04 * 1.1, 9)
    expect(v.tarifaLeve[35]).toBeCloseTo(9.5 * 1.04 * 1.1 * 1.04, 9)
    expect(v.fatorTrafego.slice(0, 4).map((x) => +x.toFixed(6))).toEqual([1, 1, 1.05, 1.071])
  })
  it('a conta de Opex tem índice próprio e valores digitados no 2º ano, e o 3º cresce sobre ele', () => {
    const opex = structuredClone(p.opex), l = opex[0]
    l.indiceAno2 = 0.2
    l.manual = Array(24).fill(undefined); l.manual[14] = 900
    const s = calcularPlano({ ...p, opex }).detalheCustos.find((d) => d.conta === l.conta)!.valores
    expect(s[12]).toBeCloseTo(s[0] * 1.2, 9)
    expect(s[14]).toBe(900)
    expect(s[24]).toBeCloseTo(s[12] * (1 + l.indice), 9)
    expect(s[26]).toBeCloseTo(900 * (1 + l.indice), 9)
  })
  it('null gravado em arquivo de backup vale como mês sem digitação', () => {
    const opex = structuredClone(p.opex)
    opex[0].manual = Array(12).fill(null) as unknown as undefined[]
    expect(calcularPlano({ ...p, opex }).resultado.dre.DRE212).toEqual(base.resultado.dre.DRE212)
  })
  it('o quantitativo por mês vale no 1º ano e dezembro é a base dos seguintes (RN-FOL-03)', () => {
    const f = structuredClone(p.folha); f.crescimentoQuantidade = 0
    f.linhas[0].quantidadeMes = Array.from({ length: 12 }, (_, i) => (i < 6 ? 150 : 100))
    const v = calcularPlano({ ...p, folha: f }), b = calcularPlano({ ...p, folha: { ...f, linhas: f.linhas.map((l) => ({ ...l, quantidadeMes: undefined })) } })
    expect(v.resultado.dre.DRE211[0]).toBeCloseTo(b.resultado.dre.DRE211[0], 9)
    expect(v.resultado.dre.DRE211[6]).toBeLessThan(b.resultado.dre.DRE211[6])
    expect(v.resultado.dre.DRE211[12]).toBeLessThan(b.resultado.dre.DRE211[12])
  })
})
