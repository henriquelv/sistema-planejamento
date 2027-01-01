// Gráficos da Rota Mogiana em SVG. Recebem números prontos do motor e só desenham; nenhum cálculo de negócio mora aqui.
import { esc, el } from './pecas'
import { ic } from './icones'

let n = 0
const id = () => `g${++n}`
/** Desenha na largura real do lugar e redesenha quando ela muda: letra de gráfico nunca encolhe por escala. */
export function montar(lugar: HTMLElement, desenhar: (w: number) => string, ligar?: (lugar: HTMLElement, w: number) => void) {
  lugar.classList.add('rm-graf')
  let antes = 0
  const pintar = (w = lugar.clientWidth) => { if (w < 40) return; antes = w; lugar.innerHTML = desenhar(w); ligar?.(lugar, w) }
  new ResizeObserver(([e]) => { const w = Math.round(e.contentRect.width); if (w !== antes) pintar(w) }).observe(lugar)
  pintar()
  return () => pintar(antes || lugar.clientWidth)
}
/** Cor cheia da marca com o contorno que a separa do fundo escuro. */
const marcaDe = (bom: boolean) => `fill="var(--${bom ? 'favor' : 'desfavor'})" stroke="var(--contorno)" stroke-width="1.5"`
const r1 = (v: number) => Math.round(v * 10) / 10
/** Largura do texto mais comprido, estimada pelo número de letras; `letra` é a média em pixels na fonte usada. */
export const maisLargo = (textos: string[], letra: number) => Math.max(0, ...textos.map((t) => t.length)) * letra
/** Hachura: em todo o sistema quer dizer uma coisa só, "projetado, ainda não aconteceu". */
const hachura = (nome: string, cor: string, passo = 7, op = 1) => `<pattern id="${nome}" width="${passo}" height="${passo}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1.6" height="${passo}" fill="${cor}" opacity="${op}"/></pattern>`

/** Escala com números redondos que cobre os dados. */
export function escala(min: number, max: number, alvo = 4) {
  const faixa = max - min || Math.abs(max) || 1, bruto = faixa / alvo, pot = 10 ** Math.floor(Math.log10(bruto)), m = bruto / pot
  const passo = (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * pot, de = Math.floor(min / passo + 1e-9) * passo, marcas: number[] = []
  for (let v = de; ; v += passo) { marcas.push(Math.abs(v) < passo / 1e6 ? 0 : v); if (v >= max - passo * 1e-9 || marcas.length > 24) break }
  return { min: de, max: marcas[marcas.length - 1], marcas }
}

/** Quais posições do eixo ganham nome: a última sempre, e nenhuma a menos de `cada` da vizinha. */
export const rotulosNoEixo = (n: number, cada: number) => new Set(Array.from({ length: n }, (_, i) => i).filter((i) => i === n - 1 || (i % cada === 0 && n - 1 - i >= cada)))
/** Onde a escala da cascata começa: acima de zero só quando todos os totais ficam longe dele e perto uns dos outros. */
export const pisoDaCascata = (mn: number, mx: number) => (mn > 0 && (mx - mn) / mx < 0.35 ? escala(mn - (mx - mn) * 1.6, mx).min : Math.min(0, mn))
/** Afasta alturas em ordem crescente até sobrar `vao` entre elas. */
export const afastar = (ys: number[], vao: number) => { const r = [...ys]; for (let i = 1; i < r.length; i++) r[i] = Math.max(r[i], r[i - 1] + vao); return r }

export interface DadosIntervalo { rotulos: string[]; valores: number[]; /** O orçado de cada ponto. Com ele, o trecho escolhido é somado e comparado com o orçado; sem ele, compara as duas pontas. */ base?: number[]; /** Quantos pontos já aconteceram; o resto é projeção. */ corte: number; fmt: (v: number) => string; eixo: (v: number) => string; titulo: string }
/** Linha com dois puxadores: a pessoa escolhe de onde até onde e lê a comparação na hora. */
export function intervalo(lugar: HTMLElement, dados: DadosIntervalo, inicio: [number, number], altura = 300) {
  let d = dados, [a, b] = inicio
  const P = { e: 62, d: 0, t: 26, b: 30 }
  const geo = (w: number) => {
    const todos = [...d.valores, ...(d.base ?? [])], s = escala(Math.min(0, ...todos), Math.max(0, ...todos), 3)
    P.e = Math.max(62, maisLargo(s.marcas.map(d.eixo), 7.4) + 8)
    const larg = w - P.e - P.d, y = (v: number) => P.t + (altura - P.t - P.b) * (1 - (v - s.min) / (s.max - s.min))
    return { s, x: (i: number) => P.e + (larg * (i + 0.5)) / d.valores.length, y, base: y(0) }
  }
  const desenhar = (w: number) => {
    const { s, x, y, base } = geo(w), h = id(), pts = d.valores.map((v, i) => `${r1(x(i))},${r1(y(v))}`), N = d.valores.length
    const trecho = (i: number, j: number) => pts.slice(i, j + 1).join(' '), area = (i: number, j: number) => j > i ? `${r1(x(i))},${base} ${trecho(i, j)} ${r1(x(j))},${base}` : ''
    const c = Math.max(0, Math.min(N - 1, d.corte - 1)), cada = Math.ceil(N / Math.max(2, Math.floor(w / Math.max(58, maisLargo(d.rotulos, 7.2) + 14)))), nomeados = rotulosNoEixo(N, cada)
    const puxador = (i: number, q: 'a' | 'b') => `<g class="puxador" data-q="${q}" role="slider" tabindex="0" aria-label="${q === 'a' ? 'Início' : 'Fim'} da comparação" aria-valuemin="0" aria-valuemax="${N - 1}" aria-valuenow="${i}" aria-valuetext="${esc(d.rotulos[i])}: ${esc(d.fmt(d.valores[i]))}" style="cursor:ew-resize;touch-action:none"><rect x="${x(i) - 22}" y="${P.t}" width="44" height="${altura - P.b - P.t}" fill="transparent"/><rect x="${x(i) - 5}" y="${P.t}" width="10" height="${altura - P.b - P.t}" fill="var(--texto)" opacity=".34"/><circle cx="${x(i)}" cy="${y(d.valores[i])}" r="8" fill="var(--texto)" stroke="var(--fundo)" stroke-width="3"/></g>`
    return `${w < 560 ? quadro(w) : ''}<svg width="${w}" height="${altura}" viewBox="0 0 ${w} ${altura}" role="group" aria-label="${esc(d.titulo)}"><defs>${hachura(h, 'var(--texto)', 7, 0.5)}</defs>
      ${s.marcas.filter((v) => v).map((v) => `<line x1="0" x2="${w}" y1="${y(v)}" y2="${y(v)}" stroke="var(--linha)"/>`).join('')}
      ${d.corte > 1 ? `<polygon points="${area(0, c)}" fill="var(--texto)" opacity=".16"/>` : ''}${c < N - 1 ? `<polygon points="${area(c, N - 1)}" fill="url(#${h})"/>` : ''}
      <polyline points="${trecho(0, c)}" fill="none" stroke="var(--texto)" stroke-width="2.5" stroke-linejoin="round"/><polyline points="${trecho(c, N - 1)}" fill="none" stroke="var(--texto)" stroke-width="2.5" stroke-dasharray="2 6" stroke-linecap="round" stroke-linejoin="round"/>
      <polyline points="${trecho(a, b)}" fill="none" stroke="var(--s-real)" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>
      ${d.base ? d.base.slice(0, d.corte).map((v, i, t) => `${i ? `<line x1="${r1(x(i - 1))}" y1="${r1(y(t[i - 1]))}" x2="${r1(x(i))}" y2="${r1(y(v))}" stroke="var(--texto)" stroke-width="1.5"/>` : ''}`).join('') + d.base.slice(0, d.corte).map((v, i) => `<circle cx="${r1(x(i))}" cy="${r1(y(v))}" r="4" fill="var(--fundo)" stroke="var(--texto)" stroke-width="1.5"/>`).join('') : ''}
      <line x1="0" x2="${w}" y1="${base}" y2="${base}" stroke="var(--texto)" opacity=".7"/>
      ${s.marcas.filter((v) => v).map((v) => `<text x="0" y="${y(v) - 7}">${esc(d.eixo(v))}</text>`).join('')}
      ${d.rotulos.map((t, i) => (nomeados.has(i) ? `<text x="${x(i)}" y="${altura - 8}" text-anchor="middle">${esc(t)}</text>` : '')).join('')}
      ${puxador(a, 'a')}${puxador(b, 'b')}</svg>${w < 560 ? '' : quadro(w)}`
  }
  const quadro = (w: number) => {
    const total = (s: number[]) => s.slice(a, b + 1).reduce((t, q) => t + q, 0), { x, y } = geo(w), [na, nb] = d.base ? ['Orçado', b < d.corte ? 'Realizado' : a < d.corte ? 'Previsto' : 'Projetado'] : [d.rotulos[a], d.rotulos[b]], [va, vb] = d.base ? [total(d.base), total(d.valores)] : [d.valores[a], d.valores[b]], v = vb - va, rel = va > 0 && vb >= 0 ? `${Math.abs((vb / va - 1) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1 })}%` : d.fmt(Math.abs(v)), L = Math.max(208, maisLargo([na + d.fmt(va), nb + d.fmt(vb), d.base ? `${d.rotulos[a]} a ${d.rotulos[b]}` : ''], 8.2) + 44), H = d.base ? 156 : 124, direita = x(b) + 18 + L <= w
    const esq = direita ? x(b) + 18 : Math.max(0, x(a) - 18 - L >= 0 ? x(a) - 18 - L : Math.min(w - L, x(b) - L - 18)), alto = Math.min(...d.valores.map((q, i) => (x(i) > esq - 20 && x(i) < esq + L + 20 ? y(q) : Infinity))) - H - 14, topo = Math.max(0, Math.min(altura - 30 - H, alto >= 0 ? alto : y(Math.max(d.valores[a], d.valores[b])) + 14)) // acima da curva quando cabe
    return `<div class="quadro${w < 560 ? ' faixa"' : `" style="left:${r1(esq)}px;top:${r1(topo)}px;width:${L}px"`} aria-live="polite">${d.base ? `<p class="trecho">${esc(`${d.rotulos[a]} a ${d.rotulos[b]}`)}</p>` : ''}<p><span>${esc(na)}</span><b>${esc(d.fmt(va))}</b></p><p class="var">${ic(v >= 0 ? 'sobe' : 'desce', 13)}${v >= 0 ? '+' : '−'}${esc(rel)}</p><p><span>${esc(nb)}</span><b>${esc(d.fmt(vb))}</b></p></div>`
  }
  const por = (q: 'a' | 'b', i: number) => { const N = d.valores.length; if (q === 'a') a = Math.max(0, Math.min(b - 1, i)); else b = Math.max(a + 1, Math.min(N - 1, i)) }
  const pintar = montar(lugar, desenhar, (l) => {
    l.querySelectorAll<SVGGElement>('.puxador').forEach((g) => {
      const q = g.dataset.q as 'a' | 'b'
      const refazer = () => { pintar(); lugar.querySelector<SVGGElement>(`.puxador[data-q="${q}"]`)!.focus({ preventScroll: true }) }
      g.onpointerdown = (e) => {
        e.preventDefault()
        const mover = (m: PointerEvent) => { const antes = q === 'a' ? a : b; por(q, Math.round(((m.clientX - lugar.getBoundingClientRect().left - P.e) / (lugar.clientWidth - P.e - P.d)) * d.valores.length - 0.5)); if ((q === 'a' ? a : b) !== antes) pintar() }
        const fim = () => { removeEventListener('pointermove', mover); removeEventListener('pointerup', fim); removeEventListener('pointercancel', fim) }
        addEventListener('pointermove', mover); addEventListener('pointerup', fim); addEventListener('pointercancel', fim)
      }
      g.onkeydown = (e) => { const p = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!p) return; e.preventDefault(); por(q, (q === 'a' ? a : b) + p); refazer() }
    })
  })
  return (novo: DadosIntervalo, ini: [number, number]) => { d = novo; [a, b] = ini; pintar() }
}

export interface Degrau { rotulo: string; valor: number; total?: boolean; /** Texto do que abre ao tocar; sem ele a barra não é botão. */ abre?: string; /** Se o efeito ajuda o resultado. Sem isso, positivo ajuda. */ ajuda?: boolean; /** Natureza do total: orçado é contorno, realizado é cheio. */ natureza?: 'orcado' | 'real' | 'projetado' }
/** Cascata. Quando os efeitos são pequenos perto dos totais, a escala é cortada e o corte aparece desenhado nas barras de total. */
export function cascata(lugar: HTMLElement, etapas: Degrau[], { fmt, titulo, altura = 320, aoAbrir }: { fmt: (v: number) => string; titulo: string; altura?: number; aoAbrir?: (i: number) => void }) {
  let soma = 0
  const faixas = etapas.map((e) => { if (e.total) { soma = e.valor; return [0, e.valor] as const } const de = soma; soma += e.valor; return [de, soma] as const })
  const pontas = faixas.flatMap(([a, b], i) => (etapas[i].total ? [b] : [a, b])), mx = Math.max(...pontas), mn = Math.min(...pontas)
  const piso = pisoDaCascata(mn, mx), corta = piso > 0, h = id(), defs = `<defs>${hachura(h, 'var(--s-real)', 6)}</defs>`
  return montar(lugar, (w) => {
    const N = etapas.length
    if (w < 560 || w / N < maisLargo(etapas.map(sinal), 7.6)) { // no celular, ou com degraus demais, a cascata deita: nome e valor em cima, barra embaixo
      const lin = 58, X = (v: number) => ((Math.max(v, piso) - piso) / (mx - piso)) * (w - 2)
      return `<svg width="${w}" height="${N * lin}" viewBox="0 0 ${w} ${N * lin}" role="group" aria-label="${esc(titulo)}">${defs}${etapas.map((e, i) => { const [a, b] = faixas[i], x = X(Math.min(a, b)), l = Math.max(3, Math.abs(X(b) - X(a))), y = i * lin; return `<g ${attr(e, i)}><rect x="0" y="${y}" width="${w}" height="${lin - 4}" fill="transparent"/><text class="forte${e.abre ? ' rm-abre-svg' : ''}" x="0" y="${y + 18}">${esc(e.rotulo)}</text><text class="forte" x="${w}" y="${y + 18}" text-anchor="end">${sinal(e)}</text><rect x="${r1(x)}" y="${y + 28}" width="${r1(l)}" height="18" rx="4" ${cor(e)}/></g>` }).join('')}</svg>${nota()}`
    }
    const P = { t: 34, b: Math.max(44, 28 + 16 * Math.max(...etapas.map((e) => quebrar(e.rotulo, w / N).length))) }, y = (v: number) => P.t + (altura - P.t - P.b) * (1 - (Math.max(v, piso) - piso) / (mx - piso)), passo = w / N, larg = Math.min(96, passo * 0.66)
    return `<svg width="${w}" height="${altura}" viewBox="0 0 ${w} ${altura}" role="group" aria-label="${esc(titulo)}">${defs}${etapas.map((e, i) => {
      const [a, b] = faixas[i], x = passo * i + (passo - larg) / 2, t = y(Math.max(a, b)), alt = Math.max(3, y(Math.min(a, b)) - t), chao = altura - P.b
      const onda = (dy: number, cor: string, esp: number, m: number) => `<path d="M${x - m} ${chao - 18 + dy}l${larg / 4 + m} -7 ${larg / 4} 7 ${larg / 4} -7 ${larg / 4 + m} 7" fill="none" stroke="${cor}" stroke-width="${esp}"/>`
      const corte = e.total && corta ? onda(0, 'var(--sup)', 6, 4) + (e.natureza === 'orcado' ? onda(-3, 'var(--s-base)', 2, 0) + onda(3, 'var(--s-base)', 2, 0) : '') : ''
      const liga = i < N - 1 ? `<line x1="${x + larg}" x2="${x + passo}" y1="${y(b)}" y2="${y(b)}" stroke="var(--borda)" stroke-dasharray="3 3"/>` : ''
      const palavras = quebrar(e.rotulo, passo)
      return `<g ${attr(e, i)}><rect x="${passo * i + 2}" y="0" width="${passo - 4}" height="${altura}" fill="transparent"/>${liga}<rect class="barra" x="${x}" y="${r1(t)}" width="${larg}" height="${r1(alt)}" rx="4" ${cor(e)}/>${corte}<text class="forte" x="${x + larg / 2}" y="${r1(t) - 10}" text-anchor="middle">${sinal(e)}</text>${palavras.map((p, k) => `<text x="${x + larg / 2}" y="${chao + 20 + k * 16}" text-anchor="middle"${sublinha(e)}>${esc(p)}</text>`).join('')}</g>`
    }).join('')}<line x1="0" x2="${w}" y1="${altura - P.b}" y2="${altura - P.b}" stroke="var(--borda)"/></svg>${nota()}`
  }, (l) => l.querySelectorAll<SVGGElement>('[role="button"]').forEach((g) => { const i = Number(g.dataset.i); g.onclick = () => aoAbrir?.(i); g.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); aoAbrir?.(i) } } }))
  function cor(e: Degrau) { return e.natureza === 'orcado' ? 'fill="var(--sup)" stroke="var(--s-base)" stroke-width="2.5"' : e.natureza === 'real' ? 'fill="var(--s-real)"' : e.natureza === 'projetado' ? `fill="url(#${h})" stroke="var(--s-real)" stroke-width="2"` : e.total ? 'fill="var(--s-base)"' : Math.abs(e.valor) < 0.05 ? 'fill="var(--borda)"' : marcaDe((e.ajuda ?? e.valor >= 0)) }
  function sublinha(e: Degrau) { return e.abre ? ' class="rm-abre-svg"' : '' }
  function sinal(e: Degrau) { return esc(e.total ? fmt(e.valor) : `${e.valor > 0 ? '+' : e.valor < 0 ? '−' : ''}${fmt(Math.abs(e.valor))}`) }
  function attr(e: Degrau, i: number) { return e.abre ? `role="button" tabindex="0" data-i="${i}" data-dica="${esc(e.abre)}" aria-label="${esc(e.rotulo)}: ${sinal(e)}. ${esc(e.abre)}"` : `data-dica="${esc(e.rotulo)}: ${sinal(e)}"` }
  function nota() { return corta ? `<p class="t-legenda t-2">Escala começa em ${esc(fmt(piso))}</p>` : '' }
}
function quebrar(t: string, larg: number) { const max = Math.max(8, Math.floor(larg / 7.4)), r: string[] = []; for (const p of t.split(' ')) { const u = r[r.length - 1]; if (u !== undefined && `${u} ${p}`.length <= max) r[r.length - 1] = `${u} ${p}`; else r.push(p) } return r.length > 3 ? [...r.slice(0, 2), `${r[2]}…`] : r }

export interface NoFluxo { id: string; nome: string; valor: number; col: number; tom?: 'forte' | 'base' | 'saida' }
/** Sankey: a espessura é o dinheiro. Cada faixa liga um nó à sua parte. */
export function fluxo(lugar: HTMLElement, nos: NoFluxo[], ligas: [string, string][], { fmt, titulo, altura = 400 }: { fmt: (v: number) => string; titulo: string; altura?: number }) {
  return montar(lugar, (w) => {
    const letra = w < 300 ? 12 : 13, cols = Math.max(...nos.map((x) => x.col)) + 1, fino = w < 640, rot = fino ? 124 : 190, barra = fino ? 10 : 14, folga = w < 300 ? 4 : fino ? 6 : 10, alto = fino ? 30 : 10, vao = 18, xs = (c: number) => (c * (w - rot - barra)) / (cols - 1)
    const maxNos = Math.max(...Array.from({ length: cols }, (_, c) => nos.filter((x) => x.col === c).length)), total = nos.filter((x) => x.col === 0).reduce((t, x) => t + x.valor, 0)
    const k = (altura - vao * (maxNos - 1) - 10 - alto) / total, pos = new Map<string, { x: number; y: number; h: number; sai: number }>()
    for (let c = 0; c < cols; c++) { let y = alto; for (const q of nos.filter((x) => x.col === c)) { const pai = ligas.find((l) => l[1] === q.id)?.[0], py = pai ? pos.get(pai)! : null, irmaos = pai ? ligas.filter((l) => l[0] === pai).map((l) => l[1]) : []; if (py && irmaos[0] === q.id && irmaos.length > 0) y = Math.max(y, py.y - (irmaos.length - 1) * 4); const h = Math.max(2, q.valor * k); pos.set(q.id, { x: xs(c), y, h, sai: y }); y += Math.max(h + vao, 36) } }
    const fim = Math.max(...[...pos.values()].map((p) => p.y + Math.max(p.h, p.h / 2 + 18))) + 6
    const corDe = (q: NoFluxo) => (q.tom === 'forte' ? 'var(--s-real)' : q.tom === 'base' ? 'var(--cat-2)' : 'var(--s-base)')
    const fitas = ligas.map(([de, para]) => { const a = pos.get(de)!, b = pos.get(para)!, q = nos.find((x) => x.id === para)!, y0 = a.sai; a.sai += b.h; const x0 = a.x + barra - 3, x1 = b.x + 3, m = (x0 + x1) / 2; /* 3 px por baixo da barra: sem fresta na emenda */ return `<path d="M${x0} ${r1(y0)}C${m} ${r1(y0)} ${m} ${r1(b.y)} ${x1} ${r1(b.y)}V${r1(b.y + b.h)}C${m} ${r1(b.y + b.h)} ${m} ${r1(y0 + b.h)} ${x0} ${r1(y0 + b.h)}Z" fill="${q.tom === 'forte' ? 'var(--s-real)' : 'var(--s-neutra)'}" opacity="${q.tom === 'forte' ? 1 : 0.62}" data-dica="${esc(q.nome)}: ${esc(fmt(q.valor))}"/>` }).join('')
    return `<svg width="${w}" height="${r1(fim)}" viewBox="0 0 ${w} ${r1(fim)}" role="img" aria-label="${esc(titulo)}">${fitas}${nos.map((q) => { const p = pos.get(q.id)!; if (fino && !q.col) return `<g data-dica="${esc(q.nome)}: ${esc(fmt(q.valor))}"><rect x="0" y="${r1(p.y)}" width="${barra}" height="${r1(p.h)}" rx="3" fill="${corDe(q)}"/><text class="forte" x="0" y="14">${esc(q.nome)} ${esc(fmt(q.valor))}</text></g>`; const meio = p.y + p.h / 2, dentro = q.col < cols - 1 && q.col > 0, tx = dentro && q.tom === 'forte' ? `x="${r1(p.x - folga - 2)}" text-anchor="end" style="fill:var(--sup)${fino ? `;font-size:${letra}px` : ''}"` : `x="${r1(p.x + barra + folga)}"${dentro && fino ? ` style="font-size:${letra}px"` : ''}`; return `<g data-dica="${esc(q.nome)}: ${esc(fmt(q.valor))}"><rect x="${p.x}" y="${r1(p.y)}" width="${barra}" height="${r1(p.h)}" rx="3" fill="${corDe(q)}"/><text class="forte" ${tx} y="${r1(meio) - (p.h < 24 && dentro ? 0 : 3)}">${esc(w < 300 && dentro ? fmt(q.valor).replace(/^R\$\s/, '') : fmt(q.valor))}</text><text ${tx} y="${r1(meio) + 14}">${esc(q.nome)}</text></g>` }).join('')}</svg>`
  })
}

/** Sensibilidade: o que cada premissa tira e põe no resultado, da mais forte para a mais fraca. */
export function tornado(lugar: HTMLElement, itens: { nome: string; passo: string; menos: number; mais: number }[], { fmt, titulo }: { fmt: (v: number) => string; titulo: string }) {
  const mx = Math.max(...itens.flatMap((i) => [Math.abs(i.menos), Math.abs(i.mais)])) || 1
  return montar(lugar, (w) => {
    const lin = 68, rot = Math.max(80, maisLargo(itens.flatMap((i) => [fmt(Math.abs(i.menos)), fmt(Math.abs(i.mais))]), 8.2) + 22), meio = w / 2, k = (w / 2 - rot) / mx
    return `<svg width="${w}" height="${itens.length * lin}" viewBox="0 0 ${w} ${itens.length * lin}" role="img" aria-label="${esc(titulo)}">${itens.map((t, i) => { const y = i * lin, b = (v: number) => { const l = Math.max(2, Math.abs(v) * k), neg = v < 0; return `<rect x="${neg ? r1(meio - l - 1) : meio + 1}" y="${y + 26}" width="${r1(l)}" height="18" rx="4" ${v === 0 ? 'fill="var(--borda)"' : marcaDe(!neg)}/><text class="forte" x="${neg ? r1(meio - l - 9) : r1(meio + l + 9)}" y="${y + 40}" text-anchor="${neg ? 'end' : 'start'}">${v ? esc((neg ? '−' : '+') + fmt(Math.abs(v))) : ''}</text>` }, [lo, hi] = [t.menos, t.mais].sort((p, q) => p - q); return `<g data-dica="${esc(`${t.nome} ${t.passo}: de ${lo ? '−' + fmt(Math.abs(lo)) : '0'} a +${fmt(Math.abs(hi))}`)}"><rect width="${w}" x="0" y="${y}" height="${lin}" fill="transparent"/><text x="${meio}" y="${y + 17}" text-anchor="middle"><tspan style="fill:var(--texto);font-weight:700">${esc(t.nome)}</tspan> ${esc(t.passo)}</text>${lo || hi ? b(lo) + b(hi) : `<text x="${meio}" y="${y + 40}" text-anchor="middle">não muda neste ano</text>`}</g>` }).join('')}</svg>`
  })
}

/** Leque de risco: faixa provável (50%) dentro da faixa larga (90%), com o plano por cima. */
export function leque(lugar: HTMLElement, anos: string[], faixas: { base: number; p: number[] }[], { fmt, eixo, titulo, altura = 300 }: { fmt: (v: number) => string; eixo: (v: number) => string; titulo: string; altura?: number }) {
  const s = escala(Math.min(0, ...faixas.map((f) => f.p[0])), Math.max(0, ...faixas.map((f) => f.p[4])), 4)
  return montar(lugar, (w) => {
    const largo = w >= 640, P = { t: 14, b: 28, d: largo ? 138 : 8 }, N = anos.length, x = (i: number) => 74 + ((w - 74 - P.d) * i) / (N - 1), y = (v: number) => P.t + (altura - P.t - P.b) * (1 - (v - s.min) / (s.max - s.min))
    const banda = (i: number, j: number) => `${faixas.map((f, k) => `${r1(x(k))},${r1(y(f.p[j]))}`).join(' ')} ${faixas.map((f, k) => `${r1(x(k))},${r1(y(f.p[i]))}`).reverse().join(' ')}`, nomeados = rotulosNoEixo(N, Math.ceil(N / Math.floor((w - 74 - P.d) / 54))), col = (w - 74 - P.d) / N
    // Na ponta, cada faixa diz o próprio nome; no celular não cabe e vale a legenda.
    const u = faixas[N - 1], nomes = [['9 em 10 casos', (y(u.p[3]) + y(u.p[4])) / 2], ['Plano', y(u.base)], ['Metade dos casos', (y(u.p[1]) + y(u.p[2])) / 2]].sort((a, b) => Number(a[1]) - Number(b[1])), alturas = afastar(nomes.map((q) => Number(q[1])), 18), h = id()
    return `<svg width="${w}" height="${altura}" viewBox="0 0 ${w} ${altura}" role="img" aria-label="${esc(titulo)}"><defs>${hachura(h, 'var(--s-real)')}</defs>${s.marcas.map((v) => `<line x1="74" x2="${w - P.d}" y1="${y(v)}" y2="${y(v)}" stroke="var(--linha)"/><text x="66" y="${y(v) + 4}" text-anchor="end">${esc(eixo(v))}</text>`).join('')}
      <polygon points="${banda(0, 4)}" fill="var(--s-neutra)"/><polygon points="${banda(1, 3)}" fill="var(--sup)"/><polygon points="${banda(1, 3)}" fill="url(#${h})" stroke="var(--s-real)" stroke-width="2"/><polyline points="${faixas.map((f, i) => `${r1(x(i))},${r1(y(f.base))}`).join(' ')}" fill="none" stroke="var(--sup)" stroke-width="7"/><polyline points="${faixas.map((f, i) => `${r1(x(i))},${r1(y(f.base))}`).join(' ')}" fill="none" stroke="var(--texto)" stroke-width="3"/>
      ${largo ? nomes.map(([t], i) => `<text x="${x(N - 1) + 12}" y="${r1(alturas[i] + 4)}" style="fill:var(--texto)">${t}</text>`).join('') : ''}${anos.map((a, i) => `${nomeados.has(i) ? `<text x="${x(i)}" y="${altura - 6}" text-anchor="${i === N - 1 && !largo ? 'end' : 'middle'}">${a}</text>` : ''}<rect x="${x(i) - col / 2}" y="0" width="${col}" height="${altura - P.b}" fill="transparent" data-dica="${esc(`${a}\nPlano ${fmt(faixas[i].base)}\nMetade dos casos ${fmt(faixas[i].p[1])} a ${fmt(faixas[i].p[3])}\n9 em 10 casos ${fmt(faixas[i].p[0])} a ${fmt(faixas[i].p[4])}`)}"/>`).join('')}</svg>
      ${largo ? '' : `<div class="rm-legenda" style="margin-top:12px"><span class="rm-natureza"><i class="plano"></i>Plano</span><span class="rm-natureza"><i class="projetado"></i>Metade dos casos</span><span class="rm-natureza"><i style="background:var(--s-neutra)"></i>9 em 10 casos</span></div>`}`
  })
}

export interface Coluna { rotulo: string; valor: number; /** Contorno de referência: o orçado do mês ou o que valia antes da mudança. */ base?: number; natureza: 'real' | 'orcado' | 'projetado' }
/** Colunas no tempo: o contorno é a referência e o miolo é o valor, na mesma régua. Devolve a função que troca os números. */
export function colunas(lugar: HTMLElement, itens: Coluna[], { fmt, titulo, nomeBase, antes, altura = 200 }: { fmt: (v: number) => string; titulo: string; /** O que o contorno quer dizer, para a dica. */ nomeBase: string; /** Palavra curta do contorno: quando só as pontas têm número, a ponta diz os dois. */ antes?: string; altura?: number }) {
  let d = itens
  const pintar = montar(lugar, (w) => {
    const h = id(), N = d.length, todos = d.flatMap((i) => [i.valor, i.base ?? i.valor]), mx = Math.max(0, ...todos), mn = Math.min(0, ...todos), passo = w / N, cabe = passo >= maisLargo(d.map((i) => fmt(i.valor)), 7.8) + 6, P = { t: antes && !cabe ? 42 : 24, b: 26 }, y = (v: number) => P.t + (altura - P.t - P.b) * (1 - (v - mn) / (mx - mn || 1)), larg = Math.min(72, passo * 0.78), miolo = larg * (d.some((i) => i.base !== undefined) ? 0.62 : 1)
    const nome = maisLargo(d.map((i) => i.rotulo), 7.6), nomeados = rotulosNoEixo(N, Math.ceil((nome + 10 + Math.max(0, (nome - passo) / 2)) / passo)), ret = (v: number, l: number, x: number, cor: string) => `<rect x="${r1(x - l / 2)}" y="${r1(Math.min(y(v), y(0)))}" width="${r1(l)}" height="${r1(Math.max(2, Math.abs(y(v) - y(0))))}" rx="${Math.min(4, l / 4)}" ${cor}/>`
    return `<svg width="${w}" height="${altura}" viewBox="0 0 ${w} ${altura}" role="img" aria-label="${esc(`${titulo}. ${d.map((i) => `${i.rotulo}: ${fmt(i.valor)}`).join('; ')}`)}"><defs>${hachura(h, 'var(--s-real)', 5)}</defs>${d.map((i, k) => {
      // O número da ponta passa por cima das colunas vizinhas: sobe até livrar a mais alta delas.
      const x = passo * (k + 0.5), ponta = k === 0 ? 'start' : 'end', fixo = cabe ? 'middle' : ponta, sob = Math.ceil((fmt(i.valor).length * 7.8) / passo), perto = cabe ? [i] : k ? d.slice(-sob) : d.slice(0, sob), cima = Math.min(y(0), ...perto.flatMap((q) => [y(q.valor), y(q.base ?? q.valor)]))
      // Dentro do contorno quando há folga: o número fica sobre a própria coluna, nunca sobre a de referência.
      const dentro = cabe && y(i.valor) - cima > 26, dois = !cabe && antes && i.base !== undefined && fmt(i.base) !== fmt(i.valor), xt = r1(cabe ? x : k ? w : 0)
      const meio = maisLargo([i.rotulo], 7.6) / 2, xr = Math.min(Math.max(x, meio), w - meio) // só sai do meio da coluna quando o nome passaria da borda
      return `<g data-dica="${esc(`${i.rotulo}\n${fmt(i.valor)}${i.base === undefined ? '' : `\n${nomeBase} ${fmt(i.base)}`}`)}"><rect x="${passo * k}" y="0" width="${passo}" height="${altura}" fill="transparent"/>${i.base === undefined ? '' : ret(i.base, larg, x, 'fill="none" stroke="var(--s-base)" stroke-width="1.5"')}${ret(i.valor, miolo, x, i.natureza === 'real' ? 'fill="var(--s-real)"' : i.natureza === 'orcado' ? 'fill="none" stroke="var(--s-base)" stroke-width="2"' : `fill="url(#${h})" stroke="var(--s-real)" stroke-width="1.5"`)}${cabe || k === 0 || k === N - 1 ? `<text class="forte${dentro ? ' dentro' : ''}" x="${xt}" y="${r1((dentro ? y(i.valor) : cima) - (dois ? 26 : 8))}" text-anchor="${fixo}">${esc(fmt(i.valor))}</text>${dois ? `<text x="${xt}" y="${r1(cima - 8)}" text-anchor="${fixo}">${esc(antes)} ${esc(fmt(i.base!))}</text>` : ''}` : ''}${nomeados.has(k) ? `<text x="${r1(xr)}" y="${altura - 6}" text-anchor="middle">${esc(i.rotulo)}</text>` : ''}</g>`
    }).join('')}<line x1="0" x2="${w}" y1="${r1(y(0))}" y2="${r1(y(0))}" stroke="var(--borda)"/></svg>`
  })
  return (novo: Coluna[]) => { d = novo; pintar() }
}

/** Régua de limite contratual: o trilho cheio é o lado permitido, o vazio é o proibido; o traço do limite se parte no trilho para não tapar o valor e, perto dele, fica só embaixo. */
export function regua(lugar: HTMLElement, { valor, limite, sinal, max, fmt, titulo }: { valor: number; limite: number; sinal: 'abaixo' | 'acima'; max: number; fmt: (v: number) => string; titulo: string }) {
  const fora = sinal === 'abaixo' ? valor < limite : valor > limite
  return montar(lugar, (w) => {
    const h = id(), x = (v: number) => Math.max(0, Math.min(1, v / max)) * w, xl = x(limite), xv = Math.max(13, Math.min(w - 13, x(valor))), y = 34, [pa, pb] = sinal === 'abaixo' ? [0, xl] : [xl, w], ancora = (p: number) => (p < 60 ? 'start' : p > w - 60 ? 'end' : 'middle')
    return `<svg width="${w}" height="82" viewBox="0 0 ${w} 82" role="img" aria-label="${esc(titulo)}: ${esc(fmt(valor))}, limite ${esc(fmt(limite))}, ${fora ? 'fora do limite' : 'dentro do limite'}"><defs><clipPath id="${h}c"><rect x="0" y="${y}" width="${w}" height="16" rx="8"/></clipPath></defs><g clip-path="url(#${h}c)"><rect x="0" y="${y}" width="${w}" height="16" fill="var(--s-neutra)"/><rect x="${pa}" y="${y}" width="${pb - pa}" height="16" fill="var(--sup)"/></g><rect x=".75" y="${y + 0.75}" width="${w - 1.5}" height="14.5" rx="7.2" fill="none" stroke="var(--borda)" stroke-width="1.5"/><path d="${Math.abs(xv - xl) > 44 ? `M${xl} ${y - 9}v8` : ''}M${xl} ${y + 17}v8" stroke="var(--texto)" stroke-width="3"/><circle cx="${xv}" cy="${y + 8}" r="12.5" fill="var(--sup)"/><circle cx="${xv}" cy="${y + 8}" r="9" ${marcaDe(!fora)}/><text x="${xl}" y="${y + 41}" text-anchor="${ancora(xl)}">${sinal === 'abaixo' ? 'Mínimo' : 'Máximo'} ${esc(fmt(limite))}</text><text class="forte" x="${xv}" y="${y - 12}" text-anchor="${ancora(xv)}">${esc(fmt(valor))}</text></svg>`
  })
}

/** Medidor em arco: quanto já se usou da folga até o máximo da escala. */
export function medidor(lugar: HTMLElement, { valor, limite, max, fmt, titulo }: { valor: number; limite: number; max: number; fmt: (v: number) => string; titulo: string }) {
  return montar(lugar, (w) => {
    const L = Math.min(w, 340), R = L / 2 - 18, cx = w / 2, cy = R + 20, esp = 30, ang = (v: number) => Math.PI * (1 - Math.max(0, Math.min(1, v / max))), pt = (v: number, r = R) => `${r1(cx + r * Math.cos(ang(v)))} ${r1(cy - r * Math.sin(ang(v)))}`
    const arco = (a: number, b: number) => `M${pt(a)}A${R} ${R} 0 0 1 ${pt(b)}`, [px, py] = pt(valor).split(' '), [lx, ly] = pt(limite, R - esp / 2 - 22).split(' ').map(Number)
    return `<svg width="${w}" height="${r1(cy + 26)}" viewBox="0 0 ${w} ${r1(cy + 26)}" role="img" aria-label="${esc(titulo)}: ${esc(fmt(valor))}; mínimo ${esc(fmt(limite))}"><path d="${arco(0, max)}" fill="none" stroke="var(--s-neutra)" stroke-width="${esp}"/><path d="${arco(0, valor)}" fill="none" stroke="var(--s-real)" stroke-width="${esp}"/><path d="M${pt(limite, R - esp / 2 - 6)}L${pt(limite, R + esp / 2 + 6)}" stroke="var(--texto)" stroke-width="3"/><text class="forte" x="${r1(lx)}" y="${r1(ly)}" text-anchor="middle">${esc(fmt(limite))}</text><circle cx="${px}" cy="${py}" r="${esp / 2 + 3}" fill="var(--s-real)"/><circle cx="${px}" cy="${py}" r="8" fill="var(--sup)"/><text x="${cx - R}" y="${cy + 20}" text-anchor="middle">0</text><text x="${cx + R}" y="${cy + 20}" text-anchor="middle">${esc(fmt(max))}</text></svg>`
  })
}

/** Colunas de uso: o contorno é o orçado do ano, o cheio é o realizado e o traço é onde o ano já chegou. */
export const colunasUso = (itens: { nome: string; parte: number; dica: string; tom: 1 | 2 }[], agora: number) => `<div class="rm-uso">${itens.map((i) => `<div data-dica="${esc(i.dica)}"><div class="tubo"><div class="dentro"><div class="nivel t${i.tom}" style="height:${Math.min(100, Math.max(2, i.parte * 100))}%"></div><b${i.parte < 0.2 ? ' class="fora"' : ''} style="bottom:${i.parte < 0.2 ? `calc(${i.parte * 100}% + 8px)` : `calc(${Math.min(100, i.parte * 100)}% - 34px)`}" >${Math.round(i.parte * 100)}%</b></div><span class="agora" style="bottom:${agora * 100}%"></span></div><span class="t-rotulo">${esc(i.nome)}</span></div>`).join('')}</div>`

/** Alterna entre o gráfico e a tabela com os mesmos números: obrigatório em todo gráfico. */
export function cartao({ pergunta, resposta, tabela, acao }: { pergunta: string; resposta: string; tabela: { cab: string[]; linhas: (string | number)[][] }; acao?: HTMLElement }) {
  const r = el(`<article class="rm-painel rm-cartao"><header><div><h3>${esc(pergunta)}</h3><p class="resposta">${esc(resposta)}</p></div><button type="button" class="rm-bt neutro pequeno" aria-pressed="false">${ic('tabela', 18)}Tabela</button></header><div class="desenho"></div><div class="rm-rola" hidden></div></article>`)
  if (acao) r.querySelector('header')!.after(acao)
  const b = r.querySelector('button')!, [des, tab] = [r.querySelector<HTMLElement>('.desenho')!, r.querySelector<HTMLElement>('.rm-rola')!]
  const pintarTabela = (t: typeof tabela) => { tab.innerHTML = tabelaHtml(t) }
  pintarTabela(tabela)
  b.onclick = () => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(v)); tab.hidden = !v; des.hidden = v }
  return { raiz: r, desenho: des, resposta: (t: string) => { r.querySelector('.resposta')!.textContent = t }, tabela: pintarTabela }
}
export const tabelaHtml = (t: { cab: string[]; linhas: (string | number)[][] }) => `<table class="rm-tabela"><thead><tr>${t.cab.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${t.linhas.map((l) => `<tr>${l.map((c, i) => (i ? `<td data-nome="${esc(t.cab[i])}">${esc(c)}</td>` : `<th scope="row">${esc(c)}</th>`)).join('')}</tr>`).join('')}</tbody></table>`
