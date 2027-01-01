// A estrada da concessão: todos os anos do plano numa linha só. Arrastar o marcador troca o ano de toda a Visão geral.
import { reais } from './alertas'
import { useAlto, useLargura } from './largura'
import type { Marco } from './marcos'

const PINO = 60 // folga das pontas: 8 px da margem do controle mais 44 px do marcador, para o centro cair sobre o ano

/** Ligação reta entre os anos: curva suave criava ondas que não estão nos dados. */
const curva = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('')

export function Estrada({ anoInicial, receita, ebitda, marcos, ano, aoMudar }: { anoInicial: number; receita: number[]; ebitda: number[]; marcos: Marco[]; ano: number; /** Sem ela, a estrada é só desenho (capa da apresentação). */ aoMudar?: (a: number) => void }) {
  const { caixa, L } = useLargura()
  const n = receita.length, estreita = L < 720, alto = useAlto(236, aoMudar ? 470 : undefined), H = estreita ? 210 : alto, pista = H - 62, alt = 36, teto = estreita ? 16 : 64
  const x = (i: number) => PINO / 2 + (n > 1 ? (i * (L - PINO)) / (n - 1) : (L - PINO) / 2)
  const max = Math.max(...receita, 1), y = (v: number) => pista - 6 - (Math.max(0, v) / max) * (pista - 6 - teto)
  const topo = (s: number[]) => curva(s.map((v, i) => [x(i), y(v)] as [number, number])), morro = (s: number[]) => `${topo(s)}L${x(n - 1)} ${pista}L${x(0)} ${pista}Z`
  const decadas = estreita && n >= 20, passo = decadas ? 10 : Math.max(1, Math.ceil(n / Math.max(2, Math.floor((L - PINO) / 58))))
  // Placas em duas fileiras; a que não couber em nenhuma não é desenhada.
  const ate = [-99, -99]
  const placas = estreita ? [] : marcos.map((m) => {
    const px = x(Math.min(n - 1, Math.max(0, Math.floor(m.t) - anoInicial))), larg = m.rot.length * 6.7 + 58, fim = px + larg > L, de = fim ? px - larg : px, fila = ate.findIndex((a) => de > a + 8)
    if (fila >= 0) ate[fila] = de + larg
    return { ...m, px, fim, fila }
  })
  return (
    <div className="estrada" ref={caixa} style={{ height: H }}>
      <svg width={L} height={H} viewBox={`0 0 ${L} ${H}`} aria-hidden="true">
        <path d={morro(receita)} className="es-receita" /><path d={topo(receita)} className="es-receita-l" />
        <path d={morro(ebitda)} className="es-ebitda" /><path d={topo(ebitda)} className="es-ebitda-l" />
        {n > 1 && ([[receita, ''], [ebitda, 'turq']] as const).map(([s, c]) => <text key={c} x={x(n - 1) - 7} y={y(s[n - 1]) - 4} textAnchor="end" className={`es-fim ${c}`}>{reais(s[n - 1]).replace('R$ ', '')}</text>)}
        {placas.map((m) => m.fila >= 0 && <line key={m.rot} x1={m.px} x2={m.px} y1={m.fila * 28 + 20} y2={pista} className="es-poste"><title>{Math.floor(m.t)}: {m.rot}</title></line>)}
        <rect x="0" y={pista} width={L} height={alt} className="es-pista" />
        <line x1="0" x2={L} y1={pista + alt / 2} y2={pista + alt / 2} className="es-faixa" />
        <line x1="0" x2={x(ano)} y1={pista + alt / 2} y2={pista + alt / 2} className="es-faixa andada" />
        <line x1={x(ano)} x2={x(ano)} y1={y(receita[ano])} y2={pista} className="es-guia" />
        <circle cx={x(ano)} cy={y(receita[ano])} r="5" className="es-ponto" /><circle cx={x(ano)} cy={y(ebitda[ano])} r="5" className="es-ponto turq" />
        {receita.map((_, i) => ((n - 1 - i) % passo === 0 || i === ano || (decadas && i === 0)) && (i === ano || (Math.abs(x(i) - x(ano)) >= (ano === 0 || ano === n - 1 ? 58 : 46) && (i === n - 1 || x(n - 1) - x(i) >= 56))) && <text key={i} x={x(i)} y={H - 6} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'} className={i === ano ? 'atual' : ''}>{anoInicial + i}</text>)}
      </svg>
      {placas.map((m) => m.fila >= 0 && <span key={m.rot} className={`es-placa ${m.fim ? 'fim' : ''}`} style={{ top: m.fila * 28, ...(m.fim ? { right: L - m.px } : { left: m.px }) }}><b>{Math.floor(m.t)}</b> {m.rot}</span>)}
      {aoMudar && <input type="range" min={0} max={n - 1} step={1} value={ano} disabled={n < 2} onChange={(e) => aoMudar(Number(e.target.value))} style={{ top: pista + alt / 2 - 22 }}
        aria-label="Ano da concessão" aria-valuetext={`${anoInicial + ano}: receita de ${reais(receita[ano])}, EBITDA de ${reais(ebitda[ano])}`} />}
    </div>)
}
