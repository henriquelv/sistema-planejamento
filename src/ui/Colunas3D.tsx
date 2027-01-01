import { useMemo, useRef, useState } from 'react'
import { Icone } from './icones'
import { useAlto, useLargura } from './largura'

export interface Coluna3D { linha: number; coluna: number; valor: number; nome: string }
const GRAU = Math.PI / 180, MINIMA = 3.4, MAXIMA = 14

/** Tabela em 3D: cada coluna é um cruzamento e a altura é o tamanho do efeito. Arraste para girar; toque para escolher. Só a linha e a coluna escolhidas sobem; o resto fica no chão, para nada esconder nada. */
export function Colunas3D({ linhas, colunas, dados, sel, aoEscolher, titulo }: { linhas: string[]; colunas: string[]; dados: Coluna3D[]; sel: [number, number]; aoEscolher: (l: number, c: number) => void; titulo: string }) {
  const { caixa, L } = useLargura(), alto = useAlto(L > 560 ? 400 : 330, 420), estreito = L <= 560, [giro, setGiro] = useState(45), [incl, setIncl] = useState(34)
  const arrasto = useRef<{ x: number; y: number; g: number; i: number; andou: boolean } | null>(null)
  const nl = linhas.length, nc = colunas.length, maior = Math.max(...dados.map((d) => Math.abs(d.valor)), 1e-9)
  const cos = Math.cos(giro * GRAU), sen = Math.sin(giro * GRAU), si = Math.sin(incl * GRAU), ci = Math.cos(incl * GRAU)
  const folga = estreito ? 10 : 92, base = estreito ? 48 : 34, porLargura = (L - folga * 2) / ((nc + nl) * 0.72), H = estreito ? Math.round(porLargura * ((nl + nc) * 0.72 * si + MINIMA * ci)) + 84 : alto, un = Math.min(porLargura, (H - 70) / ((nl + nc) * 0.72 * si + MINIMA * ci)), ox = L / 2, oy = H - base - ((nc / 2) * sen + (nl / 2) * cos) * si * un
  // A altura cresce até a coluna mais alta à mostra quase tocar o topo do desenho.
  const alta = Math.min(MAXIMA, ...dados.filter((d) => (d.linha === sel[0] || d.coluna === sel[1]) && d.valor !== 0).map((d) => (oy + ((d.coluna - nc / 2) * sen + (d.linha - nl / 2) * cos) * si * un - 52) / ((Math.abs(d.valor) / maior) * ci * un)))
  const p = (x: number, y: number, z: number): [number, number] => { const a = x - nc / 2, b = y - nl / 2; return [ox + (a * cos - b * sen) * un, oy + (a * sen + b * cos) * si * un - z * ci * un] }
  const pts = (...v: [number, number][]) => v.map((q) => q.map((n) => n.toFixed(1)).join(',')).join(' ')
  // Do fundo para a frente: o que está perto cobre o que está longe.
  const ordem = useMemo(() => [...dados].sort((a, b) => a.coluna * sen + a.linha * cos - (b.coluna * sen + b.linha * cos)), [dados, sen, cos])
  const girar = (g: number) => setGiro((v) => Math.max(24, Math.min(66, v + g)))
  return (
    <div ref={caixa} className="c3d">
      <svg className="graf" width={L} height={H} role="img" aria-label={titulo}
        onPointerDown={(e) => { arrasto.current = { x: e.clientX, y: e.clientY, g: giro, i: incl, andou: false } }}
        onPointerMove={(e) => { const a = arrasto.current; if (!a) return; if (!a.andou && Math.hypot(e.clientX - a.x, e.clientY - a.y) < 6) return; if (!a.andou) { a.andou = true; e.currentTarget.setPointerCapture(e.pointerId) } setGiro(Math.max(24, Math.min(66, a.g - (e.clientX - a.x) * 0.3))); setIncl(Math.max(16, Math.min(58, a.i + (e.clientY - a.y) * 0.2))) }}
        onPointerUp={() => { arrasto.current = null }} onPointerCancel={() => { arrasto.current = null }}>
        <polygon className="c3d-chao" points={pts(p(0, 0, 0), p(nc, 0, 0), p(nc, nl, 0), p(0, nl, 0))} />
        {Array.from({ length: nl + 1 }, (_, i) => <path key={`l${i}`} className="c3d-grade" d={`M${p(0, i, 0)}L${p(nc, i, 0)}`} />)}{Array.from({ length: nc + 1 }, (_, i) => <path key={`c${i}`} className="c3d-grade" d={`M${p(i, 0, 0)}L${p(i, nl, 0)}`} />)}
        {ordem.map((d) => {
          const m = 0.14, x0 = d.coluna + m, x1 = d.coluna + 1 - m, y0 = d.linha + m, y1 = d.linha + 1 - m, f = Math.abs(d.valor) / maior, sobe = d.linha === sel[0] || d.coluna === sel[1], z = sobe ? f * alta : 0, foco = d.linha === sel[0] && d.coluna === sel[1]
          return (
            <g key={`${d.linha}-${d.coluna}`} data-celula={`${d.linha}-${d.coluna}`} className={`${d.valor < 0 ? 'cai' : ''} ${sobe ? 'fila' : ''} ${foco ? 'foco' : ''}`} onClick={() => aoEscolher(d.linha, d.coluna)}><title>{d.nome}</title>
              {z < 0.004 ? <polygon className={f < 0.0005 || sobe ? 'c3d-zero' : 'c3d-t'} style={sobe ? undefined : { opacity: 0.35 + Math.sqrt(f) * 0.65 }} points={pts(p(x0, y0, 0), p(x1, y0, 0), p(x1, y1, 0), p(x0, y1, 0))} /> : <>
                <polygon className="c3d-a" points={pts(p(x0, y1, 0), p(x1, y1, 0), p(x1, y1, z), p(x0, y1, z))} /><polygon className="c3d-b" points={pts(p(x1, y0, 0), p(x1, y1, 0), p(x1, y1, z), p(x1, y0, z))} />
                <polygon className="c3d-t" points={pts(p(x0, y0, z), p(x1, y0, z), p(x1, y1, z), p(x0, y1, z))} /></>}
            </g>)
        })}
        {(() => { const d = dados.find((x) => x.linha === sel[0] && x.coluna === sel[1]); if (!d) return null; const [x, y] = p(sel[1] + 0.5, sel[0] + 0.5, (Math.abs(d.valor) / maior) * alta), t = d.nome.split(': ')[1], w = t.length * 8.4 + 18; return <g className="c3d-valor"><rect x={x - w / 2} y={y - 40} width={w} height={26} rx={7} /><text x={x} y={y - 22} textAnchor="middle">{t}</text></g> })()}
        {estreito ? <><text x={4} y={H - 8} className="foco">Resultado: {colunas[sel[1]]}</text><text x={L - 4} y={H - 8} textAnchor="end" className="foco">Premissa: {linhas[sel[0]]}</text></> : <>{linhas.map((t, i) => { const [x, y] = p(nc + 0.2, i + 0.5, 0); return <text key={t} x={x} y={y + 6} className={i === sel[0] ? 'foco' : ''}>{t}</text> })}
        {colunas.map((t, i) => { const [x, y] = p(i + 0.5, nl + 0.2, 0); return <text key={t} x={x} y={y + 6} textAnchor="end" className={i === sel[1] ? 'foco' : ''}>{t}</text> })}</>}
      </svg>
      <div className="c3d-giro"><button type="button" className="btn peq" aria-label="Girar para a esquerda" onClick={() => girar(12)}><Icone n="girarE" tam={17} /></button><span className="muted peq">Arraste para girar</span><button type="button" className="btn peq" aria-label="Girar para a direita" onClick={() => girar(-12)}><Icone n="girarD" tam={17} /></button></div>
    </div>)
}
