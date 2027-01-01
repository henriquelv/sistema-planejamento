import { fmtCompacto } from './format'
import { useAlto, useLargura } from './largura'
import { useState } from 'react'
import type { FaixaAno } from '../dominio/risco'

const curto = (n: number) => { const c = fmtCompacto(n); return `${c.v} ${c.u}` }

/** Leque de resultados: a faixa clara cobre 90% das rodadas, a escura 50%, e a linha cheia é o plano. */
export function Leque({ faixas, anoInicial, titulo }: { faixas: FaixaAno[]; anoInicial: number; titulo: string }) {
  const { caixa, L } = useLargura(), [ativo, setAtivo] = useState<number | null>(null), altura = useAlto(300, L > 640 ? 330 : undefined)
  const n = faixas.length, todos = faixas.flatMap((f) => [...f.p, f.base]), menor = Math.min(...todos), min = menor > 0 && menor > Math.max(...todos) * 0.3 ? menor : Math.min(0, menor), max = Math.max(...todos, 1)
  const passo = [1, 2, 2.5, 5, 10].map((k) => k * 10 ** Math.floor(Math.log10((max - min) / 4))).find((k) => (max - min) / k <= 5)!, ini = Math.floor(min / passo) * passo, fim = Math.ceil(max / passo) * passo
  const ticks = Array.from({ length: Math.round((fim - ini) / passo) + 1 }, (_, i) => ini + i * passo)
  const ml = 64, mr = 16, mt = 12, mb = 28, x = (i: number) => ml + (n > 1 ? (i * (L - ml - mr)) / (n - 1) : 0), y = (v: number) => mt + ((fim - v) / (fim - ini)) * (altura - mt - mb)
  const banda = (a: number, b: number) => [...faixas.map((f, i) => `${x(i)},${y(f.p[b])}`), ...[...faixas].reverse().map((f, k) => `${x(n - 1 - k)},${y(f.p[a])}`)].join(' ')
  const resumo = faixas.map((f, i) => `${anoInicial + i}: plano ${curto(f.base)}, de ${curto(f.p[0])} a ${curto(f.p[4])}`).join('; ')
  return (
    <figure className="leque">
      <div ref={caixa}>
        <svg className="graf" width={L} height={altura} viewBox={`0 0 ${L} ${altura}`} role="img" aria-label={`${titulo}. ${resumo}`} onPointerLeave={() => setAtivo(null)}
          onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(), i = Math.round(((e.clientX - r.left - ml) / (L - ml - mr)) * (n - 1)); setAtivo(i >= 0 && i < n ? i : null) }}>
          {ticks.map((t) => <g key={t}><line className="eixo" x1={ml} x2={L - mr} y1={y(t)} y2={y(t)} /><text x={ml - 8} y={y(t) + 4} textAnchor="end">{t === 0 ? '0' : curto(t)}</text></g>)}
          <polygon points={banda(0, 4)} className="lq-90" /><polygon points={banda(1, 3)} className="lq-50" />
          <polyline points={faixas.map((f, i) => `${x(i)},${y(f.p[2])}`).join(' ')} className="lq-meio" /><polyline points={faixas.map((f, i) => `${x(i)},${y(f.base)}`).join(' ')} className="lq-plano" />
          {ativo !== null && <line className="guia" x1={x(ativo)} x2={x(ativo)} y1={mt} y2={altura - mb} />}
          {faixas.map((_, i) => (n - 1 - i) % Math.max(1, Math.ceil((n * 44) / (L - ml - mr))) === 0 && <text key={i} x={x(i)} y={altura - 8} textAnchor={i === n - 1 && n > 1 ? 'end' : 'middle'}>{anoInicial + i}</text>)}
        </svg>
      </div>
      {ativo !== null && <div className="dica num" style={{ left: Math.min(Math.max(x(ativo), 90), L - 90), top: 22 }}><b>{anoInicial + ativo}</b><div>Plano: {curto(faixas[ativo].base)}</div><div>Metade das vezes: {curto(faixas[ativo].p[1])} a {curto(faixas[ativo].p[3])}</div><div>9 em 10 vezes: {curto(faixas[ativo].p[0])} a {curto(faixas[ativo].p[4])}</div></div>}
      {ini > 0 && <p className="muted peq">O eixo começa em R$ {curto(ini)}, não em zero.</p>}
      <div className="legenda"><span><i className="lq-plano" />Plano</span><span><i className="lq-meio" />Resultado do meio</span><span><i className="lq-50" />Metade das vezes</span><span><i className="lq-90" />9 em cada 10 vezes</span></div>
    </figure>)
}
