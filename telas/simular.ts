// Simular: mexe nas alavancas, vê o efeito até o caixa, busca uma meta e mede o risco. Nada muda na versão.
import { ALAVANCAS, aplicarCenario, buscarMeta, NEUTRO, type Alavanca, type Cenario, type Metrica } from '../src/dominio/cenario'
import { INCERTEZA_INICIAL, type ResultadoRisco } from '../src/dominio/risco'
import type { Plano } from '../src/dominio/plano'
import type { Premissas } from '../src/dominio/premissas'
import { reais } from '../src/analise/alertas'
import { fmt, lerNumero, semQuebra } from '../src/analise/format'
import { pode, versaoDeSimulacao } from '../src/gestao/gestao'
import { ic } from '../design-system/icones'
import { abas, campo, el, esc, folha, natureza, seletor } from '../design-system/pecas'
import type { App } from './app'
import { $, arvore, calcularAte, difTexto, faixaDeRisco, impacto, num, oQueMexe, regulador } from './blocos'
import { dif, valorDe } from './contas'
import { frase, novoId } from './regras'
import './planejar.css'

/** Alcance e passo de cada regulador, na unidade que a pessoa lê. */
const ALCANCE: Record<Alavanca, [number, number]> = { trafego: [20, 1], tarifa: [4, 0.5], opex: [5, 0.5], dissidio: [5, 0.5], cdi: [0.5, 0.1], capex: [30, 5] }
const METRICAS: { v: Metrica; nome: string }[] = [{ v: 'DRE910', nome: 'EBITDA' }, { v: 'DRE100', nome: 'Receita' }, { v: 'DRE900', nome: 'Resultado líquido' }, { v: 'saldoFinal', nome: 'Caixa em dezembro' }]
const sufixo = (a: Alavanca) => (ALAVANCAS.find((x) => x.id === a)!.pontos ? ' pontos' : '%')
const comSinal = (v: number, a: Alavanca, dec: number) => `${v > 0 ? '+' : ''}${fmt(v * 100, dec)}${sufixo(a)}`

/** O mesmo plano dá sempre a mesma faixa: voltar à tela não recalcula. */
const riscos = new WeakMap<Premissas, Promise<ResultadoRisco>>()
/** Risco em segundo plano: mil recálculos não podem travar a tela. */
const emSegundoPlano = (premissas: unknown, anos: number, aoAvancar: (feitas: number) => void) => new Promise<ResultadoRisco>((ok, erro) => {
  const w = new Worker(new URL('../src/dominio/risco.worker.ts', import.meta.url), { type: 'module' }), fim = (f: () => void) => { w.terminate(); f() }
  w.onmessage = (m: MessageEvent<{ resultado?: ResultadoRisco; erro?: string; feitas?: number }>) => { const { resultado, erro: x, feitas } = m.data; if (feitas) aoAvancar(feitas); if (resultado) fim(() => ok(resultado)); else if (x) fim(() => erro(new Error(x))) }
  w.onerror = (x) => fim(() => erro(new Error(x.message || 'o cálculo em segundo plano falhou')))
  w.postMessage({ premissas, incerteza: INCERTEZA_INICIAL, rodadas: 1000, anos })
})

/** Três perguntas, uma por vez. */
const VISTAS = { mudar: 'E se mudar?', meta: 'Chegar a uma meta', risco: 'Medir o risco' }
let vista: keyof typeof VISTAS = 'mudar'
export function telaSimular(app: App, s: HTMLElement) {
  if (app.cenario) vista = 'mudar'
  const { premissas: p, ano0, plano } = app.c, anos = Math.floor(plano.meses / 12)
  let ano = 0, base: Plano = calcularAte(p, 0)
  const topo = app.cabeca('Simular', ''), ctl = $('.ctl', topo), conclusao = $('.frase', topo); conclusao.setAttribute('aria-live', 'polite'); s.append(topo)

  // Cada pergunta tem a sua conclusão: a de uma aba não fica em cima da outra.
  const titulos: Record<keyof typeof VISTAS, string> = { mudar: '', meta: '', risco: 'Recalculando o plano mil vezes' }
  const titular = (v: keyof typeof VISTAS, html?: string) => { if (html !== undefined) titulos[v] = html; conclusao.innerHTML = titulos[vista] }
  const dinheiro = (v: number) => esc(semQuebra(reais(v)))

  if (pode(app.u.perfil, 'abrirPlanejamento')) ctl.insertAdjacentHTML('beforeend', `<button type="button" class="rm-bt" id="s-salva" disabled>${ic('salvar', 18)}Salvar como versão</button>`)
  // O que a pessoa mexe e o que acontece ficam na mesma vista; o caminho entre os dois vem embaixo.
  const q = el(`<div class="simula"><article class="rm-painel rm-cartao"><header><div><h3>Premissas</h3></div><button type="button" class="rm-bt neutro pequeno" id="s-volta" disabled>${ic('desfazer', 16)}Restaurar</button></header><div class="g g2 regs"></div></article><div class="rm-painel efeito" data-superficie="azul" aria-live="polite"></div></div>`), caminho = el(`<article class="rm-painel rm-cartao"><header><div><h3>Da premissa ao caixa</h3></div>${natureza('simulado')}</header><div class="arvore"></div></article>`)
  const parte = (v: keyof typeof VISTAS) => el(`<div class="g" role="tabpanel" aria-label="${VISTAS[v]}"></div>`), partes = { mudar: parte('mudar'), meta: parte('meta'), risco: parte('risco') }, trocar = (v: keyof typeof VISTAS) => { vista = v; for (const k in partes) partes[k as typeof v].hidden = k !== v; if (salva) salva.hidden = v !== 'mudar'; titular(v) }
  partes.mudar.append(q, caminho)
  const volta = $<HTMLButtonElement>('#s-volta', q), salva = topo.querySelector<HTMLButtonElement>('#s-salva'), desenho = arvore($('.arvore', caminho), base, base, 0)
  const cenario = (): Cenario => ({ ...NEUTRO, ...Object.fromEntries(regs.map(([id, r]) => [id, r.valor() / 100])) })
  const simular = () => {
    const c = cenario(), mudou = Object.values(c).some(Boolean); volta.disabled = !mudou; if (salva) salva.disabled = !mudou
    const sim = mudou ? calcularAte(aplicarCenario(p, c), ano) : base, de = ano * 12
    app.simulado = sim; desenho.mudar(sim, base, ano)
    const saidas = (['DRE910', 'DRE900', 'saldoFinal'] as const).map((cod, i) => ({ cod, nome: `${['EBITDA', 'Resultado líquido', 'Caixa em dezembro'][i]}`, v: valorDe(sim, cod, de, de + 12), o: valorDe(base, cod, de, de + 12) }))
    const d = saidas[0].v - saidas[0].o
    titular('mudar', !mudou ? `EBITDA orçado de ${dinheiro(saidas[0].o)} em ${ano0 + ano}` : Math.abs(d) < 0.5 ? `EBITDA de ${ano0 + ano} não muda` : `EBITDA de ${ano0 + ano} <mark class="${d > 0 ? 'bom' : 'ruim'}">${d > 0 ? 'sobe' : 'cai'} ${dinheiro(Math.abs(d))}</mark>, para ${dinheiro(saidas[0].v)}`)
    for (const [a, r] of regs) {
      const i = $<HTMLInputElement>('input', r.raiz), s = sufixo(a)
      if (!r.valor()) { $('output', r.raiz).textContent = 'sem mudança'; i.setAttribute('aria-valuetext', 'sem mudança') }
      $('.escala', r.raiz).innerHTML = `<span>${fmt(Number(i.min))}${s}</span><span>0</span><span>+${fmt(Number(i.max))}${s}</span>`
    }
    $('.rm-natureza', caminho).hidden = !mudou;
    $('.efeito', q).innerHTML = natureza(mudou ? 'simulado' : 'orcado') + saidas.map(({ cod, nome, v, o }, i) => `<div><h3 class="t-rotulo">${nome}<span class="so-largo"> de ${ano0 + ano}</span></h3><button type="button" class="rm-numero ${i ? 't-titulo' : 't-indicador'}" data-origem="${cod}" data-tipo="${mudou ? 'simulado' : 'orcado'}" data-de="${de}" data-fim="${de + 12}" aria-haspopup="dialog">${num(v)}</button><p class="linha t-rotulo">${!mudou ? '' : Math.abs(v - o) < 0.5 ? 'não muda' : `${Math.abs(dif(v, o)) >= 0.0005 && o > 0 ? difTexto(dif(v, o), true) : ''}<span>${v > o ? '+' : '−'}${semQuebra(reais(Math.abs(v - o)))}</span>`}</p></div>`).join('')
  }
  const regs = ALAVANCAS.map((a) => [a.id, regulador({ id: a.id, nome: a.rotulo, min: -ALCANCE[a.id][0], max: ALCANCE[a.id][0], passo: ALCANCE[a.id][1], sufixo: sufixo(a.id), aoMudar: simular })] as const)
  for (const [, r] of regs) r.raiz.append(el('<div class="escala t-legenda" aria-hidden="true"></div>'))
  $('.regs', q).append(...regs.map(([, r]) => r.raiz))
  volta.onclick = () => { regs.forEach(([, r]) => r.por(0)); simular() }
  if (salva) salva.onclick = () => {
    const c = cenario(), feito = ALAVANCAS.filter((a) => c[a.id]).map((a) => `${a.rotulo.toLowerCase()} ${comSinal(c[a.id], a.id, ALCANCE[a.id][1] % 1 ? 1 : 0)}`)
    const f = folha('Salvar como versão', `<p>Cria uma cópia de ${esc(app.v.nome)} com ${esc(feito.join(', '))}. Ela começa em preparação e segue o caminho de aprovação.</p>`, app.raiz), n = campo({ rotulo: 'Nome da versão', valor: `${app.v.nome}, ${feito[0]}` }), b = el<HTMLButtonElement>(`<button type="button" class="rm-bt" style="justify-self:start">${ic('salvar', 18)}Criar versão</button>`)
    b.onclick = () => { if (!n.texto()) { n.erro('Dê um nome.'); return } try { const id = novoId(app.e), e = versaoDeSimulacao(app.e, app.v.id, id, n.texto(), app.u, { agora: app.agora(), premissas: aplicarCenario(p, c) }); f.close(); app.gravar(e, { quieto: true, recado: `${n.texto()} criada.` }); app.ir('versoes', id) } catch (x) { n.erro(frase(x)) } }
    f.lastElementChild!.append(n.raiz, b); n.entrada.select()
  }
  if (app.cenario) { for (const [id, r] of regs) r.por((app.cenario[id] ?? 0) * 100); app.cenario = undefined }
  simular()

  // Meta: o caminho inverso, do resultado para a premissa
  const meta = el(`<div class="rm-painel rm-cartao meta"><header><div><h3>Meta</h3><p class="t-legenda t-2">Sobre o orçado, sem as mudanças da outra aba.</p></div></header><div class="g g3" id="m-campos"></div><div id="m-saida" aria-live="polite"></div><div id="m-graf"></div></div>`), lado = el('<div class="g g2"></div>'), mexe = el('<div class="casca"></div>')
  let metrica: Metrica = 'DRE910', alavanca: Alavanca = 'trafego'
  const atual = () => { const r = base; return metrica === 'saldoFinal' ? r.resultado.fluxo.saldoFinal[ano * 12 + 11] : valorDe(r, metrica, ano * 12, ano * 12 + 12) }
  const redondo = () => fmt(Math.round((atual() + Math.abs(atual()) * 0.05) / 100) * 100)
  const alvo = campo({ rotulo: 'Chegar a', valor: redondo(), antes: 'R$', unidade: 'mil', numero: true, aoMudar: () => achar() })
  const achar = (): string | void => {
    const v = lerNumero(alvo.texto()), saida = $('#m-saida', meta)
    if (v === null) return 'Digite um número.'
    const r = buscarMeta(p, alavanca, metrica, ano, v), nome = ALAVANCAS.find((a) => a.id === alavanca)!.rotulo, m = METRICAS.find((x) => x.v === metrica)!.nome
    // Uma barra só: o orçado e, em cor, o pedaço que a mudança acrescenta ou tira.
    const de = atual(), ate = r.resultado, d = ate - de, min = Math.min(0, de, ate, v), max = Math.max(0, de, ate, v), pos = (x: number) => ((x - min) / (max - min || 1)) * 100
    const trecho = (classe: string, x: number, y: number) => `<i class="${classe}" style="left:${pos(Math.min(x, y))}%;width:${Math.abs(pos(y) - pos(x))}%"></i>`, menor = Math.abs(ate) < Math.abs(de) ? ate : de
    $('#m-graf', meta).innerHTML = `<div class="lacuna"><div class="trilho" aria-hidden="true">${trecho('hoje', 0, menor)}${trecho(d < 0 ? 'ruim' : 'bom', de, ate)}${r.atingida ? '' : trecho('falta', ate, v)}</div><p class="t-rotulo"><span>Orçado ${dinheiro(de)}</span><span class="rm-dif ${d < 0 ? 'ruim' : 'bom'}">${ic(d < 0 ? 'desce' : 'sobe', 13)}${d < 0 ? '−' : '+'}${dinheiro(Math.abs(d))}</span><span>${r.atingida ? 'Meta' : 'Chega a'} ${dinheiro(ate)}</span></p>${r.atingida ? '' : `<p class="t-rotulo"><mark class="pede">Faltam ${dinheiro(Math.abs(v - ate))} para a meta</mark></p>`}</div>`
    titular('meta', r.atingida ? `${esc(m)} de ${dinheiro(ate)} em ${ano0 + ano} pede ${esc(nome.toLowerCase())} em ${comSinal(r.valor, alavanca, 2)}` : `Só com ${esc(nome.toLowerCase())}, ${esc(m)} não chega a ${dinheiro(v)} em ${ano0 + ano}`)
    saida.innerHTML = r.atingida ? `<p class="t-indicador">${comSinal(r.valor, alavanca, 2).replace(/(%| pontos)$/, '<span class="t-unidade">$1</span>')}</p><p class="t-rotulo">${esc(nome)}, para ${esc(m)} de ${semQuebra(reais(r.resultado))} em ${ano0 + ano}. O orçado é ${semQuebra(reais(atual()))}.</p>` : `<p class="t-titulo">Só com ${esc(nome.toLowerCase())} não chega</p><p class="t-rotulo">O mais perto é ${semQuebra(reais(r.resultado))}, com ${comSinal(r.valor, alavanca, 1)}.</p>`
  }
  const rotulado = (t: string, x: HTMLElement) => { const r = el(`<div class="rm-campo"><span class="t-rotulo">${t}</span></div>`); r.append(x); return r }
  $('#m-campos', meta).append(rotulado('Resultado', seletor({ rotulo: 'Resultado', opcoes: METRICAS, valor: metrica, aoMudar: (v) => { metrica = v as Metrica; alvo.por(redondo()); achar() } })), alvo.raiz, rotulado('Mexendo em', seletor({ rotulo: 'Mexendo em', opcoes: ALAVANCAS.map((a) => ({ v: a.id, nome: a.rotulo })), valor: alavanca, aoMudar: (v) => { alavanca = v as Alavanca; achar() } })))
  lado.append(meta, mexe)

  const calor = el('<div class="casca"></div>')
  const doAno = () => { base = calcularAte(p, ano); simular(); alvo.por(redondo()); achar(); const t = oQueMexe(p, ano); mexe.replaceChildren(t.raiz); t.pintar(); calor.replaceChildren(impacto(p, ano)) }
  if (anos > 1) ctl.firstElementChild!.after(seletor({ rotulo: 'Ano da simulação', icone: 'calendario', valor: '0', opcoes: Array.from({ length: anos }, (_, i) => ({ v: String(i), nome: String(ano0 + i) })), aoMudar: (v) => { ano = Number(v); doAno() } }))
  partes.meta.append(lado); if (anos > 1) partes.risco.append(faixaDeRisco(ano0, 1000, (avanco) => { const r = riscos.get(p) ?? emSegundoPlano(p, Math.min(10, anos), avanco); riscos.set(p, r); r.catch(() => riscos.delete(p))
    r.then((x) => { const i = x.ebitda.length - 1, u = x.ebitda[i]; titular('risco', `Em 1 de cada 20 cenários, o EBITDA de ${ano0 + i} fica abaixo de ${dinheiro(u.p[0])}; o plano prevê ${dinheiro(u.base)}`) }, () => titular('risco', 'Não foi possível medir o risco'))
    return r }))
  if (anos === 1) titulos.risco = `Efeito de cada premissa no resultado de ${ano0}`
  partes.risco.append(calor)
  const qual = el('<div class="grupos"></div>'); qual.append(abas(Object.entries(VISTAS).map(([v, nome]) => ({ v, nome })), { rotulo: 'O que simular', valor: vista, aoMudar: (v) => trocar(v as keyof typeof VISTAS) }))
  s.append(qual, ...Object.values(partes)); trocar(vista); doAno()
}
