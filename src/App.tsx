import { useEffect, useMemo, useState } from 'react'
import { Icone, Gaveta } from './ui/comp'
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
  assistente: TelaAssistente, acompanhamento: TelaAcompanhamento, cenarios: TelaCenarios, risco: TelaRisco, usuarios: TelaUsuarios,
  indicadores: TelaIndicadores, versoes: TelaVersoes, importacao: TelaImportacao, auditoria: TelaAuditoria,
}

const DEMO = 'Dados de demonstração, sem ligação com sistemas reais.'
const ICONE_AREA: Record<string, string> = { Início: 'painel', Planejar: 'premissas', Demonstrativos: 'dre', Acompanhar: 'alvo', Gestão: 'versoes' }
const GRUPOS = [...new Set(NAV.map((n) => n.grupo))]

/** Item de tela: nas abas da área (computador) e na lista do menu (celular). */
function ItemTela({ id, aoEscolher }: { id: Tela; aoEscolher?: () => void }) {
  const { tela, irPara, usuario, avisar } = useApp()
  const n = NAV.find((x) => x.id === id)!, ok = n.acesso(usuario.perfil)
  return (
    <button className="nav" aria-disabled={!ok} aria-current={tela === id ? 'page' : undefined}
      onClick={() => {
        if (!ok) { avisar('recusa', `O perfil ${NOME_PERFIL[usuario.perfil]} não acessa o módulo ${n.rotulo}. Cada perfil vê só o que é da sua responsabilidade.`); return }
        irPara(id); aoEscolher?.()
      }}>{n.rotulo}{!ok && <span className="trava"><Icone n="cadeado" tam={13} /></span>}</button>)
}

/** Menu do celular: todas as áreas abertas em lista. */
function Menu({ aoEscolher }: { aoEscolher: () => void }) {
  return (
    <nav aria-label="Módulos">
      <Marca altura={24} />
      {GRUPOS.map((g) => <div key={g}><div className="grupo">{g}</div>{NAV.filter((n) => n.grupo === g).map((n) => <ItemTela key={n.id} id={n.id} aoEscolher={aoEscolher} />)}</div>)}
      <p className="selo-demo">{DEMO}</p>
    </nav>)
}

/** Menu lateral: a área aberta mostra as suas telas. Cada área reabre na última tela usada nela. */
function Areas() {
  const { tela, irPara, usuario } = useApp()
  const atual = NAV.find((n) => n.id === tela)!.grupo
  const [ultima, setUltima] = useState<Record<string, Tela>>({})
  if (ultima[atual] !== tela) setUltima({ ...ultima, [atual]: tela })
  return (
    <aside className="lado">
      <div className="lado-marca"><Marca altura={26} /><span>Planejamento econômico</span></div>
      <div className="areas" role="group" aria-label="Áreas">
        {GRUPOS.map((g) => {
          const doGrupo = NAV.filter((n) => n.grupo === g), abertas = doGrupo.filter((n) => n.acesso(usuario.perfil))
          const destino = abertas.find((n) => n.id === ultima[g]) ?? abertas[0]
          return (
            <div key={g}>
              <button className="area-b" disabled={!destino} aria-pressed={g === atual} onClick={() => irPara(destino.id)}><Icone n={ICONE_AREA[g]} tam={20} />{g}<Icone n={g === atual ? 'chevD' : 'chevR'} tam={15} /></button>
              {g === atual && <nav className="telas" aria-label="Telas da área">{doGrupo.map((n) => <ItemTela key={n.id} id={n.id} />)}</nav>}
            </div>)
        })}
      </div>
      <p className="lado-pe">{DEMO}</p>
    </aside>)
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
  const [menu, setMenu] = useState(false), [paleta, setPaleta] = useState(false), [sino, setSino] = useState(false), [guia, setGuia] = useState(false), [eu, setEu] = useState(false)
  const pendentes = tarefasDe(estado, usuario, agora()).length
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const campo = (e.target as HTMLElement | null)?.closest('input, textarea, select')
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
  // Perfil, letras e tema: na barra do topo no computador; no celular ficam no menu, para o topo caber em uma linha.
  const ajustes = (
    <>
      <button className="btn btn-guia" onClick={() => { setMenu(false); setGuia(true) }} aria-label="Roteiro de demonstração" title="Roteiro de demonstração"><Icone n="guia" /></button>
      <button className="btn btn-eu" onClick={() => { setMenu(false); setEu(true) }} aria-label="Meu perfil" title="Meu perfil e preferências"><Avatar nome={usuario.nome} tam={32} /></button>
      <label className="campo topo-campo topo-user"><span className="rot-topo">Ver como</span>
        <select value={usuario.id} onChange={(e) => { trocarUsuario(e.target.value); window.scrollTo({ top: 0 }) }} aria-label="Ver como">
          {usuarios.filter((u) => !u.inativo).map((u) => <option key={u.id} value={u.id}>{u.nome} · {NOME_PERFIL[u.perfil]}</option>)}
        </select>
      </label>
      <button className="btn btn-letras" onClick={alternarLetras} aria-pressed={letrasGrandes} aria-label="Letras maiores" title={letrasGrandes ? 'Voltar as letras ao tamanho normal' : 'Aumentar letras e botões'}><span aria-hidden="true" className="ic-letras">A<span>A</span></span></button>
      <button className="btn btn-tema" onClick={alternarTema} aria-label={tema === 'claro' ? 'Tema escuro' : 'Tema claro'}><Icone n={tema === 'claro' ? 'lua' : 'sol'} /></button>
    </>
  )
  const Tela = TELAS[tela]
  const acesso = NAV.find((n) => n.id === tela)?.acesso(usuario.perfil) ?? false
  return (
    <div className="app">
      <a className="pular" href="#conteudo" onClick={(e) => { e.preventDefault(); document.getElementById('conteudo')?.focus() }}>Pular para o conteúdo</a>
      <Gaveta aberta={menu} aoFechar={() => setMenu(false)} titulo="Menu" esquerda><Menu aoEscolher={() => setMenu(false)} /><div className="gaveta-ajustes">{ajustes}</div></Gaveta>
      <header className="topo">
        <button className="btn menu-btn" aria-label="Abrir menu" onClick={() => setMenu(true)}><Icone n="menu" /></button>
        <label className="campo topo-campo topo-versao"><span className="rot-topo">Versão</span>
          <select value={versao.id} onChange={(e) => trocarVersao(e.target.value)} aria-label="Versão">{estado.versoes.map((v) => <option key={v.id} value={v.id}>{v.nome}</option>)}</select>
        </label>
        <span className="topo-sit">{versao.situacao}</span>
        <span className="esp" />
        {calculando && <span className="calculando-chip area-calc" role="status"><span className="girando" aria-hidden="true" />Calculando</span>}
          <button className="btn btn-undo" onClick={desfazer} disabled={!podeDesfazer} aria-label={podeDesfazer ? 'Desfazer' : 'Nada para desfazer'} aria-describedby={podeDesfazer ? 'o-que-desfaz' : undefined} title={podeDesfazer ? `Desfazer: ${rotuloDesfazer} (Ctrl Z)` : 'Nada para desfazer'}><Icone n="desfazer" /><span id="o-que-desfaz" hidden>{rotuloDesfazer}</span></button>
          <button className="btn btn-busca" onClick={() => setPaleta(true)} aria-label="Buscar (Ctrl K)"><Icone n="busca" /><span className="muted rot-busca">Buscar ou perguntar</span><kbd className="chip dica-teclado">Ctrl K</kbd></button>
          <button className="btn btn-sino" onClick={() => setSino(true)} aria-label={`Avisos e pendências${pendentes ? `: ${pendentes}` : ''}`} style={{ position: 'relative' }}><Icone n="sino" />{pendentes > 0 && <span className="selo">{pendentes}</span>}</button>
          {ajustes}
      </header>
      <Areas />
        <main className="pagina" id="conteudo" tabIndex={-1}>
          {!acesso ? <Aviso tom="neg"><b>Sem acesso.</b> O perfil {NOME_PERFIL[usuario.perfil]} não acessa este módulo (RNF-01).</Aviso>
            : Tela ? <Tela /> : <Pendente id={tela} />}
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
