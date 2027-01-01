// Gráficos que a própria pessoa monta na Visão geral (RF-43). Ficam neste navegador, junto com a ordem do painel.
import { useState } from 'react'
import { COR, Grafico } from './charts'
import { Gaveta, Icone, Seletor } from './comp'
import { fmt, fmtCompacto, fmtPct, mesCurto } from './format'
import { BALANCO, DRE, FLUXO, serieAnual, serieMensal } from './relatorio'
import { useApp } from './store'

export interface GraficoMeu { id: string; nome: string; tipo: 'barras' | 'linha' | 'tabela'; linhas: string[]; periodo: 'meses' | 'anos'; largura: 6 | 12 }
export const CHAVE_MEUS = 'rotta.graficos.v1'
const RELATORIOS = [['DRE', DRE], ['Fluxo de caixa', FLUXO], ['Balanço', BALANCO]] as const
const TODAS = [...DRE, ...FLUXO, ...BALANCO]
const CORES = [COR.dest, COR.ocre, COR.ardosia]

/** Só aceita o que ainda existe: linha removida do relatório ou dado corrompido não derruba o painel. */
export function lerMeus(): GraficoMeu[] {
  try {
    const m = JSON.parse(localStorage.getItem(CHAVE_MEUS) ?? '[]') as GraficoMeu[]
    return m.map((g) => ({ ...g, linhas: g.linhas.filter((c) => TODAS.some((l) => l.cod === c)).slice(0, 3) })).filter((g) => g.id && g.nome && g.linhas.length)
  } catch { return [] }
}
export const novoGrafico = (): GraficoMeu => ({ id: `meu-${Date.now()}`, nome: '', tipo: 'barras', linhas: ['DRE910'], periodo: 'anos', largura: 6 })

function Desenho({ g, ano }: { g: GraficoMeu; ano: number }) {
  const { plano } = useApp()
  const a0 = plano.premissas.anoInicial, linhas = g.linhas.map((c) => TODAS.find((l) => l.cod === c)!)
  const series = linhas.map((l) => ({ l, valores: g.periodo === 'anos' ? serieAnual(plano, l) : serieMensal(plano, l).slice(ano * 12, ano * 12 + 12) }))
  const rotulos = series[0].valores.map((_, i) => (g.periodo === 'anos' ? String(a0 + i) : mesCurto(ano * 12 + i, a0)))
  const pct = linhas.every((l) => l.anual === 'pct')
  if (g.tipo === 'tabela') return (
    <div className="rolagem livre"><table className="tab"><thead><tr><th>{g.periodo === 'anos' ? 'Ano' : 'Mês'}</th>{linhas.map((l) => <th key={l.cod}>{l.rotulo}</th>)}</tr></thead>
      <tbody>{rotulos.map((r, i) => <tr key={r}><td>{r}</td>{series.map((s) => <td key={s.l.cod}>{s.l.anual === 'pct' ? fmtPct(s.valores[i]) : fmt(s.valores[i])}</td>)}</tr>)}</tbody></table></div>)
  return <Grafico titulo={g.nome || 'Prévia'} tipo={g.tipo} rotulos={rotulos} altura={210} formatar={pct ? (n) => fmtPct(n, 0) : (n) => `${fmtCompacto(n).v} ${fmtCompacto(n).u}`} series={series.map((s, k) => ({ nome: s.l.rotulo, cor: CORES[k], valores: s.valores }))} />
}

export function GraficoProprio({ g, ano, aoEditar, aoApagar }: { g: GraficoMeu; ano: number; aoEditar: (g: GraficoMeu) => void; aoApagar: (id: string) => void }) {
  const { plano } = useApp()
  return (
    <section className="bloco"><header><h2>{g.nome}</h2><span className="muted">{g.periodo === 'anos' ? 'Por ano' : `Por mês, ${plano.premissas.anoInicial + ano}`}{g.tipo === 'tabela' ? ', R$ mil' : ''}</span>
      <span className="meu-acoes nao-imprimir"><button className="ferr-b" onClick={() => aoEditar(g)} aria-label={`Editar ${g.nome}`}>Editar</button><button className="ferr-b" onClick={() => aoApagar(g.id)} aria-label={`Apagar ${g.nome}`}><Icone n="fechar" tam={15} /></button></span></header>
      <Desenho g={g} ano={ano} /></section>)
}

export function EditorGrafico({ g, aoFechar, aoGuardar }: { g: GraficoMeu | null; aoFechar: () => void; aoGuardar: (g: GraficoMeu) => void }) {
  return <Gaveta aberta={!!g} aoFechar={aoFechar} titulo={g?.nome ? 'Editar gráfico' : 'Criar gráfico'}>{g && <Formulario key={g.id} inicial={g} aoGuardar={aoGuardar} />}</Gaveta>
}

function Formulario({ inicial, aoGuardar }: { inicial: GraficoMeu; aoGuardar: (g: GraficoMeu) => void }) {
  const [g, setG] = useState(inicial)
  const trocar = (i: number, cod: string) => setG({ ...g, linhas: (cod ? Object.assign([...g.linhas], { [i]: cod }) : g.linhas.filter((_, k) => k !== i)).filter((c: string, k: number, a: string[]) => a.indexOf(c) === k) })
  const misto = new Set(g.linhas.map((c) => TODAS.find((l) => l.cod === c)!.anual === 'pct')).size > 1
  const falta = !g.nome.trim() ? 'Dê um nome ao gráfico.' : misto && g.tipo !== 'tabela' ? 'Percentual e R$ não cabem na mesma escala: use a tabela ou separe em dois gráficos.' : ''
  const opcao = <K extends 'tipo' | 'periodo' | 'largura'>(campo: K, rot: string, ops: [GraficoMeu[K], string][]) => (
    <div className="campo"><span className="rotulo">{rot}</span><div className="abas" role="group" aria-label={rot}>{ops.map(([v, r]) => <button type="button" key={String(v)} aria-pressed={g[campo] === v} onClick={() => setG({ ...g, [campo]: v })}>{r}</button>)}</div></div>)
  return (
    <form className="meu-form" onSubmit={(e) => { e.preventDefault(); if (!falta) aoGuardar({ ...g, nome: g.nome.trim() }) }}>
      <label className="campo"><span className="rotulo">Nome</span><input value={g.nome} placeholder="Por exemplo: EBITDA e resultado" onChange={(e) => setG({ ...g, nome: e.target.value })} /></label>
      {[0, 1, 2].slice(0, g.linhas.length + 1).map((i) => (
        <label key={i} className="campo"><span className="rotulo">{i === 0 ? 'Linha' : `${i + 1}ª linha, se quiser comparar`}</span>
          <Seletor value={g.linhas[i] ?? ''} onChange={(e) => trocar(i, e.target.value)}>{i > 0 && <option value="">Nenhuma</option>}
            {RELATORIOS.map(([nome, ls]) => <optgroup key={nome} label={nome}>{ls.map((l) => <option key={l.cod} value={l.cod}>{l.rotulo}</option>)}</optgroup>)}</Seletor></label>))}
      {opcao('tipo', 'Formato', [['barras', 'Barras'], ['linha', 'Linha'], ['tabela', 'Tabela']])}
      {opcao('periodo', 'Período', [['anos', 'Todos os anos'], ['meses', 'Meses do ano escolhido']])}
      {opcao('largura', 'Largura', [[6, 'Meia tela'], [12, 'Tela inteira']])}
      <div className="meu-previa"><span className="rotulo">Prévia</span><Desenho g={g} ano={0} /></div>
      <button className="btn prim" type="submit" disabled={!!falta}>Pôr na Visão geral</button>
      {falta && <p className="muted peq" role="status">{falta}</p>}
    </form>)
}
