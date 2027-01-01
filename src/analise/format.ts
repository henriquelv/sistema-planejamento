/** Mantém R$, número e unidade na mesma linha. */
export const semQuebra = (t: string) => t.replace(/R\$ /g, 'R$\u00a0').replace(/(\d) (mi|bi|mil)\b/g, '$1\u00a0$2')

const cache = new Map<number, Intl.NumberFormat>()
function nf(dec: number) {
  let f = cache.get(dec)
  if (!f) { f = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec }); cache.set(dec, f) }
  return f
}
/** Só arredonda na exibição (RNF-06). Evita mostrar "-0". */
export function fmt(n: number | null | undefined, dec = 0): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '-'
  const v = Math.abs(n) < 0.5 * Math.pow(10, -dec) ? 0 : n
  return nf(dec).format(v).replace('-', '−')
}
export function fmtPct(n: number | null | undefined, dec = 1): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '-'
  return `${fmt(n * 100, dec)}%`
}
/** Valores grandes em R$ milhões ou bilhões, para os indicadores. */
export function fmtCompacto(milhares: number): { v: string; u: string } {
  const a = Math.abs(milhares)
  if (a < 0.5) return { v: '0', u: '' } // zero não tem unidade
  const limpo = (t: string) => t.replace(/,0+$/, '')
  if (a >= 999_950) return { v: limpo(fmt(milhares / 1e6, 2)), u: 'bi' }
  if (a >= 999.5) return { v: limpo(fmt(milhares / 1e3, 1)), u: 'mi' }
  return { v: fmt(milhares, 0), u: 'mil' }
}
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
export const mesCurto = (i: number, anoInicial: number) => `${MESES[i % 12]}/${String((anoInicial + Math.floor(i / 12)) % 100).padStart(2, '0')}`
export const mesLongo = (i: number, anoInicial: number) => `${MESES[i % 12]} de ${anoInicial + Math.floor(i / 12)}`
export const nomeMes = (m: number) => MESES[m]
/** Lê "1.234,56", "12.000" (doze mil) ou "1234.56" digitado pelo usuário. Devolve null se inválido. */
export function lerNumero(txt: string): number | null {
  const t = txt.trim().replace(/\s/g, '').replace('−', '-')
  if (!t) return null
  const n = t.includes(',') || /^-?[1-9]\d{0,2}(\.\d{3})+$/.test(t) ? Number(t.replace(/\./g, '').replace(',', '.')) : Number(t)
  return Number.isFinite(n) ? n : null
}
export const csvEscapar = (s: string | number) => `"${String(s).replace(/"/g, '""')}"`

/** Data e hora no padrão do Brasil: 29/12/2026 às 21:48. */
export function dataHora(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '-' // texto de um arquivo adulterado não chega à tela
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} às ${p(d.getHours())}:${p(d.getMinutes())}`
}

/** "2026-01" vira "jan/2026". */
export function anoMesLegivel(am: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(am)
  return m ? `${MESES[Number(m[2]) - 1]}/${m[1].slice(2)}` : '-' // mmm/aa, o mesmo formato das colunas de mês
}
