import type { Tela } from './store'

export interface No { id: string; rotulo: string; valor: string; unidade: string; variacao: number | null; serie: number[]; /** Posição do ano em análise na série. */ foco?: number; tela?: Tela; col: number; lin: number; para?: string; saida?: boolean; resultado?: boolean; /** Papel na conta: +, −, × ou =. */ sinal?: string; /** Título do trecho, só na lista do celular. */ grupo?: string }

/** Árvore de direcionadores: de onde vem cada número até o resultado. O nó com tela abre a tela que o explica. */
export function Arvore({ nos, irPara, rotulosSerie, cols = 5, lins = 8 }: { nos: No[]; irPara: (t: Tela) => void; rotulosSerie: string[]; cols?: number; lins?: number }) {
  const larg = 85 / cols, x = (c: number) => (c * (100 - larg)) / (cols - 1)
  const y = (l: number) => ((l + 0.5) / lins) * 100
  return (
    <div className="arvore" style={{ '--h': `${lins * 72}px` } as React.CSSProperties}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {nos.filter((n) => n.para).map((n) => {
          const d = nos.find((k) => k.id === n.para)!, xa = x(n.col) + larg, xb = x(d.col), xm = (xa + xb) / 2
          return <path key={n.id} d={`M${xa} ${y(n.lin)}C${xm} ${y(n.lin)} ${xm} ${y(d.lin)} ${xb} ${y(d.lin)}`} />
        })}
      </svg>
      {nos.map((n) => {
        const max = Math.max(...n.serie.map(Math.abs), 1e-9)
        const miolo = <>
          <span className="no-rot" title={n.rotulo}><span>{n.sinal && <i className="no-sinal">{n.sinal}</i>}{n.rotulo}</span>{n.variacao !== null && Math.abs(n.variacao) >= 0.0005 && <span className="no-var">{n.variacao >= 0 ? '+' : '−'}{Math.abs(n.variacao * 100).toFixed(1).replace('.', ',')}%</span>}</span>
          <span className="no-val">{n.unidade.startsWith('R$') && 'R$ '}<b>{n.valor}</b> {n.unidade.replace(/^R\$ ?/, '')}</span>
          <span className="no-serie" aria-hidden="true">{n.serie.map((v, i) => <i key={i} title={rotulosSerie[i]} className={i === (n.foco ?? 0) ? 'foco' : ''} style={{ height: `${Math.max(6, (Math.abs(v) / max) * 100)}%` }} />)}</span>
        </>
        const props = { className: `no ${n.saida ? 'no-saida' : ''} ${n.resultado ? 'no-resultado' : ''}`, 'data-grupo': n.grupo, style: { left: `${x(n.col)}%`, width: `${larg}%`, top: `${y(n.lin)}%` } }
        return n.tela ? <button key={n.id} type="button" {...props} onClick={() => irPara(n.tela!)}>{miolo}</button> : <div key={n.id} {...props}>{miolo}</div>
      })}
    </div>
  )
}
