// Desenhos que mostram proporção e tempo: barras de composição, mapa de blocos e cronograma.
import { fmt } from './format'
import { dinheiro } from './pontes'

const TONS = ['#0b409c', '#007a8f', '#4d74bd', '#6d7b92', '#7fb8c6', '#a3b0c4', '#1c2f5c']
const reais = (n: number) => { const d = dinheiro(n); return `R$ ${d.v} ${d.u.replace('R$ ', '')}` }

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
