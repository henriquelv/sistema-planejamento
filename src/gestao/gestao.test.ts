import { describe, expect, it } from 'vitest'
import {
  alterarPremissas, desfazerAlteracao, definirCalendario, aprovar, versaoDeSimulacao, avancar, ccsVisiveis, comentariosVisiveis, comentar, criarEstado, definirOficial, justificar, lancar,
  novaVersaoDe, pode, reprovar, tarefasDe, type Estado, type Usuario,
} from './gestao'
import { premissasDemo } from '../dominio/demo'

const U = {
  ctrl: { id: 'u1', nome: 'Carla Controladoria', perfil: 'controladoria', ccs: [] },
  area: { id: 'u2', nome: 'Aldo Área', perfil: 'areas', ccs: ['2100'] },
  area2: { id: 'u3', nome: 'Bia Área', perfil: 'areas', ccs: ['4100'] },
  ger: { id: 'u4', nome: 'Gil Gerência', perfil: 'gerencia', ccs: ['2100'] },
  dir: { id: 'u5', nome: 'Davi Diretoria', perfil: 'diretoria', ccs: [] },
  con: { id: 'u6', nome: 'Cléo Conselho', perfil: 'conselho', ccs: [] },
  adm: { id: 'u7', nome: 'Ana Admin', perfil: 'administrador', ccs: [] },
} satisfies Record<string, Usuario>

const AGORA = '2027-03-10T10:00:00'
const novo = (tipo: 'orcamento' | 'forecast' = 'orcamento'): Estado => {
  let e = criarEstado({ inicio: '2027-03-01', fim: '2027-03-31' })
  e = { ...e, versoes: [{ id: 'v1', nome: 'Orçamento 2028', tipo, ano: 2028, situacao: 'Em preparação', oficial: false, premissas: premissasDemo() }] }
  return e
}
/** Leva a versão até a situação pedida, usando só ações permitidas. */
function ate(sit: string, tipo: 'orcamento' | 'forecast' = 'orcamento'): Estado {
  let e = novo(tipo)
  const passos: [string, Usuario][] = [
    ['liberar', U.ctrl], ['liberarParaControladoria', U.area2], ['enviarParaAprovacao', U.ctrl],
  ]
  for (const [acao, u] of passos) {
    if (e.versoes[0].situacao === sit) return e
    e = avancar(e, 'v1', u, acao as never, { agora: AGORA, checkZero: true })
  }
  if (e.versoes[0].situacao === sit) return e
  e = aprovar(e, 'v1', U.ger, { agora: AGORA })
  if (e.versoes[0].situacao === sit) return e
  if (tipo === 'orcamento') {
    e = avancar(e, 'v1', U.ctrl, 'enviarParaAprovacao', { agora: AGORA, checkZero: true })
    if (e.versoes[0].situacao === sit) return e
  }
  e = aprovar(e, 'v1', U.dir, { agora: AGORA })
  if (e.versoes[0].situacao === sit || tipo === 'forecast') return e
  e = aprovar(e, 'v1', U.con, { agora: AGORA })
  return e
}

describe('Calendário (RN-GER-01)', () => {
  it('CA-01: lançamento após a data de fim é recusado', () => {
    const e = ate('Aberta')
    expect(() => lancar(e, 'v1', U.area, '2100', { agora: '2027-04-01T09:00:00' })).toThrow(/calend/i)
    expect(() => lancar(e, 'v1', U.area, '2100', { agora: '2027-02-28T09:00:00' })).toThrow(/calend/i)
    expect(() => lancar(e, 'v1', U.area, '2100', { agora: '2027-03-31T23:59:00' })).not.toThrow()
  })
})

describe('Acesso (RN-GER-03, RNF-01)', () => {
  it('CA-02: o gestor só enxerga os CCs sob sua responsabilidade', () => {
    const todos = ['1100', '2100', '3100', '4100']
    expect(ccsVisiveis(U.area, todos)).toEqual(['2100'])
    expect(ccsVisiveis(U.ctrl, todos)).toEqual(todos)
    expect(ccsVisiveis(U.dir, todos)).toEqual(todos)
    expect(ccsVisiveis(U.adm, todos)).toEqual([]) // o administrador gere acessos, não vê números
  })
  it('lançar em CC de outra área é recusado', () => {
    const e = ate('Aberta')
    expect(() => lancar(e, 'v1', U.area, '4100', { agora: AGORA })).toThrow(/responsabilidade/)
  })
  it('tabela 6.1: o que cada perfil não pode fazer', () => {
    expect(pode('areas', 'abrirPlanejamento')).toBe(false)
    expect(pode('gerencia', 'lancar')).toBe(false)
    expect(pode('diretoria', 'lancar')).toBe(false)
    expect(pode('conselho', 'cadastrarPremissas')).toBe(false)
    expect(pode('administrador', 'aprovar')).toBe(false)
    expect(pode('administrador', 'consultarDemonstrativos')).toBe(false)
    expect(pode('controladoria', 'aprovar')).toBe(false)
    expect(pode('controladoria', 'abrirPlanejamento')).toBe(true)
    expect(pode('administrador', 'gerirUsuarios')).toBe(true)
    expect(pode('areas', 'gerirUsuarios')).toBe(false)
  })
  it('só a Controladoria abre o planejamento', () => {
    expect(() => avancar(novo(), 'v1', U.area, 'liberar', { agora: AGORA, checkZero: true })).toThrow(/permiss/i)
  })
})

describe('Fluxo de aprovação (4.1)', () => {
  it('RN-GER-04: as áreas só elaboram depois de a Controladoria liberar', () => {
    expect(() => lancar(novo(), 'v1', U.area, '2100', { agora: AGORA })).toThrow(/situa/i)
  })
  it('RN-GER-05: depois de liberar à Controladoria, a área não edita mais', () => {
    const e = ate('Em consolidação')
    expect(() => lancar(e, 'v1', U.area, '2100', { agora: AGORA })).toThrow(/situa/i)
  })
  it('RN-GER-06: o orçamento passa por Gerência, Diretoria e Conselho, nesta ordem', () => {
    expect(ate('Em demonstrativos').versoes[0].situacao).toBe('Em demonstrativos')
    expect(ate('Em aprovação da Diretoria').versoes[0].situacao).toBe('Em aprovação da Diretoria')
    expect(ate('Em aprovação do Conselho').versoes[0].situacao).toBe('Em aprovação do Conselho')
    expect(ate('Aprovada').versoes[0].situacao).toBe('Aprovada')
  })
  it('RN-GER-07: o forecast só tem duas aprovações, Gerência e Diretoria', () => {
    const e = ate('Aprovada', 'forecast')
    expect(e.versoes[0].situacao).toBe('Aprovada')
    const noConselho = ate('Em aprovação da Diretoria', 'forecast')
    expect(() => aprovar(noConselho, 'v1', U.con, { agora: AGORA })).toThrow(/permiss|n[ií]vel/i)
  })
  it('quem aprova precisa ser do nível da etapa', () => {
    const e = ate('Em aprovação da Gerência')
    expect(() => aprovar(e, 'v1', U.dir, { agora: AGORA })).toThrow()
    expect(() => aprovar(e, 'v1', U.ctrl, { agora: AGORA })).toThrow()
  })
  it('seção 6.1: quem elabora um valor não pode aprová-lo', () => {
    let e = ate('Aberta')
    e = justificar(e, 'v1', U.ger, '2100', { agora: AGORA })
    e = avancar(e, 'v1', U.area, 'liberarParaControladoria', { agora: AGORA, checkZero: true })
    e = avancar(e, 'v1', U.ctrl, 'enviarParaAprovacao', { agora: AGORA, checkZero: true })
    expect(() => aprovar(e, 'v1', U.ger, { agora: AGORA })).toThrow(/elabor/)
  })
  it('RN-BAL-06: versão com Check diferente de zero não vai para aprovação', () => {
    let e = ate('Em consolidação')
    expect(() => avancar(e, 'v1', U.ctrl, 'enviarParaAprovacao', { agora: AGORA, checkZero: false })).toThrow(/Balanço não fecha/)
  })
})

describe('Reprovação (RN-GER-09)', () => {
  it('CA-03: o Conselho reprova e a versão volta à Gerência, com o motivo registrado', () => {
    const e = ate('Em aprovação do Conselho')
    const r = reprovar(e, 'v1', U.con, { agora: AGORA, motivo: 'Premissa de tarifa agressiva' })
    expect(r.versoes[0].situacao).toBe('Em aprovação da Gerência')
    expect(r.aprovacoes.at(-1)).toMatchObject({ nivel: 'Conselho', decisao: 'reprovou', motivo: 'Premissa de tarifa agressiva', usuario: 'u6' })
  })
  it('toda reprovação exige motivo', () => {
    const e = ate('Em aprovação do Conselho')
    expect(() => reprovar(e, 'v1', U.con, { agora: AGORA, motivo: '   ' })).toThrow(/motivo/)
  })
  it('a Gerência reprova e reabre só os módulos indicados', () => {
    const e = ate('Em aprovação da Gerência')
    expect(() => reprovar(e, 'v1', U.ger, { agora: AGORA, motivo: 'Opex alto' })).toThrow(/m[oó]dulo/)
    const r = reprovar(e, 'v1', U.ger, { agora: AGORA, motivo: 'Opex alto', modulosReabertos: ['Opex'] })
    expect(r.versoes[0].situacao).toBe('Aberta')
    expect(r.versoes[0].modulosReabertos).toEqual(['Opex'])
  })
  it('a Diretoria reprova e a versão volta à Gerência, que revalida', () => {
    const e = ate('Em aprovação da Diretoria')
    expect(reprovar(e, 'v1', U.dir, { agora: AGORA, motivo: 'Capex acima do teto' }).versoes[0].situacao).toBe('Em aprovação da Gerência')
  })
})

describe('Versões (RN-GER-10 e 11)', () => {
  it('a versão aprovada fica congelada: não aceita lançamento e exige nova versão', () => {
    const e = ate('Aprovada')
    expect(() => lancar(e, 'v1', U.ctrl, '2100', { agora: AGORA })).toThrow(/situa|congel/i)
    const n = novaVersaoDe(e, 'v1', 'v2', 'Orçamento 2028 rev. 1', U.ctrl, { agora: AGORA })
    expect(n.versoes.find((v) => v.id === 'v2')).toMatchObject({ situacao: 'Em preparação', origemId: 'v1', oficial: false })
    expect(n.versoes.find((v) => v.id === 'v1')!.situacao).toBe('Aprovada')
  })
  it('a cópia não compartilha estado com a origem', () => {
    const e = ate('Aprovada')
    const n = novaVersaoDe(e, 'v1', 'v2', 'cópia', U.ctrl, { agora: AGORA })
    n.versoes[1].premissas.tarifaLeve = 999
    expect(n.versoes[0].premissas.tarifaLeve).not.toBe(999)
  })
  it('só uma versão de orçamento por ano é a oficial', () => {
    let e = ate('Aprovada')
    e = novaVersaoDe(e, 'v1', 'v2', 'rev', U.ctrl, { agora: AGORA })
    e = { ...e, versoes: e.versoes.map((v) => (v.id === 'v2' ? { ...v, situacao: 'Aprovada' as const } : v)) }
    e = definirOficial(e, 'v1', U.ctrl, { agora: AGORA })
    e = definirOficial(e, 'v2', U.ctrl, { agora: AGORA })
    expect(e.versoes.filter((v) => v.oficial).map((v) => v.id)).toEqual(['v2'])
  })
  it('só versão aprovada pode ser oficial', () => {
    expect(() => definirOficial(novo(), 'v1', U.ctrl, { agora: AGORA })).toThrow(/aprovada/i)
  })
})

describe('Auditoria (RNF-03)', () => {
  it('toda ação registra usuário, data, registro e valor anterior e novo', () => {
    let e = novo()
    e = avancar(e, 'v1', U.ctrl, 'liberar', { agora: AGORA, checkZero: true })
    expect(e.auditoria.at(-1)).toMatchObject({ usuario: 'u1', em: AGORA, registro: 'versao:v1', anterior: 'Em preparação', novo: 'Aberta' })
  })
  it('uma ação recusada não deixa rastro de mudança de estado', () => {
    const e = novo()
    expect(() => avancar(e, 'v1', U.area, 'liberar', { agora: AGORA, checkZero: true })).toThrow()
    expect(e.versoes[0].situacao).toBe('Em preparação')
    expect(e.auditoria).toHaveLength(0)
  })
})

describe('Tarefas e comentários (RF-44 e 45)', () => {
  it('cada usuário vê as pendências da sua etapa e o aviso de prazo', () => {
    const e = ate('Aberta')
    const t = tarefasDe(e, U.area, '2027-03-28T08:00:00')
    expect(t.some((x) => /elaborar|liberar/i.test(x.titulo))).toBe(true)
    expect(t.some((x) => x.tipo === 'prazo')).toBe(true)
    expect(tarefasDe(e, U.dir, AGORA)).toHaveLength(0)
  })
  it('comentário em um valor só é visível a quem tem acesso ao CC dele', () => {
    let e = ate('Aberta')
    e = comentar(e, 'v1', U.ctrl, { alvo: 'DRE214:2028-03', cc: '2100', texto: 'Rever a manutenção' }, { agora: AGORA })
    e = comentar(e, 'v1', U.ctrl, { alvo: 'DRE215:2028-03', cc: '4100', texto: 'Energia' }, { agora: AGORA })
    expect(comentariosVisiveis(e, 'v1', U.area).map((c) => c.cc)).toEqual(['2100'])
    expect(comentariosVisiveis(e, 'v1', U.ctrl)).toHaveLength(2)
  })
})

describe('Alteração de premissas (RF-01, RN-GER-10)', () => {
  const nova = (t: number) => ({ ...premissasDemo(), tarifaLeve: t })
  it('a Controladoria altera e a auditoria guarda o valor anterior e o novo', () => {
    const e = ate('Aberta')
    const r = alterarPremissas(e, 'v1', U.ctrl, { agora: AGORA, premissas: nova(10), descricao: 'Tarifa leve', anterior: '9,5', novo: '10' })
    expect(r.versoes[0].premissas.tarifaLeve).toBe(10)
    expect(r.auditoria.at(-1)).toMatchObject({ registro: 'premissa:v1:Tarifa leve', anterior: '9,5', novo: '10' })
  })
  it('as áreas, a Gerência e o administrador não cadastram premissas', () => {
    const e = ate('Aberta')
    for (const u of [U.area, U.ger, U.adm, U.dir]) {
      expect(() => alterarPremissas(e, 'v1', u, { agora: AGORA, premissas: nova(10), descricao: 'x' })).toThrow(/permiss/i)
    }
  })
  it('a versão aprovada está congelada', () => {
    const e = ate('Aprovada')
    expect(() => alterarPremissas(e, 'v1', U.ctrl, { agora: AGORA, premissas: nova(10), descricao: 'x' })).toThrow(/congelad/i)
  })
  it('recusa fora do calendário', () => {
    const e = ate('Aberta')
    expect(() => alterarPremissas(e, 'v1', U.ctrl, { agora: '2027-06-01T10:00:00', premissas: nova(10), descricao: 'x' })).toThrow(/calend/i)
  })
})

describe('Simulação vira versão (RN-SIM-01 e 05)', () => {
  it('só a Controladoria cria a versão, em preparação, sem mexer na origem', () => {
    const e = ate('Aprovada')
    const sim = { ...premissasDemo(), tarifaLeve: 11 }
    const r = versaoDeSimulacao(e, 'v1', 'v9', 'Cenário tarifa alta', U.ctrl, { agora: AGORA, premissas: sim })
    expect(r.versoes.find((v) => v.id === 'v9')).toMatchObject({ situacao: 'Em preparação', origemId: 'v1', oficial: false })
    expect(r.versoes.find((v) => v.id === 'v9')!.premissas.tarifaLeve).toBe(11)
    expect(r.versoes.find((v) => v.id === 'v1')!.premissas.tarifaLeve).not.toBe(11)
    expect(() => versaoDeSimulacao(e, 'v1', 'v8', 'x', U.ger, { agora: AGORA, premissas: sim })).toThrow(/permiss/i)
  })
})

describe('Calendário de planejamento (RF-26)', () => {
  it('a Controladoria define início e fim e isso fica auditado', () => {
    const r = definirCalendario(novo(), U.ctrl, { inicio: '2027-05-01', fim: '2027-05-31' }, { agora: AGORA })
    expect(r.calendario).toEqual({ inicio: '2027-05-01', fim: '2027-05-31' })
    expect(r.auditoria.at(-1)).toMatchObject({ registro: 'calendario', anterior: '2027-03-01 a 2027-03-31', novo: '2027-05-01 a 2027-05-31' })
  })
  it('recusa fim antes do início, data malformada e perfil sem permissão', () => {
    expect(() => definirCalendario(novo(), U.ctrl, { inicio: '2027-05-10', fim: '2027-05-01' }, { agora: AGORA })).toThrow(/fim/)
    expect(() => definirCalendario(novo(), U.ctrl, { inicio: '10/05/2027', fim: '2027-05-30' }, { agora: AGORA })).toThrow(/data/i)
    expect(() => definirCalendario(novo(), U.area, { inicio: '2027-05-01', fim: '2027-05-31' }, { agora: AGORA })).toThrow(/permiss/i)
  })
})

describe('Desfazer alteração de premissas', () => {
  const antes = premissasDemo()
  const feito = (e: Estado) => alterarPremissas(e, 'v1', U.ctrl, { agora: AGORA, premissas: { ...antes, tarifaLeve: 12 }, descricao: 'Tarifa leve' })
  it('quem alterou desfaz, e o desfazer fica na auditoria sem apagar o registro original', () => {
    const e = feito(ate('Aberta'))
    const r = desfazerAlteracao(e, 'v1', U.ctrl, { agora: AGORA, premissas: antes, autorId: 'u1', descricao: 'Tarifa leve' })
    expect(r.versoes[0].premissas.tarifaLeve).toBe(antes.tarifaLeve)
    expect(r.auditoria.at(-2)!.registro).toBe('premissa:v1:Tarifa leve')
    expect(r.auditoria.at(-1)!.registro).toBe('desfazer:v1:Tarifa leve')
  })
  it('outra pessoa não desfaz a alteração de quem a fez', () => {
    const e = feito(ate('Aberta'))
    expect(() => desfazerAlteracao(e, 'v1', U.area, { agora: AGORA, premissas: antes, autorId: 'u1', descricao: 'x' })).toThrow(/quem fez/i)
  })
  it('não desfaz em versão aprovada nem fora do calendário', () => {
    const aprovada = ate('Aprovada')
    expect(() => desfazerAlteracao(aprovada, 'v1', U.ctrl, { agora: AGORA, premissas: antes, autorId: 'u1', descricao: 'x' })).toThrow(/congelad/i)
    expect(() => desfazerAlteracao(feito(ate('Aberta')), 'v1', U.ctrl, { agora: '2027-06-01T10:00:00', premissas: antes, autorId: 'u1', descricao: 'x' })).toThrow(/calend/i)
  })
})

describe('Ninguém edita durante a aprovação (tabela 4.1)', () => {
  it('premissas não mudam nas etapas de aprovação, mesmo pela Controladoria', () => {
    for (const sit of ['Em aprovação da Gerência', 'Em aprovação da Diretoria', 'Em aprovação do Conselho']) {
      const e = ate(sit)
      expect(() => alterarPremissas(e, 'v1', U.ctrl, { agora: AGORA, premissas: premissasDemo(), descricao: 'x' }), sit).toThrow(/etapa/i)
    }
  })
  it('a Controladoria segue podendo editar quando a etapa é dela', () => {
    for (const sit of ['Aberta', 'Em consolidação', 'Em demonstrativos']) {
      expect(() => alterarPremissas(ate(sit), 'v1', U.ctrl, { agora: AGORA, premissas: premissasDemo(), descricao: 'x' }), sit).not.toThrow()
    }
  })
  it('limite de desvio do Opex é premissa: só a Controladoria muda, as áreas não', () => {
    const e = ate('Aberta')
    const p = { ...premissasDemo(), limiteDesvioOpex: 0.99 }
    expect(() => alterarPremissas(e, 'v1', U.area, { agora: AGORA, premissas: p, descricao: 'limite' })).toThrow(/permiss/i)
    expect(alterarPremissas(e, 'v1', U.ctrl, { agora: AGORA, premissas: p, descricao: 'limite' }).versoes[0].premissas.limiteDesvioOpex).toBe(0.99)
  })
})
