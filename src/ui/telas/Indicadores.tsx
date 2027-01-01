import { useMemo, useState } from 'react'
import { Aviso, Cabecalho, Cartao, Icone, Seletor, useVisao } from '../comp'
import { COR, Grafico } from '../charts'
import { useEditor } from '../campos'
import { fmt, fmtCompacto, fmtPct } from '../format'
import { BALANCO, DRE, FLUXO, serieAnual } from '../relatorio'
import { useApp } from '../store'
import { avaliarFormula, variaveisDe } from '../../engine/formula'
import type { Plano } from '../../dominio/plano'
import type { Indicador } from '../../dominio/premissas'

/** Variáveis disponíveis em uma fórmula: os totais do ano de cada linha dos demonstrativos. */
export function variaveisDoAno(plano: Plano, ano: number): Record<string, number> {
  const v: Record<string, number> = {}
  for (const l of [...DRE, ...FLUXO, ...BALANCO]) {
    if (l.anual === 'pct' || l.cod === 'check') continue
    const bruto = serieAnual(plano, { ...l, sinal: 1 })
    v[l.cod] = bruto[ano]
  }
  return v
}
export const ROTULO_VARIAVEL: Record<string, string> = Object.fromEntries([...DRE, ...FLUXO, ...BALANCO].map((l) => [l.cod, l.rotulo]))

/** Troca os códigos pelos nomes das linhas, para ler a fórmula em português. */
export function formulaLegivel(f: string): string {
  return f.replace(/[A-Za-z_][A-Za-z0-9_]*/g, (m) => ROTULO_VARIAVEL[m] ?? m).replace(/\s*-\s*/g, ' − ').replace(/\s*\*\s*/g, ' × ').replace(/\s*\/\s*/g, ' ÷ ')
}

export function valorIndicador(ind: Indicador, vars: Record<string, number>): number | null {
  try { return avaliarFormula(ind.formula, vars) } catch { return null }
}
export function formatarIndicador(ind: Indicador, v: number | null, semUnidade = false, compacto = false): string {
  if (v === null) return '-'
  if (ind.formato === 'moeda' && compacto) { const c = fmtCompacto(v); return `R$ ${c.v} ${c.u}` }
  return ind.formato === 'pct' ? fmtPct(v) : ind.formato === 'moeda' ? (semUnidade ? fmt(v) : `R$ ${fmt(v)} mil`) : fmt(v, 2)
}

export function TelaIndicadores() {
  const [vis, abas] = useVisao('indicadores', [['lista', 'Indicadores'], ['novo', 'Criar']])
  const { plano } = useApp()
  const { podeEditar, alterar, p } = useEditor()
  const a0 = p.anoInicial
  const todosAnos = Math.min(10, Math.floor(plano.meses / 12))
  const [verTodos, setVerTodos] = useState(false)
  const anos = verTodos ? todosAnos : Math.min(6, todosAnos)
  const lista = p.indicadores ?? []
  const varsAnos = useMemo(() => Array.from({ length: anos }, (_, a) => variaveisDoAno(plano, a)), [plano, anos])
  const [form, setForm] = useState({ nome: '', formula: '', formato: 'pct' as Indicador['formato'] })
  const [sel, setSel] = useState(lista[0]?.id ?? '')
  const [busca, setBusca] = useState('')
  const [abertos, setAbertos] = useState<string[]>([])
  let erro = '', previa: number | null = null
  if (form.formula.trim()) {
    try {
      const usadas = variaveisDe(form.formula)
      const desconhecida = usadas.find((u) => !(u in varsAnos[0]))
      if (desconhecida) throw new RangeError(`variável desconhecida: ${desconhecida}`)
      previa = avaliarFormula(form.formula, varsAnos[0])
    } catch (e) { erro = (e as Error).message }
  }
  const atual = lista.find((i) => i.id === sel) ?? lista[0]
  const serie = atual ? varsAnos.map((v) => valorIndicador(atual, v) ?? 0) : []
  const valido = form.nome.trim() && form.formula.trim() && !erro && previa !== null
  return (
    <>
      <Cabecalho abas={abas} titulo="Indicadores" texto="Crie indicadores com uma fórmula sobre as linhas da DRE, do Fluxo e do Balanço, sem pedir desenvolvimento. O cálculo usa os totais de cada ano." />
      {!podeEditar && <Aviso>Só a Controladoria cria e altera indicadores. Você pode consultar.</Aviso>}
      {vis === 'lista' && <>
      <Cartao titulo="Indicadores por ano" sub={`${a0} a ${a0 + anos - 1}. Valores em R$ mil, exceto os percentuais.`} acoes={todosAnos > 6 ? <button className="btn peq" onClick={() => setVerTodos(!verTodos)}>{verTodos ? 'Mostrar menos anos' : `Mostrar ${todosAnos} anos`}</button> : undefined}>
        <div className="rolagem livre com-borda"><table className="tab">
          <thead><tr><th>Indicador</th>{Array.from({ length: anos }, (_, a) => <th key={a}>{a0 + a}</th>)}<th><span className="sr">Ações</span></th></tr></thead>
          <tbody>{lista.map((ind) => (
            <tr key={ind.id} className={ind.id === atual?.id ? 'tot sel' : ''}>
              <th scope="row"><button className="btn-ano" style={{ fontWeight: 500, textAlign: 'left', display: 'block' }} aria-pressed={ind.id === atual?.id} onClick={() => setSel(ind.id)}>{ind.nome}</button><div className="muted peq" style={{ fontWeight: 400 }}>{formulaLegivel(ind.formula)}</div></th>
              {varsAnos.map((v, a) => <td key={a}>{formatarIndicador(ind, valorIndicador(ind, v), true)}</td>)}
              <td><button className="btn peq fantasma" disabled={!podeEditar} title="Excluir indicador (pode desfazer)" onClick={() => alterar(`Excluir indicador ${ind.nome}`, (x) => { x.indicadores = (x.indicadores ?? []).filter((i) => i.id !== ind.id) }, ind.formula, '')}>Excluir</button></td>
            </tr>))}
          </tbody></table></div>
        {lista.length === 0 && <p className="muted" style={{ padding: 12 }}>Nenhum indicador cadastrado ainda.</p>}
      </Cartao>
      {atual && (
        <Cartao titulo={atual.nome} sub={`${formulaLegivel(atual.formula)}${atual.formato === 'moeda' ? '. Valores em R$.' : ''}`}>
          <Grafico titulo={`${atual.nome} por ano`} tipo={atual.formato === 'moeda' ? 'barras' : 'linha'} rotulos={serie.map((_, i) => String(a0 + i))} altura={200}
            zeroBase={atual.formato === 'moeda'} formatar={(n) => (atual.formato === 'pct' ? fmtPct(n, 1) : atual.formato === 'moeda' ? `${fmtCompacto(n).v} ${fmtCompacto(n).u}` : fmt(n))} series={[{ nome: atual.nome, cor: COR.dest, valores: serie }]} />
        </Cartao>
      )}
      </>}
      {vis === 'novo' && <>
      <Cartao titulo="Novo indicador" sub="Dê um nome, toque ou clique nas linhas abaixo para montar a fórmula e escolha o formato.">
        <form className="forma forma-ind" onSubmit={(e) => {
          e.preventDefault()
          alterar(`Indicador ${form.nome}`, (x) => { x.indicadores = [...(x.indicadores ?? []), { id: `I${Date.now() % 1e7}`, nome: form.nome.trim(), formula: form.formula.trim(), formato: form.formato }] }, '', form.formula)
          setForm({ nome: '', formula: '', formato: 'pct' })
        }}>
          <label className="campo"><span className="rotulo">Nome</span><input value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} placeholder="Ex.: Custo por real de receita" /></label>
          <label className="campo"><span className="rotulo">Fórmula</span><input value={form.formula} onChange={(e) => setForm({ ...form, formula: e.target.value })} className={erro ? 'invalido' : ''} placeholder="Toque nas linhas abaixo para montar" aria-invalid={!!erro} />
            {erro ? <small style={{ color: 'var(--neg)' }} role="alert">{erro}</small> : previa !== null ? <small>{formulaLegivel(form.formula)}. Em {a0}: <b>{formatarIndicador({ ...form, id: '' }, previa)}</b></small> : null}</label>
          <label className="campo"><span className="rotulo">Formato</span><Seletor value={form.formato} onChange={(e) => setForm({ ...form, formato: e.target.value as Indicador['formato'] })}><option value="pct">Percentual</option><option value="moeda">Valor em R$ mil</option><option value="numero">Número</option></Seletor></label>
          <div className="linha-h" style={{ gridColumn: '1 / -1', gap: 6 }} role="group" aria-label="Operações da fórmula">
            {([['+', '+', 'Somar'], ['−', '-', 'Subtrair'], ['×', '*', 'Multiplicar'], ['÷', '/', 'Dividir'], ['(', '(', 'Abrir parêntese'], [')', ')', 'Fechar parêntese']] as const).map(([v, op, nome]) => (
              <button key={op} type="button" className="btn peq op-btn" aria-label={nome} title={nome} onClick={() => setForm({ ...form, formula: `${form.formula.trimEnd()}${op === ')' ? '' : ' '}${op}${op === '(' ? '' : ' '}`.trimStart() })}>{v}</button>))}
            <button type="button" className="btn peq fantasma" disabled={!form.formula} onClick={() => setForm({ ...form, formula: '' })}>Limpar fórmula</button>
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
          <div className="sep" style={{ margin: '16px 0' }} />
          <h3 style={{ marginBottom: 4 }}>Escolha as linhas</h3>
        <p className="muted peq" style={{ margin: '0 0 8px' }}>Em negrito, as linhas de total.</p>
          <label className="campo" style={{ maxWidth: 360, marginBottom: 12 }}><span className="sr">Buscar linha</span><input onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault() }} placeholder="Buscar linha, por exemplo: receita" spellCheck={false} value={busca} onChange={(e) => setBusca(e.target.value)} /></label>
          {[...DRE, ...FLUXO, ...BALANCO].every((l) => !(l.rotulo + l.cod).toLowerCase().includes(busca.toLowerCase())) && <p className="muted">Nenhuma linha com "{busca}". <button type="button" className="btn peq" onClick={() => setBusca('')}>Limpar busca</button></p>}
          {([['DRE', 'Resultado (DRE)', DRE], ['Fluxo', 'Fluxo de caixa', FLUXO], ['Balanço', 'Balanço', BALANCO]] as const).map(([k, nome, linhas]) => {
            const ok = linhas.filter((l) => l.anual !== 'pct' && l.cod !== 'check' && varsAnos.some((v) => Math.abs(v[l.cod] ?? 0) > 1e-6) && (l.rotulo + l.cod).toLowerCase().includes(busca.toLowerCase())) // só linhas com valor no plano
            if (!ok.length) return null
          // Totais primeiro; sem busca, mostra 12 por grupo e o resto sob "Mostrar todas".
          const ordem = [...ok].sort((x, y) => x.nivel - y.nivel)
          const todas = busca || abertos.includes(k)
          const vis = todas ? ordem : ordem.slice(0, 12)
            return (
              <div key={k} style={{ marginBottom: 12 }}>
                <div className="muted peq" style={{ marginBottom: 6 }}>{nome}</div>
                <div className="linha-h" style={{ gap: 6 }}>
                  {vis.map((l) => <button key={l.cod} type="button" className={`chip chip-btn ${l.nivel === 0 ? 'chip-total' : ''}`}
                    onClick={() => setForm({ ...form, formula: `${form.formula}${form.formula && !/[\s(+\-*/]$/.test(form.formula) ? ' ' : ''}${l.cod}` })}>{l.rotulo}</button>)}
                  {!busca && ordem.length > 12 && <button type="button" className="btn peq fantasma" onClick={() => setAbertos(todas ? abertos.filter((x) => x !== k) : [...abertos, k])}>{todas ? 'Mostrar menos' : `Mostrar todas (${ordem.length})`}</button>}
                </div>
              </div>)
          })}
          <p className="muted peq">Divisão por zero aparece como traço.<br />Para o caixa, use "Saldo final"; para a geração de caixa, "Geração de caixa".</p>
          </div>
          <div style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}><button className="btn prim" type="submit" disabled={!valido || !podeEditar}><Icone n="mais" tam={16} />Adicionar indicador</button>{podeEditar && !valido && <span className="muted peq motivo">{!form.nome.trim() ? 'Dê um nome e monte a fórmula.' : erro ? 'Corrija a fórmula acima.' : 'Monte a fórmula tocando nas linhas.'}</span>}</div>
        </form>
      </Cartao>
      </>}
    </>
  )
}
