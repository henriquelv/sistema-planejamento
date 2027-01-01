// Custos: quem gastou mais que o orçado, com a justificativa e os comentários de cada conta.
import { fmt, dataHora, nomeMes, semQuebra } from '../src/analise/format'
import { reais } from '../src/analise/alertas'
import { USUARIOS_DEMO } from '../src/dominio/usuarios'
import { comentar, comentariosVisiveis, justificar, pode } from '../src/gestao/gestao'
import { colunas, type Degrau } from '../design-system/graficos'
import { ic } from '../design-system/icones'
import { abas, campo, el, esc, folha, lida, medido, natureza, par, situacao, type LinhaLida } from '../design-system/pecas'
import type { App } from './app'
import { $, difTexto, DO_ORCADO, kpis, ligarAbre, mi, num, ponteQueAbre } from './blocos'
import { concentracao, desvioEmFrase, desvios, dif, type Desvio } from './contas'
import { chaveDesvio, frase, justificativaDe, nomeCC } from './regras'

const soma = (ds: Desvio[], k: 'orc' | 'real' | 'dif') => ds.reduce((t, d) => t + d[k], 0)
const quem = (app: App, id: string) => (app.e.usuarios ?? USUARIOS_DEMO).find((u) => u.id === id)?.nome ?? id

/** Uma conta aberta: mês a mês, justificativa e comentários. */
function abrirConta(app: App, d: Desvio) {
  const { c, v, u } = app, reg = chaveDesvio(v.id, d.chave, c.ano0, c.corte), dada = justificativaDe(app.e, reg), falas = comentariosVisiveis(app.e, v.id, u).filter((x) => x.alvo === d.chave), ate = `até ${nomeMes(c.corte - 1)}`
  // Quem falta justificar escreve primeiro; o mês a mês vem depois.
  const bloco = `<div class="bloco" id="j"><div class="sub"><h3 class="t-destaque">Justificativa</h3>${dada ? situacao('aprovado', 'Justificado') : d.pede ? situacao('pendente', 'Falta justificar') : ''}</div></div>`
  const f = folha(d.nome, `<div><p class="t-indicador">${num(d.real)}</p><div class="linha" style="margin-top:12px">${natureza('real')}<span class="t-rotulo t-2">${esc(nomeCC(d.cc))}, ${ate}</span></div></div>${par(d.real, d.orc, mi)}${d.pede ? bloco : ''}
    <div class="bloco"><div class="sub"><h3 class="t-destaque">Mês a mês</h3><span class="t-legenda t-2">R$ mil</span></div><div id="meses"></div></div>
    ${d.pede ? '' : bloco}<div class="bloco" id="k"><h3 class="t-destaque">Comentários</h3></div>`, app.raiz)
  const j = $('#j', f), k = $('#k', f), fechar = () => f.close()
  colunas($('#meses', f), d.realizado.map((r, i) => ({ rotulo: nomeMes(i), valor: r, base: d.linha.valores[i], natureza: 'real' })), { fmt: (x) => fmt(x), titulo: `${d.nome}, realizado e orçado por mês`, nomeBase: 'Orçado' })
  if (dada) j.append(el(`<blockquote class="fala"><p>${esc(dada.novo)}</p><footer class="t-legenda t-2">${esc(quem(app, dada.usuario))}, ${dataHora(dada.em)}</footer></blockquote>`))
  // O ensaio usa a regra do núcleo: permissão, calendário, centro de custo e versão congelada.
  const gravar = (texto: string) => justificar(app.e, v.id, u, d.cc, { agora: app.agora(), registro: reg, anterior: dada?.novo ?? '', novo: texto })
  let motivo = ''; try { gravar('') } catch (x) { motivo = frase(x) }
  if (!d.pede && !dada) j.append(el('<p class="t-2">Dentro dos 5% do orçado: não precisa.</p>'))
  else if (motivo) j.append(el(`<p class="linha t-rotulo">${situacao('bloqueado')}${esc(motivo)}</p>`))
  else {
    const t = campo({ rotulo: dada ? 'Trocar o texto' : `Por que gastou ${semQuebra(reais(d.dif))} a mais?`, linhas: 3 }), b = el<HTMLButtonElement>(`<button type="button" class="rm-bt" style="justify-self:start">${ic('salvar', 18)}Gravar justificativa</button>`)
    b.onclick = () => { if (!t.texto()) { t.erro('Escreva o motivo.'); t.entrada.focus(); return } try { const e = gravar(t.texto()); fechar(); app.gravar(e, { recado: `${d.nome}: justificativa gravada.` }) } catch (x) { t.erro(frase(x)) } }
    j.append(t.raiz, b); if (!dada) t.entrada.focus()
  }
  k.append(...falas.map((x) => el(`<blockquote class="fala"><p>${esc(x.texto)}</p><footer class="t-legenda t-2">${esc(quem(app, x.autor))}, ${dataHora(x.em)}</footer></blockquote>`)))
  const t = campo({ rotulo: 'Novo comentário', linhas: 2 }), b = el<HTMLButtonElement>(`<button type="button" class="rm-bt neutro" style="justify-self:start">${ic('comentario', 18)}Comentar</button>`)
  b.onclick = () => { try { const e = comentar(app.e, v.id, u, { alvo: d.chave, cc: d.cc, texto: t.texto() }, { agora: app.agora() }); fechar(); app.gravar(e, { recado: 'Comentário gravado.' }); const novo = desvios(app.c).find((x) => x.chave === d.chave); if (novo) abrirConta(app, novo) } catch (x) { t.erro(frase(x)) } }
  k.append(t.raiz, b)
}

let filtro = '' // vazio: começa no que pede ação, se houver
export function telaCustos(app: App, s: HTMLElement) {
  const chegada = app.chegada; app.chegada = undefined; if (chegada?.tipo === 'justificar') filtro = 'falta'
  const { c, v, u } = app, ds = desvios(c), ate = nomeMes(c.corte - 1), orc = soma(ds, 'orc'), real = soma(ds, 'real')
  const falta = (d: Desvio) => d.pede && !justificativaDe(app.e, chaveDesvio(v.id, d.chave, c.ano0, c.corte)), pendentes = ds.filter(falta), falas = new Map<string, number>()
  for (const x of comentariosVisiveis(app.e, v.id, u)) falas.set(x.alvo, (falas.get(x.alvo) ?? 0) + 1)
  const ccs = [...new Set(ds.map((d) => d.cc))].map((cc) => ({ cc, ds: ds.filter((d) => d.cc === cc) })).sort((a, b) => soma(b.ds, 'dif') - soma(a.ds, 'dif'))
  const area = u.perfil === 'areas', topo = app.cabeca(area ? `Seus custos em ${c.ano0}` : `Custos de ${c.ano0}`, desvioEmFrase(area ? 'Seus custos' : 'Custos', real, orc), { corte: true })

  const mais = ds.filter((d) => d.dif > 0), menos = ds.filter((d) => d.dif < 0), contas = (n: number) => `<span class="t-2">${n} ${n === 1 ? 'conta' : 'contas'}</span>`
  topo.insertAdjacentHTML('beforeend', kpis([{ nome: `Gasto até ${ate}`, valor: c.macro ? `<button type="button" class="rm-numero" data-origem="DRE200" aria-haspopup="dialog">${num(real)}</button>` : num(real), nota: difTexto(dif(real, orc), false) + (Math.abs(dif(real, orc)) < 0.0005 ? '' : DO_ORCADO) }, { nome: 'Passou do orçado', valor: `<mark class="ruim">${num(soma(mais, 'dif'))}</mark>`, nota: contas(mais.length) }, { nome: 'Ficou abaixo', valor: `<mark class="bom">${num(-soma(menos, 'dif'))}</mark>`, nota: contas(menos.length) }, { nome: 'Falta justificar', valor: pendentes.length ? `<mark class="pede">${pendentes.length}</mark>` : '0', nota: '<span class="t-2">mais de 5% acima do orçado</span>' }]))
  s.append(topo)
  const doMes = (i: number, k: 'real' | 'orc') => ds.reduce((t, d) => t + (k === 'real' ? d.realizado[i] : d.linha.valores[i]), 0), porMesDif = Array.from({ length: c.corte }, (_, i) => ({ i, d: doMes(i, 'real') - doMes(i, 'orc') }))
  const g = el(`<div class="g g95"></div>`), porMes = el(`<article class="rm-painel rm-cartao"><header><div><h3>Desvio por mês, R$ mil</h3></div></header><div id="c-meses" style="margin-top:auto"></div></article>`)
  // Com um centro de custo só, as causas já são as contas.
  const degraus = (itens: { nome: string; v: number }[], o: number, r: number): Degrau[] => [{ rotulo: 'Orçado', valor: o, total: true }, ...itens.filter((x) => Math.abs(x.v) > 0.05).map((x) => ({ rotulo: x.nome, valor: x.v, ajuda: x.v < 0 })), { rotulo: 'Realizado', valor: r, total: true }]
  const contasDo = (q: Desvio[]) => degraus(q.map((d) => ({ nome: d.nome, v: d.dif })), soma(q, 'orc'), soma(q, 'real')), semNumero = (cc: string) => nomeCC(cc).replace(/^\d+ /, '')
  const ponte = ponteQueAbre({
    titulo: 'Desvio por centro de custo', voltar: 'Todos os centros',
    base: ccs.length === 1 ? contasDo(ds) : degraus(ccs.map((x) => ({ nome: semNumero(x.cc), v: soma(x.ds, 'dif') })), orc, real),
    abrir: (r) => { const x = ccs.length > 1 && ccs.find((q) => semNumero(q.cc) === r); return x ? contasDo(x.ds) : null },
  })
  g.append(ponte.raiz, porMes); s.append(g); ponte.pintar()
  colunas($('#c-meses', g), porMesDif.map((x) => ({ rotulo: nomeMes(x.i), valor: x.d, natureza: 'real', bom: x.d <= 0 })), { fmt: (x) => `${x > 0.5 ? '+' : ''}${fmt(x)}`, titulo: 'Diferença do orçado por mês, em R$ mil', nomeBase: '', altura: 230 })

  const pareto = concentracao(ds), p = el(`<div class="rm-painel rm-cartao" id="contas"><header><div><h3>Contas</h3>${pareto.de && pareto.n < pareto.de ? `<p class="t-rotulo t-2">${pareto.n} contas = ${fmt(pareto.parte * 100)}% do excesso</p>` : ''}</div><div id="c-filtro"></div></header><div id="c-tab"></div></div>`), lugar = $('#c-tab', p)
  const estado = (d: Desvio) => falta(d) ? (pode(u.perfil, 'justificar') && v.situacao !== 'Aprovada' ? `<button type="button" class="rm-bt secundario pequeno" data-conta="${esc(d.chave)}">Justificar</button>` : situacao('pendente', 'Falta justificar')) : d.pede ? situacao('aprovado', 'Justificado') : ''
  const mx = Math.max(1, ...ccs.map((x) => Math.abs(soma(x.ds, 'dif'))), ...ds.map((d) => Math.abs(d.dif))), longe = (v: number) => (Math.abs(v) < 0.5 ? medido(0, 'neutro', 'igual') : medido(Math.abs(v) / mx, v > 0 ? 'ruim' : 'bom', `${v > 0 ? '+' : ''}${mi(v)}`))
  let vendo = filtro || (pendentes.length ? 'falta' : 'todas')
  const daConta = (d: Desvio, pai?: string, aberta = false): LinhaLida => ({ nome: d.nome, pai, aberta, attr: `data-conta="${esc(d.chave)}" aria-haspopup="dialog"`, nota: [pai || ccs.length === 1 ? '' : esc(semNumero(d.cc)), falas.has(d.chave) ? `<span class="rm-nota falas">${ic('comentario', 14)}${falas.get(d.chave)}</span>` : ''].filter(Boolean).join(' '), celulas: [mi(d.real), longe(d.dif), estado(d)] })
  const pintar = () => {
    if (vendo === 'falta' && !pendentes.length) { lugar.replaceChildren(el(`<div class="rm-vazio">${ic('aprovado', 36)}<p class="t-destaque">Nada para justificar até ${ate}</p></div>`)); return }
    const linhas = vendo === 'falta' ? pendentes.map((d) => daConta(d)) : ccs.length === 1 ? ds.map((d) => daConta(d)) : ccs.flatMap(({ cc, ds: q }): LinhaLida[] => { const n = q.filter(falta).length; return [{ nome: semNumero(cc), forte: true, abre: cc, celulas: [mi(soma(q, 'real')), longe(soma(q, 'dif')), n ? situacao('pendente', `${n} a justificar`) : ''] }, ...q.map((d) => daConta(d, cc))] })
    const t = el(`<div class="rm-rola">${lida(['', `Realizado até ${ate}`, 'Diferença do orçado', ''], linhas)}</div>`)
    ligarAbre(t); lugar.replaceChildren(t)
  }
  const qual = abas([{ v: 'falta', nome: `Para justificar (${pendentes.length})` }, { v: 'todas', nome: `Todas (${ds.length})` }], { rotulo: 'Contas', valor: vendo, escolha: true, aoMudar: (x) => { filtro = vendo = x; pintar() } }); $('#c-filtro', p).append(qual)
  // A ação da tela fica no topo e leva direto às contas que faltam.
  if (pendentes.length && pode(u.perfil, 'justificar') && v.situacao !== 'Aprovada') { const b = el<HTMLButtonElement>(`<button type="button" class="rm-bt">${ic('editar', 18)}Justificar ${pendentes.length} ${pendentes.length === 1 ? 'conta' : 'contas'}</button>`); b.onclick = () => { $<HTMLButtonElement>('[data-v="falta"]', qual).click(); p.scrollIntoView() }; $('.ctl', topo).append(b) }
  lugar.onclick = (e) => { const b = (e.target as Element).closest<HTMLElement>('[data-conta]'), d = b && ds.find((x) => x.chave === b.dataset.conta); if (d) abrirConta(app, d) }
  s.append(p); pintar()
  const alvo = ds.find((d) => d.chave === chegada?.conta); if (alvo) abrirConta(app, alvo)
}
