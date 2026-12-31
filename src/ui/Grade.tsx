import { useRef, useState, type ReactNode } from 'react'
import { fmt, lerNumero } from './format'
import { Icone } from './comp'

/** Mesma marca em toda tabela e gráfico: cheio = realizado, contorno = orçado, hachurado = previsão. */
export type TipoNumero = 'real' | 'orcado' | 'previsao'
export type EstadoCelula = 'editavel' | 'regra' | 'alterada' | 'pendente'

export interface LinhaGrade {
  id: string; codigo: string; nome: string; valores: number[]; total: number
  /** Linha de grupo: aparece em negrito e recolhe as linhas que apontam para ela em `pai`. */
  grupo?: boolean; pai?: string
  /** Estado de cada mês. Sem isto, a linha é só leitura. */
  estado?: (i: number) => EstadoCelula
  info?: ReactNode[]; marca?: ReactNode; dados?: Record<string, string>
}
export interface ColunaGrade { rotulo: string; tipo?: TipoNumero }
type Ponto = [number, number]

interface Props {
  rotulo: string; colunas: ColunaGrade[]; linhas: LinhaGrade[]; rodape?: LinhaGrade
  cabecalhoNome: string; cabecalhoInfo?: string[]; cabecalhoTotal: string; tipoTotal?: TipoNumero
  recolhidos: Set<string>; aoRecolher: (id: string) => void
  selecionada?: string; aoSelecionar?: (id: string) => void
  /** Devolve false quando o valor não foi aceito: a célula volta ao que era. */
  aoLancar?: (id: string, valores: Record<number, number | undefined>) => boolean
  legenda?: ReactNode
}

/** Grade de planejamento: hierarquia, teclado, colar e copiar do Excel, seleção com soma e média. */
export function Grade({ rotulo, colunas, linhas, rodape, cabecalhoNome, cabecalhoInfo = [], cabecalhoTotal, tipoTotal, recolhidos, aoRecolher, selecionada, aoSelecionar, aoLancar, legenda }: Props) {
  const tab = useRef<HTMLTableElement>(null)
  const [sel, setSel] = useState<{ de: Ponto; ate: Ponto } | null>(null)
  const vis = linhas.filter((l) => !l.pai || !recolhidos.has(l.pai))
  const faixa = sel && { r0: Math.min(sel.de[0], sel.ate[0]), r1: Math.max(sel.de[0], sel.ate[0]), c0: Math.min(sel.de[1], sel.ate[1]), c1: Math.max(sel.de[1], sel.ate[1]) }
  const nums = faixa ? vis.slice(faixa.r0, faixa.r1 + 1).flatMap((l) => l.valores.slice(faixa.c0, faixa.c1 + 1)) : []
  const soma = nums.reduce((a, b) => a + b, 0)

  const pontoDe = (alvo: EventTarget | null): Ponto | null => {
    const p = (alvo as HTMLElement | null)?.closest<HTMLElement>('[data-p]')?.dataset.p
    return p ? (p.split(':').map(Number) as Ponto) : null
  }
  const focar = ([r, c]: Ponto) => {
    const td = tab.current?.querySelector<HTMLElement>(`[data-p="${r}:${c}"]`)
    const alvo = td?.querySelector('input') ?? td
    alvo?.focus()
    if (alvo instanceof HTMLInputElement) alvo.select()
  }
  const limitar = ([r, c]: Ponto): Ponto => [Math.max(0, Math.min(vis.length - 1, r)), Math.max(0, Math.min(colunas.length - 1, c))]

  const teclas = (e: React.KeyboardEvent) => {
    const p = pontoDe(e.target)
    if (!p) return
    const inp = e.target instanceof HTMLInputElement ? e.target : null
    const editando = !!inp && inp.value !== inp.defaultValue
    if (e.key === 'Escape' && inp) { inp.value = inp.defaultValue; inp.select(); return }
    const passo: Record<string, Ponto> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1], Enter: [e.shiftKey ? -1 : 1, 0] }
    const d = passo[e.key]
    if (!d || (editando && d[1] !== 0)) return // enquanto digita, as setas laterais andam dentro do texto
    e.preventDefault()
    if (e.shiftKey && e.key !== 'Enter' && sel) setSel({ de: sel.de, ate: limitar([sel.ate[0] + d[0], sel.ate[1] + d[1]]) })
    else focar(limitar([p[0] + d[0], p[1] + d[1]]))
  }
  const copiar = (e: React.ClipboardEvent) => {
    if (!faixa || nums.length < 2) return
    e.preventDefault()
    e.clipboardData.setData('text/plain', vis.slice(faixa.r0, faixa.r1 + 1).map((l) => l.valores.slice(faixa.c0, faixa.c1 + 1).map((v) => v.toFixed(2).replace('.', ',')).join('\t')).join('\n'))
  }
  const colar = (e: React.ClipboardEvent, l: LinhaGrade, i: number) => {
    const partes = e.clipboardData.getData('text').trim().split(/[\t\r\n;]+/)
    if (partes.length < 2) return
    e.preventDefault()
    const valores: Record<number, number> = {}
    partes.forEach((t, k) => { const n = lerNumero(t); if (n !== null && n >= 0 && i + k < colunas.length) valores[i + k] = n })
    if (Object.keys(valores).length) aoLancar?.(l.id, valores)
  }

  const linha = (l: LinhaGrade, r: number | null) => (
    <tr key={l.id} {...l.dados} className={`${l.grupo ? 'g-grupo' : ''} ${selecionada === l.id ? 'g-atual' : ''}`} aria-selected={selecionada === l.id || undefined}>
      <th scope="row" className={l.pai ? 'g-filho' : ''}>
        {l.grupo && r !== null
          ? <button type="button" className="g-abre" aria-expanded={!recolhidos.has(l.id)} onClick={() => aoRecolher(l.id)}><Icone n={recolhidos.has(l.id) ? 'chevR' : 'chevD'} tam={14} /><span className={l.codigo ? 'g-cod' : ''}>{l.codigo}</span> {l.nome}</button>
          : <span className="g-nome" title={l.nome} onClick={() => aoSelecionar?.(l.id)}>{l.codigo && <span className="g-cod">{l.codigo} </span>}{l.nome}{l.marca}</span>}
      </th>
      {cabecalhoInfo.map((h, k) => <td key={h} className="g-info">{l.info?.[k]}</td>)}
      <td className="g-total">{fmt(l.total)}</td>
      {l.valores.map((v, i) => {
        const est = l.estado?.(i)
        const dentro = faixa && nums.length > 1 && r !== null && r >= faixa.r0 && r <= faixa.r1 && i >= faixa.c0 && i <= faixa.c1
        return (
          <td key={i} data-p={r === null ? undefined : `${r}:${i}`} tabIndex={r === null || (est && est !== 'regra') ? undefined : -1} className={`${est ? `g-${est}` : ''} ${dentro ? 'g-sel' : ''}`}>
            {est && est !== 'regra'
              ? <input className="g-in" inputMode="decimal" defaultValue={fmt(v)} key={`${v}-${est}`} aria-label={`${l.nome}, ${colunas[i].rotulo}`}
                  onPaste={(e) => colar(e, l, i)}
                  onBlur={(e) => {
                    const t = e.target.value.trim(), volta = () => { e.target.value = fmt(v) }
                    if (t === fmt(v)) return
                    const n = t === '' ? undefined : lerNumero(t)
                    if (n === null || (n !== undefined && n < 0) || !aoLancar?.(l.id, { [i]: n })) volta()
                  }} />
              : fmt(v)}
          </td>)
      })}
    </tr>)

  return (
    <div className="grade-caixa">
      <div className="grade-rolagem">
        <table ref={tab} className="g" aria-label={rotulo} onKeyDown={teclas} onCopy={copiar}
          onFocus={(e) => { const p = pontoDe(e.target); if (p) { setSel({ de: p, ate: p }); aoSelecionar?.(vis[p[0]].id); if (e.target instanceof HTMLInputElement) e.target.select() } }}
          onMouseDown={(e) => { const p = pontoDe(e.target); if (p && e.shiftKey && sel) { e.preventDefault(); setSel({ de: sel.de, ate: p }) } }}
          onMouseOver={(e) => { const p = pontoDe(e.target); if (p && e.buttons === 1 && sel) setSel({ de: sel.de, ate: p }) }}>
          <thead><tr>
            <th scope="col">{cabecalhoNome}</th>
            {cabecalhoInfo.map((h) => <th key={h} scope="col" className="g-info">{h}</th>)}
            <th scope="col" className="g-total" data-tipo={tipoTotal}>{cabecalhoTotal}</th>
            {colunas.map((c) => <th key={c.rotulo} scope="col" data-tipo={c.tipo}>{c.rotulo}</th>)}
          </tr></thead>
          <tbody>{vis.map((l, r) => linha(l, r))}</tbody>
          {rodape && <tfoot>{linha(rodape, null)}</tfoot>}
        </table>
      </div>
      <div className="grade-estado">
        <div className="g-legenda">{legenda}</div>
        <div className="g-calculo" role="status">{nums.length > 1 && <><span>Células <b>{nums.length}</b></span><span>Média <b>{fmt(soma / nums.length, 1)}</b></span><span>Soma <b>{fmt(soma)}</b></span></>}</div>
      </div>
    </div>
  )
}
