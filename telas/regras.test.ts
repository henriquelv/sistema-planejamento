import { describe, expect, it } from 'vitest'
import { estadoInicial } from '../src/dominio/inicial'
import { anoMesLegivel, dataHora, lerNumero } from '../src/analise/format'
import { premissasDemo } from '../src/dominio/demo'
import { calcularPlano } from '../src/dominio/plano'
import { USUARIOS_DEMO } from '../src/dominio/usuarios'
import { alterarPremissas, aprovar, avancar, comentar, desfazerAlteracao, justificar, lancar, reprovar } from '../src/gestao/gestao'
import { concentracao, contasDe, abrirDegrau, desvioEmFrase, desvios, dif, naFaixa, partesNoPeriodo, planoDoAno, ponteDoResultado, valorDe } from './contas'
import { abasDe, premissasEmFrase, situacaoEmFrase, adiarObra, mudancaRegistrada, analisar, auditoriaVisivel, grupoDe, lerMes, mudarAliquota, mudarAnos, tirarVigencia, camposDe, chaveDesvio, justificativaDe, lerData, mudarCampo, orcarConta, pontosDe, ponteVersoes, proximoPasso, trava } from './regras'

const agora = '2027-01-10T10:00:00', u = (id: string) => USUARIOS_DEMO.find((x) => x.id === id)!
const e0 = estadoInicial(new Date(2027, 0, 10)), v1 = e0.versoes[0]
const soma = (s: number[]) => s.reduce((a, b) => a + b, 0)

describe('abas por perfil (TL-01)', () => {
  it('a área não vê demonstrativos', () => expect(abasDe('areas').map((a) => a.v)).toEqual(['custos', 'analisar', 'premissas', 'versoes']))
  it('a Controladoria vê tudo', () => expect(abasDe('controladoria').map((a) => a.v)).toEqual(['painel', 'resultado', 'custos', 'analisar', 'premissas', 'simular', 'versoes', 'dados']))
  it('as abas seguem o processo: acompanhar, planejar e conferir, sem voltar a um grupo', () => expect(abasDe('controladoria').map((a) => a.grupo).filter((g, i, t) => g !== t[i - 1])).toEqual(['Acompanhar', 'Planejar', 'Conferir']))
  it('o Administrador não vê número nenhum', () => expect(abasDe('administrador').map((a) => a.v)).toEqual(['acessos']))
})

describe('a conclusão que abre cada tela (TL-20)', () => {
  it('diz quanto e para que lado, ou que está igual', () => {
    expect(desvioEmFrase('EBITDA', 30_000, 32_100).replace(/\u00a0/g, ' ')).toBe('EBITDA R$ 2,1 mi abaixo do orçado')
    expect(desvioEmFrase('Custos', 1_113, 1_000).replace(/\u00a0/g, ' ')).toBe('Custos R$ 113 mil acima do orçado')
    expect(desvioEmFrase('Custos', 1_000.3, 1_000)).toBe('Custos iguais ao orçado')
    expect(desvioEmFrase('EBITDA', 5, 5)).toBe('EBITDA igual ao orçado')
  })
  it('perda que aumenta fica abaixo do orçado', () => expect(desvioEmFrase('Resultado líquido', -300, -100)).toContain('abaixo'))
  it('diz de quem é a vez na versão', () => {
    const v = { ...v1, nome: 'Plano', situacao: 'Em aprovação da Gerência' as const }
    expect(situacaoEmFrase(v, 'controladoria')).toBe('Plano: agora é com a Gerência')
    expect(situacaoEmFrase(v, 'gerencia')).toBe('Plano: agora é com você')
    expect(situacaoEmFrase({ ...v, situacao: 'Aprovada' }, 'gerencia')).toBe('Plano: versão aprovada')
  })
  it('só diz que o plano aceita mudanças a quem pode mudar', () => {
    const v = { ...v1, nome: 'Plano' }
    expect(premissasEmFrase(v, true)).toBe('Plano: o plano ainda aceita mudanças')
    expect(premissasEmFrase(v, false)).toBe('Plano: só para consulta')
    expect(premissasEmFrase({ ...v, situacao: 'Aprovada' }, false)).toBe('Plano: versão aprovada, só para consulta')
  })
})

describe('o que pede ação (TL-21)', () => {
  const c = contasDe(premissasDemo()), todas = desvios(c).filter((d) => d.pede), nomes = (p: ReturnType<typeof pontosDe>) => p.map((x) => x.tipo)
  const apertado = { ...c, regras: [{ id: 'm', nome: 'Margem EBITDA', metrica: 'margem' as const, sinal: 'abaixo' as const, limite: 0.99 }] }, folgado = { ...c, regras: [{ ...apertado.regras[0], limite: 0.01 }] }
  it('limite fora do contrato vem primeiro; dentro dele, não aparece', () => {
    expect(nomes(pontosDe(apertado))[0]).toBe('limite')
    expect(nomes(pontosDe(folgado))).not.toContain('limite')
  })
  it('as contas sem justificativa viram um item só, com a soma do que passou', () => {
    const p = pontosDe(folgado, { justifica: true }).filter((x) => x.tipo === 'justificar')
    expect(p).toHaveLength(1)
    expect(p[0].nome).toBe(`Justificar ${todas.length} contas`)
    expect(p[0].v).toBeCloseTo(soma(todas.map((d) => d.dif)))
  })
  it('conta já justificada sai da lista', () => {
    const uma = pontosDe(folgado, { justificada: (k) => k !== todas[0].chave }).find((x) => x.tipo === 'justificar')
    expect(uma).toMatchObject({ conta: todas[0].chave, v: todas[0].dif })
    expect(nomes(pontosDe(folgado, { justificada: () => true }))).not.toContain('justificar')
  })
  it('a área só recebe as contas dos seus centros', () => {
    const cc = todas[0].cc, dela = pontosDe({ ...apertado, macro: false, ccs: [cc] })
    expect(nomes(dela)).toEqual(['justificar'])
    expect(dela[0].v).toBeCloseTo(soma(todas.filter((d) => d.cc === cc).map((d) => d.dif)))
  })
})

describe('o número de uma versão (TL-22)', () => {
  const c = contasDe({ ...premissasDemo(), meses: 36 })
  it('orçamento mostra o orçado; previsão mostra o realizado até o corte e o projetado depois', () => {
    expect(planoDoAno({ tipo: 'orcamento' }, c, 0)).toBe(c.plano)
    const p = planoDoAno({ tipo: 'forecast' }, c, 0)
    expect(valorDe(p, 'DRE910', 0, 12)).toBeCloseTo(valorDe(c.real, 'DRE910', 0, c.corte) + valorDe(c.plano, 'DRE910', c.corte, 12))
  })
  it('depois do alcance da previsão vale o plano', () => expect(planoDoAno({ tipo: 'forecast' }, c, 2)).toBe(c.plano))
})

describe('ponte do resultado líquido', () => {
  const c = contasDe(premissasDemo()), e = ponteDoResultado(c)
  it('sai do orçado, chega ao realizado e os degraus somam a diferença', () => {
    expect(e[0].valor).toBeCloseTo(valorDe(c.plano, 'DRE900', 0, c.corte)); expect(e.at(-1)!.valor).toBeCloseTo(valorDe(c.real, 'DRE900', 0, c.corte))
    expect(soma(e.slice(1, -1).map((x) => x.valor))).toBeCloseTo(e.at(-1)!.valor - e[0].valor)
  })
})

describe('volta pelo histórico (TL-04)', () => {
  const c = u('u1'), troca = (e: typeof e0, tarifaLeve: number) => alterarPremissas(e, v1.id, c, { agora, premissas: { ...e.versoes[0].premissas, tarifaLeve }, descricao: 'Veículo leve' })
  it('liga o registro à mudança de premissa da versão', () => { const e = troca(e0, 9); expect(mudancaRegistrada(e0, e, v1.id)).toBe(e.auditoria.at(-1)) })
  it('comentário, etapa e mudança em outra versão não têm volta', () => {
    const e = troca(e0, 9)
    expect(mudancaRegistrada(e, comentar(e, v1.id, c, { alvo: 'x', cc: '1100', texto: 'oi' }, { agora }), v1.id)).toBeNull()
    expect(mudancaRegistrada(e0, e, 'outra')).toBeNull()
  })
  it('desfazer não vira uma mudança a desfazer', () => { const e = troca(e0, 9); expect(mudancaRegistrada(e, desfazerAlteracao(e, v1.id, c, { agora, premissas: v1.premissas, autorId: c.id, descricao: 'Veículo leve' }), v1.id)).toBeNull() })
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
  it('a faixa de vários anos soma o 1º ano previsto e os seguintes do plano, e as partes fecham com o total', () => {
    const f = naFaixa(c, 'DRE910', 60)
    expect(f.v).toBeCloseTo(valorDe(c.previsto, 'DRE910', 0, 12) + valorDe(c.plano, 'DRE910', 12, 60), 6)
    expect(soma(f.partes.map((q) => q.v))).toBeCloseTo(f.v, 4)
    expect(naFaixa(c, 'DRE100', 12).v).toBeCloseTo(valorDe(c.previsto, 'DRE100', 0, 12), 6)
  })
  it('o degrau aberto soma a diferença da linha', () => {
    for (const r of ['Receita', 'Tributos', 'Operação', 'Custos contratuais']) { const d = abrirDegrau(c, r)!, meio = d.filter((x) => !x.total).reduce((t, x) => t + x.valor, 0); expect(Math.abs(d[0].valor + meio - d.at(-1)!.valor)).toBeLessThan(0.5) }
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

describe('texto de arquivo adulterado', () => {
  it('data que não é data não vira conteúdo da página', () => expect([dataHora('<img src=x>'), anoMesLegivel('<b>')]).toEqual(['-', '-']))
})

describe('premissas por ano, por vigência e por obra', () => {
  const p = premissasDemo(), ampl = p.investimentos[0]
  it('mês e ano lidos como a pessoa escreve (TL-13)', () => { expect(lerMes('6/2029')).toBe('2029-06'); expect(() => lerMes('13/2029')).toThrow('06/2029'); expect(() => lerMes('2029-06')).toThrow('06/2029') })
  it('adiar a obra leva as parcelas junto e mantém o total (TL-13)', () => {
    const q = adiarObra(p, ampl.classe, '2029-12'), x = q.investimentos[0]
    expect([x.entradaOperacao, x.cronograma[0].mes, x.cronograma.at(-1)!.mes]).toEqual(['2029-12', '2028-01', '2029-04'])
    expect(soma(x.cronograma.map((c) => c.valor))).toBeCloseTo(ampl.valor)
    expect(calcularPlano(q).resultado.check.every((v) => Math.abs(v) < 0.01)).toBe(true)
    expect(p.investimentos[0].entradaOperacao).toBe('2029-06') // a premissa de origem não muda
  })
  it('a obra não recua para antes do plano (TL-13)', () => expect(() => adiarObra(p, ampl.classe, '2028-11')).toThrow('antes do início do plano'))
  it('alíquota nova vale até a próxima mudança já cadastrada (TL-14)', () => {
    const q = mudarAliquota(p, 'DRE135', '2028-01', 0.002)
    expect(q.vigencias.DRE135.slice(1, 4)).toEqual([{ inicio: '2027-01', fim: '2027-12', aliquota: 0.001 }, { inicio: '2028-01', fim: '2028-12', aliquota: 0.002 }, { inicio: '2029-01', fim: '2029-12', aliquota: 0.003 }])
    expect(tirarVigencia(q, 'DRE135', '2028-01').vigencias.DRE135).toEqual(p.vigencias.DRE135)
    expect(mudarAliquota(p, 'DRE134', '2027-01', 0.04).vigencias.DRE134).toEqual([p.vigencias.DRE134[0], { inicio: '2027-01', aliquota: 0.04 }])
  })
  it('a primeira alíquota não sai e a fora de 0 a 100% é recusada (TL-14)', () => { expect(() => tirarVigencia(p, 'DRE131', '2026-01')).toThrow('primeira'); expect(() => mudarAliquota(p, 'DRE134', '2027-01', 1.5)).toThrow() })
  it('valor de um ano só muda daquele ano em diante e vazio volta ao padrão (TL-15)', () => {
    const q = mudarAnos(p, 'indiceTarifa', [null, null, 0.1]), a = calcularPlano(p), b = calcularPlano(q), ano = (x: typeof a, i: number) => soma(x.resultado.dre.DRE100.slice(i * 12, i * 12 + 12))
    expect(ano(b, 1)).toBeCloseTo(ano(a, 1)); expect(ano(b, 2)).toBeGreaterThan(ano(a, 2))
    expect(mudarAnos(q, 'indiceTarifa', [null, null, null]).porAno?.indiceTarifa).toBeUndefined()
  })
})

describe('análise livre (TL-16)', () => {
  const c = contasDe(premissasDemo())
  it('o total bate com o demonstrativo, qualquer que seja o corte', () => {
    for (const q of [{ linhas: ['cc'], coluna: 'trimestre' }, { linhas: ['cc', 'conta'], coluna: null }] as const) expect(analisar(c, { medida: 'custo', linhas: [...q.linhas], coluna: q.coluna, ano: c.ano0 }).total).toBeCloseTo(valorDe(c.plano, 'DRE200', 0, 12), 3)
    expect(analisar(c, { medida: 'receita', linhas: ['praca'], coluna: 'canal', ano: c.ano0 }).total).toBeCloseTo(valorDe(c.plano, 'DRE100', 0, 12), 3)
  })
  it('o realizado e a diferença param no corte e batem com o demonstrativo', () => {
    const q = { medida: 'custo' as const, linhas: ['cc' as const], coluna: null, ano: c.ano0 }, r = valorDe(c.real, 'DRE200', 0, c.corte), o = valorDe(c.plano, 'DRE200', 0, c.corte)
    expect(analisar(c, { ...q, visao: 'real' }).total).toBeCloseTo(r, 3); expect(analisar(c, { ...q, visao: 'dif' }).total).toBeCloseTo(r - o, 3)
  })
  it('a área só recebe os seus centros e nunca a receita', () => {
    const area = { ...c, macro: false, ccs: ['2100'] }
    expect(analisar(area, { medida: 'custo', linhas: ['cc'], coluna: null, ano: c.ano0, visao: 'dif' }).linhas.map((l) => l.chaves[0])).toEqual(['2100 Manutenção e conservação'])
    expect(analisar(area, { medida: 'custo', linhas: ['cc'], coluna: null, ano: c.ano0 }).linhas.map((l) => l.chaves[0])).toEqual(['2100 Manutenção e conservação'])
    expect(() => analisar(area, { medida: 'receita', linhas: ['praca'], coluna: null, ano: c.ano0 })).toThrow('só os custos')
  })
})

describe('grupo (TL-17)', () => {
  it('tira do grupo o que uma empresa cobra da outra, sem mudar o resultado', () => {
    const c = contasDe(premissasDemo()), g = grupoDe(c.plano)
    expect(g.grupo.receita).toBeCloseTo(g.concessionaria.receita + g.servicos.receita - g.entre)
    expect(g.grupo.custo).toBeCloseTo(g.concessionaria.custo + g.servicos.custo - g.entre)
    expect(g.grupo.resultadoLiquido).toBeCloseTo(g.concessionaria.resultadoLiquido + g.servicos.resultadoLiquido)
    expect(g.entre).toBeGreaterThan(0)
  })
})

describe('origem do número (TL-18)', () => {
  const p = calcularPlano({ ...premissasDemo(), meses: 12 })
  it('um total de uma parte só abre direto nas partes dela', () => {
    const q = partesNoPeriodo(p, 'DRE100', 0, 12)
    expect(q.map((x) => x.cod)).toEqual(['DRE111', 'DRE112', 'DRE113']); expect(soma(q.map((x) => x.v))).toBeCloseTo(valorDe(p, 'DRE100', 0, 12), 4)
  })
  it('um total de várias partes não desce', () => expect(partesNoPeriodo(p, 'DRE200', 0, 12).map((x) => x.cod)).toEqual(['DRE210', 'DRE220']))
})

it('TL-24: quantas contas bastam para explicar 80% do que passou', () => {
  const ds = (...vs: number[]) => vs.map((dif) => ({ dif }))
  expect(concentracao(ds(50, 35, 10, 5, -200))).toEqual({ n: 2, de: 4, parte: 0.85 }) // economia não entra na conta
  expect(concentracao(ds(10, 10, 10, 10, 10)).n).toBe(4)
  expect(concentracao(ds(-3, 0))).toEqual({ n: 0, de: 0, parte: 0 })
})
