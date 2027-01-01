import { describe, expect, it } from 'vitest'
import { premissasDemo } from '../dominio/demo'
import { calcularPlano, gerarRealizado } from '../dominio/plano'
import { anosDe } from '../engine/longoprazo'
import { fmtPct } from './format'
import { reais } from './alertas'
import { lerValor, responder, sugestoesDoPlano, SUGESTOES_AREA, type ContextoAssistente } from './assistente'

const p = premissasDemo(), plano = calcularPlano(p)
const todos = ['1100', '2100', '3100', '4100', '5100']
const c: ContextoAssistente = { plano, real: gerarRealizado(p, 12, 6), mesCorte: 6, macro: true, ccs: todos, alertas: [], telas: [{ id: 'dre', rotulo: 'DRE' }, { id: 'opex', rotulo: 'Opex' }] }
const area: ContextoAssistente = { ...c, macro: false, ccs: ['2100'] }
const ebitda = anosDe(plano.resultado.dre.DRE910, 'soma')

describe('assistente do plano', () => {
  it('responde o valor de um ano com o número do motor', () => {
    const r = responder('Quanto é o EBITDA de 2030?', c)
    expect(r.texto).toContain(reais(ebitda[3])); expect(r.tela).toBe('dre'); expect(r.texto).toMatch(/^O EBITDA orçado de 2030 é/); expect(responder('dívida de 2030', c).texto).toMatch(/^A dívida orçada de 2030 é/)
    expect(r.grafico!.valores[r.grafico!.foco![0]]).toBe(ebitda[3])
  })
  it('entende margem antes de EBITDA e aceita texto sem acento', () => {
    const liq = anosDe(plano.resultado.dre.DRE100, 'soma')[0] - anosDe(plano.resultado.dre.DRE130, 'soma')[0]
    expect(responder('qual a margem ebitda de 2027', c).texto).toContain(fmtPct(ebitda[0] / liq))
    expect(responder('evolucao da divida', c).texto).toMatch(/^A dívida vai de/)
  })
  it('avisa quando assumiu o ano e quando o ano não existe no plano', () => {
    expect(responder('quanto é a receita', c).como).toContain('2027')
    expect(responder('EBITDA de 2099', c).texto).toBe('Este plano vai de 2027 a 2056. Não tenho números de 2099.')
  })
  it('compara dois anos em qualquer ordem', () => {
    expect(responder('receita de 2030 contra 2027', c).texto).toMatch(/em 2027 para .* em 2030: sobe/)
  })
  it('e se: recalcula o plano e não muda a origem', () => {
    const antes = JSON.stringify(p), r = responder('E se o tráfego cair 10%?', c)
    expect(r.texto).toMatch(/Com tráfego 10% menor, o EBITDA de 2027 vai de/); expect(r.tabela!.linhas).toHaveLength(3)
    expect(JSON.stringify(p)).toBe(antes)
    expect(r.cenario).toEqual({ trafego: -0.1 })
    expect(responder('e se o tráfego cair?', c).naoEntendi).toBe(true)
    expect(responder('e se o tráfego cair 90%?', c).texto).toContain('passava do limite')
  })
  it('meta: devolve caminhos para chegar ao valor', () => {
    const r = responder('O que precisa para o EBITDA de 2028 chegar a R$ 81 milhões?', c)
    expect(r.tabela!.linhas[0][0]).toBe('Tráfego'); expect(r.tabela!.linhas[0][1]).toMatch(/^\+/)
  })
  it('por que: a cascata fecha no EBITDA dos dois anos', () => {
    const e = responder('Por que o EBITDA muda em 2028?', c).etapas!
    expect(e[0].valor).toBeCloseTo(ebitda[0]); expect(e[e.length - 1].valor).toBeCloseTo(ebitda[1])
    expect(e.slice(0, -1).reduce((s, x) => s + x.valor, 0)).toBeCloseTo(ebitda[1], 0)
  })
  it('quando: acha o ano da captação e o ano em que passa de um valor', () => {
    const cap = anosDe(plano.resultado.captacaoAutomatica, 'soma').findIndex((v) => v > 0.5)
    expect(responder('Quando vamos precisar captar?', c).texto).toContain(String(2027 + cap))
    expect(responder('Quando o EBITDA passa de 100 milhões?', c).texto).toContain(String(2027 + ebitda.findIndex((v) => v >= 100000)))
  })
  it('RNF-01: a área de negócio não recebe números da empresa nem de outros centros de custo', () => {
    for (const q of ['quanto é o EBITDA', 'e se o tráfego cair 10%', 'qual a receita de 2028', 'para o EBITDA chegar a 90 mi', 'receita por praça', 'quando vamos precisar captar', 'margem', 'orçado x realizado da receita', 'caixa em 2030', 'folha de 2027']) {
      const r = responder(q, area)
      expect(r.texto + JSON.stringify(r.tabela ?? '')).not.toMatch(/R\$|\d,\d%/)
      expect(r.grafico).toBeUndefined(); expect(r.etapas).toBeUndefined()
    }
    for (const q of ['maiores custos', 'o que merece atenção', 'o que passou do orçado']) expect(JSON.stringify(responder(q, area))).not.toMatch(/Administrativo|Atendimento e CCO|Operação de praças|EBITDA R|captação/)
    expect(responder('maiores custos', area).tabela!.linhas.every((l) => l[1] === 'Manutenção e conservação')).toBe(true)
  })
  it('não entende: diz que não entendeu e dá exemplos, sem inventar número', () => {
    const r = responder('qual a previsão do tempo em Marte', c)
    expect(r.naoEntendi).toBe(true); expect(r.texto).not.toMatch(/R\$/); expect(responder('', c).naoEntendi).toBe(true)
  })
  it('explica termos e abre telas', () => {
    expect(responder('o que é EBITDA?', c).texto).toMatch(/^EBITDA: /); expect(responder('abrir DRE', c).tela).toBe('dre')
  })
  it('toda sugestão tem resposta', () => {
    for (const q of sugestoesDoPlano(c.plano)) expect(responder(q, c).naoEntendi, q).toBeFalsy()
    for (const q of SUGESTOES_AREA) expect(responder(q, area).naoEntendi, q).toBeFalsy()
  })
  it('lê valores com unidade', () => {
    expect([lerValor('r$ 81,4 mi'), lerValor('1,2 bilhoes'), lerValor('500 mil'), lerValor('1.200 milhoes'), lerValor('2030')]).toEqual([81400, 1200000, 500, 1200000, null])
  })
})
