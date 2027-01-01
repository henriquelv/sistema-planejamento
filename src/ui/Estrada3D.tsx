import { useState } from 'react'
import { fmt, fmtPct, semQuebra } from './format'
import { reais } from './alertas'
import { useAlto, useLargura } from './largura'

export interface PracaNaPista { id: string; nome: string; local: string; receita: number; vdm: number }

/** A rodovia em perspectiva: um bloco por praça, na ordem do cadastro; a altura é a receita do ano. */
export function Estrada3D({ pracas, titulo }: { pracas: PracaNaPista[]; titulo: string }) {
  const { caixa, L } = useLargura(), alto = useAlto(330, L > 640 ? 330 : undefined), [sel, setSel] = useState(0), atual = pracas[sel] ?? pracas[0]
  if (!pracas.length) return <p className="muted">Nenhuma praça em operação neste ano.</p>
  const H = alto,  chao = H - 74, maior = Math.max(...pracas.map((q) => q.receita), 1), total = pracas.reduce((t, q) => t + q.receita, 0)
  // Perspectiva oblíqua: o fundo sobe e anda para a direita; a altura fica sem distorção, para comparar os blocos.
  const fundo = L > 640 ? 92 : 46, dx = 0.62, dy = 0.42, pt = (x: number, y: number, z: number) => `${x + y * dx},${chao - y * dy - z}`
  const passo = (L - fundo * dx) / pracas.length, larg = Math.min(120, passo * 0.5), prof = fundo * 0.42, y0 = fundo * 0.29, teto = chao - fundo * dy - 56
  return (
    <div className="e3d">
      <div ref={caixa}><svg className="graf" width={L} height={H} role="group" aria-label={titulo}>
        <polygon className="e3d-pista" points={[pt(0, 0, 0), pt(L - fundo * dx, 0, 0), pt(L - fundo * dx, fundo, 0), pt(0, fundo, 0)].join(' ')} />
        <line className="e3d-faixa" x1={(fundo / 2) * dx} x2={L - (fundo / 2) * dx} y1={chao - (fundo / 2) * dy} y2={chao - (fundo / 2) * dy} />
        {pracas.map((q, i) => { const x = passo * i + (passo - larg) / 2, z = Math.max(4, (q.receita / maior) * teto), a = x, b = x + larg, c = y0, d = y0 + prof; return (
          <g key={q.id} className={i === sel ? 'foco' : ''} role="button" tabIndex={0} aria-pressed={i === sel} aria-label={`${q.nome}: ${reais(q.receita)}`} onClick={() => setSel(i)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSel(i) } }}>
            <polygon className="e3d-sombra" points={[pt(b, c, 0), pt(b + 26, c, 0), pt(b + 26, d, 0), pt(b, d, 0)].join(' ')} />
            <polygon className="e3d-lado" points={[pt(b, c, 0), pt(b, d, 0), pt(b, d, z), pt(b, c, z)].join(' ')} />
            <polygon className="e3d-frente" points={[pt(a, c, 0), pt(b, c, 0), pt(b, c, z), pt(a, c, z)].join(' ')} />
            <polygon className="e3d-topo" points={[pt(a, c, z), pt(b, c, z), pt(b, d, z), pt(a, d, z)].join(' ')} />
            <text className="e3d-v" x={(a + b) / 2 + ((c + d) / 2) * dx} y={chao - d * dy - z - 9} textAnchor="middle">{semQuebra(reais(q.receita))}</text>
            <text className="e3d-n" x={(a + b) / 2} y={H - 46} textAnchor="middle">{L > 640 ? q.nome : q.nome.replace(/^Praça (de |do |da )?/, '')}</text>
            {L > 640 && !q.nome.includes(q.local) && <text x={(a + b) / 2} y={H - 26} textAnchor="middle">{q.local}</text>}
          </g>) })}
      </svg></div>
      <dl className="e3d-d" aria-live="polite"><div><dt>{atual.nome}</dt><dd>{semQuebra(reais(atual.receita))}</dd></div><div><dt>Parte da receita das praças</dt><dd>{fmtPct(atual.receita / total)}</dd></div><div><dt>Veículos por dia</dt><dd>{fmt(atual.vdm)}</dd></div></dl>
    </div>)
}
