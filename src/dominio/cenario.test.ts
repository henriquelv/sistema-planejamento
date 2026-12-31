import { describe, expect, it } from 'vitest'
import { premissasDemo } from './demo'
import { aplicarCenario, buscarMeta, NEUTRO, sensibilidade } from './cenario'
import { calcularPlano } from './plano'

const p = { ...premissasDemo(), meses: 36 }
const ebitda = (x: typeof p, ano: number) => calcularPlano(x).resultado.dre.DRE910.slice(ano * 12, ano * 12 + 12).reduce((a, b) => a + b, 0)

describe('Cenários (RF-24 e RF-42)', () => {
  it('cenário neutro não muda nada e a origem nunca é alterada', () => {
    const antes = JSON.stringify(p)
    expect(ebitda(aplicarCenario(p, NEUTRO), 2)).toBeCloseTo(ebitda(p, 2), 9)
    aplicarCenario(p, { ...NEUTRO, opex: 0.05, tarifa: 0.02 })
    expect(JSON.stringify(p)).toBe(antes)
  })
  it('premissa própria do 2º ano também acompanha o cenário', () => {
    const proprio = { ...p, porAno: { indiceTarifa: [null, 0.03] as (number | null)[] } }
    const c = aplicarCenario(proprio, { ...NEUTRO, tarifa: 0.02 })
    expect(c.porAno!.indiceTarifa![1]).toBeCloseTo(0.05, 12)
    expect(c.porAno!.indiceTarifa![0]).toBeNull()
    expect(ebitda(c, 1)).toBeGreaterThan(ebitda(proprio, 1))
  })
  it('sensibilidade: mais tráfego sobe o EBITDA, mais Opex desce, e vem do maior para o menor efeito', () => {
    const s = sensibilidade(p, 'DRE910', 1), de = (id: string) => s.find((x) => x.id === id)!
    expect(de('trafego').mais).toBeGreaterThan(0); expect(de('trafego').menos).toBeLessThan(0)
    expect(de('opex').mais).toBeLessThan(0)
    const tam = s.map((x) => Math.max(Math.abs(x.mais), Math.abs(x.menos)))
    expect(tam).toEqual([...tam].sort((a, b) => b - a))
  })
  it('busca de meta encontra o valor da alavanca que chega ao alvo', () => {
    const alvo = ebitda(p, 1) * 1.08
    const r = buscarMeta(p, 'trafego', 'DRE910', 1, alvo)
    expect(r.atingida).toBe(true)
    expect(ebitda(aplicarCenario(p, { ...NEUTRO, trafego: r.valor }), 1)).toBeCloseTo(alvo, 0)
  })
  it('busca de meta fora do alcance diz até onde dá para chegar', () => {
    const r = buscarMeta(p, 'trafego', 'DRE910', 1, ebitda(p, 1) * 50)
    expect(r.atingida).toBe(false)
    expect(r.resultado).toBeGreaterThan(ebitda(p, 1))
  })
})
