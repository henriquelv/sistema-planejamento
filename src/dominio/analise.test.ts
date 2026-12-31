import { describe, expect, it } from 'vitest'
import { fatosDe, pivotar } from './analise'
import { premissasDemo } from './demo'
import { calcularPlano } from './plano'

const plano = calcularPlano({ ...premissasDemo(), meses: 24 }), a0 = plano.premissas.anoInicial
const soma = (x: number[]) => x.reduce((a, b) => a + b, 0)
const custos = fatosDe(plano, { medida: 'custo', versao: 'A', empresa: 'E' })

describe('Análise livre (RF-36)', () => {
  it('o total da tabela é o total da DRE, em qualquer combinação', () => {
    const alvo = soma(plano.resultado.dre.DRE200)
    for (const [linhas, coluna] of [[['rubrica'], 'ano'], [['cc', 'conta'], 'trimestre'], [['mes'], null]] as const) {
      const t = pivotar(custos, { linhas: [...linhas], coluna, filtros: {} })
      expect(t.total).toBeCloseTo(alvo, 4)
      expect(soma(t.linhas.map((l) => l.total))).toBeCloseTo(alvo, 4)
      expect(soma(t.totais)).toBeCloseTo(alvo, 4)
    }
  })
  it('receita por praça e por canal soma o pedágio mais as acessórias', () => {
    const f = fatosDe(plano, { medida: 'receita', versao: 'A', empresa: 'E' })
    expect(pivotar(f, { linhas: ['praca'], coluna: 'canal', filtros: { ano: String(a0) } }).total).toBeCloseTo(soma(plano.resultado.dre.DRE110.slice(0, 12)), 4)
  })
  it('filtro restringe, meses e anos ficam em ordem de tempo e linhas vão da maior para a menor', () => {
    const t = pivotar(custos, { linhas: ['conta'], coluna: 'mes', filtros: { cc: custos[0].cc, ano: String(a0) } })
    expect(t.colunas[0]).toMatch(/^jan/); expect(t.colunas).toHaveLength(12)
    expect(t.linhas.map((l) => l.total)).toEqual(t.linhas.map((l) => l.total).sort((a, b) => b - a))
  })
  it('restringe custos aos centros de custo permitidos', () => {
    const cc = custos[0].cc
    expect(new Set(fatosDe(plano, { medida: 'custo', versao: 'A', empresa: 'E', ccs: [cc.slice(0, 4)] }).map((f) => f.cc))).toEqual(new Set([cc]))
  })
  it('duas versões ficam em colunas separadas', () => {
    const t = pivotar([...custos, ...fatosDe(plano, { medida: 'custo', versao: 'B', empresa: 'E', ate: 6 })], { linhas: ['rubrica'], coluna: 'versao', filtros: {} })
    expect(t.colunas).toEqual(['A', 'B'])
    expect(t.totais[1]).toBeCloseTo(soma(plano.resultado.dre.DRE200.slice(0, 6)), 4)
  })
})
