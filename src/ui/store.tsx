import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Plano } from '../dominio/plano'
import { armazemIndexedDB, carregarEstado, gravarComPausa } from '../dominio/armazem'
import { responder, type PedidoCalculo, type RespostaCalculo } from '../dominio/calculo'
import { estadoInicial } from '../dominio/inicial'
import { MES_CORTE } from '../dominio/importar'
import { USUARIOS_DEMO } from '../dominio/usuarios'
import { ccsVisiveis, desfazerAlteracao, pode, type Estado, type Perfil, type Usuario, type Versao } from '../gestao/gestao'
import type { Premissas } from '../dominio/premissas'
import type { LinhaRel } from './relatorio'

export type Tela =
  | 'painel' | 'premissas' | 'receita' | 'folha' | 'opex' | 'capex' | 'divida'
  | 'dre' | 'fluxo' | 'balanco' | 'consolidacao'
  | 'orcadoreal' | 'forecast' | 'mapa' | 'simulador' | 'indicadores' | 'analise' | 'metas' | 'apresentacao'
  | 'versoes' | 'importacao' | 'auditoria'

export interface ItemNav { id: Tela; rotulo: string; grupo: string; icone: string; acesso: (p: Perfil) => boolean }
const naoAdmin = (p: Perfil) => p !== 'administrador'
const demonstr = (p: Perfil) => pode(p, 'consultarDemonstrativos')
export const NAV: ItemNav[] = [
  { id: 'painel', rotulo: 'Visão geral', grupo: 'Visão geral', icone: 'painel', acesso: naoAdmin },
  { id: 'apresentacao', rotulo: 'Apresentação', grupo: 'Visão geral', icone: 'expandir', acesso: demonstr },
  { id: 'premissas', rotulo: 'Premissas', grupo: 'Planejar', icone: 'premissas', acesso: naoAdmin },
  { id: 'receita', rotulo: 'Receita e tarifa', grupo: 'Planejar', icone: 'receita', acesso: (p) => p === 'controladoria' || demonstr(p) },
  { id: 'folha', rotulo: 'Folha', grupo: 'Planejar', icone: 'pessoas', acesso: naoAdmin },
  { id: 'opex', rotulo: 'Opex', grupo: 'Planejar', icone: 'opex', acesso: naoAdmin },
  { id: 'capex', rotulo: 'Capex e depreciação', grupo: 'Planejar', icone: 'capex', acesso: (p) => p === 'controladoria' || demonstr(p) },
  { id: 'divida', rotulo: 'Dívida e caixa', grupo: 'Planejar', icone: 'divida', acesso: (p) => p === 'controladoria' || demonstr(p) },
  { id: 'dre', rotulo: 'DRE', grupo: 'Demonstrativos', icone: 'dre2', acesso: demonstr },
  { id: 'fluxo', rotulo: 'Fluxo de caixa', grupo: 'Demonstrativos', icone: 'fluxo', acesso: demonstr },
  { id: 'balanco', rotulo: 'Balanço', grupo: 'Demonstrativos', icone: 'balanco', acesso: demonstr },
  { id: 'consolidacao', rotulo: 'Consolidação', grupo: 'Demonstrativos', icone: 'rede', acesso: demonstr },
  { id: 'orcadoreal', rotulo: 'Orçado x real', grupo: 'Acompanhar', icone: 'alvo', acesso: naoAdmin },
  { id: 'forecast', rotulo: 'Previsão', grupo: 'Acompanhar', icone: 'forecast', acesso: demonstr },
  { id: 'mapa', rotulo: 'Mapa de custos', grupo: 'Acompanhar', icone: 'mapacustos', acesso: naoAdmin },
  { id: 'analise', rotulo: 'Análise livre', grupo: 'Acompanhar', icone: 'mapa', acesso: naoAdmin },
  { id: 'indicadores', rotulo: 'Indicadores', grupo: 'Acompanhar', icone: 'indicador', acesso: demonstr },
  { id: 'simulador', rotulo: 'Simulador', grupo: 'Acompanhar', icone: 'simulador', acesso: (p) => p === 'controladoria' || p === 'gerencia' || p === 'diretoria' },
  { id: 'metas', rotulo: 'Sensibilidade e metas', grupo: 'Acompanhar', icone: 'alvo', acesso: demonstr },
  { id: 'versoes', rotulo: 'Versões e aprovações', grupo: 'Gestão', icone: 'versoes', acesso: naoAdmin },
  { id: 'importacao', rotulo: 'Importações', grupo: 'Gestão', icone: 'importar', acesso: (p) => p === 'controladoria' },
  { id: 'auditoria', rotulo: 'Auditoria e acessos', grupo: 'Gestão', icone: 'escudo', acesso: (p) => p === 'controladoria' || p === 'administrador' },
]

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
  const [tela, setTela] = useState<Tela>(() => telaDoHash() ?? 'painel')
  const [tema, setTema] = useState<'claro' | 'escuro'>(() => (localStorage.getItem('rotta.tema') as 'claro' | 'escuro') ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro'))
  const [avisos, setAvisos] = useState<AvisoUI[]>([])
  const [rastro, abrirRastro] = useState<Rastro | null>(null)
  const mesCorte = MES_CORTE
  const pilha = useRef<{ versaoId: string; premissas: Premissas; descricao: string; autorId: string }[]>([])
  const [nPilha, setNPilha] = useState(0)
  const versaoRef = useRef(versaoId)
  const usuarioRef = useRef(usuarioId)
  useEffect(() => { versaoRef.current = versaoId; usuarioRef.current = usuarioId }, [versaoId, usuarioId])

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

  const usuario = USUARIOS_DEMO.find((u) => u.id === usuarioId) ?? USUARIOS_DEMO[0]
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
    const u = USUARIOS_DEMO.find((x) => x.id === usuarioRef.current)!
    try {
      aplicar(desfazerAlteracao(ref.current, ultimo.versaoId, u, { agora: agoraLocal(), premissas: ultimo.premissas, autorId: ultimo.autorId, descricao: ultimo.descricao }))
      pilha.current.pop(); setNPilha(pilha.current.length)
      avisar('ok', 'Alteração desfeita.')
    } catch (err) { avisar('recusa', (err as Error).message) }
  }, [avisar, aplicar])
  const restaurarBackup = useCallback((novo: Estado) => {
    const u = USUARIOS_DEMO.find((x) => x.id === usuarioRef.current)!
    aplicar({ ...novo, auditoria: [...novo.auditoria, { usuario: u.id, em: agoraLocal(), registro: 'backup:restaurado', anterior: '', novo: `${novo.versoes.length} versões` }] })
    pilha.current = []; setNPilha(0)
    setVersaoId(novo.versoes[0].id)
    avisar('ok', 'Backup restaurado.')
  }, [avisar, aplicar])
  const irPara = useCallback((t: Tela) => {
    setTela(t)
    if (telaDoHash() !== t) history.pushState(null, '', `#/${t}`) // cada tela tem endereço próprio: Voltar e links funcionam
    window.scrollTo({ top: 0 })
  }, [])
  useEffect(() => {
    const aoVoltar = () => setTela(telaDoHash() ?? 'painel')
    window.addEventListener('popstate', aoVoltar)
    return () => window.removeEventListener('popstate', aoVoltar)
  }, [])
  const restaurar = useCallback(() => { aplicar(estadoInicial(new Date())); setVersaoId('v1'); setUsuarioId('u1'); avisar('ok', 'Dados de demonstração restaurados.') }, [avisar, aplicar])

  const valor: Ctx = {
    estado, usuario, usuarios: USUARIOS_DEMO, versao, plano: calc?.plano as Plano, real: calc?.real as Plano, erroPlano, mesCorte, calculando,
    ccs: ccsVisiveis(usuario, ['1100', '2100', '3100', '4100', '5100']),
    tela, irPara, tema, alternarTema: () => setTema((t) => (t === 'claro' ? 'escuro' : 'claro')), letrasGrandes, alternarLetras: () => setLetras((l) => !l),
    trocarUsuario: (id) => {
      setUsuarioId(id)
      const u = USUARIOS_DEMO.find((x) => x.id === id)!
      if (!NAV.find((n) => n.id === tela)?.acesso(u.perfil)) setTela(u.perfil === 'administrador' ? 'auditoria' : 'painel')
    },
    restaurarBackup, podeDesfazer: nPilha > 0, rotuloDesfazer: pilha.current[pilha.current.length - 1]?.descricao ?? '', desfazer,
    trocarVersao: setVersaoId, agir, agora: agoraLocal, avisos, avisar, rastro, abrirRastro, restaurar,
  }
  if (!calc && erroPlano) {
    return (
      <div className="carregando" role="alert" style={{ maxWidth: 520, margin: '0 auto', textAlign: 'center' }}>
        <h2>Este plano não pôde ser calculado</h2>
        <p>As premissas guardadas não fecham um cálculo: {erroPlano}</p>
        <button className="btn prim" onClick={restaurar}>Restaurar dados de demonstração</button>
      </div>
    )
  }
  if (!calc) return <div className="carregando" role="status"><div className="girando" aria-hidden="true" /><span>Calculando o plano de {versao.premissas.meses / 12} anos...</span></div>
  return <C.Provider value={valor}>{children}</C.Provider>
}
