// Custos: quem gastou mais que o orçado, com a justificativa e os comentários de cada conta.
import { fmt, dataHora, mesCurto, nomeMes, semQuebra } from '../src/analise/format'
import { reais } from '../src/analise/alertas'
import { USUARIOS_DEMO } from '../src/dominio/usuarios'
import { comentar, comentariosVisiveis, justificar, pode } from '../src/gestao/gestao'
import { cascata, tabelaHtml, type Degrau } from '../design-system/graficos'
import { ic } from '../design-system/icones'
import { abas, campo, el, esc, folha, natureza, par, situacao } from '../design-system/pecas'
import type { App } from './app'
import { $, difTexto, DO_ORCADO, kpis, ligarAbre, mi, num, pctSinal, ponteQueAbre } from './blocos'
import { desvioEmFrase, desvios, dif, type Desvio } from './contas'
import { chaveDesvio, frase, justificativaDe, nomeCC } from './regras'

const soma = (ds: Desvio[], k: 'orc' | 'real' | 'dif') => ds.reduce((t, d) => t + d[k], 0)
const quem = (app: App, id: string) => (app.e.usuarios ?? USUARIOS_DEMO).find((u) => u.id === id)?.nome ?? id
const seta = (v: number, o: number) => (Math.abs(v) < 0.5 ? '<span class="t-2">0,0%</span>' : o === 0 ? '<span class="t-2">era zero</span>' : `<span class="rm-dif ${v > 0 ? 'ruim' : 'bom'}">${ic(v > 0 ? 'sobe' : 'desce', 12)}${pctSinal(v / o)}</span>`)

/** Uma conta aberta: mês a mês, justificativa e comentários. */
function abrirConta(app: App, d: Desvio) {
  const { c, v, u } = app, reg = chaveDesvio(v.id, d.chave, c.ano0, c.corte), dada = justificativaDe(app.e, reg), falas = comentariosVisiveis(app.e, v.id, u).filter((x) => x.alvo === d.chave), ate = `até ${nomeMes(c.corte - 1)}`
  // Quem falta justificar escreve primeiro; o mês a mês vem depois.
  const bloco = `<div class="bloco" id="j"><div class="sub"><h3 class="t-destaque">Justificativa</h3>${dada ? situacao('aprovado', 'Justificado') : d.pede ? situacao('pendente', 'Falta justificar') : ''}</div></div>`
  const f = folha(d.nome, `<div><p class="t-indicador">${num(d.real)}</p><div class="linha" style="margin-top:12px">${natureza('real')}<span class="t-rotulo t-2">${esc(nomeCC(d.cc))}, ${ate}</span></div></div>${par(d.real, d.orc, mi)}${d.pede ? bloco : ''}
    <div class="rm-rola">${tabelaHtml({ cab: ['R$ mil', 'Orçado', 'Realizado', 'Diferença'], linhas: d.realizado.map((r, i) => [mesCurto(i, c.ano0), fmt(d.linha.valores[i], 1), fmt(r, 1), `${r - d.linha.valores[i] > 0.05 ? '+' : ''}${fmt(r - d.linha.valores[i], 1)}`]) })}</div>
    ${d.pede ? '' : bloco}<div class="bloco" id="k"><h3 class="t-destaque">Comentários</h3></div>`, app.raiz)
  const j = $('#j', f), k = $('#k', f), fechar = () => f.close()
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

let filtro = 'todas'
export function telaCustos(app: App, s: HTMLElement) {
  const chegada = app.chegada; app.chegada = undefined; if (chegada?.tipo === 'justificar') filtro = chegada.conta ? 'todas' : 'falta'
  const { c, v, u } = app, ds = desvios(c), ate = nomeMes(c.corte - 1), orc = soma(ds, 'orc'), real = soma(ds, 'real')
  const falta = (d: Desvio) => d.pede && !justificativaDe(app.e, chaveDesvio(v.id, d.chave, c.ano0, c.corte)), pendentes = ds.filter(falta), falas = new Map<string, number>()
  for (const x of comentariosVisiveis(app.e, v.id, u)) falas.set(x.alvo, (falas.get(x.alvo) ?? 0) + 1)
  const ccs = [...new Set(ds.map((d) => d.cc))].map((cc) => ({ cc, ds: ds.filter((d) => d.cc === cc) })).sort((a, b) => soma(b.ds, 'dif') - soma(a.ds, 'dif'))
  const area = u.perfil === 'areas', topo = app.cabeca(area ? `Seus custos em ${c.ano0}` : `Custos de ${c.ano0}`, desvioEmFrase(area ? 'Seus custos' : 'Custos', real, orc), { corte: true })

  const mais = ds.filter((d) => d.dif > 0), menos = ds.filter((d) => d.dif < 0), contas = (n: number) => `<span class="t-2">${n} ${n === 1 ? 'conta' : 'contas'}</span>`
  topo.insertAdjacentHTML('beforeend', kpis([{ nome: `Gasto até ${ate}`, valor: c.macro ? `<button type="button" class="rm-numero" data-origem="DRE200" aria-haspopup="dialog">${num(real)}</button>` : num(real), nota: difTexto(dif(real, orc), false) + (Math.abs(dif(real, orc)) < 0.0005 ? '' : DO_ORCADO) }, { nome: 'Passou do orçado', valor: num(soma(mais, 'dif')), nota: contas(mais.length) }, { nome: 'Ficou abaixo', valor: num(-soma(menos, 'dif')), nota: contas(menos.length) }, { nome: 'Falta justificar', valor: String(pendentes.length), nota: '<span class="t-2">mais de 5% acima do orçado</span>' }]))
  s.append(topo)
  const doMes = (i: number, k: 'real' | 'orc') => ds.reduce((t, d) => t + (k === 'real' ? d.realizado[i] : d.linha.valores[i]), 0), porMesDif = Array.from({ length: c.corte }, (_, i) => ({ i, d: doMes(i, 'real') - doMes(i, 'orc') })), pico = porMesDif.reduce((a, b) => (b.d > a.d ? b : a)), sempre = porMesDif.length > 1 && porMesDif.every((x) => x.d > 0.5)
  const g = el(`<div class="g g95"></div>`), porMes = el(`<article class="rm-painel rm-cartao"><header><div><h3>Em que mês o gasto passou?</h3><p class="resposta">${sempre ? `Em todos: ${semQuebra(reais((real - orc) / c.corte))} por mês, na média.` : pico.d > 0.5 ? `Mais em ${nomeMes(pico.i)}: ${semQuebra(reais(pico.d))} acima.` : 'Em nenhum mês.'}</p></div></header><div id="c-meses"></div></article>`)
  // Com um centro de custo só, os degraus já são as contas.
  const degraus = (itens: { nome: string; v: number }[], o: number, r: number): Degrau[] => [{ rotulo: 'Orçado', valor: o, total: true }, ...itens.filter((x) => Math.abs(x.v) > 0.05).map((x) => ({ rotulo: x.nome, valor: x.v, ajuda: x.v < 0 })), { rotulo: 'Realizado', valor: r, total: true }]
  const contasDo = (q: Desvio[]) => degraus(q.map((d) => ({ nome: d.nome, v: d.dif })), soma(q, 'orc'), soma(q, 'real')), lado = (x: number) => `${reais(Math.abs(x))} ${x > 0 ? 'acima' : 'abaixo'} do orçado`, pior = ccs[0], semNumero = (cc: string) => nomeCC(cc).replace(/^\d+ /, '')
  const ponte = ponteQueAbre({
    pergunta: 'Quem gastou diferente do orçado?', voltar: 'Todos os centros', titulo: 'Do orçado ao realizado', altura: Math.max(380, (c.corte + 2) * 58),
    resposta: semQuebra(ccs.length === 1 ? `${semNumero(pior.cc)}: ${lado(soma(pior.ds, 'dif'))}.` : soma(pior.ds, 'dif') > 0.5 ? `${semNumero(pior.cc)} está ${lado(soma(pior.ds, 'dif'))}.` : 'Nenhum centro de custo passou do orçado.'),
    base: ccs.length === 1 ? contasDo(ds) : degraus(ccs.map((x) => ({ nome: semNumero(x.cc), v: soma(x.ds, 'dif') })), orc, real),
    abrir: (r) => { const x = ccs.length > 1 && ccs.find((q) => semNumero(q.cc) === r); return x ? { degraus: contasDo(x.ds), resposta: `${r}: ${lado(soma(x.ds, 'dif'))}.` } : null },
  })
  g.append(ponte.raiz, porMes); s.append(g); ponte.pintar()
  cascata($('#c-meses', g), degraus(porMesDif.map((x) => ({ nome: nomeMes(x.i), v: x.d })), orc, real).map((x, i) => (x.total ? { ...x, natureza: i ? 'real' as const : 'orcado' as const } : x)), { fmt: mi, titulo: 'Do orçado ao realizado, mês a mês' })

  const p = el(`<div class="rm-painel" id="contas"><div class="sub dem"><h2 class="t-destaque">Conta a conta</h2><div id="c-filtro"></div></div><p class="so-cel t-legenda t-2">Realizado em R$ mil e a diferença do orçado.</p><div id="c-tab"></div><p class="t-legenda t-2">Valores em R$ mil. Gasto mais de 5% acima do orçado pede justificativa.</p></div>`), lugar = $('#c-tab', p)
  const estado = (d: Desvio) => falta(d) ? (pode(u.perfil, 'justificar') && v.situacao !== 'Aprovada' ? `<button type="button" class="rm-bt secundario pequeno" data-conta="${esc(d.chave)}">Justificar</button>` : situacao('pendente', 'Falta justificar')) : d.pede ? situacao('aprovado', 'Justificado') : ''
  const pintar = () => {
    const so = filtro === 'falta'
    if (so && !pendentes.length) { lugar.replaceChildren(el(`<div class="rm-vazio">${ic('aprovado', 36)}<p class="t-destaque">Nada para justificar até ${ate}</p></div>`)); return }
    const t = el(`<div class="rm-rola"><table class="rm-tabela contas empilha"><thead><tr><th scope="col">Conta</th><th scope="col" class="so-largo">${natureza('orcado')}</th><th scope="col">${natureza('real')}</th><th scope="col" class="so-largo">Diferença</th><th scope="col">%</th><th scope="col">Situação</th></tr></thead><tbody>${ccs.map(({ cc, ds: q }) => {
      const vis = so ? q.filter(falta) : q, n = q.filter(falta).length, aberto = so || ccs.length === 1 || n > 0, [o, r] = [soma(q, 'orc'), soma(q, 'real')]
      if (!vis.length) return ''
      return `<tr class="total"><th scope="row"><button type="button" class="abre" aria-expanded="${aberto}" data-abre="${esc(cc)}">${ic('adiante', 14)}${esc(nomeCC(cc))}</button></th><td class="so-largo">${fmt(o)}</td><td>${fmt(r)}</td><td class="so-largo">${r - o > 0.5 ? '+' : ''}${fmt(r - o)}</td><td>${seta(r - o, o)}</td><td>${n ? situacao('pendente', `${n} a justificar`) : ''}</td></tr>${vis.map((d) => `<tr class="filha" data-pai="${esc(cc)}"${aberto ? '' : ' hidden'}><th scope="row">${esc(d.nome)}${falas.has(d.chave) ? `<span class="rm-nota falas">${ic('comentario', 14)}${falas.get(d.chave)}</span>` : ''}</th><td class="so-largo">${fmt(d.orc)}</td><td><button type="button" class="rm-numero" data-conta="${esc(d.chave)}" aria-haspopup="dialog" aria-label="${esc(d.nome)}, ${fmt(d.real)} mil realizados">${fmt(d.real)}</button></td><td class="so-largo">${d.dif > 0.5 ? '+' : ''}${fmt(d.dif)}</td><td>${seta(d.dif, d.orc)}</td><td>${estado(d)}</td></tr>`).join('')}`
    }).join('')}</tbody></table></div>`)
    ligarAbre(t); lugar.replaceChildren(t)
  }
  const qual = abas([{ v: 'todas', nome: 'Todas' }, { v: 'falta', nome: `Para justificar (${pendentes.length})` }], { rotulo: 'Contas', valor: filtro, escolha: true, aoMudar: (x) => { filtro = x; pintar() } }); $('#c-filtro', p).append(qual)
  // A ação da tela fica no topo e leva direto às contas que faltam.
  if (pendentes.length && pode(u.perfil, 'justificar') && v.situacao !== 'Aprovada') { const b = el<HTMLButtonElement>(`<button type="button" class="rm-bt">${ic('editar', 18)}Justificar ${pendentes.length} ${pendentes.length === 1 ? 'conta' : 'contas'}</button>`); b.onclick = () => { $<HTMLButtonElement>('[data-v="falta"]', qual).click(); p.scrollIntoView() }; $('.ctl', topo).append(b) }
  lugar.onclick = (e) => { const b = (e.target as Element).closest<HTMLElement>('[data-conta]'), d = b && ds.find((x) => x.chave === b.dataset.conta); if (d) abrirConta(app, d) }
  s.append(p); pintar()
  const alvo = ds.find((d) => d.chave === chegada?.conta); if (alvo) abrirConta(app, alvo)
}
