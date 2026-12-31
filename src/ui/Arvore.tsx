import type { Tela } from './store'

export interface No { id: string; rotulo: string; valor: string; unidade: string; variacao: number | null; serie: number[]; tela: Tela; col: number; lin: number; para?: string; saida?: boolean }

const COLS = 5, LINS = 6

/** Árvore de direcionadores: das premissas até o caixa. Cada nó abre a tela que o explica. */
export function Arvore({ nos, irPara, rotulosSerie }: { nos: No[]; irPara: (t: Tela) => void; rotulosSerie: string[] }) {
  const larg = 17, x = (c: number) => (c * (100 - larg)) / (COLS - 1)
  const y = (l: number) => ((l + 0.5) / LINS) * 100
  return (
    <div className="arvore">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {nos.filter((n) => n.para).map((n) => {
          const d = nos.find((k) => k.id === n.para)!, xa = x(n.col) + larg, xb = x(d.col), xm = xb - 1.6
          return <path key={n.id} d={`M${xa} ${y(n.lin)}H${xm}V${y(d.lin)}H${xb}`} />
        })}
      </svg>
      {nos.map((n) => {
        const max = Math.max(...n.serie.map(Math.abs), 1e-9)
        return (
          <button key={n.id} type="button" className={`no ${n.saida ? 'no-saida' : ''} ${n.id === 'ebitda' || n.id === 'caixa' ? 'no-resultado' : ''}`} style={{ left: `${x(n.col)}%`, width: `${larg}%`, top: `${y(n.lin)}%` }} onClick={() => irPara(n.tela)}>
            <span className="no-rot">{n.rotulo}</span>
            <span className="no-val"><b>{n.valor}</b> {n.unidade}{n.variacao !== null && <span className="no-var">{n.variacao >= 0 ? '+' : '−'}{Math.abs(n.variacao * 100).toFixed(1).replace('.', ',')}%</span>}</span>
            <span className="no-serie" aria-hidden="true">{n.serie.map((v, i) => <i key={i} title={rotulosSerie[i]} className={i === 0 ? 'foco' : ''} style={{ height: `${Math.max(6, (Math.abs(v) / max) * 100)}%` }} />)}</span>
          </button>)
      })}
    </div>
  )
}
