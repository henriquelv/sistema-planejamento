import { describe, expect, it } from 'vitest'
import { premissasDemo } from '../dominio/demo'
import { calcularPlano, gerarRealizado } from '../dominio/plano'
import { fechar, nosDoPlano, ponteEbitda, reparteDaReceita, resumoAnual } from './pontes'
import { reais } from './alertas'
import { BALANCO, DRE, EXPLICACOES, FLUXO, PARTES, partesDe, serieAnual, serieMensal } from './relatorio'

const soma = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0)
const plano = calcularPlano({ ...premissasDemo(), meses: 36 })

describe('Cascatas e árvore', () => {
  it('toda linha dos demonstrativos diz como é calculada', () => expect([...DRE, ...FLUXO, ...BALANCO].filter((l) => !EXPLICACOES[l.cod]).map((l) => l.cod)).toEqual([]))
  it('quase um milhão vira milhão, não mil mil', () => { expect(reais(999.7)).toBe('R$ 1,0 mi'); expect(reais(999.4)).toBe('R$ 999 mil'); expect(reais(-999.7)).toBe('R$ −1,0 mi') })
  it('a repartição da receita soma a receita, sem sobra escondida em "Outros"', () => {
    for (const ano of [0, 1, 2]) {
      const r = reparteDaReceita(plano, ano)
      expect(soma(r.partes.map((p) => p.valor))).toBeCloseTo(soma(plano.resultado.dre.DRE100.slice(ano * 12, ano * 12 + 12)), 4)
      expect(r.partes.some((p) => p.rotulo === 'Outros')).toBe(false)
    }
  })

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
  it('na árvore, o valor que sai de zero não passa por "sem variação"', () => {
    const p = structuredClone(plano.premissas); for (const x of p.pracas) x.vdm *= 0.8
    const baixa = calcularPlano(p); expect([resumoAnual(plano).captacao[0], resumoAnual(baixa).captacao[0] > 0.5]).toEqual([0, true])
    expect(nosDoPlano(baixa, 0, plano).find((n) => n.id === 'captacao')!.variacao).toBe(Infinity)
    expect(nosDoPlano(plano, 0, plano).find((n) => n.id === 'captacao')!.variacao).toBe(null)
  })
})

describe('Origem do número', () => {
  it('as partes de cada total somam o total, por mês e por ano', () => {
    for (const cod of Object.keys(PARTES)) {
      const linha = [...DRE, ...FLUXO, ...BALANCO].find((l) => l.cod === cod)!
      for (const ano of [0, 2]) expect(soma(partesDe(plano, cod, null, ano).map((x) => x.valor)), `${cod} ano ${ano}`).toBeCloseTo(serieAnual(plano, linha)[ano], 0)
      if (cod !== 'saldoFinal') expect(soma(partesDe(plano, cod, 5, 0).map((x) => x.valor)), `${cod} mês`).toBeCloseTo(serieMensal(plano, linha)[5], 0)
    }
  })
  it('a árvore fecha: caixa no início, EBITDA e os demais nós dão o caixa de dezembro', () => {
    const s = resumoAnual(plano)
    for (const i of [0, 1, 2]) expect(s.inicial[i] + s.ebitda[i] + s.captacao[i] + s.prazos[i] - s.ir[i] - s.invest[i] - s.divida[i] - s.dividendos[i]).toBeCloseTo(s.caixa[i], 6)
    expect(Math.abs(s.prazos[0])).toBeLessThan(s.ebitda[0] * 0.15) // só prazo e rendimento, nada grande escondido
  })
})
