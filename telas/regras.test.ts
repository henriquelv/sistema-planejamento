import { describe, expect, it } from 'vitest'
import { estadoInicial } from '../src/dominio/inicial'
import { lerNumero } from '../src/analise/format'
import { premissasDemo } from '../src/dominio/demo'
import { calcularPlano } from '../src/dominio/plano'
import { USUARIOS_DEMO } from '../src/dominio/usuarios'
import { aprovar, avancar, justificar, lancar, reprovar } from '../src/gestao/gestao'
import { contasDe, abrirDegrau, desvios, dif, valorDe } from './contas'
import { abasDe, auditoriaVisivel, camposDe, chaveDesvio, justificativaDe, lerData, mudarCampo, orcarConta, ponteVersoes, proximoPasso, trava } from './regras'

const agora = '2027-01-10T10:00:00', u = (id: string) => USUARIOS_DEMO.find((x) => x.id === id)!
const e0 = estadoInicial(new Date(2027, 0, 10)), v1 = e0.versoes[0]
const soma = (s: number[]) => s.reduce((a, b) => a + b, 0)

describe('abas por perfil (TL-01)', () => {
  it('a área não vê demonstrativos', () => expect(abasDe('areas').map((a) => a.v)).toEqual(['custos', 'premissas', 'versoes']))
  it('a Controladoria vê tudo', () => expect(abasDe('controladoria')).toHaveLength(7))
  it('o Administrador não vê número nenhum', () => expect(abasDe('administrador')).toEqual([]))
})

describe('contas do período', () => {
  it('despesa negativa que cresce cai, não sobe', () => expect([dif(-3557, -3541) < 0, dif(110, 100) > 0, dif(5, 0)]).toEqual([true, true, 0]))
  const c = contasDe(premissasDemo())
  it('soma, saldo e percentual seguem o tipo da linha', () => {
    expect(valorDe(c.plano, 'DRE100', 0, 6)).toBeCloseTo(soma(c.plano.resultado.dre.DRE100.slice(0, 6)))
    expect(valorDe(c.plano, 'saldoInicial', 2, 6)).toBe(c.plano.resultado.fluxo.saldoInicial[2])
    expect(valorDe(c.plano, 'saldoFinal', 0, 6)).toBe(c.plano.resultado.fluxo.saldoFinal[5])
    expect(valorDe(c.plano, 'DRE920', 0, 12)).toBeCloseTo(valorDe(c.plano, 'DRE910', 0, 12) / (valorDe(c.plano, 'DRE100', 0, 12) - valorDe(c.plano, 'DRE130', 0, 12)))
  })
  it('o degrau aberto soma a diferença da linha', () => {
    for (const r of ['Receita', 'Tributos', 'Opex', 'Custos contratuais']) { const d = abrirDegrau(c, r)!, meio = d.filter((x) => !x.total).reduce((t, x) => t + x.valor, 0); expect(Math.abs(d[0].valor + meio - d.at(-1)!.valor)).toBeLessThan(0.5) }
    expect(abrirDegrau(c, 'Folha')).toBeNull()
  })
  it('só gasto acima de 5% pede justificativa (TL-02)', () => {
    const d = desvios(c)
    expect(d.length).toBe(c.plano.detalheCustos.length)
    for (const x of d) expect(x.pede).toBe(x.real > x.orc * 1.05)
    expect(desvios({ ...c, ccs: ['2100'] }).every((x) => x.cc === '2100')).toBe(true)
  })
  it('funciona em qualquer mês de corte', () => { for (let m = 1; m <= 6; m++) expect(contasDe(premissasDemo(), { corte: m }).real.meses).toBe(m) })
})

describe('premissas editáveis', () => {
  const p = premissasDemo(), campo = (id: string) => camposDe(p).find((x) => x.id === id)!
  it('todo campo lê e grava o mesmo valor, sem mexer no original', () => {
    const antes = JSON.stringify(p), ids = camposDe(p).map((x) => x.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const c of camposDe(p)) { const n = structuredClone(p), v = c.ler(p); c.por(n, v); expect(c.ler(n)).toBeCloseTo(v, 9) }
    expect(JSON.stringify(p)).toBe(antes)
  })
  it('percentual digitado vira fração', () => { const r = mudarCampo(p, campo('indiceTarifa'), '5,5'); expect(r.premissas.indiceTarifa).toBeCloseTo(0.055); expect([r.antes, r.depois]).toEqual(['4,0%', '5,5%']); expect(p.indiceTarifa).toBe(0.04) })
  it('recusa texto, fora da faixa e número quebrado onde é inteiro (TL-03)', () => {
    expect(() => mudarCampo(p, campo('indiceTarifa'), 'abc')).toThrow('número')
    expect(() => mudarCampo(p, campo('participacaoManual'), '140')).toThrow('0 a 100')
    expect(() => mudarCampo(p, campo('vdm:P1'), '0')).toThrow()
    expect(() => mudarCampo(p, campo('prazos.manual'), '2,5')).toThrow('inteiro')
  })
  it('recusa o que não fecha um cálculo: carência maior que o prazo', () => expect(() => mudarCampo(p, campo('contrato:C1:carenciaMeses'), '216')).toThrow())
  it('valor da obra redistribui as parcelas na mesma proporção', () => { const c = camposDe(p).find((x) => x.id.startsWith('obra:Ampliação'))!, n = mudarCampo(p, c, '12.000').premissas.investimentos[0]; expect(n.valor).toBe(12000); expect(soma(n.cronograma.map((x) => x.valor))).toBeCloseTo(12000) })
})

describe('números e datas digitados', () => {
  it('ponto de milhar não vira decimal', () => expect(['12.000', '-1.500', '1.234.567', '1.234,56', '1234.56', '0.125', '9.5', '12.00'].map(lerNumero)).toEqual([12000, -1500, 1234567, 1234.56, 1234.56, 0.125, 9.5, 12]))
  it('data que não existe é recusada', () => { expect(lerData('5/3/2027')).toBe('2027-03-05'); for (const t of ['31/02/2027', '2027-01-01', '', '10/13/2027']) expect(() => lerData(t)).toThrow('data') })
})

describe('orçar conta por mês (TL-06)', () => {
  const p = premissasDemo(), doze = (x: number | null) => Array.from({ length: 12 }, () => x)
  it('dentro do limite grava sem justificativa e chega ao plano', () => { const n = orcarConta(p, 'O1', doze(560), ''); expect(calcularPlano(n).detalheCustos.find((d) => d.conta === '3.2.01')!.valores.slice(0, 12)).toEqual(doze(560)) })
  it('além do limite exige justificativa', () => { expect(() => orcarConta(p, 'O1', doze(900), ' ')).toThrow('justificativa'); expect(orcarConta(p, 'O1', doze(900), 'Chuva acima da média').opex[0].justificativa).toBe('Chuva acima da média') })
  it('mês vazio volta para a média e preserva o 2º ano', () => { const a = structuredClone(p); a.opex[0].manual = Array.from({ length: 24 }, () => 600); const n = orcarConta(a, 'O1', doze(null), ''); expect(n.opex[0].manual!.slice(0, 12).every((v) => v == null)).toBe(true); expect(n.opex[0].manual![12]).toBe(600) })
  it('conta com regra própria e valor negativo são recusados', () => { expect(() => orcarConta(p, 'O13', doze(10), 'x')).toThrow('regra'); expect(() => orcarConta(p, 'O1', doze(-1), 'x')).toThrow('negativo') })
})

describe('travas (TL-05)', () => {
  const equipe = { grupo: 'pessoas', cc: '2100' } as const, geral = { grupo: 'receita' } as const
  it('a Controladoria altera e a área lança só no que é seu', () => {
    expect(trava(e0, v1, u('u1'), geral, agora)).toBeNull()
    expect(trava(e0, v1, u('u2'), equipe, agora)).toBeNull()
    expect(trava(e0, v1, u('u4'), equipe, agora)).toContain('responsabilidade')
    expect(trava(e0, v1, u('u2'), geral, agora)).toContain('Controladoria')
    expect(trava(e0, v1, u('u6'), equipe, agora)).toContain('Controladoria')
  })
  it('aprovada, em aprovação e fora do calendário dizem o motivo', () => {
    expect(trava(e0, e0.versoes[1], u('u1'), geral, agora)).toContain('congelada')
    expect(trava(e0, e0.versoes[2], u('u1'), geral, agora)).toContain('aprovação')
    expect(trava(e0, v1, u('u1'), geral, '2027-09-01T00:00:00')).toContain('01/01/2027 a 28/02/2027')
  })
  it('depois da reprovação da Gerência só o módulo reaberto aceita mudança (TL-08)', () => {
    const e = reprovar(e0, 'v2', u('u5'), { agora, motivo: 'Rever equipe', modulosReabertos: ['Pessoas'] }), v = e.versoes[2]
    expect(trava(e, v, u('u1'), equipe, agora)).toBeNull()
    expect(trava(e, v, u('u1'), geral, agora)).toContain('reabriu só Pessoas')
    expect(() => reprovar(e0, 'v2', u('u5'), { agora, motivo: 'x' })).toThrow('módulos')
  })
})

describe('próximo passo (TL-07)', () => {
  it('cada etapa tem um dono, e quem não é dono lê de quem é a vez', () => {
    expect(proximoPasso(v1, 'controladoria')).toMatchObject({ acao: 'liberarParaControladoria' })
    expect(proximoPasso(v1, 'diretoria')).toEqual({ espera: 'as áreas e a Controladoria' })
    expect(proximoPasso(e0.versoes[2], 'gerencia')).toMatchObject({ acao: 'decidir' })
    expect(proximoPasso(e0.versoes[2], 'controladoria')).toEqual({ espera: 'a Gerência' })
    expect(proximoPasso(e0.versoes[1], 'controladoria')).toBeNull()
  })
  it('percorre o orçamento inteiro com as ações oferecidas a cada dono', () => {
    let e = e0
    const dono = { controladoria: u('u1'), gerencia: u('u5'), diretoria: u('u6'), conselho: u('u7') }, vistas: string[] = []
    for (let i = 0; i < 10 && e.versoes[0].situacao !== 'Aprovada'; i++) for (const [perfil, quem] of Object.entries(dono)) {
      const q = proximoPasso(e.versoes[0], perfil as 'controladoria'); if (!q || !('acao' in q)) continue
      e = q.acao === 'decidir' ? aprovar(e, 'v1', quem, { agora }) : avancar(e, 'v1', quem, q.acao, { agora, checkZero: true }); vistas.push(e.versoes[0].situacao)
    }
    expect(vistas).toEqual(['Em consolidação', 'Em aprovação da Gerência', 'Em demonstrativos', 'Em aprovação da Diretoria', 'Em aprovação do Conselho', 'Aprovada'])
  })
})

describe('justificativa e histórico', () => {
  const ch = chaveDesvio('v1', '3.4.01', 2027, 6)
  const e1 = justificar(e0, 'v1', u('u2'), '2100', { agora, registro: ch, novo: 'Recapeamento do km 12' })
  it('vale para a conta e o mês de corte em que foi escrita (TL-02)', () => { expect(justificativaDe(e1, ch)?.novo).toBe('Recapeamento do km 12'); expect(justificativaDe(e1, chaveDesvio('v1', '3.4.01', 2027, 5))).toBeUndefined() })
  it('a última justificativa prevalece', () => expect(justificativaDe(justificar(e1, 'v1', u('u2'), '2100', { agora, registro: ch, novo: 'Outra' }), ch)?.novo).toBe('Outra'))
  it('a área não lê o que outra área ou a Controladoria lançou (TL-10)', () => {
    const e2 = avancar(lancar(e1, 'v1', u('u3'), '4100', { agora, anterior: '1', novo: '2' }), 'v1', u('u1'), 'liberarParaControladoria', { agora, checkZero: true })
    expect(auditoriaVisivel(e2, 'v1', u('u1'))).toHaveLength(3)
    expect(auditoriaVisivel(e2, 'v1', u('u2')).map((r) => r.registro)).toEqual(['versao:v1', ch])
    expect(auditoriaVisivel(e2, 'v2', u('u1'))).toHaveLength(0)
  })
})

describe('comparar versões (TL-09)', () => {
  it('alinha pelo ano do calendário mesmo com inícios diferentes', () => {
    const a = calcularPlano(e0.versoes[1].premissas), b = calcularPlano(v1.premissas), ano = (p: typeof a, n: number) => soma(p.resultado.dre.DRE910.slice((n - p.premissas.anoInicial) * 12, (n - p.premissas.anoInicial) * 12 + 12))
    const p = ponteVersoes(a, b, 2027, 'A', 'B')
    expect(p[0].valor).toBeCloseTo(ano(a, 2027)); expect(p.at(-1)!.valor).toBeCloseTo(ano(b, 2027))
  })
})
