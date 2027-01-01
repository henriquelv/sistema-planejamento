// Comportamento das peças. Sem biblioteca: cada função recebe dados e devolve (ou liga) um elemento.
import { ic, type Nome } from './icones'

export const esc = (t: unknown) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
export const el = <T extends HTMLElement = HTMLElement>(html: string) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild as T }
const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Mola que parte do valor e da velocidade atuais, para poder ser agarrada no meio do caminho. `amort` 1 = sem repique. */
export function mola(de: number, para: number, v0: number, mudar: (v: number) => void, { resposta = 0.35, amort = 1 } = {}) {
  if (calmo()) { mudar(para); return () => {} }
  const k = (2 * Math.PI / resposta) ** 2, c = (4 * Math.PI * amort) / resposta
  let x = de, v = v0, antes = performance.now(), id = requestAnimationFrame(function passo(agora) {
    for (let falta = Math.min(0.064, (agora - antes) / 1000); falta > 0; falta -= 0.004) { const dt = Math.min(0.004, falta); v += (-k * (x - para) - c * v) * dt; x += v * dt }
    antes = agora
    if (Math.abs(x - para) < 0.3 && Math.abs(v) < 4) { mudar(para); return }
    mudar(x); id = requestAnimationFrame(passo)
  })
  return () => cancelAnimationFrame(id)
}

export const LIMITE_APROVAR = 0.85
/** Só aprova quem passa de 85% do percurso; antes disso o pino volta sozinho. */
export const passouDoLimite = (x: number, curso: number) => curso > 0 && x / curso >= LIMITE_APROVAR

/** Aprovação por gesto. Teclado: setas andam 10%, End aprova, Esc volta. O botão ao lado é obrigatório e fica com quem usa a peça. */
export function deslizar({ frase, feito, aoAprovar }: { frase: string; feito: string; aoAprovar?: () => void }) {
  const r = el(`<div class="rm-deslizar"><span class="meta"></span><span class="frase" aria-hidden="true">${esc(frase)}</span><span class="cheio"></span><span class="frase cima" aria-hidden="true">${esc(frase)}</span>
    <button type="button" class="pino" role="slider" aria-label="${esc(frase)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">${ic('direita', 22)}</button></div>`)
  const pino = r.querySelector<HTMLButtonElement>('.pino')!, curso = () => r.clientWidth - 64
  let x = 0, parar = () => {}, hist: [number, number][] = [], pego: number | null = null
  const por = (v: number) => { x = Math.max(0, Math.min(curso(), v)); r.style.setProperty('--x', `${x + 64}px`); pino.setAttribute('aria-valuenow', String(Math.round((x / (curso() || 1)) * 100))) }
  const aprovar = () => { if ('feito' in r.dataset) return; parar(); r.dataset.feito = ''; r.querySelector('.cima')!.innerHTML = `<span style="display:flex;gap:8px;align-items:center">${ic('aprovado', 22)}${esc(feito)}</span>`; r.setAttribute('role', 'status'); aoAprovar?.() }
  const soltar = () => {
    if (pego === null) return
    pego = null
    if (passouDoLimite(x, curso())) return aprovar()
    const [a, b] = [hist[0], hist[hist.length - 1]], v = a && b && b[1] > a[1] ? ((b[0] - a[0]) / (b[1] - a[1])) * 1000 : 0
    parar = mola(x, 0, v, por)
  }
  pino.onpointerdown = (e) => { parar(); pino.setPointerCapture(e.pointerId); pego = e.clientX - x; hist = [[e.clientX, e.timeStamp]] }
  pino.onpointermove = (e) => { if (pego === null) return; por(e.clientX - pego); hist.push([e.clientX, e.timeStamp]); hist = hist.filter((h) => e.timeStamp - h[1] < 90) }
  pino.onpointerup = soltar; pino.onpointercancel = soltar
  pino.onkeydown = (e) => {
    const passo = { ArrowRight: 0.1, ArrowUp: 0.1, ArrowLeft: -0.1, ArrowDown: -0.1 }[e.key]
    if (passo) { parar(); por(x + passo * curso()) } else if (e.key === 'End') por(curso()); else if (e.key === 'Home' || e.key === 'Escape') por(0); else return
    e.preventDefault(); if (x >= curso() - 1) aprovar()
  }
  return { raiz: r, aprovar }
}

export interface Opcao { v: string; nome: string; nota?: string; travada?: boolean }
const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
let seq = 0
/**
 * A única lista de escolha do sistema, no lugar do <select>. Padrão "select-only combobox" da W3C: o foco fica no botão,
 * setas andam, Enter escolhe, Esc fecha, letra pula para a opção. Com mais de 8 opções ganha campo de busca.
 */
export function seletor({ rotulo, opcoes, valor, aoMudar, icone, travado }: { rotulo: string; opcoes: Opcao[]; valor: string; aoMudar?: (v: string) => void; icone?: Nome; travado?: boolean }) {
  const id = `sel${++seq}`, busca = opcoes.length > 8
  const b = el<HTMLButtonElement>(`<button type="button" class="rm-seletor" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-controls="${id}" aria-label="${esc(rotulo)}"${travado ? ' disabled' : ''}>${icone ? ic(icone, 18) : ''}<span></span>${ic('abaixo', 14)}</button>`)
  let atual = valor, foco = 0, vistas = opcoes, lista: HTMLElement | null = null, digitado = '', quando = 0
  const nome = () => { b.querySelector('span')!.textContent = opcoes.find((o) => o.v === atual)?.nome ?? '' }
  nome()
  const campo = () => lista?.querySelector('input') ?? null
  const pintar = () => {
    const c = lista!.querySelector('.itens')!
    c.innerHTML = vistas.length ? vistas.map((o, i) => `<div class="rm-opcao" role="option" id="${id}-${i}" data-i="${i}" aria-selected="${o.v === atual}"${o.travada ? ' aria-disabled="true"' : ''}${i === foco ? ' data-foco' : ''}><span>${esc(o.nome)}</span>${o.nota ? `<small class="t-legenda t-2">${esc(o.nota)}</small>` : ''}${ic('certo', 16)}</div>`).join('') : '<p class="t-rotulo t-2" style="padding:12px 14px">Nenhuma opção com esse nome</p>'
    ;(campo() ?? b).setAttribute('aria-activedescendant', vistas.length ? `${id}-${foco}` : '')
    c.querySelector('[data-foco]')?.scrollIntoView({ block: 'nearest' })
  }
  const fechar = (volta = true) => { if (!lista) return; const l = lista; lista = null; l.remove(); b.setAttribute('aria-expanded', 'false'); b.removeAttribute('aria-activedescendant'); removeEventListener('pointerdown', fora, true); removeEventListener('scroll', rolou, true); removeEventListener('resize', some); if (volta) b.focus({ preventScroll: true }) }
  const fora = (e: Event) => { const t = e.target as Node; if (!lista?.contains(t) && !b.contains(t)) fechar(false) }
  const some = () => fechar(false), rolou = (e: Event) => { if (!lista?.contains(e.target as Node)) fechar(false) }
  const escolher = (i: number) => { const o = vistas[i]; if (!o || o.travada) return; const mudou = o.v !== atual; atual = o.v; nome(); fechar(); if (mudou) aoMudar?.(atual) }
  const abrir = () => {
    vistas = opcoes; foco = Math.max(0, opcoes.findIndex((o) => o.v === atual))
    // Dentro de uma janela modal a lista precisa ser filha dela para receber toques.
    lista = el(`<div class="rm-lista-esc" popover="manual">${busca ? `<div class="campo"><input type="text" aria-label="Filtrar ${esc(rotulo)}" placeholder="Filtrar" autocomplete="off" role="combobox" aria-expanded="true" aria-controls="${id}"></div>` : ''}<div class="itens" role="listbox" id="${id}" aria-label="${esc(rotulo)}"></div></div>`)
    ;(b.closest('dialog') ?? b.closest('.rm') ?? document.body).append(lista)
    const q = b.getBoundingClientRect(), abaixo = innerHeight - q.bottom - 20, acima = q.top - 20, sobe = abaixo < 240 && acima > abaixo, larg = Math.max(q.width, 240)
    Object.assign(lista.style, { left: `${Math.max(8, Math.min(q.left, innerWidth - larg - 8))}px`, minWidth: `${larg}px`, maxHeight: `${Math.min(380, sobe ? acima : abaixo)}px`, ...(sobe ? { bottom: `${innerHeight - q.top + 8}px` } : { top: `${q.bottom + 8}px` }) })
    lista.style.setProperty('--origem', sobe ? 'bottom left' : 'top left')
    lista.showPopover(); b.setAttribute('aria-expanded', 'true'); pintar()
    lista.onclick = (e) => { const o = (e.target as Element).closest<HTMLElement>('.rm-opcao'); if (o) escolher(Number(o.dataset.i)) }
    lista.onpointermove = (e) => { const o = (e.target as Element).closest<HTMLElement>('.rm-opcao'); if (o && Number(o.dataset.i) !== foco) { lista!.querySelector('[data-foco]')?.removeAttribute('data-foco'); foco = Number(o.dataset.i); o.dataset.foco = '' } }
    const c = campo()
    if (c) { c.oninput = () => { vistas = opcoes.filter((o) => semAcento(o.nome).includes(semAcento(c.value))); foco = 0; pintar() }; c.onkeydown = tecla; c.focus({ preventScroll: true }) }
    addEventListener('pointerdown', fora, true); addEventListener('scroll', rolou, true); addEventListener('resize', some)
  }
  const andar = (d: number) => { for (let i = foco + d; i >= 0 && i < vistas.length; i += d) if (!vistas[i].travada) { foco = i; return pintar() } }
  const tecla = (e: KeyboardEvent) => {
    const k = e.key, feito = () => { e.preventDefault(); e.stopPropagation() }
    if (!lista) { if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(k)) { feito(); abrir() } return }
    if (k === 'ArrowDown') { feito(); andar(1) } else if (k === 'ArrowUp') { feito(); andar(-1) } else if (k === 'Enter' || (k === ' ' && !busca)) { feito(); escolher(foco) }
    else if (k === 'Escape') { feito(); fechar() } else if (k === 'Tab') fechar(!!campo())
    else if (!busca && k === 'Home') { feito(); foco = -1; andar(1) } else if (!busca && k === 'End') { feito(); foco = vistas.length; andar(-1) }
    else if (!busca && k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { feito(); digitado = e.timeStamp - quando > 700 ? k : digitado + k; quando = e.timeStamp; const i = vistas.findIndex((o) => !o.travada && semAcento(o.nome).startsWith(semAcento(digitado))); if (i >= 0) { foco = i; pintar() } }
  }
  b.onclick = () => (lista ? fechar() : abrir()); b.onkeydown = tecla
  return b
}

/** Abas (role tab) ou escolha única (role radio): mesma peça, mesma marca que anda até a opção. */
export function abas(itens: { v: string; nome: string; /** Abre um grupo quando muda em relação à anterior. */ grupo?: string }[], { rotulo, valor, aoMudar, escolha = false, classe = 'solida' }: { rotulo: string; valor: string; aoMudar?: (v: string) => void; escolha?: boolean; classe?: string }) {
  const attr = escolha ? 'aria-checked' : 'aria-selected'
  const r = el(`<div class="rm-abas ${classe}" role="${escolha ? 'radiogroup' : 'tablist'}" aria-label="${esc(rotulo)}"><span class="marca"></span>${itens.map((i, k) => `<button type="button" role="${escolha ? 'radio' : 'tab'}" data-v="${esc(i.v)}"${i.grupo && i.grupo !== itens[k - 1]?.grupo ? ` data-grupo="${esc(i.grupo)}"` : ''}>${esc(i.nome)}</button>`).join('')}</div>`)
  const bs = [...r.querySelectorAll('button')], marca = r.querySelector<HTMLElement>('.marca')!
  let atual = valor
  const pintar = () => { for (const b of bs) { const s = b.dataset.v === atual; b.setAttribute(attr, String(s)); b.tabIndex = s ? 0 : -1; if (s && b.offsetWidth) { marca.style.width = `${b.offsetWidth}px`; marca.style.transform = `translateX(${b.offsetLeft}px)`; r.scrollLeft = b.offsetLeft - (r.clientWidth - b.offsetWidth) / 2 } } } // a escolhida fica sempre à vista, no meio da faixa
  const ir = (i: number, foco = false) => { const b = bs[(i + bs.length) % bs.length]; if (foco) b.focus(); if (b.dataset.v === atual) return; atual = b.dataset.v!; pintar(); aoMudar?.(atual) }
  bs.forEach((b, i) => { b.onclick = () => ir(i); b.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); ir(i + d, true) } } })
  new ResizeObserver(pintar).observe(r); pintar()
  return r
}

/** Uma dica para a página inteira: qualquer marca com data-dica responde a mouse, toque e foco. */
export function ligarDicas(raiz: HTMLElement) {
  const d = el('<div class="rm-dica" popover="manual" role="status"></div>'); raiz.append(d)
  const mostrar = (a: Element, x?: number, y?: number) => {
    d.textContent = a.getAttribute('data-dica'); if (!d.matches(':popover-open')) d.showPopover()
    // Em botão a dica fica presa embaixo, para nunca tapar o número; em marca de gráfico ela segue o ponteiro.
    const q = a.getBoundingClientRect(), preso = a.matches('button'), L = d.offsetWidth, A = d.offsetHeight, cx = preso ? q.left : (x ?? q.left + q.width / 2) - L / 2, cy = y ?? q.top, acima = (preso ? q.top - 8 : cy - 14) - A
    d.style.left = `${Math.max(8, Math.min(cx, innerWidth - L - 8))}px`; d.style.top = `${preso ? (q.bottom + 8 + A > innerHeight ? acima : q.bottom + 8) : acima < 8 ? cy + 22 : acima}px`
  }
  const some = () => { if (d.matches(':popover-open')) d.hidePopover() }, alvo = (e: Event) => (e.target as Element).closest?.('[data-dica]')
  raiz.addEventListener('pointermove', (e) => { const a = alvo(e); if (a) mostrar(a, e.clientX, e.clientY); else some() })
  raiz.addEventListener('pointerdown', (e) => { const a = alvo(e); if (a) mostrar(a, e.clientX, e.clientY) })
  raiz.addEventListener('focusin', (e) => { const a = alvo(e); if (a && a.matches(':focus-visible')) mostrar(a) })
  raiz.addEventListener('focusout', some); raiz.addEventListener('pointerleave', some); addEventListener('scroll', some, true)
}

/** Folha lateral (computador) ou inferior (celular). Fecha por onde entrou e devolve o foco. */
export function folha(titulo: string, corpo: string, raiz: HTMLElement) {
  const d = el<HTMLDialogElement>(`<dialog class="rm-folha" aria-label="${esc(titulo)}"><header><h2 class="t-destaque">${esc(titulo)}</h2><button type="button" class="rm-vidro rm-circulo" aria-label="Fechar">${ic('fechar', 18)}</button></header><div>${corpo}</div></dialog>`)
  const volta = document.activeElement as HTMLElement | null
  const fechar = () => { d.classList.add('sai'); setTimeout(() => d.close(), calmo() ? 0 : 190) }
  d.querySelector<HTMLElement>('header button')!.onclick = fechar
  d.oncancel = (e) => { e.preventDefault(); fechar() }
  d.onclick = (e) => { if (e.target === d) fechar() }
  d.onclose = () => { d.remove(); volta?.focus?.({ preventScroll: true }) }
  raiz.append(d); d.showModal()
  return d
}

export type Situacao = 'aprovado' | 'pendente' | 'recusado' | 'bloqueado' | 'divergente' | 'semdados'
export const SITUACOES: Record<Situacao, string> = { aprovado: 'Aprovado', pendente: 'Pendente', recusado: 'Recusado', bloqueado: 'Bloqueado', divergente: 'Divergente', semdados: 'Sem dados' }
export const situacao = (s: Situacao, texto = SITUACOES[s]) => `<span class="rm-estado ${s}">${ic(s, 18)}${esc(texto)}</span>`
/** Etiqueta neutra: avisa a condição do dado sem cor de situação e sem fundo, para não parecer botão. */
export const etiqueta = (texto: string) => `<span class="rm-nota">${ic('bandeira', 16)}${esc(texto)}</span>`
export type Natureza = 'real' | 'orcado' | 'projetado' | 'simulado'
export const NATUREZAS: Record<Natureza, string> = { real: 'Realizado', orcado: 'Orçado', projetado: 'Projetado', simulado: 'Simulado' }
export const natureza = (n: Natureza) => `<span class="rm-natureza"><i class="${n}"></i>${NATUREZAS[n]}</span>`
/** Variação com seta, sinal e cor. `bom` diz se o movimento ajuda o resultado: custo que sobe é ruim. */
export const variacao = (texto: string, subiu: boolean, bom: boolean) => `<span class="rm-estado ${bom ? 'favoravel' : 'desfavoravel'}">${ic(subiu ? 'sobe' : 'desce', 14)}${esc(texto)}<span class="so-leitor">, ${bom ? 'favorável' : 'desfavorável'}</span></span>`

/** Realizado e orçado na mesma régua, do zero ao maior dos dois. */
export const par = (real: number, orcado: number, fmt: (v: number) => string) => barras([{ nome: 'Realizado', valor: real, natureza: 'real' }, { nome: 'Orçado', valor: orcado, natureza: 'orcado' }], fmt)
/** Barras deitadas na mesma régua, na ordem recebida: o nome, a barra e o valor. */
export const barras = (itens: { nome: string; valor: number; natureza: 'real' | 'orcado'; /** Quanto do orçado já se realizou, de 0 a 1: enche o contorno. */ cheio?: number; /** Parte do total, depois do valor. */ parte?: string }[], fmt: (v: number) => string) => { const m = Math.max(...itens.map((x) => x.valor), 1); return `<div class="rm-par">${itens.map((x) => `<span>${esc(x.nome)}</span><i class="${x.natureza}" style="width:${Math.max(0, (x.valor / m) * 100).toFixed(1)}%">${x.cheio === undefined ? '' : `<u style="width:${Math.max(0, Math.min(100, x.cheio * 100)).toFixed(1)}%"></u>`}</i><b>${esc(fmt(x.valor))}${x.parte ? `<small class="t-rotulo t-2">${esc(x.parte)}</small>` : ''}</b>`).join('')}</div>` }

/**
 * Campo de texto ou número. Grava ao sair ou com Enter; Esc devolve o valor anterior. `aoMudar` devolve o motivo da recusa:
 * o texto digitado fica na tela, com o erro embaixo, para a pessoa corrigir em vez de redigitar.
 */
export function campo({ rotulo, valor = '', unidade, antes, numero, linhas, travado, dica, aoMudar }: { rotulo: string; valor?: string; unidade?: string; /** Unidade que vem na frente, como R$. */ antes?: string; numero?: boolean; /** Com linhas vira campo de texto longo. */ linhas?: number; travado?: boolean; dica?: string; aoMudar?: (texto: string) => string | void }) {
  const id = `cp${++seq}`, attr = `id="${id}" aria-describedby="${id}e" autocomplete="off"${dica ? ` placeholder="${esc(dica)}"` : ''}${travado ? ' readonly' : ''}`
  const r = el(`<div class="rm-campo${numero ? ' numero' : ''}"><label for="${id}">${esc(rotulo)}</label><span class="caixa">${antes ? `<span>${esc(antes)}</span>` : ''}${linhas ? `<textarea ${attr} rows="${linhas}"></textarea>` : `<input type="text" ${attr}${numero ? ' inputmode="decimal"' : ''}>`}${unidade ? `<span>${esc(unidade)}</span>` : ''}</span><p class="erro" id="${id}e" role="alert" hidden></p></div>`)
  const i = r.querySelector<HTMLInputElement>('input, textarea')!, e = r.querySelector<HTMLElement>('.erro')!
  let atual = valor
  i.value = valor
  const erro = (t = '') => { e.hidden = !t; e.innerHTML = t ? ic('recusado', 16) + esc(t) : ''; if (t) i.setAttribute('aria-invalid', 'true'); else i.removeAttribute('aria-invalid') }
  const por = (t: string) => { atual = t; i.value = t; erro() }
  const gravar = () => { if (i.value.trim() === atual.trim()) return por(atual); const m = aoMudar?.(i.value); if (m) erro(m); else { atual = i.value; erro() } }
  if (aoMudar) i.onchange = gravar
  i.onkeydown = (k) => { if (k.key === 'Enter' && !linhas) { k.preventDefault(); if (aoMudar) gravar(); i.select() } else if (k.key === 'Escape' && i.value !== atual) { k.preventDefault(); k.stopPropagation(); por(atual) } }
  if (numero) i.onfocus = () => i.select()
  return { raiz: r, entrada: i, erro, por, texto: () => i.value.trim() }
}

/** Resposta curta a uma ação, na base da tela, com o caminho de volta quando existe. Erro fica até fechar; o resto sai em 9 segundos. */
export function recado(texto: string, raiz: HTMLElement, { acao, erro }: { acao?: { nome: string; feito: () => void }; erro?: boolean } = {}) {
  raiz.querySelector('.rm-recado')?.remove()
  const r = el(`<div class="rm-recado" popover="manual" role="${erro ? 'alert' : 'status'}">${ic(erro ? 'alerta' : 'aprovado', 22)}<span>${esc(texto)}</span>${acao ? `<button type="button" class="acao">${ic('desfazer', 16)}${esc(acao.nome)}</button>` : ''}<button type="button" class="fecha" aria-label="Fechar aviso">${ic('fechar', 16)}</button></div>`)
  let t = 0
  const some = () => r.remove(), contar = () => { clearTimeout(t); if (!erro) t = window.setTimeout(some, acao ? 9000 : 5000) }
  r.querySelector<HTMLElement>('.fecha')!.onclick = some
  r.querySelector<HTMLElement>('.acao')?.addEventListener('click', () => { some(); acao!.feito() })
  r.onpointerenter = () => clearTimeout(t); r.onpointerleave = contar; r.addEventListener('focusin', () => clearTimeout(t)); r.addEventListener('focusout', contar)
  raiz.append(r); r.showPopover(); contar()
  // Quem passou para o campo seguinte não pode ficar com ele embaixo do recado.
  const foco = document.activeElement?.closest('input, textarea')?.getBoundingClientRect(), eu = r.getBoundingClientRect()
  if (foco && foco.bottom > eu.top - 12 && foco.top < eu.bottom && !document.querySelector('dialog[open]')) scrollBy({ top: foco.bottom - eu.top + 24 })
}

/** Caminho de uma versão: o que já passou, onde está e o que falta. */
export const etapas = (nomes: string[], atual: number) => `<ol class="rm-etapas" style="--n:${nomes.length}">${nomes.map((n, i) => `<li class="${i < atual || atual === nomes.length - 1 ? 'feita' : i === atual ? 'atual' : 'falta'}"${i === atual ? ' aria-current="step"' : ''}><i>${i < atual || atual === nomes.length - 1 ? ic('certo', 16) : ''}</i><span>${esc(n)}</span></li>`).join('')}</ol>`

/** Uma linha da tabela de relance. */
export interface LinhaLida { nome: string; /** O que a linha faz ao ser tocada: atributos do botão. Sem isso ela só informa. */ attr?: string; /** Nota pequena embaixo do nome, já montada. */ nota?: string; celulas: string[]; /** Chave com que as partes se penduram nela. */ abre?: string; aberta?: boolean; pai?: string; forte?: boolean; /** Título de seção acima da linha. */ grupo?: string }
/** Tabela para bater o olho: nome, um número curto e uma barra. A linha inteira é o botão. */
export const lida = (cab: string[], linhas: LinhaLida[]) => `<table class="rm-tabela lida"><thead><tr>${cab.map((c) => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${linhas.map((l) => `${l.grupo ? `<tr class="grupo"><th colspan="${cab.length}">${esc(l.grupo)}</th></tr>` : ''}<tr class="${l.pai ? 'filha' : l.forte ? 'total' : ''}"${l.pai ? ` data-pai="${esc(l.pai)}"${l.aberta ? '' : ' hidden'}` : ''}><th scope="row">${l.abre ? `<button type="button" class="abre" aria-expanded="${!!l.aberta}" data-abre="${esc(l.abre)}" ${l.attr ?? ''}>${ic('adiante', 14)}<span>${esc(l.nome)}</span></button>` : l.attr ? `<button type="button" class="ver" ${l.attr}>${esc(l.nome)}</button>` : esc(l.nome)}${l.nota ? `<small class="t-legenda t-2">${l.nota}</small>` : ''}</th>${l.celulas.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`
/** Número com a barra do seu tamanho ao lado, todas na mesma régua. `p` vai de 0 a 1. */
export const medido = (p: number, classe: 'bom' | 'ruim' | 'neutro' | 'real' | 'orcado', texto: string, cheio?: number) => `<span class="rm-medido"><span class="trilho"><i class="${classe}" style="width:${(Math.max(0, Math.min(1, p)) * 100).toFixed(1)}%">${cheio === undefined ? '' : `<u style="width:${(Math.max(0, Math.min(1, cheio)) * 100).toFixed(1)}%"></u>`}</i></span><b class="${classe}">${texto}</b></span>`
