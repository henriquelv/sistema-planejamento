import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Icone, Gaveta, Seletor } from './ui/comp'
import { Marca } from './ui/Marca'
import { GLOSSARIO } from './ui/glossario'
import { comentariosVisiveis, tarefasDe } from './gestao/gestao'
import { dataHora } from './ui/format'
import { semAcento } from './ui/assistente'
import { NAV, Provedor, useApp, type Tela } from './ui/store'
import { NOME_PERFIL } from './dominio/usuarios'
import { Painel } from './ui/telas/Painel'
import { PainelRastro, TelaBalanco, TelaDRE, TelaFluxo } from './ui/telas/Relatorios'
import { Aviso, Cabecalho } from './ui/comp'
import { TelaCapex, TelaDivida, TelaFolha, TelaOpex, TelaPremissas, TelaReceita } from './ui/telas/Planejar'
import { TelaConsolidacao, TelaForecast, TelaMapa, TelaOrcadoReal, TelaSimulador } from './ui/telas/Acompanhar'
import { TelaAuditoria, TelaImportacao, TelaVersoes } from './ui/telas/Gestao'
import { TelaAnalise, TelaMetas } from './ui/telas/Explorar'
import { TelaApresentacao } from './ui/telas/Apresentacao'
import { TelaAcompanhamento, TelaAssistente } from './ui/telas/Monitorar'
import { TelaCenarios, TelaRisco } from './ui/telas/Cenarios'
import { TelaMotor } from './ui/telas/Motor'
import { MeuPerfil, TelaUsuarios } from './ui/telas/Usuarios'
import { Avatar } from './ui/Avatar'
import { TelaIndicadores } from './ui/telas/Indicadores'

function Pendente({ id }: { id: Tela }) {
  const n = NAV.find((x) => x.id === id)
  return <Cabecalho titulo={n?.rotulo ?? ''} texto="Em construção." />
}

const TELAS: Partial<Record<Tela, () => React.ReactElement>> = {
  painel: Painel, dre: TelaDRE, fluxo: TelaFluxo, balanco: TelaBalanco,
  premissas: TelaPremissas, receita: TelaReceita, folha: TelaFolha, opex: TelaOpex, capex: TelaCapex, divida: TelaDivida,
  consolidacao: TelaConsolidacao, orcadoreal: TelaOrcadoReal, forecast: TelaForecast, mapa: TelaMapa, simulador: TelaSimulador,
  analise: TelaAnalise, metas: TelaMetas, apresentacao: TelaApresentacao,
  assistente: TelaAssistente, acompanhamento: TelaAcompanhamento, cenarios: TelaCenarios, risco: TelaRisco, usuarios: TelaUsuarios, motor: TelaMotor,
  indicadores: TelaIndicadores, versoes: TelaVersoes, importacao: TelaImportacao, auditoria: TelaAuditoria,
}

const DEMO = 'Dados de demonstração, sem ligação com sistemas reais.'
const GRUPOS = [...new Set(NAV.map((n) => n.grupo))]

/** Item de tela: no painel da área (computador) e na folha do menu (celular). */
function ItemTela({ id, aoEscolher }: { id: Tela; aoEscolher?: () => void }) {
  const { tela, irPara, usuario, avisar } = useApp()
  const n = NAV.find((x) => x.id === id)!, ok = n.acesso(usuario.perfil)
  return (
    <button className="nav" aria-disabled={!ok} aria-current={tela === id ? 'page' : undefined}
      onClick={() => {
        if (!ok) { avisar('recusa', `O perfil ${NOME_PERFIL[usuario.perfil]} não acessa o módulo ${n.rotulo}. Cada perfil vê só o que é da sua responsabilidade.`); return }
        irPara(id); aoEscolher?.()
      }}><Icone n={ok ? n.icone : 'cadeado'} tam={20} />{n.rotulo}</button>)
}

/** Menu do celular: uma folha que desce do topo, com todas as áreas abertas. */
function Menu({ aoEscolher }: { aoEscolher: () => void }) {
  return (
    <nav aria-label="Módulos" className="menu-folha">
      {GRUPOS.map((g) => <section key={g} aria-label={g}><h3>{g}</h3><div>{NAV.filter((n) => n.grupo === g).map((n) => <ItemTela key={n.id} id={n.id} aoEscolher={aoEscolher} />)}</div></section>)}
    </nav>)
}

/** Painel que desce de um botão da barra. Fecha com Esc, com um toque fora ou depois da escolha. */
function Suspenso({ classe, fechar, children }: { classe: string; fechar: () => void; children: React.ReactNode }) {
  const eu = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const fora = (e: PointerEvent) => { const t = e.target as Element; if (!eu.current?.parentElement?.contains(t) && !t.closest('.sel-lista')) fechar() }
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') { fechar(); eu.current?.parentElement?.querySelector<HTMLElement>('[aria-expanded="true"]')?.focus() } }
    addEventListener('pointerdown', fora); addEventListener('keydown', tecla)
    return () => { removeEventListener('pointerdown', fora); removeEventListener('keydown', tecla) }
  }, [fechar])
  return <div ref={eu} className={`suspenso ${classe}`}>{children}</div>
}

/** Áreas na barra do topo: cada botão abre o painel com as suas telas. */
function Areas() {
  const { tela, usuario } = useApp()
  const [aberta, setAberta] = useState<string | null>(null), fechar = useCallback(() => setAberta(null), [])
  const atual = NAV.find((n) => n.id === tela)!.grupo
  return (
    <div className="areas" role="group" aria-label="Áreas">
      {GRUPOS.map((g) => {
        const telas = NAV.filter((n) => n.grupo === g), alguma = telas.some((n) => n.acesso(usuario.perfil))
        return (
          <div key={g}>
            <button className="area-b" disabled={!alguma && g !== atual} data-atual={g === atual || undefined} aria-expanded={aberta === g} onClick={() => setAberta(aberta === g ? null : g)}>{g}<Icone n="chevD" tam={12} /></button>
            {aberta === g && <Suspenso classe="area-p" fechar={fechar}><nav aria-label={`Telas de ${g}`} className={telas.length > 6 ? 'duas' : ''}>{telas.map((n) => <ItemTela key={n.id} id={n.id} aoEscolher={fechar} />)}</nav></Suspenso>}
          </div>)
      })}
    </div>)
}

function Avisos({ aberta, fechar }: { aberta: boolean; fechar: () => void }) {
  const { estado, usuario, versao, agora, irPara, ccs } = useApp()
  const tarefas = tarefasDe(estado, usuario, agora())
  const comentarios = comentariosVisiveis(estado, versao.id, usuario).slice(-5).reverse()
  const dias = Math.round((Date.parse(estado.calendario.fim) - Date.parse(agora().slice(0, 10))) / 86_400_000)
  return (
    <Gaveta aberta={aberta} aoFechar={fechar} titulo="Avisos e pendências">
      <section><h3 style={{ marginBottom: 8 }}>Para você agir</h3>
        {tarefas.length === 0 ? <p className="muted">Nada pendente para o seu perfil nesta versão.</p> : (
          <ul className="lista">{tarefas.map((t, i) => <li key={i}><Icone n={t.tipo === 'prazo' ? 'alerta' : 'ok'} /><div><b>{t.titulo}</b><p className="muted peq">{versao.nome}</p></div></li>)}</ul>)}
      </section>
      <section><h3 style={{ marginBottom: 8 }}>Prazo</h3>
        <p className="muted">{dias >= 0 ? `O período de planejamento termina em ${dias} ${dias === 1 ? 'dia' : 'dias'}.` : 'O período de planejamento está encerrado.'}</p>
      </section>
      <section><h3 style={{ marginBottom: 8 }}>Comentários recentes</h3>
        {comentarios.length === 0 ? <p className="muted">Nenhum comentário nos centros de custo {ccs.length ? 'sob sua responsabilidade' : 'a que você tem acesso'}.</p> : (
          <ul className="lista">{comentarios.map((c) => <li key={c.id}><Icone n="comentario" /><div><b className="peq">CC {c.cc} · {c.alvo}</b><p>{c.texto}</p><p className="muted peq">{dataHora(c.em)}</p></div></li>)}</ul>)}
      </section>
      <button className="btn" onClick={() => { irPara('versoes'); fechar() }}>Abrir versões e aprovações</button>
    </Gaveta>
  )
}

const ATALHOS: [string, string][] = [
  ['Ctrl K', 'Buscar uma tela ou ação.'],
  ['Ctrl Z', 'Desfazer a última alteração de premissa (só de quem a fez).'],
  ['Setas', 'Mover entre as células de um relatório.'],
  ['Enter', 'Abrir a origem do número da célula em foco.'],
  ['Esc', 'Fechar o painel aberto.'],
  ['Tab', 'Avançar entre os campos; o primeiro atalho leva ao conteúdo.'],
]


function Roteiro({ aberta, fechar }: { aberta: boolean; fechar: () => void }) {
  const { irPara, trocarUsuario } = useApp()
  const passos: { t: string; d: string; f: () => void; b: string }[] = [
    { t: 'Comece pelo Painel', d: 'Receita, EBITDA, caixa e a saúde do plano, calculados na hora a partir das premissas.', f: () => { trocarUsuario('u1'); irPara('painel') }, b: 'Abrir o Painel' },
    { t: 'Clique em qualquer número', d: 'Na DRE, clique em um valor: o sistema mostra a fórmula, as premissas e a soma por centro de custo.', f: () => { trocarUsuario('u1'); irPara('dre') }, b: 'Abrir a DRE' },
    { t: 'Mude uma premissa', d: 'Altere a tarifa ou o tráfego. O plano de 30 anos recalcula na hora e a mudança fica registrada. Se errar, use Desfazer.', f: () => { trocarUsuario('u1'); irPara('premissas') }, b: 'Abrir as premissas' },
    { t: 'Simule um cenário', d: 'Tire 10% do tráfego e veja o efeito no EBITDA e no caixa, sem alterar a versão de origem.', f: () => { trocarUsuario('u1'); irPara('simulador') }, b: 'Abrir o simulador' },
    { t: 'Veja como uma área de negócio enxerga', d: 'Entre como Aldo Ferraz: só aparecem os centros de custo dele e a DRE fica bloqueada.', f: () => { trocarUsuario('u2'); irPara('opex') }, b: 'Entrar como área de negócio' },
    { t: 'Percorra a aprovação', d: 'Libere, envie, aprove como Gerência e Diretoria, e reprove como Conselho com motivo.', f: () => { trocarUsuario('u1'); irPara('versoes') }, b: 'Abrir versões e aprovações' },
    { t: 'Leve para o Excel', d: 'Exporte a DRE ou o Fluxo em .xlsx com os 12 meses e os totais de cada ano.', f: () => { trocarUsuario('u1'); irPara('fluxo') }, b: 'Abrir o fluxo de caixa' },
  ]
  return (
    <Gaveta aberta={aberta} aoFechar={fechar} titulo="Roteiro de demonstração">
      <p className="muted">Sete passos para conhecer o sistema. Cada botão leva você à tela certa, com o perfil certo.</p>
      <ol className="lista">{passos.map((p, i) => (
        <li key={p.t} style={{ alignItems: 'stretch' }}>
          <span className="chip ok" style={{ alignSelf: 'flex-start', minWidth: 26, justifyContent: 'center' }}>{i + 1}</span>
          <div style={{ display: 'grid', gap: 6 }}><b>{p.t}</b><span className="muted">{p.d}</span>
            <button className="btn peq" style={{ justifySelf: 'start' }} onClick={() => { p.f(); fechar() }}>{p.b}<Icone n="seta" tam={15} /></button></div>
        </li>))}</ol>
      <div className="sep" />
      <h3>Atalhos de teclado</h3>
      <dl className="glossario">{ATALHOS.map(([t, d]) => <div key={t}><dt><kbd className="chip">{t}</kbd></dt><dd>{d}</dd></div>)}</dl>
      <div className="sep" />
      <h3>Termos usados no sistema</h3>
      <dl className="glossario">{GLOSSARIO.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
    </Gaveta>
  )
}

function Paleta({ fechar }: { fechar: () => void }) {
  const { irPara, usuario, alternarTema, alternarLetras, restaurar, perguntar } = useApp()
  const [q, setQ] = useState(''), [sel, setSel] = useState(0)
  const itens = useMemo(() => { const t = semAcento(q.trim()), fixos = [
    ...NAV.filter((n) => n.acesso(usuario.perfil)).map((n) => ({ rot: `Ir para ${n.rotulo}`, ic: n.icone, f: () => irPara(n.id) })),
    { rot: 'Alternar tema claro e escuro', ic: 'lua', f: alternarTema },
    { rot: 'Letras maiores ou normais', ic: 'busca', f: alternarLetras },
    ...(usuario.perfil === 'controladoria' || usuario.perfil === 'administrador' ? [{ rot: 'Restaurar dados de demonstração', ic: 'importar', f: restaurar }] : []),
  ].filter((i) => semAcento(i.rot).includes(t))
    const pode = NAV.find((n) => n.id === 'assistente')!.acesso(usuario.perfil), pergunta = { rot: `Perguntar: ${q.trim()}`, ic: 'comentario', f: () => perguntar(q.trim()) }
    return pode && t.length > 2 ? (fixos.length ? [...fixos, pergunta] : [pergunta]) : fixos
  }, [q, usuario, irPara, alternarTema, alternarLetras, restaurar, perguntar])
  const exec = (i: number) => { itens[i]?.f(); fechar() }
  return (
    <>
      <button type="button" className="scrim" aria-label="Fechar" tabIndex={-1} onClick={fechar} />
      <div className="paleta" role="dialog" aria-label="Busca de comandos">
        <input autoFocus placeholder="Buscar uma tela ou perguntar um número" value={q} aria-label="Buscar módulo ou ação"
          onChange={(e) => { setQ(e.target.value); setSel(0) }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(s + 1, itens.length - 1)) }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)) }
            else if (e.key === 'Enter') exec(sel)
            else if (e.key === 'Escape') fechar()
          }} />
        <ul>{itens.map((i, k) => <li key={i.rot}><button aria-current={k === sel} onClick={() => exec(k)}><Icone n={i.ic} />{i.rot}</button></li>)}
          {itens.length === 0 && <li style={{ padding: 16 }} className="muted">Nada encontrado.</li>}</ul>
      </div>
    </>
  )
}

function Casca() {
  const { tela, usuario, usuarios, trocarUsuario, versao, estado, trocarVersao, tema, alternarTema, letrasGrandes, alternarLetras, avisos, podeDesfazer, rotuloDesfazer, desfazer, agora, calculando } = useApp()
  const [menu, setMenu] = useState(false), [paleta, setPaleta] = useState(false), [sino, setSino] = useState(false), [guia, setGuia] = useState(false), [eu, setEu] = useState(false), [conta, setConta] = useState(false)
  const pendentes = tarefasDe(estado, usuario, agora()).length
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const campo = (e.target as HTMLElement | null)?.closest('input, textarea, [role="combobox"]')
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaleta(true) }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !campo) { e.preventDefault(); desfazer() }
    }
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h)
  }, [desfazer])
  useEffect(() => {
    const atualizar = () => {
      document.querySelectorAll<HTMLElement>('.rolagem, .abas, .grade-rolagem').forEach((el) => {
        el.classList.toggle('larga', el.scrollWidth - el.clientWidth > 4)
        el.classList.toggle('tem-mais', el.scrollWidth - el.clientWidth - el.scrollLeft > 4)
        if (!el.dataset.escuta) { el.dataset.escuta = '1'; el.addEventListener('scroll', () => el.classList.toggle('tem-mais', el.scrollWidth - el.clientWidth - el.scrollLeft > 4), { passive: true }) }
      })
    }
    let agendado = false
    const agenda = () => { if (agendado) return; agendado = true; requestAnimationFrame(() => { agendado = false; atualizar() }) } // agrupa as mudanças em um quadro só
    atualizar()
    const obs = new MutationObserver(agenda)
    obs.observe(document.body, { childList: true, subtree: true })
    window.addEventListener('resize', agenda)
    return () => { obs.disconnect(); window.removeEventListener('resize', agenda) }
  }, [])
  const [telaMenu, setTelaMenu] = useState(tela)
  if (telaMenu !== tela) { setTelaMenu(tela); setMenu(false) } // o botão Voltar também fecha o menu
  const fechaConta = useCallback(() => setConta(false), [])
  // Perfil, letras e tema: no painel da conta no computador; no celular ficam na folha do menu.
  const ajustes = (
    <div className="ajustes">
      <label className="campo topo-user"><span>Ver como</span>
        <Seletor value={usuario.id} onChange={(e) => { trocarUsuario(e.target.value); window.scrollTo({ top: 0 }) }} aria-label="Ver como">
          {usuarios.filter((u) => !u.inativo).map((u) => <option key={u.id} value={u.id}>{u.nome} · {NOME_PERFIL[u.perfil]}</option>)}
        </Seletor>
      </label>
      <button className="nav" onClick={() => { setMenu(false); setConta(false); setEu(true) }}><Icone n="usuario" tam={20} />Meu perfil</button>
      <button className="nav" onClick={alternarLetras} aria-pressed={letrasGrandes}><Icone n="letras" tam={20} />Letras maiores</button>
      <button className="nav" onClick={alternarTema}><Icone n={tema === 'claro' ? 'lua' : 'sol'} tam={20} />{tema === 'claro' ? 'Tema escuro' : 'Tema claro'}</button>
      <button className="nav" onClick={() => { setMenu(false); setConta(false); setGuia(true) }}><Icone n="guia" tam={20} />Roteiro de demonstração</button>
      <p>{DEMO}</p>
    </div>
  )
  const Tela = TELAS[tela]
  const acesso = NAV.find((n) => n.id === tela)?.acesso(usuario.perfil) ?? false
  return (
    <div className="app">
      <a className="pular" href="#conteudo" onClick={(e) => { e.preventDefault(); document.getElementById('conteudo')?.focus() }}>Pular para o conteúdo</a>
      <Gaveta aberta={menu} aoFechar={() => setMenu(false)} titulo="Menu" folha><Menu aoEscolher={() => setMenu(false)} />{ajustes}</Gaveta>
      <header className="barra">
        <button className="topo-b menu-btn" aria-label="Abrir menu" onClick={() => setMenu(true)}><Icone n="menu" tam={22} /></button>
        <span className="topo-marca"><Marca altura={22} /></span>
        <Areas />
        <span className="esp" />
        {calculando && <span className="calculando-chip area-calc" role="status"><span className="girando" aria-hidden="true" />Calculando</span>}
        <Seletor className="topo-versao" value={versao.id} onChange={(e) => trocarVersao(e.target.value)} aria-label="Versão">{estado.versoes.map((v) => <option key={v.id} value={v.id}>{v.nome}</option>)}</Seletor>
        <span className="topo-sit">{versao.situacao}</span><span className="topo-demo" title={DEMO}>Dados fictícios</span>
        <button className="topo-b btn-undo" onClick={desfazer} disabled={!podeDesfazer} aria-label={podeDesfazer ? 'Desfazer' : 'Nada para desfazer'} aria-describedby={podeDesfazer ? 'o-que-desfaz' : undefined} title={podeDesfazer ? `Desfazer: ${rotuloDesfazer} (Ctrl Z)` : 'Nada para desfazer'}><Icone n="desfazer" tam={20} /><span id="o-que-desfaz" hidden>{rotuloDesfazer}</span></button>
        <button className="topo-b btn-busca" onClick={() => setPaleta(true)} aria-label="Buscar (Ctrl K)" title="Buscar uma tela ou perguntar um número (Ctrl K)"><Icone n="busca" tam={20} /></button>
        <button className="topo-b btn-sino" onClick={() => setSino(true)} aria-label={`Avisos e pendências${pendentes ? `: ${pendentes}` : ''}`}><Icone n="sino" tam={20} />{pendentes > 0 && <span className="selo">{pendentes}</span>}</button>
        <div className="conta">
          <button className="topo-b" aria-expanded={conta} aria-label={`Conta de ${usuario.nome}`} title={`${usuario.nome} · ${NOME_PERFIL[usuario.perfil]}`} onClick={() => setConta(!conta)}><Avatar nome={usuario.nome} tam={32} /></button>
          {conta && <Suspenso classe="conta-p" fechar={fechaConta}><div className="eu"><Avatar nome={usuario.nome} tam={40} /><div><b>{usuario.nome}</b><span className="muted">{NOME_PERFIL[usuario.perfil]}</span></div></div>{ajustes}</Suspenso>}
        </div>
      </header>
        <main className="pagina" id="conteudo" tabIndex={-1}>
          {!acesso ? <Aviso tom="neg"><b>Sem acesso.</b> O perfil {NOME_PERFIL[usuario.perfil]} não acessa este módulo (RNF-01).</Aviso>
            : Tela ? <Tela key={tela === 'versoes' ? '' : versao.id} /> /* outra versão pode ter menos anos: a tela recomeça no primeiro */ : <Pendente id={tela} />}
        </main>
      <PainelRastro />
      <Avisos aberta={sino} fechar={() => setSino(false)} />
      <MeuPerfil aberta={eu} fechar={() => setEu(false)} />
      <Roteiro aberta={guia} fechar={() => setGuia(false)} />
      {paleta && <Paleta fechar={() => setPaleta(false)} />}
      <div className="toasts" aria-live="polite">{avisos.map((a) => <div key={a.id} className={`toast ${a.tipo}`}><Icone n={a.tipo === 'ok' ? 'ok' : 'alerta'} />{a.texto}</div>)}</div>
    </div>
  )
}

export default function App() { return <Provedor><Casca /></Provedor> }
