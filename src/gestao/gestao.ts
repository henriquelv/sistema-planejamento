// Gestão do ciclo de planejamento: calendário, versões, aprovações, acesso e auditoria.
// Funções puras: cada uma recebe o estado e devolve um novo estado, ou lança erro e deixa o
// original intacto. O horário entra como parâmetro (agora), nunca lido do relógio aqui.
import type { Premissas } from '../dominio/premissas'

export type Perfil = 'controladoria' | 'areas' | 'gerencia' | 'diretoria' | 'conselho' | 'administrador'
export interface Usuario { id: string; nome: string; perfil: Perfil; ccs: string[]; /** Acesso encerrado: não entra, mas continua no histórico. */ inativo?: boolean }

export type Situacao =
  | 'Em preparação' | 'Aberta' | 'Em consolidação' | 'Em aprovação da Gerência'
  | 'Em demonstrativos' | 'Em aprovação da Diretoria' | 'Em aprovação do Conselho' | 'Aprovada'
export type TipoVersao = 'orcamento' | 'forecast' | 'longoPrazo'

export interface Versao {
  id: string; nome: string; tipo: TipoVersao; ano: number; situacao: Situacao; oficial: boolean
  origemId?: string; modulosReabertos?: string[]; elaboradores?: string[]; premissas: Premissas
}
export interface Aprovacao {
  versaoId: string; nivel: 'Gerência' | 'Diretoria' | 'Conselho'; decisao: 'aprovou' | 'reprovou'
  motivo: string; usuario: string; em: string
}
export interface RegistroAuditoria { usuario: string; em: string; registro: string; anterior: string; novo: string }
export interface Comentario { id: string; versaoId: string; alvo: string; cc: string; texto: string; autor: string; em: string }
export type MetricaAlerta = 'margem' | 'ebitda' | 'liquido' | 'caixa' | 'captacao' | 'dividaEbitda' | 'cobertura'
export interface RegraAlerta { id: string; nome: string; metrica: MetricaAlerta; sinal: 'abaixo' | 'acima'; limite: number }
export interface Estado {
  versoes: Versao[]
  /** Sem lista própria valem os usuários de demonstração. */
  usuarios?: Usuario[]
  alertas?: RegraAlerta[]
  calendario: { inicio: string; fim: string }
  aprovacoes: Aprovacao[]
  auditoria: RegistroAuditoria[]
  comentarios: Comentario[]
}
export interface Contexto { agora: string }

export function criarEstado(calendario: { inicio: string; fim: string }): Estado {
  return { versoes: [], calendario, aprovacoes: [], auditoria: [], comentarios: [] }
}

// ----- Permissões (tabela 6.1) -----
export type Acao =
  | 'abrirPlanejamento' | 'cadastrarPremissas' | 'lancar' | 'justificar'
  | 'elaborarDemonstrativos' | 'aprovar' | 'consultarDemonstrativos' | 'gerirUsuarios'

const PERMISSOES: Record<Acao, Perfil[]> = {
  abrirPlanejamento: ['controladoria'],
  cadastrarPremissas: ['controladoria'],
  lancar: ['controladoria', 'areas'],
  justificar: ['controladoria', 'areas', 'gerencia'],
  elaborarDemonstrativos: ['controladoria'],
  aprovar: ['gerencia', 'diretoria', 'conselho'],
  consultarDemonstrativos: ['controladoria', 'gerencia', 'diretoria', 'conselho'],
  gerirUsuarios: ['administrador'],
}
export const pode = (perfil: Perfil, acao: Acao) => PERMISSOES[acao].includes(perfil)
export const ACOES = Object.keys(PERMISSOES) as Acao[]

/** RN-GER-03: quem só vê o que é seu. O administrador gere acessos e não vê números. */
export function ccsVisiveis(u: Usuario, todos: readonly string[]): string[] {
  if (u.perfil === 'controladoria' || u.perfil === 'diretoria' || u.perfil === 'conselho') return [...todos]
  if (u.perfil === 'areas' || u.perfil === 'gerencia') return todos.filter((c) => u.ccs.includes(c))
  return []
}

// ----- Utilidades internas -----
const exigir = (u: Usuario, a: Acao) => {
  if (!pode(u.perfil, a)) throw new Error(`sem permissão: o perfil ${u.perfil} não pode ${a}`)
}
const achar = (e: Estado, id: string): Versao => {
  const v = e.versoes.find((x) => x.id === id)
  if (!v) throw new Error(`versão não encontrada: ${id}`)
  return v
}
const trocar = (e: Estado, v: Versao, reg?: RegistroAuditoria, extra: Partial<Estado> = {}): Estado => ({
  ...e, ...extra,
  versoes: e.versoes.map((x) => (x.id === v.id ? v : x)),
  auditoria: reg ? [...e.auditoria, reg] : e.auditoria,
})
const auditar = (u: Usuario, ctx: Contexto, registro: string, anterior: string, novo: string): RegistroAuditoria =>
  ({ usuario: u.id, em: ctx.agora, registro, anterior, novo })

const quemEdita = (s: Situacao): Perfil[] =>
  s === 'Aberta' ? ['controladoria', 'areas'] : s === 'Em preparação' || s === 'Em consolidação' || s === 'Em demonstrativos' ? ['controladoria'] : []

/** Tabela 4.1: nas etapas de aprovação e na versão aprovada, ninguém edita premissas. */
function exigirEditavel(v: Versao) {
  if (v.situacao === 'Aprovada') throw new Error('a versão aprovada está congelada: crie uma nova versão')
  if (v.situacao.startsWith('Em aprovação')) throw new Error(`na etapa "${v.situacao}" ninguém edita: reprove a versão para reabrir`)
}

// ----- Lançamento e justificativa -----
interface OpcoesLancamento extends Contexto { premissas?: Premissas; anterior?: string; novo?: string; registro?: string }

function validarEdicao(e: Estado, v: Versao, u: Usuario, cc: string, ctx: Contexto, acao: Acao) {
  exigir(u, acao)
  if (acao === 'lancar' && !quemEdita(v.situacao).includes(u.perfil)) {
    throw new Error(`na situação "${v.situacao}" o perfil ${u.perfil} não pode lançar (versão congelada ou fora da etapa)`)
  }
  if (acao === 'justificar' && v.situacao === 'Aprovada') throw new Error('a versão aprovada está congelada: crie uma nova versão')
  const dia = ctx.agora.slice(0, 10)
  if (dia < e.calendario.inicio || dia > e.calendario.fim) {
    throw new Error(`fora do calendário de planejamento (${e.calendario.inicio} a ${e.calendario.fim})`)
  }
  if (u.perfil !== 'controladoria' && !u.ccs.includes(cc)) throw new Error(`o CC ${cc} não está sob a sua responsabilidade`)
}

function registrarElaboracao(e: Estado, v: Versao, u: Usuario, cc: string, o: OpcoesLancamento, acao: string): Estado {
  if (o.premissas) exigirEditavel(v)
  const elaboradores = comElaborador(v, u)
  const novo: Versao = { ...v, elaboradores, premissas: o.premissas ?? v.premissas }
  return trocar(e, novo, auditar(u, o, o.registro ?? `${acao}:${v.id}:${cc}`, o.anterior ?? '', o.novo ?? ''))
}

/** RN-GER-01, 03, 04, 05 e 10: só aceita lançamento no calendário, no CC do usuário e na etapa certa. */
export function lancar(e: Estado, versaoId: string, u: Usuario, cc: string, o: OpcoesLancamento): Estado {
  const v = achar(e, versaoId)
  validarEdicao(e, v, u, cc, o, 'lancar')
  return registrarElaboracao(e, v, u, cc, o, 'lancamento')
}

/** RF-31 e RN-OPX-07: justificar também é elaborar, então quem justifica não aprova. */
export function justificar(e: Estado, versaoId: string, u: Usuario, cc: string, o: OpcoesLancamento): Estado {
  const v = achar(e, versaoId)
  validarEdicao(e, v, u, cc, o, 'justificar')
  return registrarElaboracao(e, v, u, cc, o, 'justificativa')
}

/** RF-01: só a Controladoria cadastra premissas, dentro do calendário e fora de versão aprovada. */
export function alterarPremissas(
  e: Estado, versaoId: string, u: Usuario,
  o: Contexto & { premissas: Premissas; descricao: string; anterior?: string; novo?: string },
): Estado {
  exigir(u, 'cadastrarPremissas')
  const v = achar(e, versaoId)
  exigirEditavel(v)
  const dia = o.agora.slice(0, 10)
  if (dia < e.calendario.inicio || dia > e.calendario.fim) {
    throw new Error(`fora do calendário de planejamento (${e.calendario.inicio} a ${e.calendario.fim})`)
  }
  return trocar(e, { ...v, premissas: o.premissas, elaboradores: comElaborador(v, u) }, auditar(u, o, `premissa:${v.id}:${o.descricao}`, o.anterior ?? '', o.novo ?? ''))
}

/** Quem pôs valor na versão fica marcado nela: trocar de perfil depois não o deixa aprovar o próprio trabalho. */
const comElaborador = (v: Versao, u: Usuario) => (v.elaboradores?.includes(u.id) ? v.elaboradores : [...(v.elaboradores ?? []), u.id])

/** RF-26: só a Controladoria trava o início e o fim do período de planejamento. */
export function definirCalendario(e: Estado, u: Usuario, c: { inicio: string; fim: string }, o: Contexto): Estado {
  exigir(u, 'abrirPlanejamento')
  const data = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/
  if (!data.test(c.inicio) || !data.test(c.fim)) throw new Error('data inválida: use AAAA-MM-DD')
  if (c.fim < c.inicio) throw new Error('a data de fim não pode ser anterior à de início')
  return {
    ...e, calendario: { ...c },
    auditoria: [...e.auditoria, auditar(u, o, 'calendario', `${e.calendario.inicio} a ${e.calendario.fim}`, `${c.inicio} a ${c.fim}`)],
  }
}

/** Perdão de edição: devolve as premissas anteriores. Só quem alterou desfaz, nunca em versão aprovada. */
export function desfazerAlteracao(
  e: Estado, versaoId: string, u: Usuario,
  o: Contexto & { premissas: Premissas; autorId: string; descricao: string },
): Estado {
  const v = achar(e, versaoId)
  if (u.id !== o.autorId) throw new Error('só quem fez a alteração pode desfazê-la')
  exigirEditavel(v)
  const dia = o.agora.slice(0, 10)
  if (dia < e.calendario.inicio || dia > e.calendario.fim) {
    throw new Error(`fora do calendário de planejamento (${e.calendario.inicio} a ${e.calendario.fim})`)
  }
  return trocar(e, { ...v, premissas: o.premissas }, auditar(u, o, `desfazer:${v.id}:${o.descricao}`, '', 'alteração desfeita'))
}

// ----- Transições de etapa -----
export type AcaoEtapa = 'liberar' | 'liberarParaControladoria' | 'enviarParaAprovacao'
interface OpcoesEtapa extends Contexto { checkZero: boolean }

export function avancar(e: Estado, versaoId: string, u: Usuario, acao: AcaoEtapa, o: OpcoesEtapa): Estado {
  const v = achar(e, versaoId)
  const erro = (esperada: string) => new Error(`a ação ${acao} não é permitida na situação "${v.situacao}" (esperada: ${esperada})`)
  let proxima: Situacao
  if (acao === 'liberar') {
    exigir(u, 'abrirPlanejamento')
    if (v.situacao !== 'Em preparação') throw erro('Em preparação')
    proxima = 'Aberta'
  } else if (acao === 'liberarParaControladoria') {
    exigir(u, 'lancar')
    if (v.situacao !== 'Aberta') throw erro('Aberta')
    proxima = 'Em consolidação'
  } else {
    exigir(u, 'elaborarDemonstrativos')
    if (v.situacao === 'Em consolidação') proxima = 'Em aprovação da Gerência'
    else if (v.situacao === 'Em demonstrativos' && v.tipo === 'orcamento') proxima = 'Em aprovação da Diretoria'
    else throw erro('Em consolidação ou Em demonstrativos')
    // RN-BAL-06: o Check do Balanço precisa ser zero para enviar.
    if (!o.checkZero) throw new Error('o Balanço não fecha (ativo diferente de passivo): a versão não pode ser enviada para aprovação')
  }
  return trocar(e, { ...v, situacao: proxima, modulosReabertos: acao === 'liberar' ? undefined : v.modulosReabertos },
    auditar(u, o, `versao:${v.id}`, v.situacao, proxima))
}

const ETAPAS: Partial<Record<Situacao, { nivel: Aprovacao['nivel']; perfil: Perfil }>> = {
  'Em aprovação da Gerência': { nivel: 'Gerência', perfil: 'gerencia' },
  'Em aprovação da Diretoria': { nivel: 'Diretoria', perfil: 'diretoria' },
  'Em aprovação do Conselho': { nivel: 'Conselho', perfil: 'conselho' },
}

function etapaDe(v: Versao, u: Usuario) {
  const etapa = ETAPAS[v.situacao]
  if (!etapa) throw new Error(`a versão está em "${v.situacao}", fora de uma etapa de aprovação`)
  if (u.perfil !== etapa.perfil) throw new Error(`sem permissão: esta etapa exige o perfil ${etapa.perfil} (nível ${etapa.nivel})`)
  return etapa
}

export function aprovar(e: Estado, versaoId: string, u: Usuario, o: Contexto): Estado {
  const v = achar(e, versaoId)
  const etapa = etapaDe(v, u)
  if (v.elaboradores?.includes(u.id)) throw new Error('quem elabora um valor não pode aprová-lo')
  let proxima: Situacao
  if (etapa.nivel === 'Gerência') proxima = v.tipo === 'orcamento' ? 'Em demonstrativos' : 'Em aprovação da Diretoria' // RN-GER-07 e 08
  else if (etapa.nivel === 'Diretoria') proxima = v.tipo === 'orcamento' ? 'Em aprovação do Conselho' : 'Aprovada'
  else proxima = 'Aprovada'
  const ap: Aprovacao = { versaoId, nivel: etapa.nivel, decisao: 'aprovou', motivo: '', usuario: u.id, em: o.agora }
  return trocar(e, { ...v, situacao: proxima }, auditar(u, o, `versao:${v.id}`, v.situacao, proxima), { aprovacoes: [...e.aprovacoes, ap] })
}

/** RN-GER-09: toda reprovação tem motivo; a da Gerência reabre só os módulos indicados. */
export function reprovar(e: Estado, versaoId: string, u: Usuario, o: Contexto & { motivo: string; modulosReabertos?: string[] }): Estado {
  const v = achar(e, versaoId)
  const etapa = etapaDe(v, u)
  const motivo = o.motivo.trim()
  if (!motivo) throw new Error('a reprovação exige o motivo')
  let proxima: Situacao, reabertos: string[] | undefined
  if (etapa.nivel === 'Gerência') {
    if (!o.modulosReabertos?.length) throw new Error('indique os módulos que serão reabertos')
    proxima = 'Aberta'; reabertos = o.modulosReabertos
  } else proxima = 'Em aprovação da Gerência'
  const ap: Aprovacao = { versaoId, nivel: etapa.nivel, decisao: 'reprovou', motivo, usuario: u.id, em: o.agora }
  return trocar(e, { ...v, situacao: proxima, modulosReabertos: reabertos }, auditar(u, o, `versao:${v.id}`, v.situacao, `${proxima} (reprovada: ${motivo})`), { aprovacoes: [...e.aprovacoes, ap] })
}

// ----- Versões -----
/** RN-GER-10: a versão aprovada não muda; qualquer alteração parte de uma cópia. */
export function novaVersaoDe(e: Estado, origemId: string, novoId: string, nome: string, u: Usuario, o: Contexto): Estado {
  exigir(u, 'abrirPlanejamento')
  const origem = achar(e, origemId)
  if (e.versoes.some((x) => x.id === novoId)) throw new Error(`já existe a versão ${novoId}`)
  const copia: Versao = {
    ...origem, id: novoId, nome, situacao: 'Em preparação', oficial: false, origemId,
    modulosReabertos: undefined, elaboradores: [u.id], premissas: structuredClone(origem.premissas),
  }
  return { ...e, versoes: [...e.versoes, copia], auditoria: [...e.auditoria, auditar(u, o, `versao:${novoId}`, '', `cópia de ${origemId}`)] }
}

/** RN-SIM-05: uma simulação só vira versão por ação da Controladoria e segue o fluxo de aprovação. */
export function versaoDeSimulacao(e: Estado, origemId: string, novoId: string, nome: string, u: Usuario, o: Contexto & { premissas: Premissas }): Estado {
  const criada = novaVersaoDe(e, origemId, novoId, nome, u, o)
  return { ...criada, versoes: criada.versoes.map((v) => (v.id === novoId ? { ...v, premissas: structuredClone(o.premissas) } : v)) }
}

/** RN-GER-11: só uma versão de orçamento aprovada por ano é a oficial. */
export function definirOficial(e: Estado, versaoId: string, u: Usuario, o: Contexto): Estado {
  exigir(u, 'abrirPlanejamento')
  const v = achar(e, versaoId)
  if (v.tipo !== 'orcamento' || v.situacao !== 'Aprovada') throw new Error('só uma versão de orçamento aprovada pode ser a oficial')
  const versoes = e.versoes.map((x) => (x.tipo === 'orcamento' && x.ano === v.ano ? { ...x, oficial: x.id === versaoId } : x))
  return { ...e, versoes, auditoria: [...e.auditoria, auditar(u, o, `versao:${versaoId}`, 'não oficial', 'oficial')] }
}

// ----- Tarefas e comentários (RF-44 e 45) -----
export interface Tarefa { versaoId: string; tipo: 'pendencia' | 'prazo'; titulo: string }

const PENDENCIAS: [Situacao, Perfil, string][] = [
  ['Em preparação', 'controladoria', 'Preparar o ambiente e liberar às áreas'],
  ['Aberta', 'areas', 'Elaborar e liberar à Controladoria'],
  ['Em consolidação', 'controladoria', 'Consolidar e enviar à Gerência'],
  ['Em demonstrativos', 'controladoria', 'Elaborar os demonstrativos'],
  ['Em aprovação da Gerência', 'gerencia', 'Aprovar ou reprovar (Gerência)'],
  ['Em aprovação da Diretoria', 'diretoria', 'Aprovar ou reprovar (Diretoria)'],
  ['Em aprovação do Conselho', 'conselho', 'Aprovar ou reprovar (Conselho)'],
]

export function tarefasDe(e: Estado, u: Usuario, agora: string): Tarefa[] {
  const saida: Tarefa[] = []
  const dias = Math.round((Date.parse(e.calendario.fim) - Date.parse(agora.slice(0, 10))) / 86_400_000)
  for (const v of e.versoes) {
    for (const [sit, perfil, titulo] of PENDENCIAS) {
      if (v.situacao !== sit || u.perfil !== perfil) continue
      saida.push({ versaoId: v.id, tipo: 'pendencia', titulo })
      if (dias >= 0 && dias <= 7 && (sit === 'Aberta' || sit === 'Em preparação' || sit === 'Em consolidação')) {
        saida.push({ versaoId: v.id, tipo: 'prazo', titulo: `O calendário de planejamento termina em ${dias} dia(s)` })
      }
    }
  }
  return saida
}

export function comentar(e: Estado, versaoId: string, u: Usuario, c: { alvo: string; cc: string; texto: string }, o: Contexto): Estado {
  achar(e, versaoId)
  if (!c.texto.trim()) throw new Error('o comentário não pode ser vazio')
  if (ccsVisiveis(u, [c.cc]).length === 0) throw new Error(`o CC ${c.cc} não está sob a sua responsabilidade`)
  const novo: Comentario = { id: `c${e.comentarios.length + 1}`, versaoId, alvo: c.alvo, cc: c.cc, texto: c.texto.trim(), autor: u.id, em: o.agora }
  return { ...e, comentarios: [...e.comentarios, novo], auditoria: [...e.auditoria, auditar(u, o, `comentario:${novo.id}`, '', c.alvo)] }
}

export function comentariosVisiveis(e: Estado, versaoId: string, u: Usuario): Comentario[] {
  return e.comentarios.filter((c) => c.versaoId === versaoId && ccsVisiveis(u, [c.cc]).length > 0)
}

// ----- Usuários (RF-26, tabela 6.1) -----
const descreverUsuario = (u: Usuario) => `${u.nome}, ${u.perfil}${u.ccs.length ? `, CC ${u.ccs.join(' e ')}` : ''}${u.inativo ? ', sem acesso' : ''}`

/** Só o Administrador cria, altera ou encerra acessos. Sempre sobra um Administrador, e ninguém muda o próprio acesso. */
export function salvarUsuario(e: Estado, atuais: readonly Usuario[], novo: Usuario, u: Usuario, o: Contexto & { ccsExistentes: readonly string[] }): Estado {
  exigir(u, 'gerirUsuarios')
  const antes = atuais.find((x) => x.id === novo.id), nome = novo.nome.trim()
  if (!nome) throw new Error('informe o nome do usuário')
  if (atuais.some((x) => x.id !== novo.id && x.nome.toLowerCase() === nome.toLowerCase())) throw new Error(`já existe um usuário chamado ${nome}`)
  const usaCC = novo.perfil === 'areas' || novo.perfil === 'gerencia', ccs = usaCC ? novo.ccs : []
  if (usaCC && ccs.length === 0) throw new Error('escolha ao menos um centro de custo para este perfil')
  if (ccs.some((c) => !o.ccsExistentes.includes(c))) throw new Error('centro de custo inexistente')
  if (novo.id === u.id && (novo.perfil !== u.perfil || novo.inativo)) throw new Error('ninguém muda o próprio acesso: peça a outro Administrador')
  const salvo: Usuario = { ...novo, nome, ccs }
  const usuarios = antes ? atuais.map((x) => (x.id === novo.id ? salvo : x)) : [...atuais, salvo]
  if (!usuarios.some((x) => x.perfil === 'administrador' && !x.inativo)) throw new Error('o sistema precisa de ao menos um Administrador com acesso')
  return { ...e, usuarios, auditoria: [...e.auditoria, auditar(u, o, `usuario:${novo.id}`, antes ? descreverUsuario(antes) : '', descreverUsuario(salvo))] }
}

/** A lista de acessos de um arquivo é confiável? Perfis e centros conhecidos, sem repetição e com um Administrador. */
export function acessosValidos(x: unknown, ccsExistentes: readonly string[]): x is Usuario[] {
  if (!Array.isArray(x)) return false
  const l = x as Usuario[]
  return l.every((u) => u && typeof u.id === 'string' && !!u.id && typeof u.nome === 'string' && !!u.nome.trim() && Object.values(PERMISSOES).flat().includes(u.perfil) && Array.isArray(u.ccs) && u.ccs.every((c) => ccsExistentes.includes(c)))
    && new Set(l.map((u) => u.id)).size === l.length && l.some((u) => u.perfil === 'administrador' && !u.inativo)
}

/** Troca os dados pelos de um arquivo. Os acessos atuais só mudam pelas mãos de quem gere usuários. */
export function substituirDados(atual: Estado, novo: Estado, u: Usuario, o: Contexto & { registro: string }): Estado {
  if (!pode(u.perfil, 'abrirPlanejamento') && !pode(u.perfil, 'gerirUsuarios')) throw new Error('só a Controladoria ou o Administrador substitui os dados')
  const usuarios = pode(u.perfil, 'gerirUsuarios') && novo.usuarios ? novo.usuarios : atual.usuarios
  const mudou = JSON.stringify(usuarios) !== JSON.stringify(atual.usuarios)
  return { ...novo, usuarios, auditoria: [...novo.auditoria, auditar(u, o, o.registro, '', `${novo.versoes.length} versões${mudou ? ', com troca da lista de acessos' : ''}`)] }
}

// ----- Alertas -----
/** Regras de acompanhamento valem para todas as versões; só a Controladoria muda. */
export function salvarAlertas(e: Estado, alertas: RegraAlerta[], u: Usuario, o: Contexto & { descricao: string }): Estado {
  exigir(u, 'cadastrarPremissas')
  for (const a of alertas) {
    if (!a.nome.trim()) throw new Error('dê um nome ao alerta')
    if (!Number.isFinite(a.limite)) throw new Error('informe o limite do alerta')
  }
  return { ...e, alertas, auditoria: [...e.auditoria, auditar(u, o, 'alertas', '', o.descricao)] }
}
