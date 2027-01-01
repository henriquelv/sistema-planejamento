import { describe, expect, it } from 'vitest'
import { premissasDemo } from '../dominio/demo'
import { calcularPlano, gerarRealizado } from '../dominio/plano'
import { anosDe } from '../engine/longoprazo'
import { acompanhar, avaliarAlertas, serieMetrica } from './alertas'

const p = premissasDemo(), plano = calcularPlano(p), real = gerarRealizado(p, 12, 6)
describe('alertas e acompanhamento', () => {
  it('marca só os anos que descumprem o limite e aponta o pior', () => {
    const s = serieMetrica(plano, 'margem') as number[], lim = (s[0] + s[1]) / 2
    const [a] = avaliarAlertas(plano, [{ id: '1', nome: 'x', metrica: 'margem', sinal: 'abaixo', limite: lim }])
    expect(a.fora).toEqual(s.flatMap((v, i) => (v < lim ? [i] : []))); expect(a.pior!.valor).toBe(Math.min(...s))
  })
  it('sem dívida a cobertura não existe e não vira alerta', () => {
    const sem = calcularPlano({ ...p, meses: 24, contratos: [], caixaMinimo: -1e9 })
    expect(serieMetrica(sem, 'cobertura')).toEqual([null, null])
    expect(avaliarAlertas(sem, [{ id: '1', nome: 'x', metrica: 'cobertura', sinal: 'abaixo', limite: 99 }])[0]).toMatchObject({ fora: [], pior: null })
  })
  it('ordena pelo efeito e esconde números da empresa de quem não os consulta', () => {
    const todos = acompanhar(plano, real, 6, { macro: true, ccs: ['1100', '2100', '3100', '4100'] })
    expect(todos.map((x) => x.impacto)).toEqual(todos.map((x) => x.impacto).sort((a, b) => b - a))
    // O achado da captação diz quando: sem o ano, a leitura de 2027 parece falar de 2027.
    const anos = anosDe(plano.resultado.captacaoAutomatica, 'soma').flatMap((v, i) => (v > 0.5 ? [plano.premissas.anoInicial + i] : []))
    expect(anos.length).toBeGreaterThan(1)
    expect(todos.find((a) => a.titulo.includes('captação'))!.titulo).toMatch(new RegExp(`entre ${anos[0]} e ${anos[anos.length - 1]}$`))
    const area = acompanhar(plano, real, 6, { macro: false, ccs: ['2100'] })
    expect(area.length).toBeGreaterThan(0); expect(area.some((x) => x.macro)).toBe(false)
    expect(area.every((x) => x.texto.startsWith('Manutenção e conservação'))).toBe(true)
  })
})
