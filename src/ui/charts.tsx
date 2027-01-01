import { useEffect, useId, useRef, useState } from 'react'
import { fmt } from './format'
import { useAlto } from './largura'

export interface Serie { nome: string; valores: number[]; cor: string; tracejado?: boolean; /** Linha grossa e translúcida, desenhada como pano de fundo. */ fundo?: boolean }
interface Props {
  series: Serie[]; rotulos: string[]; tipo?: 'linha' | 'barras'; altura?: number
  formatar?: (n: number) => string; titulo: string
  /** Quanto da janela já está ocupado: o gráfico cresce até preencher o resto. */
  cheia?: number
  /** Preenche suavemente a área sob a linha. */
  area?: boolean
  /** Valor que muda de uma vez (tarifa, alíquota): desenha degraus, não rampas. */
  degrau?: boolean
  /** Falso deixa o eixo começar perto dos dados (linhas de indicador); barras sempre partem do zero. */
  zeroBase?: boolean
  /** Linhas verticais de referência (por exemplo o corte do forecast ou marcos da concessão). */
  /** Posições em destaque; as outras barras ficam claras. */
  foco?: number[]
  /** Escreve o nome de cada linha na ponta direita. */
  nomesNoFim?: boolean
  marcas?: { indice: number; rotulo?: string; concessao?: boolean }[]
}

// Cores por papel; a legenda sempre nomeia a série, então a cor nunca é o único sinal.
export const COR = { dest: 'var(--dest)', ocre: 'var(--ocre)', ardosia: 'var(--ardosia)' }

function escala(min: number, max: number) {
  if (min === max) max = min + 1
  const passo = Math.pow(10, Math.floor(Math.log10((max - min) / 4)))
  const f = [1, 2, 2.5, 5, 10].find((x) => (max - min) / (x * passo) <= 5) ?? 10
  const p = f * passo
  const ini = Math.floor(min / p) * p, fim = Math.ceil(max / p) * p
  const ticks: number[] = []
  for (let v = ini; v <= fim + p / 2; v += p) ticks.push(v)
  return { ini, fim, ticks }
}

/** O SVG é desenhado na largura real do contêiner: o texto fica sempre em 12 px, em qualquer tela. */
export function Grafico({ rotulos, tipo = 'linha', altura: pedida = 240, cheia, formatar = (n) => fmt(n), titulo, area = false, degrau = false, zeroBase = true, marcas = [], foco, nomesNoFim, series: todas }: Props) {
  const altura = useAlto(pedida, cheia)
  const id = useId()
  const gid = id.replace(/[^a-zA-Z0-9]/g, '')
  const caixa = useRef<HTMLDivElement>(null)
  const [L, setL] = useState(640)
  const [ativo, setAtivo] = useState<number | null>(null)
  const [ocultas, setOcultas] = useState<string[]>([])
  const series = todas.filter((s) => !ocultas.includes(s.nome) || todas.every((x) => ocultas.includes(x.nome)))
  useEffect(() => {
    const el = caixa.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setL(Math.max(240, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  // 30 barras de 3 px parecem código de barras: em tela estreita viram linha com área.
  const todos = series.flatMap((s) => s.valores)
  const base0 = zeroBase || tipo === 'barras'
  const { ini, fim, ticks } = escala(base0 ? Math.min(0, ...todos) : Math.min(...todos), base0 ? Math.max(0, ...todos) : Math.max(...todos))
  const rotY = Math.max(...ticks.map((t) => (t === 0 ? 1 : formatar(t).length)))
  const temRotulo = marcas.some((m) => m.rotulo)
  const ml = Math.max(44, rotY * 6.6 + 12), mr = nomesNoFim && L > 560 ? 128 : 12, mt = temRotulo ? (marcas.filter((m) => m.rotulo).length > 1 ? 40 : 26) : 10, mb = 28
  const n = rotulos.length
  const util = L - ml - mr
  const x = (i: number) => ml + (n === 1 ? util / 2 : (i * util) / (n - 1))
  const largBarra = Math.min(56, Math.max(3, (util / n) * 0.78 / series.length))
  const xb = (i: number, k: number) => ml + ((i + 0.5) * util) / n - (largBarra * series.length) / 2 + k * largBarra
  const y = (v: number) => mt + ((fim - v) / (fim - ini)) * (altura - mt - mb)
  const passoRot = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(util / 56))))
  const cx = (i: number) => (tipo === 'linha' ? x(i) : xb(i, 0) + (largBarra * series.length) / 2)
  const mostraRot = (i: number) => (n - 1 - i) % passoRot === 0 // passo regular contado a partir do fim: o último sempre aparece

  const mover = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const px = e.clientX - r.left
    const i = tipo === 'linha' ? Math.round(((px - ml) / util) * (n - 1)) : Math.floor(((px - ml) / util) * n)
    setAtivo(i >= 0 && i < n ? i : null)
  }

  const pontos = (vs: readonly number[]) => vs.map((v, i) => `${degrau && i ? `${x(i)},${y(vs[i - 1])} ` : ''}${x(i)},${y(v)}`).join(' ')
  return (
    <figure style={{ margin: 0, position: 'relative' }}>
      <div ref={caixa} style={{ width: '100%' }}>
        <svg className="graf" width={L} height={altura} viewBox={`0 0 ${L} ${altura}`} role="img" aria-labelledby={`${id}t`} onPointerMove={mover} onPointerLeave={() => setAtivo(null)}>
          <title id={`${id}t`}>{titulo}</title>
          <defs>{series.map((s, k) => <linearGradient key={k} id={`${gid}g${k}`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={s.cor} stopOpacity=".24" /><stop offset="1" stopColor={s.cor} stopOpacity="0" /></linearGradient>)}</defs>
          {ticks.map((t) => (
            <g key={t}>
              <line className="eixo" x1={ml} x2={L - mr} y1={y(t)} y2={y(t)} />
              <text x={ml - 8} y={y(t) + 4} textAnchor="end">{t === 0 ? '0' : formatar(t)}</text>
            </g>
          ))}
          {rotulos.map((r, i) => mostraRot(i) && <text key={i} x={cx(i)} y={altura - 8} textAnchor="middle">{r}</text>)}
          {(() => {
            // Rótulos de marco nunca se encostam: cada um ocupa uma faixa estimada; o último (fim da concessão) tem prioridade.
            const pos = marcas.map((m) => {
              const mx = tipo === 'linha' ? x(m.indice) : xb(m.indice, 0) + (largBarra * series.length) / 2
              const w = (m.rotulo?.length ?? 0) * 6.6, fim = mx > L - 150
              return { m, mx, fim, de: fim ? mx - 4 - w : mx + 4, ate: fim ? mx - 4 : mx + 4 + w }
            })
            // Duas faixas de rótulo: se não couber na primeira, desce para a segunda; se não couber em nenhuma, o marco não é desenhado.
            const linhaDe = pos.map(() => -1)
            const ate = [-999, -999]
            pos.forEach((p, k) => { if (!p.m.rotulo) return; const f = p.de > ate[0] + 10 ? 0 : p.de > ate[1] + 10 ? 1 : -1; if (f >= 0) { linhaDe[k] = f; ate[f] = p.ate } })
            return pos.map((p, k) => linhaDe[k] < 0 ? null : (
              <g key={`${p.m.indice}-${k}`}>
                <line className="marca-v" x1={p.mx} x2={p.mx} y1={linhaDe[k] ? mt + 6 : mt} y2={tipo === 'barras' ? Math.max(mt + 6, y(Math.max(0, ...series.map((s) => s.valores[p.m.indice] ?? 0))) - 4) : altura - mb} />
                <text x={p.fim ? p.mx - 4 : p.mx + 4} y={14 + linhaDe[k] * 14} textAnchor={p.fim ? 'end' : 'start'} className="marca-txt">{p.m.rotulo}</text>
                {tipo === 'linha' && series[0] && <circle cx={p.mx} cy={y(series[0].valores[p.m.indice])} r="5" fill={series[0].cor} stroke="var(--sup)" strokeWidth="2" />}
              </g>))
          })()}
          {tipo === 'linha'
            ? [...series].sort((a, b) => Number(!!a.tracejado) - Number(!!b.tracejado)).map((s) => (
              <g key={s.nome}>
                {area && n > 1 && <polygon fill={`url(#${gid}g${series.indexOf(s)})`} points={`${pontos(s.valores)} ${x(n - 1)},${y(Math.max(ini, Math.min(0, fim)))} ${x(0)},${y(Math.max(ini, Math.min(0, fim)))}`} />}
                <polyline fill="none" stroke={s.cor} strokeWidth={s.fundo ? 6 : 2.5} opacity={s.fundo ? 0.35 : 1} strokeDasharray={s.tracejado ? '6 5' : undefined} strokeLinejoin="round" strokeLinecap="round" points={pontos(s.valores)} />
                {ativo !== null && <circle cx={x(ativo)} cy={y(s.valores[ativo])} r="4" fill={s.cor} stroke="var(--sup)" strokeWidth="2" />}
              </g>))
            : series.map((s, k) => s.valores.map((v, i) => v === 0 ? null : (
              <rect key={`${s.nome}${i}`} x={xb(i, k)} y={Math.min(y(v), y(0))} width={Math.max(1, largBarra - 1.5)} height={Math.max(1, Math.abs(y(v) - y(0)))} rx={Math.min(3, largBarra / 4)} fill={s.fundo ? 'transparent' : s.cor} stroke={s.fundo ? s.cor : undefined} strokeWidth={s.fundo ? 1.5 : undefined} opacity={ativo === null ? (!foco || foco.includes(i) ? 1 : 0.32) : ativo === i ? 1 : 0.45} />
            )))}
          {nomesNoFim && mr > 12 && (() => {
            let anterior = -99
            return series.map((s) => ({ s, y: y(s.valores[n - 1]) })).sort((a, b) => a.y - b.y).map(({ s, y: alvo }) => { anterior = Math.max(alvo + 4, anterior + 16); return <text key={s.nome} x={L - mr + 10} y={anterior} fill={s.cor} style={{ fill: s.cor, fontWeight: 600 }}>{s.nome.length > 18 ? `${s.nome.slice(0, 17)}…` : s.nome}</text> })
          })()}
          {ativo !== null && tipo === 'linha' && <line className="guia" x1={x(ativo)} x2={x(ativo)} y1={mt} y2={altura - mb} />}
        </svg>
      </div>
      {ativo !== null && (
        <div className="dica num" style={{ left: Math.min(Math.max(cx(ativo), 70), L - 70), top: 22 }}>
          <b>{rotulos[ativo]}</b>{series.map((s) => <div key={s.nome}>{s.nome}: {formatar(s.valores[ativo])}</div>)}
        </div>
      )}
      {(todas.length > 1 || marcas.some((m) => m.concessao)) && <div className="legenda">{todas.map((s) => <button type="button" key={s.nome} disabled={todas.length < 2} aria-pressed={!ocultas.includes(s.nome)} title={todas.length < 2 ? undefined : ocultas.includes(s.nome) ? `Mostrar ${s.nome}` : `Esconder ${s.nome}`} onClick={() => setOcultas((o) => { const n = o.includes(s.nome) ? o.filter((x) => x !== s.nome) : [...o, s.nome]; return n.length === todas.length ? [] : n })}><i style={{ background: s.cor, opacity: s.fundo ? 0.5 : 1, ...(s.tracejado ? { background: `repeating-linear-gradient(90deg, ${s.cor} 0 4px, transparent 4px 7px)`, width: 16, height: 2, borderRadius: 0 } : {}) }} />{s.nome}</button>)}{marcas.some((m) => m.concessao) && <span><i style={{ width: 2, height: 12, borderRadius: 0, background: 'repeating-linear-gradient(180deg, var(--texto3) 0 3px, transparent 3px 6px)' }} />marco da concessão</span>}</div>}
    </figure>
  )
}
