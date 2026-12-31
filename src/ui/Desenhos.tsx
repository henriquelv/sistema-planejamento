// Desenhos que mostram proporção e tempo: barras de composição, mapa de blocos e cronograma.
import { reais } from './alertas'
import { useEffect, useRef, useState } from 'react'
import { fmt, nomeMes } from './format'

const TONS = ['#0b409c', '#007a8f', '#4d74bd', '#6d7b92', '#7fb8c6', '#a3b0c4', '#5b6f9e', '#1c2f5c']

/** Duas composições do mesmo tamanho, uma sobre a outra: ativo e passivo precisam terminar juntos. */
export function Composicao({ barras }: { barras: { rotulo: string; partes: { rotulo: string; valor: number }[] }[] }) {
  const maior = Math.max(...barras.map((b) => b.partes.reduce((t, p) => t + Math.max(0, p.valor), 0)), 1e-9)
  return (
    <div className="composicao">{barras.map((b) => {
      const partes = b.partes.filter((p) => p.valor > 0), total = b.partes.reduce((t, p) => t + p.valor, 0)
      return (
        <div key={b.rotulo} className="comp-linha">
          <div className="comp-rot"><b>{b.rotulo}</b><span>{reais(total)}</span></div>
          <div className="comp-barra" role="img" aria-label={`${b.rotulo}: ${partes.map((p) => `${p.rotulo} ${reais(p.valor)}`).join('; ')}`}>
            {partes.map((p, i) => { const pct = (p.valor / maior) * 100; return <span key={p.rotulo} title={`${p.rotulo}: ${reais(p.valor)}`} style={{ width: `${pct}%`, background: TONS[i % TONS.length] }}>{pct > 9 && <><b>{p.rotulo}</b>{reais(p.valor)}</>}</span> })}
          </div>
          <ul>{partes.map((p, i) => <li key={p.rotulo}><i style={{ background: TONS[i % TONS.length] }} />{p.rotulo} <b>{reais(p.valor)}</b></li>)}</ul>
        </div>)
    })}</div>)
}

/** Mapa de blocos: a largura é o peso do grupo, a altura é o peso do item dentro dele. */
export function Blocos({ grupos, titulo }: { titulo: string; grupos: { rotulo: string; itens: { rotulo: string; valor: number }[] }[] }) {
  const total = grupos.reduce((t, g) => t + g.itens.reduce((a, i) => a + i.valor, 0), 0) || 1
  return (
    <div className="blocos" role="img" aria-label={`${titulo}. ${grupos.map((g) => `${g.rotulo}: ${reais(g.itens.reduce((a, i) => a + i.valor, 0))}`).join('; ')}`}>
      {grupos.map((g, k) => {
        const soma = g.itens.reduce((a, i) => a + i.valor, 0)
        return (
          <div key={g.rotulo} className="blocos-g" style={{ flexGrow: soma }}>
            <div className="blocos-t"><b>{g.rotulo}</b><span>{reais(soma)}, {fmt((soma / total) * 100)}%</span></div>
            <div className="blocos-c">{g.itens.filter((i) => i.valor > 0).map((i, n) => (
              <span key={i.rotulo} title={`${i.rotulo}: ${reais(i.valor)}`} style={{ flexGrow: i.valor, background: `color-mix(in srgb, ${TONS[k % 4]} ${[100, 94, 60, 50, 42][n] ?? 34}%, #fff)`, color: n > 1 ? '#141d2f' : '#fff' }}>{i.valor / soma > 0.055 && <><em>{i.rotulo}</em><b>{fmt(i.valor)}</b></>}</span>))}</div>
          </div>)
      })}
    </div>)
}

export interface Obra { rotulo: string; valor: number; inicio: string; fim: string; entrada: string }
const emAnos = (am: string) => Number(am.slice(0, 4)) + (Number(am.slice(5, 7)) - 1) / 12

/** Cronograma das obras: período de desembolso, entrada em operação e uso até o fim da janela. */
export function Cronograma({ obras, anoInicial }: { obras: Obra[]; anoInicial: number }) {
  const fim = Math.max(anoInicial + 1, ...obras.map((o) => Math.ceil(Math.max(emAnos(o.fim), emAnos(o.entrada)) + 1 / 12))), n = fim - anoInicial
  const pct = (t: number) => Math.min(100, Math.max(0, ((t - anoInicial) / n) * 100))
  const cada = Math.ceil(n / 10)
  return (
    <div className="crono">
      <div className="crono-l crono-eixo" aria-hidden="true"><span /><div>{Array.from({ length: n }, (_, i) => i % cada === 0 && <i key={i} style={{ left: `${pct(anoInicial + i)}%` }}>{anoInicial + i}</i>)}</div><span /></div>
      {obras.map((o) => {
        const a = pct(emAnos(o.inicio)), b = pct(emAnos(o.fim) + 1 / 12), e = pct(emAnos(o.entrada))
        return (
          <div key={o.rotulo} className="crono-l"><span title={o.rotulo}>{o.rotulo}</span>
            <div role="img" aria-label={`Desembolso de ${o.inicio} a ${o.fim}, entrada em operação em ${o.entrada}`} style={{ backgroundSize: `${100 / n}% 100%` }}>
              <i className="crono-uso" style={{ left: `${e}%`, right: 0 }} /><i className="crono-obra" style={{ left: `${a}%`, width: `${Math.max(0.8, b - a)}%` }} /><i className="crono-entrada" style={{ left: `${e}%` }} />
            </div><b>{reais(o.valor)}</b></div>)
      })}
      <div className="legenda"><span><i className="crono-obra" />Desembolso</span><span><i className="crono-entrada" />Entrada em operação</span><span><i className="crono-uso" />Em uso, com depreciação</span></div>
    </div>)
}

function useLargura() {
  const caixa = useRef<HTMLDivElement>(null), [L, setL] = useState(900)
  useEffect(() => {
    if (!caixa.current) return
    const ro = new ResizeObserver(([e]) => setL(Math.max(280, Math.round(e.contentRect.width))))
    ro.observe(caixa.current)
    return () => ro.disconnect()
  }, [])
  return { caixa, L }
}

export interface Parte { rotulo: string; valor: number; destaque?: boolean }
/** Faixas que saem da receita e chegam a cada destino, com a altura proporcional ao valor. Parte negativa vira origem (por exemplo prejuízo). */
export function Reparte({ total, partes, titulo, altura = 340 }: { total: Parte; partes: Parte[]; titulo: string; altura?: number }) {
  const { caixa, L } = useLargura()
  const origens = [total, ...partes.filter((p) => p.valor < 0).map((p) => ({ rotulo: p.rotulo, valor: -p.valor }))], destinos = partes.filter((p) => p.valor > 0)
  const soma = destinos.reduce((t, p) => t + p.valor, 0) || 1, folga = 8, minimo = 32
  const estreito = L < 620, rot = estreito ? 168 : 300, xa = estreito ? 14 : 150, xb = L - rot
  const util = altura - folga * (destinos.length - 1), k = util / soma
  // Cada destino ocupa ao menos a altura do próprio texto; a faixa continua proporcional.
  const alturas = destinos.map((d) => Math.max(minimo, d.valor * k)), h = alturas.reduce((a, b) => a + b, 0) + folga * (destinos.length - 1)
  const topo = (h - soma * k) / 2
  const inicioO = origens.map((_, i) => topo + origens.slice(0, i).reduce((t, o) => t + o.valor * k, 0))
  let usado = 0, yDest = 0
  const cem = (v: number) => fmt((v / (total.valor || 1)) * 100, 1)
  return (
    <div ref={caixa} className="reparte">
      <svg width={L} height={h} viewBox={`0 0 ${L} ${h}`} role="img" aria-label={`${titulo}. ${destinos.map((d) => `${d.rotulo}: R$ ${cem(d.valor)}`).join('; ')}`}>
        {origens.map((o, i) => <g key={o.rotulo}><rect x={xa - 8} y={inicioO[i]} width={8} height={Math.max(1, o.valor * k - 1)} fill="var(--texto)" />
          {estreito && i === 0 && <text x={0} y={Math.max(12, inicioO[0] - 14)} fill="var(--texto)" fontSize="13" fontWeight="600">{o.rotulo}</text>}{!estreito && <text x={0} y={inicioO[i] + (o.valor * k) / 2 - 2} fill="var(--texto)" fontSize="14" fontWeight="600">{o.rotulo}<tspan x={0} dy="18" fontSize="13" fontWeight="400" fill="var(--texto2)">{reais(o.valor)}</tspan></text>}</g>)}
        {destinos.map((d, i) => {
          const esp = d.valor * k, y0 = topo + usado, y1 = yDest + (alturas[i] - esp) / 2, meio = (xa + xb) / 2, ultimo = !!d.destaque, cor = ultimo ? 'var(--dest)' : TONS[(i % (TONS.length - 1)) + 1]
          const ymeio = yDest + alturas[i] / 2
          usado += esp; yDest += alturas[i] + folga
          return (
            <g key={d.rotulo}>
              <path d={`M${xa} ${y0}C${meio} ${y0} ${meio} ${y1} ${xb} ${y1}V${y1 + esp}C${meio} ${y1 + esp} ${meio} ${y0 + esp} ${xa} ${y0 + esp}Z`} fill={cor} opacity={ultimo ? 0.85 : 0.5}><title>{d.rotulo}: {reais(d.valor)}</title></path>
              <rect x={xb} y={y1} width={6} height={Math.max(1, esp)} fill={cor} />
              <text x={xb + 16} y={ymeio - 2} fill="var(--texto)" fontSize="15" fontWeight="600">R$ {cem(d.valor)}<tspan x={xb + 16} dy="17" fontSize="12.5" fontWeight="400" fill="var(--texto2)">{d.rotulo}{estreito ? '' : `, ${reais(d.valor)}`}</tspan></text>
            </g>)
        })}
      </svg>
    </div>)
}

/** Meses nas linhas e anos nas colunas: a cor mostra o tamanho e o número continua legível. */
export function MapaCalor({ valores, anoInicial, marcar, titulo, marca }: { valores: readonly number[]; anoInicial: number; marcar?: (i: number) => boolean; titulo: string; marca?: string }) {
  const n = Math.ceil(valores.length / 12), ord = [...valores].filter((v) => v >= 0).sort((a, b) => a - b)
  const faixa = (v: number) => (v < 0 ? -1 : [0.2, 0.4, 0.6, 0.8].filter((q) => v > ord[Math.floor(q * (ord.length - 1))]).length)
  return (
    <div className="calor">
      <div className="calor-rola"><table aria-label={titulo}>
        <thead><tr><th scope="col">Mês</th>{Array.from({ length: n }, (_, a) => <th key={a} scope="col">{anoInicial + a}</th>)}</tr></thead>
        <tbody>{Array.from({ length: 12 }, (_, m) => <tr key={m}><th scope="row">{nomeMes(m)}</th>{Array.from({ length: n }, (_, a) => {
          const i = a * 12 + m, v = valores[i]
          return v === undefined ? <td key={a} /> : <td key={a} data-f={faixa(v)} className={marcar?.(i) ? 'marcada' : undefined} title={`${nomeMes(m)} de ${anoInicial + a}: ${reais(v)}${marcar?.(i) && marca ? `, ${marca}` : ''}`}>{fmt(v / 1000, Math.abs(v) < 100000 ? 1 : 0)}</td>
        })}</tr>)}</tbody></table></div>
      <div className="legenda"><span>R$ milhões, do menor</span>{[0, 1, 2, 3, 4].map((f) => <i key={f} data-f={f} />)}<span>ao maior</span>{valores.some((v) => v < 0) && <span><i data-f={-1} />Negativo</span>}{marca && marcar && valores.some((_, i) => marcar(i)) && <span><i className="marcada" />{marca}</span>}</div>
    </div>)
}

/** Efeito de cada alavanca para os dois lados do zero, da mais forte para a mais fraca. */
export function Tornado({ itens, titulo }: { itens: { rotulo: string; passo: string; mais: number; menos: number }[]; titulo: string }) {
  const max = Math.max(...itens.flatMap((i) => [Math.abs(i.mais), Math.abs(i.menos)]), 1e-9)
  const lado = (v: number, tipo: 'mais' | 'menos') => <span className={`tor-b ${tipo}`} style={{ width: `${(Math.abs(v) / max) * 50}%`, [v < 0 ? 'right' : 'left']: '50%' }} />
  const sinal = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${reais(Math.abs(v))}`
  return (
    <div className="tornado">
      <div className="legenda"><span><i className="menos" />Se diminuir</span><span><i className="mais" />Se aumentar</span></div>
      <ul aria-label={titulo}>{itens.map((i) => { const esq = Math.min(i.mais, i.menos), dir = Math.max(i.mais, i.menos); return (
        <li key={i.rotulo}><div className="tor-r"><b>{i.rotulo}</b><span>± {i.passo}</span></div><span className="tor-v">{sinal(esq)}</span>
          <div className="tor-eixo" role="img" aria-label={`${i.rotulo}: aumento de ${i.passo}, ${sinal(i.mais)}; redução de ${i.passo}, ${sinal(i.menos)}`}>{lado(i.mais, 'mais')}{lado(i.menos, 'menos')}</div><span className="tor-v dir">{sinal(dir)}</span></li>) })}</ul>
    </div>)
}

/** Barras deitadas, uma por linha; com `colunas`, cada barra é dividida e a legenda é uma só. */
export function BarrasDeitadas({ linhas, colunas, titulo }: { linhas: { rotulo: string; valores: number[]; total: number }[]; colunas: string[]; titulo: string }) {
  const max = Math.max(...linhas.map((l) => l.valores.reduce((t, v) => t + Math.max(0, v), 0)), 1e-9), divide = colunas.length > 1 && colunas.length <= TONS.length
  return (
    <div className="deitadas">
      {divide && <div className="legenda">{colunas.map((c, i) => <span key={c}><i style={{ background: TONS[i] }} />{c}</span>)}</div>}
      <ul aria-label={titulo}>{linhas.map((l) => <li key={l.rotulo}><span title={l.rotulo}>{l.rotulo}</span><div aria-hidden="true">{(divide ? l.valores : [l.total]).map((v, i) => v > 0 && <i key={i} title={`${divide ? `${colunas[i]}: ` : ''}${reais(v)}`} style={{ width: `${(v / max) * 100}%`, background: TONS[i] }} />)}</div><b>{reais(l.total)}</b></li>)}</ul>
    </div>)
}
