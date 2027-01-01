// Maquete 3D: uma câmera (isométrica), uma luz (alto à esquerda), um acabamento (fosco) e oito materiais.
// Cinza é cenário. Azul e ciano são ativos da concessão. Âmbar é obra em andamento.
import { esc } from './pecas'

const C = Math.cos(Math.PI / 6), S = 0.5
export type P3 = [number, number, number]
/** Câmera única: x desce para a direita, y desce para a esquerda, z sobe. */
export const projetar = ([x, y, z]: P3): [number, number] => [(x - y) * C, (x + y) * S - z]
const MAT = {
  concreto: ['#f4f6fa', '#d3dae6', '#b1bccf'], branco: ['#ffffff', '#e3e8f1', '#c3ccdb'], terreno: ['#dbe2ed', '#b4bfd2', '#96a4bd'],
  asfalto: ['#46557a', '#333f60', '#26304c'], marinho: ['#1f449c', '#0a2a72', '#021a54'], azul: ['#3f80ff', '#0056ff', '#0040c0'],
  ciano: ['#62e6fd', '#00d5fb', '#00a5c6'], ambar: ['#ffbd5e', '#ffa30f', '#d07f00'], vidro: ['#7fb6e8', '#3b6fb5', '#234c8c'],
} as const
export type Material = keyof typeof MAT
type Dir = 'x' | 'y'
const num = (v: number) => Math.round(v * 100) / 100

/** Junta as faces de uma cena e devolve na ordem certa: sombra no chão, depois do fundo para a frente. */
export class Cena {
  private chao: string[] = []; private sombras: string[] = []; private objetos: { k: number; s: string }[] = []
  private x0 = Infinity; private y0 = Infinity; private x1 = -Infinity; private y1 = -Infinity
  private u: number
  constructor(u: number) { this.u = u }
  pt(p: P3) { const [a, b] = projetar(p), x = a * this.u, y = b * this.u; this.x0 = Math.min(this.x0, x); this.x1 = Math.max(this.x1, x); this.y0 = Math.min(this.y0, y); this.y1 = Math.max(this.y1, y); return `${num(x)},${num(y)}` }
  face(ps: P3[], cor: string) { return `<polygon points="${ps.map((p) => this.pt(p)).join(' ')}" fill="${cor}" stroke="${cor}" stroke-width=".5" stroke-linejoin="round"/>` }
  plano(ps: P3[], cor: string) { this.chao.push(this.face(ps, cor)) }
  solto(k: number, s: string) { this.objetos.push({ k, s }) }
  caixa(x: number, y: number, z: number, w: number, d: number, h: number, m: Material, sombra = true, k = x + w / 2 + y + d / 2 + z * 0.9) {
    const [t, e, r] = MAT[m], X = x + w, Y = y + d, Z = z + h
    this.objetos.push({ k, s: this.face([[x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]], e) + this.face([[X, y, z], [X, Y, z], [X, Y, Z], [X, y, Z]], r) + this.face([[x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]], t) })
    if (sombra) { const b: [number, number][] = []; for (const q of [z, Z]) for (const [a, c] of [[x, y], [X, y], [X, Y], [x, Y]]) b.push([a + q * 0.55, c - q * 0.3]); this.sombras.push(this.face(casco(b).map(([a, c]) => [a, c, 0]), '#021a54')) }
  }
  /** Cilindro em pé (pilar, cone com topo menor, copa de árvore). */
  cilindro(x: number, y: number, z: number, r: number, h: number, m: Material, topo = r, k = x + y + z * 0.9) {
    const [t, e, d] = MAT[m], [cx, cy] = projetar([x, y, z]), [, ty] = projetar([x, y, z + h]), u = this.u, rx = (q: number) => q * 1.22 * u, ry = (q: number) => q * 0.71 * u
    this.pt([x, y, z]); this.pt([x, y, z + h])
    this.objetos.push({ k, s: `<path d="M${num(cx * u - rx(r))} ${num(cy * u)}A${num(rx(r))} ${num(ry(r))} 0 0 0 ${num(cx * u + rx(r))} ${num(cy * u)}L${num(cx * u + rx(topo))} ${num(ty * u)}L${num(cx * u - rx(topo))} ${num(ty * u)}Z" fill="${e}"/><path d="M${num(cx * u)} ${num(cy * u + ry(r))}A${num(rx(r))} ${num(ry(r))} 0 0 0 ${num(cx * u + rx(r))} ${num(cy * u)}L${num(cx * u + rx(topo))} ${num(ty * u)}L${num(cx * u)} ${num(ty * u + ry(topo))}Z" fill="${d}"/>${topo > 0.01 ? `<ellipse cx="${num(cx * u)}" cy="${num(ty * u)}" rx="${num(rx(topo))}" ry="${num(ry(topo))}" fill="${t}"/>` : ''}` })
  }
  svg(rotulo: string, folga = 14, extra = '') {
    const [x, y, w, h] = [this.x0 - folga, this.y0 - folga, this.x1 - this.x0 + folga * 2, this.y1 - this.y0 + folga * 2]
    return { html: `<svg class="maquete" viewBox="${num(x)} ${num(y)} ${num(w)} ${num(h)}" role="img" aria-label="${esc(rotulo)}">${this.chao.join('')}<g opacity=".17">${this.sombras.join('')}</g>${this.objetos.sort((a, b) => a.k - b.k).map((o) => o.s).join('')}${extra}</svg>`, x, y, w, h }
  }
  posicao(p: P3): [number, number] { const [a, b] = projetar(p); return [a * this.u, b * this.u] }
}
function casco(p: [number, number][]) { // cadeia monótona de Andrew
  const o = [...p].sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (a: number[], b: number[], c: number[]) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
  const meia = (l: [number, number][]) => { const r: [number, number][] = []; for (const q of l) { while (r.length > 1 && cr(r[r.length - 2], r[r.length - 1], q) <= 0) r.pop(); r.push(q) } r.pop(); return r }
  return [...meia(o), ...meia(o.reverse())]
}

/** Modelo num ponto da estrada. `dir` é o sentido da pista; a mesma peça serve para os dois. */
function lugar(c: Cena, ox: number, oy: number, s: number, dir: Dir) {
  return {
    cx: (x: number, y: number, z: number, w: number, d: number, h: number, m: Material, sombra = true, dk = 0) => { const [X, Y, W, D] = dir === 'x' ? [ox + x * s, oy + y * s, w * s, d * s] : [ox + y * s, oy + x * s, d * s, w * s]; c.caixa(X, Y, z * s, W, D, h * s, m, sombra, X + W / 2 + Y + D / 2 + z * s * 0.9 + dk) },
    ci: (x: number, y: number, z: number, r: number, h: number, m: Material, topo?: number) => { const [X, Y] = dir === 'x' ? [ox + x * s, oy + y * s] : [ox + y * s, oy + x * s]; c.cilindro(X, Y, z * s, r * s, h * s, m, topo === undefined ? undefined : topo * s) },
  }
}
type Lugar = ReturnType<typeof lugar>

const carro = (q: Lugar, x: number, y: number, m: Material = 'branco') => { q.cx(x, y, 0.05, 0.74, 0.34, 0.15, m); q.cx(x + 0.16, y + 0.03, 0.2, 0.4, 0.28, 0.13, 'vidro', false); q.cx(x + 0.2, y + 0.04, 0.33, 0.32, 0.26, 0.02, m, false) }
const caminhao = (q: Lugar, x: number, y: number, m: Material = 'azul') => { q.cx(x, y, 0.08, 1.25, 0.4, 0.56, 'branco'); q.cx(x + 1.31, y + 0.02, 0.08, 0.34, 0.36, 0.42, m); q.cx(x + 1.5, y + 0.05, 0.3, 0.16, 0.3, 0.14, 'vidro', false, 0.1) }
const arvore = (q: Lugar, x: number, y: number, h = 0.6) => { q.ci(x, y, 0, 0.035, h * 0.3, 'asfalto'); q.ci(x, y, h * 0.25, 0.19, h, 'terreno', 0.01) }

/** Praça de pedágio: quatro cabines, cobertura azul e filete ciano. Pista de 3,2 de largura centrada em y = 1,6. */
function praca(q: Lugar) {
  for (let i = 0; i < 5; i++) {
    const y = -0.06 + i * 0.8
    q.cx(-1.1, y - 0.06, 0, 2.2, 0.18, 0.08, 'branco'); q.cx(-0.24, y - 0.07, 0.08, 0.48, 0.2, 0.26, 'marinho'); q.cx(-0.24, y - 0.07, 0.34, 0.48, 0.2, 0.28, 'vidro', false); q.cx(-0.26, y - 0.09, 0.62, 0.52, 0.24, 0.05, 'branco', false)
    if (i < 4) q.cx(0.5, y + 0.14, 0.3, 0.05, 0.5, 0.05, i === 1 ? 'ciano' : 'branco', false)
  }
  for (const y of [-0.2, 3.3]) q.cx(-0.06, y, 0, 0.12, 0.1, 1.5, 'concreto', false)
  q.cx(-0.6, -0.5, 1.5, 1.2, 4.2, 0.2, 'azul', true, 3.4); q.cx(-0.45, -0.35, 1.7, 0.9, 3.9, 0.05, 'marinho', false, 3.5); q.cx(0.6, -0.5, 1.55, 0.03, 4.2, 0.08, 'ciano', false, 3.6); q.cx(-0.6, 3.7, 1.55, 1.2, 0.03, 0.08, 'ciano', false, 3.6)
}
/** Pórtico do Free Flow: sem cabine, a leitura é feita pelas câmeras na viga. */
function portico(q: Lugar) {
  q.cx(-0.12, -0.45, 0, 0.24, 0.24, 1.75, 'concreto'); q.cx(-0.12, 3.42, 0, 0.24, 0.24, 1.75, 'concreto', true, 0.5)
  for (let i = 0; i < 4; i++) q.cx(-0.1, 0.25 + i * 0.8, 1.42, 0.2, 0.26, 0.17, 'ciano', false, 2)
  q.cx(-0.15, -0.5, 1.6, 0.3, 4.2, 0.24, 'azul', true, 2.4)
}
function obra(q: Lugar) {
  for (let i = 0; i < 6; i++) { const x = -1.9 + i * 0.72; q.cx(x - 0.1, 2.06, 0, 0.2, 0.2, 0.03, 'marinho', false); q.ci(x, 2.16, 0.03, 0.09, 0.34, 'ambar', 0.02) }
  for (const y of [2.5, 3.0]) q.cx(-0.5, y, 0, 1.1, 0.2, 0.2, 'asfalto') // esteiras
  q.cx(-0.4, 2.52, 0.2, 0.9, 0.66, 0.34, 'ambar', true, 0.3); q.cx(0.02, 2.56, 0.54, 0.4, 0.3, 0.36, 'vidro', false, 0.4); q.cx(-0.02, 2.53, 0.9, 0.48, 0.36, 0.04, 'ambar', false, 0.5)
  q.cx(0.5, 2.9, 0.45, 0.9, 0.13, 0.14, 'ambar', true, 0.5); q.cx(1.28, 2.88, 0.1, 0.14, 0.16, 0.42, 'ambar', false, 0.6); q.cx(1.2, 2.8, 0, 0.3, 0.32, 0.16, 'asfalto', true, 0.7)
}
function base(q: Lugar) {
  q.cx(-1.5, 0.1, 0, 1.9, 1.3, 0.85, 'branco'); q.cx(-1.56, 0.04, 0.85, 2.02, 1.42, 0.12, 'azul', false, 0.4)
  for (let i = 0; i < 3; i++) q.cx(-1.32 + i * 0.6, 1.4, 0.28, 0.42, 0.02, 0.34, 'vidro', false, 0.6)
  q.cx(-0.9, 0.5, 0.97, 0.06, 0.06, 0.7, 'concreto', false, 0.6); q.cx(-0.96, 0.44, 1.67, 0.18, 0.18, 0.1, 'ciano', false, 0.8)
}
function guincho(q: Lugar, x: number, y: number) { q.cx(x, y, 0.1, 1.3, 0.42, 0.1, 'marinho'); q.cx(x + 1.34, y + 0.01, 0.08, 0.38, 0.4, 0.44, 'ciano'); q.cx(x + 1.56, y + 0.04, 0.32, 0.17, 0.34, 0.14, 'vidro', false, 0.1); q.cx(x + 0.15, y + 0.04, 0.2, 0.68, 0.34, 0.14, 'branco', false, 0.1); q.cx(x + 0.3, y + 0.07, 0.34, 0.36, 0.28, 0.12, 'vidro', false, 0.2) }

const pista = (c: Cena, de: number, ate: number, y0 = 0, y1 = 3.2) => {
  c.plano([[de, y0 - 0.25, 0], [ate, y0 - 0.25, 0], [ate, y1 + 0.25, 0], [de, y1 + 0.25, 0]], '#c3ccdb'); c.plano([[de, y0, 0], [ate, y0, 0], [ate, y1, 0], [de, y1, 0]], '#3c4a6e')
  for (let k = 1; k < 4; k++) { const y = y0 + ((y1 - y0) * k) / 4; if (k === 2) c.plano([[de, y - 0.02, 0], [ate, y - 0.02, 0], [ate, y + 0.02, 0], [de, y + 0.02, 0]], '#ffffff'); else for (let x = de + 0.15; x < ate - 0.3; x += 0.7) c.plano([[x, y - 0.02, 0], [x + 0.35, y - 0.02, 0], [x + 0.35, y + 0.02, 0], [x, y + 0.02, 0]], '#dfe6f2') }
}
const laje = (c: Cena, a: number, b: number, d: number, e: number) => { const h = 0.32, [, l, r] = MAT.terreno; c.plano([[a, e, -h], [b, e, -h], [b, e, 0], [a, e, 0]], l); c.plano([[b, d, -h], [b, e, -h], [b, e, 0], [b, d, 0]], r); c.plano([[a, d, 0], [b, d, 0], [b, e, 0], [a, e, 0]], MAT.terreno[0]) }

export type Ativo = 'rodovia' | 'praca' | 'freeflow' | 'obra' | 'ponte' | 'base'
export const ATIVOS: Record<Ativo, string> = { rodovia: 'Rodovia', praca: 'Praça de pedágio', freeflow: 'Pórtico Free Flow', obra: 'Obra em andamento', ponte: 'Ponte e viaduto', base: 'Base e frota' }
export function ativo(qual: Ativo, u = 46) {
  const c = new Cena(u), q = lugar(c, 0, 0, 1, 'x')
  if (qual === 'ponte') {
    laje(c, -2.6, 2.6, -1.4, 4.6); c.plano([[-0.9, -1.4, 0], [0.9, -1.4, 0], [0.9, 4.6, 0], [-0.9, 4.6, 0]], '#3c4a6e'); for (let y = -1.2; y < 4.4; y += 0.7) c.plano([[-0.02, y, 0], [0.02, y, 0], [0.02, y + 0.35, 0], [-0.02, y + 0.35, 0]], '#dfe6f2')
    for (const x of [-1.55, 1.25]) for (const y of [0.35, 2.55]) q.cx(x, y, 0, 0.3, 0.3, 1.1, 'concreto')
    q.cx(-2.6, 0, 1.1, 5.2, 3.2, 0.2, 'concreto', true, 3); const z = 1.3
    c.solto(20, c.face([[-2.6, 0.2, z], [2.6, 0.2, z], [2.6, 3, z], [-2.6, 3, z]], '#3c4a6e') + c.face([[-2.6, 1.58, z], [2.6, 1.58, z], [2.6, 1.62, z], [-2.6, 1.62, z]], '#ffffff'))
    q.cx(-2.6, 0, z, 5.2, 0.1, 0.18, 'azul', false, 20); q.cx(-2.6, 3.1, z, 5.2, 0.1, 0.18, 'azul', false, 30); carro(lugar(c, 0, 0, 1, 'y'), 3.5, -0.62)
  } else if (qual === 'base') {
    laje(c, -2.2, 2.6, -0.6, 3.6); q.cx(-1.9, 1.75, 0, 4.2, 1.55, 0.02, 'concreto', false, -9); base(q); guincho(q, -0.1, 2.3); carro(q, -1.5, 2.3, 'branco'); arvore(q, 1.3, 0.1); arvore(q, 1.9, 0.5, 0.75); arvore(q, 1.1, 0.8, 0.5)
  } else {
    laje(c, -2.6, 2.6, -1, 4.2); pista(c, -2.6, 2.6)
    if (qual === 'praca') { praca(q); carro(q, -1.9, 0.26, 'branco'); caminhao(q, -2.5, 1.85, 'ciano'); carro(q, 1.5, 2.66, 'azul') }
    if (qual === 'freeflow') { portico(q); carro(q, -1.6, 0.26, 'branco'); caminhao(q, 0.3, 1.02, 'ciano'); carro(q, 1.1, 2.66, 'azul') }
    if (qual === 'obra') { c.plano([[-2.2, 2.05, 0], [2.3, 2.05, 0], [2.3, 3.45, 0], [-2.2, 3.45, 0]], '#a9b5ca'); obra(q); carro(q, -1.4, 0.26, 'branco'); carro(q, 0.9, 1.04, 'azul') }
    if (qual === 'rodovia') { carro(q, -2.1, 0.26, 'branco'); carro(q, 1.2, 1.04, 'azul'); caminhao(q, -1.1, 1.84, 'ciano'); carro(q, 1.5, 2.66, 'branco'); for (const [x, y] of [[-2, -0.7], [-0.6, -0.65], [0.9, -0.75], [2.1, -0.65], [-1.4, 3.85], [1.8, 3.85]]) arvore(q, x, y) }
  }
  return c.svg(ATIVOS[qual]).html
}

export interface PontoMapa { id: string; tipo: 'praca' | 'freeflow' | 'obra' | 'base'; x: number; y: number }
/** Mapa esquemático: a rodovia em ziguezague, com uma peça por trecho. A distância real entra quando houver o quilômetro de cada praça. */
export function mapa(trechos: { id: string; tipo: PontoMapa['tipo'] }[], u = 36) {
  const c = new Cena(u), Lt = 7.4, raio = 2.5, centro: { x: number; y: number; tx: number; ty: number }[] = [], pts: [number, number][] = [[0, 0]]
  trechos.forEach((_, i) => { const [x, y] = pts[pts.length - 1]; pts.push(i % 2 ? [x, y - Lt] : [x + Lt, y]) })
  pts.forEach(([x, y], i) => {
    if (i === 0 || i === pts.length - 1) { const d = i ? (i % 2 ? [1, 0] : [0, -1]) : [1, 0]; centro.push({ x, y, tx: d[0], ty: d[1] }); return }
    const vira = i % 2 === 1 // de +x para -y; senão de -y para +x
    for (let k = 0; k <= 10; k++) { const t = (k / 10) * (Math.PI / 2); centro.push(vira ? { x: x - raio + raio * Math.sin(t), y: y - raio + raio * Math.cos(t), tx: Math.cos(t), ty: -Math.sin(t) } : { x: x + raio - raio * Math.cos(t), y: y + raio - raio * Math.sin(t), tx: Math.sin(t), ty: -Math.cos(t) }) }
  })
  const lado = (m: number) => centro.map((p) => [p.x - p.ty * m, p.y + p.tx * m] as [number, number]), fita = (m: number, z: number): P3[] => [...lado(m), ...lado(-m).reverse()].map(([x, y]) => [x, y, z])
  const h = 0.5, [topo, esq, dir] = MAT.terreno
  for (const m of [2.15, -2.15]) { const l = lado(m); for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]]; c.plano([[...a, -h], [...b, -h], [...b, 0], [...a, 0]], Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]) ? esq : dir) } }
  const u0 = lado(2.15)[lado(2.15).length - 1], u1 = lado(-2.15)[lado(-2.15).length - 1]; c.plano([[...u0, -h], [...u1, -h], [...u1, 0], [...u0, 0]], trechos.length % 2 ? dir : esq)
  c.plano(fita(2.15, 0), topo); c.plano(fita(0.94, 0), '#c3ccdb'); c.plano(fita(0.82, 0), '#3c4a6e'); c.plano(fita(0.02, 0), '#ffffff')
  const pontos: PontoMapa[] = []
  let sem = 11; const rnd = () => { sem = (sem * 16807) % 2147483647; return sem / 2147483647 }
  trechos.forEach((t, i) => {
    const [x, y] = pts[i], emX = i % 2 === 0, meio = Lt / 2, e = 0.5, dirT: Dir = emX ? 'x' : 'y', ox = emX ? x + meio : x - 1.6 * e, oy = emX ? y - 1.6 * e : y - meio, q = lugar(c, ox, oy, e, dirT)
    if (t.tipo === 'praca') praca(q); else if (t.tipo === 'freeflow') portico(q); else if (t.tipo === 'obra') { const f = (a: number, b: number): P3 => (emX ? [ox + a * e, oy + b * e, 0] : [ox + b * e, oy + a * e, 0]); c.plano([f(-2.3, 2.0), f(2.3, 2.0), f(2.3, 3.5), f(-2.3, 3.5)], '#a9b5ca'); obra(q) } else { const b = emX ? lugar(c, x + meio, y - 1.85, e, 'x') : lugar(c, x + 1.0, y - meio, e, 'x'); base(b) }
    carro(q, -3.4, 0.26, 'branco'); carro(q, 2.2, 2.66, 'azul'); if (t.tipo !== 'obra') caminhao(q, 2.1, 1.02, 'ciano')
    for (let k = 0; k < 9; k++) { const a = -meio + 1.5 + rnd() * (Lt - 3), b = (rnd() < 0.5 ? -1 : 1) * (1.25 + rnd() * 0.65); if (Math.abs(a) < 1 && t.tipo === 'base') continue; arvore(lugar(c, emX ? x + meio + a : x + b, emX ? y + b : y - meio + a, 0.72, 'x'), 0, 0, 0.45 + rnd() * 0.4) }
    // A ponta do pino cai sobre a própria peça: a casa e a obra ficam ao lado da pista
    const alvo: P3 = t.tipo === 'base' ? (emX ? [x + meio, y - 1.85, 0.9] : [x + 0.4, y - meio, 0.5]) : t.tipo === 'obra' ? (emX ? [x + meio, y + 1.35, 0.5] : [x + 1.35 - 1.6 * e, y - meio, 0.5]) : [emX ? x + meio : x, emX ? y : y - meio, 1.25]
    const [px, py] = c.posicao(alvo); pontos.push({ id: t.id, tipo: t.tipo, x: px, y: py })
  })
  const r = c.svg('Mapa esquemático da rodovia', 20)
  return { html: r.html, pontos: pontos.map((p) => ({ ...p, x: (p.x - r.x) / r.w, y: (p.y - r.y) / r.h })), razao: r.w / r.h }
}
