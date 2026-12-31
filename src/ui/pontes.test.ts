import { describe, expect, it } from 'vitest'
import { premissasDemo } from '../dominio/demo'
import { calcularPlano, gerarRealizado } from '../dominio/plano'
import { fechar, nosDoPlano, ponteEbitda } from './pontes'

const soma = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0)
const plano = calcularPlano({ ...premissasDemo(), meses: 36 })

describe('Cascatas e árvore', () => {
  it('a cascata do EBITDA orçado ao real fecha com o real, sem "Outros"', () => {
    const real = gerarRealizado(plano.premissas, 12, 6)
    const e = ponteEbitda(plano, real, 0, 6, 'Orçado', 'Real')
    expect(e.map((x) => x.rotulo)).not.toContain('Outros')
    expect(e[0].valor + soma(e.slice(1, -1).map((x) => x.valor))).toBeCloseTo(soma(real.resultado.dre.DRE910.slice(0, 6)), 6)
  })
  it('o que as etapas não explicam aparece como "Outros"', () => {
    expect(fechar({ rotulo: 'A', valor: 10 }, [{ rotulo: 'x', valor: 3 }], { rotulo: 'B', valor: 20 }).find((x) => x.rotulo === 'Outros')?.valor).toBe(7)
  })
  it('a receita por praça soma a receita de pedágio', () => {
    for (const i of [0, 13, 35]) expect(soma(plano.receitaPraca.map((r) => r[i]))).toBeCloseTo(plano.resultado.dre.DRE111[i] + plano.resultado.dre.DRE112[i], 6)
  })
  it('na árvore, a variação compara com a origem quando ela é informada', () => {
    const p = structuredClone(plano.premissas); p.tarifaLeve *= 1.1
    const nos = nosDoPlano(calcularPlano(p), 0, plano)
    expect(nos.find((n) => n.id === 'tarifa')!.variacao).toBeCloseTo(0.1, 9)
    expect(nos.find((n) => n.id === 'trafego')!.variacao).toBe(0)
    expect(nosDoPlano(plano, 0).every((n) => n.variacao === null)).toBe(true) // primeiro ano não tem anterior
  })
})
