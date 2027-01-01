import { describe, expect, test } from 'vitest'
import { aplicarCarga, validarCarga } from '../dominio/importar'
import { calcularPlano } from '../dominio/plano'
import { premissasDemo } from '../dominio/demo'
import { holm, regressao, sorteador } from './estatistica'
import type { Hipotese } from './hipoteses'
import { analisarHistorico, reconciliar, sintese } from './motor'
import { conferirQualidade, type Historico } from './qualidade'
import { medirElos } from './regras'
import { medirRelacoes } from './relacoes'

const p = premissasDemo()
const hip: Hipotese[] = [{ de: 'trafego', para: 'pavimento', prioridade: 1, motivo: '' }]
/** Duas séries com sazonalidade e tendência; `peso` liga a segunda ao choque da primeira, `k` meses depois. */
function duas(peso: number, k: number, n = 72, semente = 5): Historico {
  const r = sorteador(semente), ru = (d: number) => (r() + r() + r() - 1.5) * d
  let c = 0
  const ch = Array.from({ length: n + k }, () => (c = c * 0.88 + ru(0.05)))
  const saz = (i: number) => 1 + 0.1 * Math.sin((i * Math.PI) / 6), cresce = (i: number) => 1.004 ** i
  return { inicio: '2021-01', series: { trafego: Array.from({ length: n }, (_, i) => 100 * saz(i) * cresce(i) * (1 + ch[i + k])), pavimento: Array.from({ length: n }, (_, i) => 50 * saz(i) * cresce(i) * (1 + peso * ch[i] + ru(0.02))) } }
}

describe('estatística', () => {
  test('Holm ajusta na ordem certa e nunca passa de 1', () => { const h = holm([0.01, 0.04, 0.03]); expect(h[0]).toBeCloseTo(0.03); expect(h[1]).toBeCloseTo(0.06); expect(h[2]).toBeCloseTo(0.06); expect(holm([0.9, 0.8])).toEqual([1, 1]) })
  test('regressão recupera os coeficientes e recusa entradas redundantes', () => {
    const X = [[1, 2], [2, 1], [3, 5], [4, 4], [5, 9]], b = regressao(X, X.map(([a, c]) => 3 + 2 * a - c))!
    expect(b[0]).toBeCloseTo(3); expect(b[1]).toBeCloseTo(2); expect(b[2]).toBeCloseTo(-1)
    expect(regressao([[1, 2], [2, 4], [3, 6]], [1, 2, 3])).toBeNull()
  })
})

describe('relações no histórico', () => {
  test('CA-MD-05: relação plantada é aprovada com a defasagem certa', () => { const [r] = medirRelacoes(duas(1.5, 2), hip); expect(r.estado).toBe('aprovada'); expect(r.defasagem).toBe(2); expect(r.frase).toContain('2 meses depois') })
  test('CA-MD-05: séries que só crescem juntas não são aprovadas', () => { for (const s of [1, 2, 3, 4, 5, 6, 7, 8]) expect(medirRelacoes(duas(0, 0, 72, s), hip)[0].estado, `semente ${s}`).toBe('reprovada') })
  test('CA-MD-06: histórico curto devolve base insuficiente e diz quanto falta', () => { const [r] = medirRelacoes(duas(1.5, 0, 30), hip); expect(r.estado).toBe('insuficiente'); expect(r.motivoEstado).toContain('Faltam 18') })
  test('CA-MD-07: o setor vizinho vence quando antecipa o destino, e não vence quando só anda junto', () => {
    const antecipa = medirRelacoes(duas(2, 3, 96), hip)[0].previsao!
    expect(antecipa.venceu).toBe(true); expect(antecipa.erroCruzada).toBeLessThan(antecipa.erroBase)
    const junto = medirRelacoes(duas(2, 0, 96), hip)[0].previsao!
    expect(junto.venceu).toBe(false)
  })
  test('MD-11: a mesma entrada dá sempre o mesmo resultado', () => expect(medirRelacoes(duas(1.5, 2), hip)).toEqual(medirRelacoes(duas(1.5, 2), hip)))
  test('MD-08: mês sem registro sai da conta, sem virar zero', () => { const h = duas(1.5, 0); h.series.trafego![40] = null; const [r] = medirRelacoes(h, hip); expect(r.estado).toBe('aprovada'); expect(r.pontos.length).toBe(72 - 12 - 2) })
})

describe('qualidade (CA-MD-09)', () => {
  const s = Array.from({ length: 40 }, (_, i) => 100 + (i % 7)), com = (x: (number | null)[]) => conferirQualidade({ inicio: '2022-01', series: { trafego: x } })
  test('série limpa não acusa nada', () => expect(com(s).problemas).toEqual([]))
  test('lacuna, digitação, duas unidades e código de falha', () => {
    expect(com(s.map((v, i) => (i === 3 ? null : v))).problemas[0].tipo).toBe('lacuna')
    const dig = com(s.map((v, i) => (i === 3 ? v * 100 : v))); expect(dig.problemas[0].tipo).toBe('digitacao'); expect(dig.limpo.series.trafego![3]).toBeNull()
    expect(dig.problemas[0].valores).toEqual([s[3] * 100]); expect(dig.problemas[0].tipico).toBeGreaterThan(Math.min(...s)); expect(dig.problemas[0].tipico).toBeLessThan(Math.max(...s))
    expect(com(s.map((v, i) => (i < 5 ? v * 100 : v))).problemas[0].tipo).toBe('escala')
    expect(com(s.map((v, i) => (i === 3 ? -1 : v))).problemas[0].tipo).toBe('falha')
    expect(com(s.map((v) => v + 895)).problemas).toEqual([]) // 999 é um valor normal desta série
  })
  test('indicador repetido', () => expect(conferirQualidade({ inicio: '2022-01', series: { trafego: s, energia: s } }).problemas[0]).toMatchObject({ tipo: 'repetido', indicador: 'energia' }))
})

describe('elos de regra e reconciliação', () => {
  const elos = medirElos(p, 0), v = (e: string, r: string) => elos.find((x) => x.entrada === e && x.resultado === r)!
  test('CA-MD-02: tráfego move a receita e não move a folha; salário faz o contrário', () => {
    expect(v('trafego', 'receita').variacao!).toBeGreaterThan(0.09); expect(v('trafego', 'folha').diferenca).toBe(0)
    expect(v('salarios', 'folha').variacao!).toBeCloseTo(0.1); expect(v('salarios', 'receita').diferenca).toBe(0)
    expect(v('opex', 'ebitda').diferenca).toBeLessThan(0); expect(v('tributos', 'tributos').diferenca).toBeGreaterThan(0); expect(v('prazo', 'geracao').diferenca).toBeLessThan(0); expect(v('prazo', 'ebitda').diferenca).toBe(0)
  })
  test('CA-MD-10: o plano reconcilia, e uma série mexida aparece', () => {
    const plano = calcularPlano({ ...p, meses: 60 })
    expect(reconciliar(plano).filter((c) => !c.bate)).toEqual([])
    plano.receitaPraca[0][7] += 50
    expect(reconciliar(plano).filter((c) => !c.bate)).toMatchObject([{ nome: 'Receita das praças e da DRE', mes: 7 }])
  })
})

describe('histórico (CA-MD-13)', () => {
  test('a carga recusa indicador, período e valor errados e mantém o que já havia', () => {
    const c = validarCarga('historico', 'indicador;mes;valor\ntrafego;2026-11;100\nchuva;2026-11;1\ntrafego;2027-01;1\nreceita;2026-12;x\nReceita de pedágio;2026-10;50', p)
    expect(c.aceitas.length).toBe(2); expect(c.rejeitadas.map((r) => r.linha)).toEqual([3, 4, 5])
    const n = aplicarCarga('historico', c, p, 12); expect(n.historico).toEqual({ inicio: '2026-10', series: { trafego: [null, 100, null], receita: [50, null, null] } })
    const m = aplicarCarga('historico', validarCarga('historico', 'trafego;2026-09;90', p), n, 12)
    expect(m.historico).toEqual({ inicio: '2026-09', series: { trafego: [90, null, 100, null], receita: [null, 50, null, null] } })
  })
  test('o exemplo mostra aprovadas, reprovadas e defeitos de coleta', () => {
    const a = analisarHistorico(p), e = (de: string, para: string) => a.relacoes.find((r) => r.hipotese.de === de && r.hipotese.para === para)!
    expect(a.exemplo).toBe(true); expect(a.problemas.map((x) => x.tipo).sort()).toEqual(['digitacao', 'lacuna'])
    expect(e('trafego', 'receita').estado).toBe('aprovada'); expect(e('tarifa', 'trafego').estado).toBe('reprovada'); expect(e('trafego', 'energia').estado).toBe('reprovada')
    expect(e('trafego', 'receita').frase).toMatch(/^Tráfego e .+ sobem no mesmo mês\.$/)
    const ok = a.relacoes.filter((r) => r.estado === 'aprovada').length; expect(sintese(a)).toContain(`${ok} de 12 relações`) // CA-MD-11
  })
})
