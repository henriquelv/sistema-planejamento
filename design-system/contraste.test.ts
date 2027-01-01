import tokens from './tokens.css?raw'
import { describe, expect, it } from 'vitest'

const css = tokens.replace(/\/\*[\s\S]*?\*\//g, '')
const papeis = (marca: string) => {
  const blocos = css.split('}'), bloco = blocos.find((b) => b.split('{')[0].includes(marca) && b.includes('--fundo:'))!
  return Object.fromEntries([...(blocos[0] + bloco).matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]))
}
type Rgb = [number, number, number]
const ler = (v: string): { c: Rgb; a: number } => {
  if (v.startsWith('#')) return { c: [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16)) as Rgb, a: 1 }
  const n = v.match(/[\d.]+/g)!.map(Number)
  return { c: n.slice(0, 3) as Rgb, a: n[3] ?? 1 }
}
const lum = (c: Rgb) => { const [r, g, b] = c.map((x) => x / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
const razao = (a: Rgb, b: Rgb) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
const sobre = (v: string, fundo: Rgb): Rgb => { const { c, a } = ler(v); return c.map((x, i) => x * a + fundo[i] * (1 - a)) as Rgb }

// Texto pede 4,5:1. Borda de controle, foco e marca de gráfico pedem 3:1.
const TEXTO: [string, string[]][] = [
  ['texto', ['fundo', 'sup', 'sup-2', 'vidro-solido']], ['texto-2', ['fundo', 'sup', 'sup-2', 'vidro-solido']], ['acao-texto', ['acao', 'acao-aperta']], ['acao-2', ['sup', 'acao-2-aperta']],
  ['sel-texto', ['sel']], ['perigo-texto', ['perigo', 'perigo-aperta']], ['dif-bom', ['sup', 'sup-2']], ['dif-ruim', ['sup', 'sup-2']],
  ['ok-texto', ['ok']], ['nao-texto', ['nao']], ['trava-texto', ['trava']],
]
const GRAFICO: [string, string[]][] = [['borda', ['sup', 'sup-2']], ['foco', ['fundo', 'sup']], ['s-real', ['sup']], ['s-base', ['sup']], ['s-sim', ['sup']], ['cat-1', ['sup']], ['cat-2', ['sup']]]

describe.each([['claro', '[data-superficie="claro"]'], ['marinho', '[data-superficie="marinho"]'], ['azul', '[data-superficie="azul"]']])('contraste na superfície %s', (_, marca) => {
  const p = papeis(marca)
  const conferir = (pares: [string, string[]][], minimo: number) => pares.flatMap(([f, fundos]) => fundos.map((b) => ({ par: `${f} sobre ${b}`, r: razao(ler(p[f]).c, ler(p[b]).c) }))).filter((x) => x.r < minimo).map((x) => `${x.par}: ${x.r.toFixed(2)}`)
  it('todo texto passa de 4,5:1', () => expect(conferir(TEXTO, 4.5)).toEqual([]))
  it('todo controle e toda marca de gráfico passam de 3:1', () => expect(conferir(GRAFICO, 3)).toEqual([]))
  // Verde e vermelho são sempre os da marca: onde o fundo é escuro, quem garante a leitura é o branco em volta, nunca um tom claro da cor.
  it('verde e vermelho não mudam de tom', () => expect([p.favor, p.desfavor, p.perigo]).toEqual(['#087a3f', '#c4231c', '#c4231c']))
  it('toda marca verde ou vermelha se separa do fundo, pela cor ou pelo contorno', () => {
    for (const cor of [p.favor, p.desfavor]) expect(Math.max(razao(ler(cor).c, ler(p.sup).c), p.contorno === 'transparent' ? 0 : razao(ler(p.contorno).c, ler(p.sup).c))).toBeGreaterThanOrEqual(3)
  })
  it('a seta da variação e o botão Excluir se leem sobre o próprio fundo', () => {
    const chao = (v: string) => (v === 'transparent' ? p.sup : v)
    for (const [cor, fundo] of [[p.favor, p.chip], [p.desfavor, p.chip], [p.vermelho, p['perigo-2-fundo']], [p.vermelho, p['perigo-2-aperta']]]) expect(razao(ler(cor).c, ler(chao(fundo)).c)).toBeGreaterThanOrEqual(4.5)
  })
  it('o texto do vidro se lê sobre o pior fundo possível', () => {
    const t = ler(p['vidro-texto']).c, r = ([[255, 255, 255], [2, 26, 84]] as Rgb[]).map((f) => razao(t, sobre(p.vidro, f)))
    expect(Math.min(...r)).toBeGreaterThanOrEqual(4.5)
  })
})

it('âmbar só leva texto marinho', () => {
  const raiz = Object.fromEntries([...css.matchAll(/--(ambar|marinho|branco):\s*([^;]+);/g)].map((m) => [m[1], ler(m[2].trim()).c]))
  expect(razao(raiz.marinho, raiz.ambar)).toBeGreaterThanOrEqual(4.5)
  expect(razao(raiz.branco, raiz.ambar)).toBeLessThan(3)
})
