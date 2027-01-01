import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Plano } from '../dominio/plano'
import { armazemIndexedDB, carregarEstado, gravarComPausa } from '../dominio/armazem'
import { responder, type PedidoCalculo, type RespostaCalculo } from '../dominio/calculo'
import { estadoInicial } from '../dominio/inicial'
import { MES_CORTE } from '../dominio/importar'
import { CENTROS_DE_CUSTO, USUARIOS_DEMO } from '../dominio/usuarios'
import { ccsVisiveis, desfazerAlteracao, pode, substituirDados, type Estado, type Perfil, type RegraAlerta, type Usuario, type Versao } from '../gestao/gestao'
import type { Premissas } from '../dominio/premissas'
import type { LinhaRel } from './relatorio'
import { Seletor } from './Seletor'

export type Tela =
  | 'painel' | 'premissas' | 'receita' | 'folha' | 'opex' | 'capex' | 'divida'
  | 'dre' | 'fluxo' | 'balanco' | 'consolidacao'
  | 'orcadoreal' | 'forecast' | 'mapa' | 'simulador' | 'indicadores' | 'analise' | 'metas' | 'apresentacao'
  | 'versoes' | 'importacao' | 'auditoria'
  | 'assistente' | 'acompanhamento' | 'cenarios' | 'risco' | 'motor' | 'usuarios'

export interface ItemNav { id: Tela; rotulo: string; grupo: string; icone: string; acesso: (p: Perfil) => boolean }
const naoAdmin = (p: Perfil) => p !== 'administrador'
const demonstr = (p: Perfil) => pode(p, 'consultarDemonstrativos')
export const NAV: ItemNav[] = [
  { id: 'painel', rotulo: 'Visão geral', grupo: 'Início', icone: 'painel', acesso: naoAdmin },
  { id: 'assistente', rotulo: 'Assistente', grupo: 'Início', icone: 'comentario', acesso: naoAdmin },
  { id: 'apresentacao', rotulo: 'Apresentação', grupo: 'Início', icone: 'apresentar', acesso: demonstr },
  { id: 'premissas', rotulo: 'Premissas', grupo: 'Planejar', icone: 'premissas', acesso: naoAdmin },
  { id: 'receita', rotulo: 'Receita e tarifa', grupo: 'Planejar', icone: 'receita', acesso: (p) => p === 'controladoria' || demonstr(p) },
  { id: 'folha', rotulo: 'Folha', grupo: 'Planejar', icone: 'pessoas', acesso: naoAdmin },
  { id: 'opex', rotulo: 'Opex', grupo: 'Planejar', icone: 'opex', acesso: naoAdmin },
  { id: 'capex', rotulo: 'Capex e depreciação', grupo: 'Planejar', icone: 'capex', acesso: (p) => p === 'controladoria' || demonstr(p) },
  { id: 'divida', rotulo: 'Dívida e caixa', grupo: 'Planejar', icone: 'divida', acesso: (p) => p === 'controladoria' || demonstr(p) },
  { id: 'dre', rotulo: 'DRE', grupo: 'Demonstrativos', icone: 'dre2', acesso: demonstr },
  { id: 'fluxo', rotulo: 'Fluxo de caixa', grupo: 'Demonstrativos', icone: 'fluxo', acesso: demonstr },
  { id: 'balanco', rotulo: 'Balanço', grupo: 'Demonstrativos', icone: 'balanco', acesso: demonstr },
  { id: 'consolidacao', rotulo: 'Consolidação', grupo: 'Demonstrativos', icone: 'consolida', acesso: demonstr },
  { id: 'acompanhamento', rotulo: 'Acompanhamento', grupo: 'Acompanhar', icone: 'binoculo', acesso: naoAdmin },
  { id: 'orcadoreal', rotulo: 'Orçado x real', grupo: 'Acompanhar', icone: 'alvo', acesso: naoAdmin },
  { id: 'forecast', rotulo: 'Previsão', grupo: 'Acompanhar', icone: 'forecast', acesso: demonstr },
  { id: 'mapa', rotulo: 'Mapa de custos', grupo: 'Acompanhar', icone: 'mapacustos', acesso: naoAdmin },
  { id: 'analise', rotulo: 'Análise livre', grupo: 'Acompanhar', icone: 'tabela', acesso: naoAdmin },
  { id: 'indicadores', rotulo: 'Indicadores', grupo: 'Acompanhar', icone: 'indicador', acesso: demonstr },
  { id: 'simulador', rotulo: 'Simulador', grupo: 'Acompanhar', icone: 'simulador', acesso: (p) => p === 'controladoria' || p === 'gerencia' || p === 'diretoria' },
  { id: 'metas', rotulo: 'Sensibilidade e metas', grupo: 'Acompanhar', icone: 'porcento', acesso: demonstr },
  { id: 'cenarios', rotulo: 'Cenários', grupo: 'Acompanhar', icone: 'rede', acesso: demonstr },
  { id: 'risco', rotulo: 'Faixas de risco', grupo: 'Acompanhar', icone: 'tendencia', acesso: demonstr },
  { id: 'motor', rotulo: 'Motor de dados', grupo: 'Acompanhar', icone: 'motor', acesso: demonstr },
  { id: 'versoes', rotulo: 'Versões e aprovações', grupo: 'Gestão', icone: 'versoes', acesso: naoAdmin },
  { id: 'importacao', rotulo: 'Importações', grupo: 'Gestão', icone: 'importar', acesso: (p) => p === 'controladoria' },
  { id: 'usuarios', rotulo: 'Usuários e perfis', grupo: 'Gestão', icone: 'pessoas', acesso: (p) => p === 'controladoria' || p === 'administrador' },
  { id: 'auditoria', rotulo: 'Auditoria e acessos', grupo: 'Gestão', icone: 'escudo', acesso: (p) => p === 'controladoria' || p === 'administrador' },
]

/** Limites de partida, até a Controladoria cadastrar os do contrato. A tela avisa que são exemplos. */
export const ALERTAS_EXEMPLO: RegraAlerta[] = [
  { id: 'ex1', nome: 'Margem da operação', metrica: 'margem', sinal: 'abaixo', limite: 0.45 },
  { id: 'ex2', nome: 'Folga para pagar a dívida', metrica: 'cobertura', sinal: 'abaixo', limite: 2 },
  { id: 'ex3', nome: 'Tamanho da dívida', metrica: 'dividaEbitda', sinal: 'acima', limite: 3 },
]
const chaveInicial = (id: string) => `rotta.telaInicial.${id}`

const SEM_ACESSO: Usuario = { id: '', nome: 'Sem acesso', perfil: 'areas', ccs: [] }

export interface AvisoUI { id: number; tipo: 'ok' | 'recusa'; texto: string }
export interface Rastro { linha: LinhaRel; mes: number | null; ano: number | null }

interface Ctx {
  estado: Estado; usuario: Usuario; usuarios: Usuario[]; versao: Versao; plano: Plano; real: Plano; erroPlano: string | null
  mesCorte: number; ccs: string[]; calculando: boolean
  tela: Tela; irPara: (t: Tela) => void
  tema: 'claro' | 'escuro'; alternarTema: () => void
  letrasGrandes: boolean; alternarLetras: () => void
  trocarUsuario: (id: string) => void; trocarVersao: (id: string) => void
  agir: (fn: (e: Estado, agora: string) => Estado, ok?: string, oQue?: string) => boolean
  agora: () => string
  avisos: AvisoUI[]; avisar: (tipo: AvisoUI['tipo'], texto: string) => void
  rastro: Rastro | null; abrirRastro: (r: Rastro | null) => void
  restaurar: () => void
  podeDesfazer: boolean; rotuloDesfazer: string; desfazer: () => void
  restaurarBackup: (e: Estado) => void
  perguntas: { id: number; texto: string }[]; perguntar: (q: string) => void
  telaInicial: Tela; definirTelaInicial: (t: Tela) => void
}

const C = createContext<Ctx | null>(null)
export const useApp = () => { const c = useContext(C); if (!c) throw new Error('fora do provedor'); return c }

const CHAVE = 'rotta.estado.v2'

/** Lê a tela do endereço (#/dre). Endereço desconhecido vale como nenhum. */
function telaDoHash(): Tela | null {
  const id = location.hash.replace(/^#\//, '')
  return NAV.some((n) => n.id === id) ? (id as Tela) : null
}
const agoraLocal = () => {
  const d = new Date(), p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}
function legado(): unknown {
  try { return JSON.parse(localStorage.getItem(CHAVE) ?? 'null') } catch { return null }
}

/** Carrega o estado do IndexedDB antes de montar o aplicativo. */
export function Provedor({ children }: { children: ReactNode }) {
  const armazem = useMemo(() => armazemIndexedDB(), [])
  const [inicial, setInicial] = useState<Estado | null>(null)
  useEffect(() => {
    let vivo = true
    carregarEstado(armazem, legado, () => estadoInicial(new Date())).then((e) => { if (vivo) { setInicial(e); localStorage.removeItem(CHAVE) } })
    return () => { vivo = false }
  }, [armazem])
  if (!inicial) return <div className="carregando" role="status"><div className="girando" aria-hidden="true" /><span>Carregando seus dados...</span></div>
  return <Interno inicial={inicial} armazem={armazem}>{children}</Interno>
}

/** Calcula o plano em um Web Worker, para a tela não travar. Sem Worker, calcula na própria tela. */
function useCalculo(premissas: Premissas, mesCorte: number) {
  const [r, setR] = useState<{ plano: Plano; real: Plano } | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [calculando, setCalculando] = useState(true)
  const worker = useRef<Worker | null>(null)
  const seq = useRef(0)
  const ultimoPedido = useRef<PedidoCalculo | null>(null)
  const aplicar = useRef((resp: RespostaCalculo) => {
    if (resp.id !== seq.current) return // resposta de um pedido antigo
    setCalculando(false)
    if (resp.ok) { setR({ plano: resp.plano, real: resp.real }); setErro(null) } else setErro(resp.erro)
  })
  useEffect(() => {
    if (typeof Worker === 'undefined') return
    try {
      const w = new Worker(new URL('../dominio/plano.worker.ts', import.meta.url), { type: 'module' })
      w.onmessage = (ev: MessageEvent<RespostaCalculo>) => aplicar.current(ev.data)
      w.onerror = () => { worker.current = null; if (ultimoPedido.current) aplicar.current(responder(ultimoPedido.current)) }
      worker.current = w
      return () => { w.terminate(); worker.current = null }
    } catch { worker.current = null }
  }, [])
  useEffect(() => {
    const pedido = { id: ++seq.current, premissas, mesCorte }
    ultimoPedido.current = pedido
    setCalculando(true)
    if (worker.current) worker.current.postMessage(pedido)
    else aplicar.current(responder(pedido))
  }, [premissas, mesCorte])
  return { r, erro, calculando }
}

function Interno({ inicial, armazem, children }: { inicial: Estado; armazem: ReturnType<typeof armazemIndexedDB>; children: ReactNode }) {
  const [estado, setEstado] = useState<Estado>(inicial)
  const ref = useRef(estado)
  /** Troca o estado e já deixa a referência em dia, para duas ações seguidas no mesmo gesto enxergarem a primeira. */
  const aplicar = useCallback((novo: Estado) => { ref.current = novo; setEstado(novo) }, [])
  const [usuarioId, setUsuarioId] = useState(() => localStorage.getItem('rotta.usuario') ?? 'u1')
  const [versaoId, setVersaoId] = useState(() => localStorage.getItem('rotta.versao') ?? 'v1')
  const usuarios = estado.usuarios ?? USUARIOS_DEMO
  const comAcesso = usuarios.find((u) => u.id === usuarioId && !u.inativo)
  const usuario = comAcesso ?? SEM_ACESSO // acesso encerrado nunca vira a identidade de outra pessoa
  const primeiraTela = (u: Usuario): Tela => { const g = localStorage.getItem(chaveInicial(u.id)), n = NAV.find((x) => x.id === g && x.acesso(u.perfil)); return n?.id ?? (u.perfil === 'administrador' ? 'usuarios' : 'painel') }
  const [tela, setTela] = useState<Tela>(() => telaDoHash() ?? primeiraTela(usuario))
  const [, atualizar] = useState(0)
  const [tema, setTema] = useState<'claro' | 'escuro'>(() => (localStorage.getItem('rotta.tema') as 'claro' | 'escuro') ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro'))
  const [avisos, setAvisos] = useState<AvisoUI[]>([])
  const [rastro, abrirRastro] = useState<Rastro | null>(null)
  const mesCorte = MES_CORTE
  const pilha = useRef<{ versaoId: string; premissas: Premissas; descricao: string; autorId: string }[]>([])
  const [nPilha, setNPilha] = useState(0)
  const versaoRef = useRef(versaoId)
  const usuarioRef = useRef(usuarioId)
  const usuarioObj = useRef(usuario)
  useEffect(() => { versaoRef.current = versaoId; usuarioRef.current = usuario.id; usuarioObj.current = usuario }, [versaoId, usuario])
  const [perguntas, setPerguntas] = useState<{ id: number; texto: string }[]>([])

  const avisarRef = useRef<((t: AvisoUI['tipo'], x: string) => void) | null>(null)
  const [gravador] = useState(() => gravarComPausa(armazem, 400, () => avisarRef.current?.('recusa', 'Não foi possível guardar suas alterações neste navegador. Exporte o que for importante.')))
  useEffect(() => { gravador.agendar(estado) }, [estado, gravador])
  useEffect(() => {
    const salvar = () => { void gravador.descarregar() }
    const oculta = () => { if (document.visibilityState === 'hidden') salvar() }
    window.addEventListener('pagehide', salvar)
    document.addEventListener('visibilitychange', oculta)
    return () => { window.removeEventListener('pagehide', salvar); document.removeEventListener('visibilitychange', oculta) }
  }, [gravador])
  useEffect(() => {
    document.documentElement.dataset.tema = tema; localStorage.setItem('rotta.tema', tema)
    // No papel vale sempre o tema claro: texto claro em folha branca não se lê.
    const claro = () => { document.documentElement.dataset.tema = 'claro' }, volta = () => { document.documentElement.dataset.tema = tema }
    window.addEventListener('beforeprint', claro); window.addEventListener('afterprint', volta)
    return () => { window.removeEventListener('beforeprint', claro); window.removeEventListener('afterprint', volta) }
  }, [tema])
  const [letrasGrandes, setLetras] = useState(() => localStorage.getItem('rotta.letras') === 'grandes')
  useEffect(() => {
    if (letrasGrandes) document.documentElement.dataset.letras = 'grandes'; else delete document.documentElement.dataset.letras
    localStorage.setItem('rotta.letras', letrasGrandes ? 'grandes' : 'normais')
  }, [letrasGrandes])
  useEffect(() => { localStorage.setItem('rotta.usuario', usuarioId); localStorage.setItem('rotta.versao', versaoId) }, [usuarioId, versaoId])

  const versao = estado.versoes.find((v) => v.id === versaoId) ?? estado.versoes[0]

  const { r: calc, erro: erroPlano, calculando } = useCalculo(versao.premissas, mesCorte)

  const avisar = useCallback((tipo: AvisoUI['tipo'], texto: string) => {
    const id = Date.now() + Math.random()
    setAvisos((a) => (a.some((x) => x.texto === texto) ? a : [...a, { id, tipo, texto }])) // o mesmo aviso não aparece duas vezes ao mesmo tempo
    setTimeout(() => setAvisos((a) => a.filter((x) => x.id !== id)), tipo === 'recusa' ? 8000 : 4500)
  }, [])

  const agir = useCallback((fn: (e: Estado, agora: string) => Estado, ok?: string, oQue?: string) => {
    try {
      const antes = ref.current
      const depois = fn(antes, agoraLocal())
      const pa = antes.versoes.find((v) => v.id === versaoRef.current)?.premissas
      const pd = depois.versoes.find((v) => v.id === versaoRef.current)?.premissas
      if (pa && pd && pa !== pd) {
        // Só edição de premissas é desfazível; decisões de aprovação nunca são.
        pilha.current.push({ versaoId: versaoRef.current, premissas: pa, descricao: oQue ?? ok ?? 'Alteração', autorId: usuarioRef.current })
        if (pilha.current.length > 30) pilha.current.shift()
        setNPilha(pilha.current.length)
      }
      aplicar(depois)
      if (ok) avisar('ok', ok)
      return true
    } catch (err) { avisar('recusa', (err as Error).message); return false }
  }, [avisar, aplicar])

  useEffect(() => { avisarRef.current = avisar }, [avisar])
  const desfazer = useCallback(() => {
    const ultimo = pilha.current[pilha.current.length - 1]
    if (!ultimo) return
    const u = usuarioObj.current
    try {
      aplicar(desfazerAlteracao(ref.current, ultimo.versaoId, u, { agora: agoraLocal(), premissas: ultimo.premissas, autorId: ultimo.autorId, descricao: ultimo.descricao }))
      pilha.current.pop(); setNPilha(pilha.current.length)
      avisar('ok', 'Alteração desfeita.')
    } catch (err) { avisar('recusa', (err as Error).message) }
  }, [avisar, aplicar])
  const restaurarBackup = useCallback((novo: Estado) => {
    try { aplicar(substituirDados(ref.current, novo, usuarioObj.current, { agora: agoraLocal(), registro: 'backup:restaurado' })) } catch (err) { avisar('recusa', (err as Error).message); return }
    pilha.current = []; setNPilha(0)
    setVersaoId(novo.versoes[0].id)
    avisar('ok', 'Backup restaurado.')
  }, [avisar, aplicar])
  const irPara = useCallback((t: Tela) => {
    setTela(t)
    if (telaDoHash() !== t) history.pushState(null, '', `#/${t}`) // cada tela tem endereço próprio: Voltar e links funcionam
    window.scrollTo({ top: 0 })
  }, [])
  const perguntar = useCallback((q: string) => { setPerguntas((l) => [...l.slice(-19), { id: Date.now() + Math.random(), texto: q }]); irPara('assistente') }, [irPara])
  useEffect(() => {
    const aoVoltar = () => setTela(telaDoHash() ?? 'painel')
    window.addEventListener('popstate', aoVoltar)
    return () => window.removeEventListener('popstate', aoVoltar)
  }, [])
  const restaurar = useCallback(() => {
    const ini = estadoInicial(new Date())
    // O histórico e os acessos ficam: voltar aos dados de demonstração não apaga quem fez o quê.
    try { aplicar(substituirDados(ref.current, { ...ini, usuarios: ref.current.usuarios, auditoria: [...ref.current.auditoria, ...ini.auditoria] }, usuarioObj.current, { agora: agoraLocal(), registro: 'demonstracao:restaurada' })) } catch (err) { avisar('recusa', (err as Error).message); return }
    pilha.current = []; setNPilha(0); setVersaoId('v1'); avisar('ok', 'Dados de demonstração restaurados.')
  }, [avisar, aplicar])

  const ccs = useMemo(() => ccsVisiveis(usuario, CENTROS_DE_CUSTO.map((c) => c.cc)), [usuario])
  const valor: Ctx = {
    estado, usuario, usuarios, versao, plano: calc?.plano as Plano, real: calc?.real as Plano, erroPlano, mesCorte, calculando,
    ccs,
    perguntas, perguntar, telaInicial: primeiraTela(usuario), definirTelaInicial: (t) => { localStorage.setItem(chaveInicial(usuario.id), t); atualizar((n) => n + 1) },
    tela, irPara, tema, alternarTema: () => setTema((t) => (t === 'claro' ? 'escuro' : 'claro')), letrasGrandes, alternarLetras: () => setLetras((l) => !l),
    trocarUsuario: (id) => {
      setUsuarioId(id)
      const u = usuarios.find((x) => x.id === id)!
      setPerguntas([]) // a conversa é de quem perguntou
      if (!NAV.find((n) => n.id === tela)?.acesso(u.perfil)) setTela(primeiraTela(u))
    },
    restaurarBackup, podeDesfazer: nPilha > 0, rotuloDesfazer: pilha.current[pilha.current.length - 1]?.descricao ?? '', desfazer,
    trocarVersao: setVersaoId, agir, agora: agoraLocal, avisos, avisar, rastro, abrirRastro, restaurar,
  }
  const entrar = <label className="campo" style={{ minWidth: 260 }}><span className="rotulo">Entrar como</span><Seletor value={usuario.id} onChange={(e) => valor.trocarUsuario(e.target.value)}>{!comAcesso && <option value="">Escolha</option>}{usuarios.filter((u) => !u.inativo).map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}</Seletor></label>
  if (!comAcesso) return <main className="carregando" style={{ maxWidth: 520, margin: '0 auto', textAlign: 'center' }}><h1>Acesso encerrado</h1><p>Este usuário não tem mais acesso ao planejamento. Fale com o Administrador ou entre com outro usuário.</p>{entrar}</main>
  if (!calc && erroPlano) {
    return (
      <div className="carregando" role="alert" style={{ maxWidth: 520, margin: '0 auto', textAlign: 'center' }}>
        <h2>Este plano não pôde ser calculado</h2>
        <p>As premissas guardadas não fecham um cálculo: {erroPlano}</p>
        {pode(usuario.perfil, 'abrirPlanejamento') || pode(usuario.perfil, 'gerirUsuarios') ? <button className="btn prim" onClick={restaurar}>Restaurar dados de demonstração</button> : <><p>Só a Controladoria ou o Administrador pode restaurar os dados.</p>{entrar}</>}
      </div>
    )
  }
  if (!calc) return <div className="carregando" role="status"><div className="girando" aria-hidden="true" /><span>Calculando o plano de {versao.premissas.meses / 12} anos...</span></div>
  return <C.Provider value={valor}>{children}</C.Provider>
}
