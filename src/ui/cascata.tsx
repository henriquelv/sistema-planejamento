import { useEffect, useId, useRef, useState } from 'react'
import { fmt, fmtCompacto } from './format'
import { useAlto } from './largura'

export interface Etapa { rotulo: string; valor: number; /** Barra que parte do zero (saldo ou subtotal); as demais flutuam sobre o acumulado. */ total?: boolean }

// Na cascata todos os valores em milhões levam uma casa ("12,0 mi" ao lado de "8,8 mi"), para a coluna ler por igual.
const txt = (n: number) => { const a = Math.abs(n), c = fmtCompacto(a); return `${n < 0 ? '−' : ''}${c.u === 'mi' ? fmt(a / 1e3, 1) : c.v} ${c.u}` }

/** Cascata: mostra como se chega de um total a outro. Sinal e rótulo acompanham a cor, que nunca é o único sinal. */
export function Cascata({ etapas, titulo, altura: pedida = 260, cheia, aproximar }: { /** Quanto da janela já está ocupado: o desenho cresce até preencher o resto. */ cheia?: number; etapas: Etapa[]; titulo: string; altura?: number; /** Corta a base das barras de total para os degraus pequenos aparecerem; o corte fica marcado. */ aproximar?: boolean }) {
  const altura = useAlto(pedida, cheia)
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const caixa = useRef<HTMLDivElement>(null)
  const [L, setL] = useState(640)
  useEffect(() => {
    const el = caixa.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setL(Math.max(280, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  let acum = 0
  const barras = etapas.map((e) => {
    const de = e.total ? 0 : acum, ate = e.total ? e.valor : acum + e.valor
    acum = ate
    return { ...e, de, ate }
  })
  const pontos = barras.flatMap((b) => (b.total ? [b.ate] : [b.de, b.ate])), menor = Math.min(...pontos), folga = (Math.max(...pontos) - menor) * 0.6
  const cortado = !!aproximar && menor - folga > 0
  const topo = Math.max(0, ...barras.flatMap((b) => [b.de, b.ate])), base = cortado ? menor - folga : Math.min(0, ...barras.flatMap((b) => [b.de, b.ate]))
  // Totais em azul, o que soma em turquesa escuro, o que subtrai em cinza: igual em todas as cascatas. O sinal vem escrito.
  const corDe = (b: (typeof barras)[number]) => (b.total ? 'var(--dest)' : b.valor >= 0 ? 'var(--ocre)' : 'var(--ardosia)')
  const rotuloValor = (b: (typeof barras)[number]) => (b.total ? txt(b.valor) : Math.abs(b.valor) < 0.5 ? '0' : `${b.valor >= 0 ? '+' : '−'}${txt(Math.abs(b.valor))}`)
  const resumo = barras.map((b) => `${b.rotulo}: ${txt(b.valor)}`).join('; ')
  if (L < 560) {
    // Tela estreita: uma linha por etapa, nome à esquerda e valor à direita, sem rótulos que se sobrepõem.
    const lin = 36, er = Math.min(156, Math.round(L * 0.42)), dr = 72, alt = barras.length * lin + 8
    const xh = (v: number) => er + ((Math.max(v, base) - base) / (topo - base || 1)) * (L - er - dr - 8)
    return (
      <div ref={caixa} className="cascata">
        <svg width={L} height={alt} viewBox={`0 0 ${L} ${alt}`} role="img" aria-labelledby={`${id}t`}>
          <title id={`${id}t`}>{titulo}. {resumo}</title>
          <line x1={xh(0)} x2={xh(0)} y1={4} y2={alt - 4} stroke="var(--linha)" />
          {barras.map((b, i) => {
            const x1 = xh(Math.min(b.de, b.ate)), w = Math.max(2, Math.abs(xh(b.de) - xh(b.ate))), yc = 4 + i * lin + lin / 2
            return (
              <g key={b.rotulo}>
                <text x={0} y={yc + 4} fontSize="13" fontWeight={b.total ? 600 : 400} fill="var(--texto)">{b.rotulo.length > 21 ? b.rotulo.slice(0, 20) + '.' : b.rotulo}</text>
                <rect x={x1} y={yc - 10} width={w} height={20} rx={3} fill={corDe(b)}><title>{b.rotulo}: {txt(b.valor)}</title></rect>
                {barras[i + 1] && <line x1={xh(b.ate)} x2={xh(b.ate)} y1={yc + 10} y2={yc + lin - 10} stroke="var(--texto3)" strokeDasharray="2 2" />}
                <text x={L} y={yc + 4} textAnchor="end" fontSize="13" fontWeight="600" fill="var(--texto)" style={{ fontVariantNumeric: 'tabular-nums' }}>{rotuloValor(b)}</text>
              </g>
            )
          })}
        </svg>
      {cortado && <p className="cascata-nota">Barras de total cortadas na base para os degraus aparecerem.</p>}
      </div>
    )
  }
  const mt = 28, mb = 42, ml = 8, mr = 8
  const util = L - ml - mr, n = barras.length, larg = Math.min(110, (util / n) * 0.62)
  const y = (v: number) => mt + ((topo - Math.max(v, base)) / (topo - base || 1)) * (altura - mt - mb)
  const cx = (i: number) => ml + ((i + 0.5) * util) / n
  return (
    <div ref={caixa} className="cascata">
      <svg width={L} height={altura} viewBox={`0 0 ${L} ${altura}`} role="img" aria-labelledby={`${id}t`}>
        <title id={`${id}t`}>{titulo}. {resumo}</title>
        <line x1={ml} x2={L - mr} y1={y(0)} y2={y(0)} stroke="var(--linha)" />
        {barras.map((b, i) => {
          const y1 = y(Math.max(b.de, b.ate)), h = Math.max(2, Math.abs(y(b.de) - y(b.ate)))
          const cor = corDe(b)
          const prox = barras[i + 1]
          return (
            <g key={b.rotulo}>
              <rect x={cx(i) - larg / 2} y={y1} width={larg} height={h} rx={3} fill={cor}><title>{b.rotulo}: {txt(b.valor)}</title></rect>
              {cortado && b.total && <path d={`M${cx(i) - larg / 2 - 3} ${y(0) - 14}l${larg + 6} -8v6l${-larg - 6} 8z`} fill="var(--sup)" />}
              {prox && <line x1={cx(i) + larg / 2} x2={cx(i + 1) - larg / 2} y1={y(b.ate)} y2={y(b.ate)} stroke="var(--texto3)" strokeDasharray="3 3" />}
              <text x={cx(i)} y={y1 - 8} textAnchor="middle" fontSize="16" fontWeight="700" fill="var(--texto)">{rotuloValor(b)}</text>
              <text x={cx(i)} y={altura - mb + 20} textAnchor="middle" fontSize="14" fontWeight={b.total ? 600 : 400} fill="var(--texto)">{b.rotulo.split(' ').reduce<string[]>((l, p) => { const u = l[l.length - 1]; if (u !== undefined && (u + ' ' + p).length <= 16) l[l.length - 1] = u + ' ' + p; else l.push(p); return l }, []).slice(0, 3).map((linha, k) => <tspan key={k} x={cx(i)} dy={k === 0 ? 0 : 14}>{linha}</tspan>)}</text>
            </g>
          )
        })}
      </svg>
      {cortado && <p className="cascata-nota">Barras de total cortadas na base para os degraus aparecerem.</p>}
    </div>
  )
}
