// Blocos que as telas e o catálogo compartilham: recebem as contas da versão e devolvem peças já montadas.
import { calcularPlano, type Plano } from '../src/dominio/plano'
import type { Premissas } from '../src/dominio/premissas'
import { sensibilidade, type Cenario } from '../src/dominio/cenario'
import type { ResultadoRisco } from '../src/dominio/risco'
import { anosDe } from '../src/engine/longoprazo'
import { avaliarAlertas, formatarMetrica, METRICAS, reais, serieMetrica } from '../src/analise/alertas'
import { responder, SUGESTOES_AREA, sugestoesDoPlano } from '../src/analise/assistente'
import { fmt, fmtPct, mesLongo, nomeMes, semQuebra } from '../src/analise/format'
import { dinheiro, nosDoPlano, ponteEbitda, reparteDaReceita, resumoAnual } from '../src/analise/pontes'
import { EXPLICACOES } from '../src/analise/relatorio'
import { ALERTAS_EXEMPLO, type Tela } from '../src/analise/tipos'
import type { MetricaAlerta } from '../src/gestao/gestao'
import { ENTRADAS, medirElos, RESULTADOS } from '../src/motor/regras'
import { cartao, cascata, colunasUso, fluxo, intervalo, leque, medidor, regua, tabelaHtml, tornado, type DadosIntervalo, type Degrau } from '../design-system/graficos'
import { ic, type Nome } from '../design-system/icones'
import { mapa } from '../design-system/maquete'
import { abas, el, esc, etiqueta, folha, natureza, par, situacao, variacao } from '../design-system/pecas'
import { abrirDegrau, desvioEmFrase, dif, linhaDe, naFaixa, nomeDe, opexDe, partesNoPeriodo, ponteDoResultado, pracaMaisLonge, valorDe, type Contas } from './contas'
import { pontosDe, type Ponto } from './regras'

export const $ = <T extends HTMLElement = HTMLElement>(s: string, de: ParentNode = document) => de.querySelector<T>(s)!
/** Dinheiro curto em uma linha só, com o sinal antes de tudo: −R$ 2,1 mi. */
export const mi = (v: number) => `${v <= -0.5 ? '−' : ''}${semQuebra(reais(Math.abs(v)))}`
/** Dinheiro grande: R$ na frente, a grandeza atrás e o sinal antes de tudo. */
export const num = (v: number) => { const d = dinheiro(v), u = d.u.replace('R$', '').trim(); return `${/^[-−]/.test(d.v) ? '−' : ''}<span class="t-unidade antes">R$</span>${d.v.replace(/^[-−]/, '')}${u ? `<span class="t-unidade">${u}</span>` : ''}` }
export const pctSinal = (v: number) => `${v > 0 ? '+' : ''}${fmtPct(v)}`
export const difTexto = (v: number, sobeBom: boolean) => Math.abs(v) < 0.0005 ? '<span class="rm-dif t-rotulo t-2">igual ao orçado</span>' : `<span class="rm-dif t-rotulo ${(v > 0) === sobeBom ? 'bom' : 'ruim'}">${ic(v > 0 ? 'sobe' : 'desce', 13)}${pctSinal(v)}</span>`
export const logo = (alt: number) => `<svg height="${alt}" viewBox="0 0 404 176" role="img" aria-label="Rota Mogiana"><path fill="#fff" d="M0 50h54v125H0zM52 0c38 0 73 15 99 43-10 17-18 37-21 57C112 72 84 54 52 54z"/><path fill="#00d5fb" d="M141 175v-25C141 60 200 0 280 0v54c-50 0-85 36-85 96v25zM263 175v-25C263 60 322 0 402 0v54c-50 0-85 36-85 96v25z"/></svg>`
export const ticks = (corte: number) => `<span class="linha t-rotulo"><span class="ticks" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<i class="${i < corte ? '' : 'falta'}"></i>`).join('')}</span>${corte} de 12 meses<span class="so-largo" style="margin-left:-8px">realizados</span></span>`
export const rotuloPeriodo = (ano0: number, de: number, fim: number) => fim - de === 1 ? mesLongo(de, ano0) : de % 12 === 0 && fim - de === 12 ? String(ano0 + de / 12) : `${nomeMes(de % 12)} a ${mesLongo(fim - 1, ano0)}`

export function botaoTema(aoTrocar?: (t: string) => void) {
  const b = el<HTMLButtonElement>('<button type="button" class="rm-vidro rm-circulo"></button>')
  const aplicar = (t: string) => { document.documentElement.dataset.tema = t; b.innerHTML = ic(t === 'marinho' ? 'sol' : 'lua', 22); b.setAttribute('aria-label', `Trocar para o tema ${t === 'marinho' ? 'claro' : 'marinho'}`) }
  b.onclick = () => { const t = document.documentElement.dataset.tema === 'marinho' ? 'claro' : 'marinho'; aplicar(t); aoTrocar?.(t) }
  return { raiz: b, aplicar }
}

/* ---------- Origem do número ---------- */
type TipoOrigem = 'real' | 'orcado' | 'projetado' | 'simulado'
type ComSimulacao = Contas & { /** O plano recalculado que está na tela Simular. */ simulado?: Plano }
function origem(c: ComSimulacao, cod: string, tipo: TipoOrigem, de: number, fim: number, raiz: HTMLElement) {
  const p = { real: c.real, orcado: c.plano, projetado: c.previsto, simulado: c.simulado ?? c.plano }[tipo], x = EXPLICACOES[cod], varios = tipo === 'projetado' && de === 0 && fim > 12, v = varios ? naFaixa(c, cod, fim).v : valorDe(p, cod, de, fim), o = valorDe(c.plano, cod, de, fim), sinal = v < 0 && o < 0 ? -1 : 1
  const partes = varios ? naFaixa(c, cod, fim).partes : partesNoPeriodo(p, cod, de, fim), pct = cod === 'DRE920'
  folha(nomeDe(cod), `<div><p class="t-indicador">${pct ? fmtPct(v) : num(v)}</p><div class="linha" style="margin-top:12px">${natureza(tipo)}<span class="t-rotulo t-2">${rotuloPeriodo(c.ano0, de, fim)}</span></div></div>
    ${tipo === 'real' && !pct ? par(v * sinal, o * sinal, (q) => mi(q * sinal)) : ''}
    ${partes.length ? `<div><h3 class="t-rotulo t-2">Composição</h3><dl class="partes">${partes.map((q) => `<div><dt>${esc(q.nome)}</dt><dd>${mi(q.v)}</dd></div>`).join('')}<div><dt>Total</dt><dd>${mi(v)}</dd></div></dl></div>` : ''}
    <div class="rm-grupo"><h3 class="t-rotulo t-2">Como é calculado</h3><p style="margin-top:6px">${esc(x.formula)}</p>${x.origem ? `<p class="t-legenda t-2" style="margin-top:8px">Regra ${esc(x.origem)}</p>` : ''}</div>`, raiz)
}
/** Os números que entram em cada indicador que é uma divisão, na ordem da conta. */
const DIVISAO: Partial<Record<MetricaAlerta, (s: ReturnType<typeof resumoAnual>, p: Plano, i: number) => [string, number][]>> = {
  margem: (s, _, i) => [['EBITDA', s.ebitda[i]], ['Receita líquida', s.liquida[i]]],
  cobertura: (s, _, i) => [['EBITDA', s.ebitda[i]], ['IR e CSLL pagos', s.ir[i]], ['Juros e amortização', s.servico[i]]],
  dividaEbitda: (s, p, i) => [['Dívida em dezembro', p.resultado.balanco.emprestimos[i * 12 + 11]], ['Caixa em dezembro', s.caixa[i]], ['EBITDA', s.ebitda[i]]],
}
function origemDoIndicador(c: Contas, m: MetricaAlerta, ano: number, raiz: HTMLElement) {
  const nome = c.regras.find((r) => r.metrica === m)?.nome ?? METRICAS[m].rotulo, texto = formatarMetrica(m, serieMetrica(c.plano, m)[ano]), partes = DIVISAO[m]?.(resumoAnual(c.plano), c.plano, ano) ?? []
  folha(nome, `<div><p class="t-indicador">${esc(semQuebra(texto))}</p><div class="linha" style="margin-top:12px">${natureza('orcado')}<span class="t-rotulo t-2">${c.ano0 + ano}</span></div></div>
    ${partes.length ? `<dl class="partes">${partes.map(([n, v]) => `<div><dt>${n}</dt><dd>${mi(v)}</dd></div>`).join('')}<div><dt>${esc(nome)}</dt><dd>${esc(texto)}</dd></div></dl>` : ''}
    <div class="rm-grupo"><h3 class="t-rotulo t-2">Como é calculado</h3><p style="margin-top:6px">${esc(METRICAS[m].como)}</p></div>`, raiz)
}
/** Todo número com data-origem abre a composição e a regra (princípio 5). */
export function ligarOrigem(raiz: HTMLElement, contas: () => ComSimulacao | null) {
  raiz.addEventListener('click', (e) => { const b = (e.target as Element).closest<HTMLElement>('[data-origem]'), c = contas(), cod = b?.dataset.origem; if (!b || !c || !cod) return; if (cod in METRICAS) origemDoIndicador(c, cod as MetricaAlerta, Number(b.dataset.de ?? 0) / 12, raiz); else origem(c, cod, (b.dataset.tipo ?? 'real') as TipoOrigem, Number(b.dataset.de ?? 0), Number(b.dataset.fim ?? c.corte), raiz) })
}

/* ---------- Busca universal ---------- */
export function buscar(c: Contas, raiz: HTMLElement, { inicial = '', telas = [], aoAbrir }: { inicial?: string; telas?: { id: Tela; rotulo: string }[]; aoAbrir?: (t: Tela, cenario?: Partial<Cenario>) => void } = {}) {
  if (document.querySelector('.rm-busca')) return
  const ctx = { plano: c.plano, real: c.real, mesCorte: c.corte, macro: c.macro, ccs: c.ccs, alertas: c.regras, telas }, volta = document.activeElement as HTMLElement | null
  const d = el<HTMLDialogElement>(`<dialog class="rm-busca" aria-label="Busca universal"><form>${ic('busca', 24)}<input type="text" aria-label="Busque um valor ou faça uma pergunta" placeholder="Valor ou pergunta" autocomplete="off" enterkeyhint="search"><button type="button" class="rm-vidro rm-circulo" aria-label="Fechar">${ic('fechar', 18)}</button></form><div class="saida" aria-live="polite"></div></dialog>`)
  const campo = $<HTMLInputElement>('input', d), saida = $('.saida', d)
  const sugestoes = (s: string[]) => `<div class="rm-sugestoes">${s.map((t) => `<button type="button" class="rm-bt neutro pequeno" data-p="${esc(t)}">${esc(t)}</button>`).join('')}</div>`
  let cenario: Partial<Cenario> | undefined
  const perguntar = (t: string) => {
    campo.value = t
    const r = responder(t, ctx), tela = aoAbrir && r.tela && telas.find((x) => x.id === r.tela)
    cenario = r.cenario
    saida.innerHTML = `<p class="t-destaque">${esc(semQuebra(r.texto))}</p>${r.tabela ? `<div class="rm-rola">${tabelaHtml({ cab: r.tabela.cab, linhas: r.tabela.linhas }).replace('rm-tabela', 'rm-tabela empilha')}</div>` : ''}${r.como ? `<p class="t-rotulo t-2">${esc(r.como)}</p>` : ''}${tela ? `<button type="button" class="rm-bt secundario" data-ir="${tela.id}" style="justify-self:start">Abrir ${esc(tela.rotulo)}${ic('direita', 18)}</button>` : ''}${sugestoes(r.sugestoes.slice(0, 4))}`
  }
  saida.innerHTML = sugestoes(c.macro ? sugestoesDoPlano(c.plano) : SUGESTOES_AREA)
  $('form', d).onsubmit = (e) => { e.preventDefault(); if (campo.value.trim()) perguntar(campo.value.trim()) }
  d.onclick = (e) => { const a = e.target as Element, p = a.closest<HTMLElement>('[data-p]'), ir = a.closest<HTMLElement>('[data-ir]'); if (p) { perguntar(p.dataset.p!); campo.focus() } else if (ir) { d.close(); aoAbrir!(ir.dataset.ir as Tela, cenario) } else if (a === d || a.closest('.rm-circulo')) d.close() }
  d.onclose = () => { d.remove(); volta?.focus?.({ preventScroll: true }) }
  raiz.append(d); d.showModal(); campo.focus(); if (inicial) perguntar(inicial)
}

/* ---------- Faixa de abertura ---------- */
/** Abre toda tela do mesmo jeito: onde estou, a conclusão e os controles. O que sustenta a conclusão entra embaixo. */
export const capa = (titulo: string, frase: string, contexto = '') => el(`<header class="capa" data-superficie="marinho"><div class="p-topo"><div class="diz"><div class="linha t-rotulo"><h1 class="t-rotulo">${esc(titulo)}</h1>${contexto}</div><p class="t-titulo frase">${esc(frase)}</p></div><div class="linha ctl"></div></div></header>`)
/** Diz de que é a diferença sem repetir a cor dela. */
export const DO_ORCADO = ' <span class="t-2">do orçado</span>'
export interface Kpi { nome: string; /** Número já montado. */ valor: string; nota?: string }
export const kpis = (v: Kpi[]) => `<dl class="rm-kpis" style="--n:${v.length}">${v.map((k) => `<div><dt>${esc(k.nome)}</dt><dd class="valor">${k.valor}</dd>${k.nota ? `<dd>${k.nota}</dd>` : ''}</div>`).join('')}</dl>`
/** Realizado até o corte, com a distância do orçado e a origem a um toque. */
export function kpiDe(c: Contas, nome: string, cod: string, sobeBom = true): Kpi {
  const [r, o] = [c.real, c.plano].map((p) => valorDe(p, cod, 0, c.corte)), pct = cod === 'DRE920', d = r - o, igual = Math.abs(d) < (pct ? 0.0005 : 0.5)
  return { nome, valor: `<button type="button" class="rm-numero" data-origem="${cod}" aria-haspopup="dialog">${pct ? fmtPct(r) : num(r)}</button>`, nota: pct && !igual ? `<span class="rm-dif ${d > 0 === sobeBom ? 'bom' : 'ruim'}">${ic(d > 0 ? 'sobe' : 'desce', 13)}${d > 0 ? '+' : ''}${fmt(d * 100, 1)} ${Math.abs(d) < 0.02 ? 'ponto' : 'pontos'}</span>${DO_ORCADO}` : `${difTexto(igual ? 0 : dif(r, o), sobeBom)}${igual ? '' : DO_ORCADO}` }
}

/* ---------- O que fazer ---------- */
export interface Agir { nome: string; sub: string; icone: Nome; /** O tamanho do assunto, já montado. */ valor?: string; /** Espera por quem está usando. */ minha?: boolean; /** Passou de um limite. */ grave?: boolean; abrir?: () => void }
/** Cada item leva ao lugar onde ele se resolve. */
export function listaAgir(itens: Agir[]) {
  const r = el(`<ul class="rm-lista solta">${itens.map((x) => { const t = x.abrir ? 'button' : 'div'; return `<li><${t}${x.abrir ? ' type="button"' : ''} class="rm-linha${x.abrir ? '' : ' parada'}"><span class="rm-icone${x.grave ? ' vermelho' : x.minha ? ' ambar' : ''}">${ic(x.icone, 18)}</span><span class="nome">${esc(x.nome)}${x.sub ? `<small class="t-legenda t-2">${esc(x.sub)}</small>` : ''}</span>${x.valor ? `<b class="quanto">${esc(x.valor)}</b>` : ''}${x.abrir ? ic('adiante', 16) : ''}</${t}></li>` }).join('')}</ul>`)
  r.querySelectorAll<HTMLElement>('.rm-linha').forEach((b, i) => { if (itens[i].abrir) b.onclick = itens[i].abrir! })
  return r
}
/** O ponto de atenção como linha da lista; quem chama diz aonde ele leva. */
export const agirDe = (p: Ponto): Agir => ({ nome: p.nome, sub: p.sub, valor: p.valor, icone: ({ limite: 'recusado', justificar: 'editar', caixa: 'divida', praca: 'mapa' } as const)[p.tipo], grave: p.tipo === 'limite' })

/* ---------- Painel ---------- */
/** Um passo da conta que vai da receita ao resultado. */
export const PASSOS: { cod: string; nome: string; sinal: string; sobeBom: boolean; filha?: boolean }[] = [{ cod: 'DRE100', nome: 'Receita', sinal: '', sobeBom: true }, { cod: 'DRE130', nome: 'Tributos', sinal: '−', sobeBom: false }, { cod: 'DRE200', nome: 'Custos', sinal: '−', sobeBom: false }, { cod: 'DRE211', nome: 'Folha, dentro dos custos', sinal: '', sobeBom: false, filha: true }, { cod: 'DRE910', nome: 'EBITDA', sinal: '=', sobeBom: true }, { cod: 'DRE900', nome: 'Resultado líquido', sinal: '', sobeBom: true }]
export interface PassoDaConta { id: string; nome: string; sinal?: string; filha?: boolean; valor: string; dif: string }
/** Conta que se lê de cima para baixo; tocar numa linha escolhe a série do gráfico ao lado. */
export const tabelaConta = (cab: string[], passos: PassoDaConta[]) => `<table class="rm-tabela conta-dre"><thead><tr>${cab.map((x) => `<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody>${passos.map((p) => `<tr${p.filha ? ' class="filha"' : ''}><th scope="row"><button type="button" class="qual" data-serie="${esc(p.id)}" aria-pressed="false" aria-label="${esc(p.nome.split(',')[0])} no gráfico"><i aria-hidden="true">${p.sinal ?? ''}</i><span>${esc(p.nome).replace(/,.*/, '<span class="so-largo">$&</span>')}</span></button></th><td>${p.valor}</td><td>${p.dif}</td></tr>`).join('')}</tbody></table>`
export const marcarSerie = (r: HTMLElement, id: string) => r.querySelectorAll<HTMLElement>('[data-serie]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.serie === id)))
/** Situação na faixa `topo`; em `s`, por que, o que fazer, onde na rodovia e se o ano fecha. */
export function painel(topo: HTMLElement, s: HTMLElement, c: Contas, agir: Agir[] = pontosDe(c).map(agirDe)) {
  const { plano, real, previsto, premissas, corte, ano0 } = c, ate = (p: Plano, cod: string, de = 0, fim = corte) => valorDe(p, cod, de, fim), soma = (v: readonly number[]) => v.reduce((a, b) => a + b, 0), mes = nomeMes(corte - 1)
  const eR = ate(real, 'DRE910'), eO = ate(plano, 'DRE910'), vE = dif(eR, eO)
  const sit = el(`<div class="p-des"><div class="esq"><div><h2 class="t-rotulo t-2">EBITDA até ${mes}</h2><p class="p-num" style="margin-top:6px"><button type="button" class="rm-numero t-indicador" data-origem="DRE910" aria-haspopup="dialog">${num(eR)}</button>${variacao(`${pctSinal(vE)} do orçado`, vE > 0, vE > 0)}</p></div>
      ${par(eR, eO, mi)}
      ${tabelaConta(['Da receita ao resultado', `Até ${mes}`, 'Do orçado'], PASSOS.map(({ cod, sobeBom, ...x }) => ({ ...x, id: cod, valor: `<button type="button" class="rm-numero" data-origem="${cod}" aria-haspopup="dialog">${mi(ate(real, cod))}</button>`, dif: difTexto(dif(ate(real, cod), ate(plano, cod)), sobeBom).replace('igual ao orçado', 'igual') })))}</div>
    <div class="heroi" data-superficie="azul"><div class="alto"><div><h2 class="t-rotulo" id="h-que" aria-live="polite"></h2><button type="button" class="rm-numero t-titulo" id="h-num" data-tipo="projetado" data-de="0" aria-haspopup="dialog" style="display:block;margin-top:8px"></button></div><div id="h-faixa"></div></div><div id="h-graf"></div><div class="rm-legenda" id="h-leg">${natureza('real')}${natureza('orcado')}${natureza('projetado')}</div></div></div>`)
  topo.append(sit)

  // Situação: tocar numa linha da conta troca a série do gráfico.
  const anos = Math.floor(plano.meses / 12); let metrica = 'DRE910', faixa = '1'
  const monta = (): { d: DadosIntervalo; ini: [number, number]; total: number } => {
    const nome = PASSOS.find((m) => m.cod === metrica)!.nome.split(',')[0]
    if (faixa === '1') { const v = previsto.resultado.dre[metrica].slice(0, 12); return { d: { rotulos: v.map((_, i) => nomeMes(i)), valores: v, base: plano.resultado.dre[metrica].slice(0, 12), corte, fmt: mi, eixo: mi, titulo: `${nome} por mês em ${ano0}` }, ini: [0, Math.max(1, corte - 1)], total: soma(v) } }
    // O primeiro ano é o mesmo número da faixa de 1 ano: realizado até o corte e projetado depois.
    const n = Number(faixa), v = anosDe(plano.resultado.dre[metrica], 'soma').slice(0, n); v[0] = soma(previsto.resultado.dre[metrica].slice(0, 12))
    return { d: { rotulos: v.map((_, i) => String(ano0 + i)), valores: v, corte: 0, fmt: mi, eixo: mi, titulo: `${nome} por ano, de ${ano0} a ${ano0 + n - 1}` }, ini: [0, Math.min(n - 1, 4)], total: soma(v) }
  }
  const ini = monta(), atualizar = intervalo($('#h-graf', sit), ini.d, ini.ini, 330)
  const dizer = (t: number) => {
    const n = $('#h-num', sit), nome = PASSOS.find((m) => m.cod === metrica)!.nome.split(',')[0]; n.innerHTML = num(t); n.dataset.origem = metrica; n.dataset.fim = String(Number(faixa) * 12)
    $('#h-que', sit).textContent = `${nome} ${faixa === '1' ? `em ${ano0}` : `de ${ano0} a ${ano0 + Number(faixa) - 1}`}, realizado e projetado`
    marcarSerie(sit, metrica); $('#h-leg', sit).hidden = faixa !== '1'
  }
  const pintar = () => { const m = monta(); atualizar(m.d, m.ini); dizer(m.total) }
  dizer(ini.total)
  $('.conta-dre', sit).onclick = (e) => { const b = (e.target as Element).closest<HTMLElement>('[data-serie]'); if (b && b.dataset.serie !== metrica) { metrica = b.dataset.serie!; pintar() } }
  $('#h-faixa', sit).append(abas([...new Set([1, 5, 10, 30].map((n) => Math.min(n, anos)))].map((n) => ({ v: String(n), nome: `${n} ${n === 1 ? 'ano' : 'anos'}` })), { rotulo: 'Período', valor: faixa, escolha: true, classe: '', aoMudar: (v) => { faixa = v; pintar() } }))

  // Explicação e ação lado a lado: a causa e onde mexer.
  const ponte = ponteDoEbitda(c, 350), lado = el('<div class="g g95"></div>'), fazer = el(`<article class="rm-painel rm-cartao"><header><div><h3>Onde agir?</h3><p class="resposta">${agir.length ? `${agir.length} ${agir.length === 1 ? 'ponto' : 'pontos, do mais urgente ao menos'}.` : 'Nada pede ação agora.'}</p></div></header></article>`)
  if (agir.length) fazer.append(listaAgir(agir.length > 6 ? agir.slice(0, 5) : agir))
  if (agir.length > 6) { const b = el<HTMLButtonElement>(`<button type="button" class="rm-bt neutro pequeno">Mostrar mais ${agir.length - 5}</button>`); b.onclick = () => { b.remove(); fazer.lastElementChild!.replaceWith(listaAgir(agir)) }; fazer.append(b) }
  lado.append(ponte.raiz, fazer); s.append(lado); ponte.pintar()

  // Onde na rodovia: o ponto no mapa e a linha ao lado são a mesma coisa.
  const m = mapa([{ id: 'P1', tipo: 'praca' }, { id: 'obra', tipo: 'obra' }, { id: 'P2', tipo: 'praca' }, { id: 'base', tipo: 'base' }, { id: 'P3', tipo: 'praca' }])
  const daPraca = (p: Plano) => p.receitaPraca.map((v) => soma(v.slice(0, corte))), rP = daPraca(real), oP = daPraca(plano), amp = premissas.investimentos.find((i) => i.classe.startsWith('Ampliação'))
  const daBase = (p: Plano) => soma(p.detalheCustos.filter((d) => d.cc === '2100').map((d) => soma(d.valores.slice(0, corte)))), conserva = daBase(real)
  const info: Record<string, { nome: string; curto?: string; v: string; sub: string; dif?: string }> = {}, longe = pracaMaisLonge(c)
  premissas.pracas.forEach((p, k) => { info[p.id] = { nome: p.municipio, v: mi(rP[k]), sub: `${fmt(p.vdm)} veículos por dia, ${fmtPct(rP[k] / soma(rP))} da receita`, dif: difTexto(dif(rP[k], oP[k]), true) } })
  info.base = { nome: 'Conservação', v: mi(conserva), sub: `${fmt(soma(premissas.folha.linhas.filter((l) => l.cc === '2100').map((l) => l.quantidade)))} pessoas, ${fmtPct(conserva / ate(real, 'DRE200'))} dos custos`, dif: difTexto(dif(conserva, daBase(plano)), false) }
  if (amp) { const entra = amp.entradaOperacao.split('-').reverse().join('/'); info.obra = { nome: 'Terceira faixa', curto: `em ${entra}`, v: mi(amp.valor), sub: `Obra, entra em operação em ${entra}` } }
  const onde = el(`<article class="rm-painel rm-cartao mapa" id="mapa"><header><div><h3>Como está cada ponto da rodovia até ${mes}?</h3><p class="resposta">${longe && longe.d < -0.5 ? `${esc(longe.p.municipio)} tem a maior falta de receita: ${mi(-longe.d)} abaixo do orçado.` : 'Todas as praças estão no orçado ou acima.'}</p></div></header><div class="lugares"><div class="rola" tabindex="0" role="group" aria-label="Mapa da rodovia"><div class="palco"><div class="dentro" style="padding-top:48px"><div style="position:relative">${m.html}${m.pontos.filter((p) => info[p.id]).map((p) => `<button type="button" class="rm-vidro pino-mapa" data-id="${esc(p.id)}" style="left:${p.x * 100}%;top:calc(${p.y * 100}% - 20px)"><span>${esc(info[p.id].nome)}</span><b>${esc(info[p.id].curto ?? info[p.id].v)}</b></button>`).join('')}</div></div></div></div>
    <ul class="rm-lista solta">${Object.entries(info).map(([id, x]) => `<li><button type="button" class="rm-linha" data-id="${esc(id)}"><span class="nome">${esc(x.nome)}<small class="t-legenda t-2">${esc(x.sub)}</small></span><span class="fim"><b>${x.v}</b>${x.dif ?? ''}</span></button></li>`).join('')}</ul></div></article>`)
  $<HTMLElement>('.maquete', onde).style.overflow = 'visible'
  const escolher = (id: string) => onde.querySelectorAll<HTMLElement>('[data-id]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === id)))
  onde.onclick = (e) => { const b = (e.target as Element).closest<HTMLElement>('[data-id]'); if (b) escolher(b.dataset.id!) }
  escolher(longe?.p.id ?? 'base'); s.append(onde)

  // O ano fecha? Quanto do orçamento já foi e a folga para pagar a dívida.
  const obras = [soma(real.entrada.capex.slice(0, corte)), soma(plano.entrada.capex.slice(0, 12))]
  const uso = ([['Receita', ate(real, 'DRE100'), ate(plano, 'DRE100', 0, 12), 1], ['Folha', ate(real, 'DRE211'), ate(plano, 'DRE211', 0, 12), 2], ['Operação', opexDe(real, corte), opexDe(plano, 12), 2], ['Obras', obras[0], obras[1], 2]] as const).filter((x) => x[2] > 0)
  const fora = uso.map(([nome, r, o]) => ({ nome, parte: r / o })).reduce((a, b) => (Math.abs(b.parte - corte / 12) > Math.abs(a.parte - corte / 12) ? b : a)), cob = avaliarAlertas(plano, c.regras).find((a) => a.regra.metrica === 'cobertura' && a.serie[0] !== null), vezes = (v: number | null) => formatarMetrica('cobertura', v)
  const fecha = el(`<div class="g g2"><article class="rm-painel rm-cartao"><header><div><h3>Quanto do orçado de ${ano0} já se realizou?</h3><p class="resposta">${esc(fora.nome)} em ${fmt(fora.parte * 100)}%, com ${fmt((corte / 12) * 100)}% do ano completo.</p></div></header>${colunasUso(uso.map(([nome, r, o, tom]) => ({ nome, parte: r / o, tom, dica: `${nome}: ${mi(r)} de ${mi(o)}` })), corte / 12)}<p class="t-legenda t-2 agora-leg"><i></i>Fim de ${mes}: ${fmt((corte / 12) * 100)}% do ano</p></article>
    ${cob ? `<article class="rm-painel rm-cartao"><header><div><h3>Sobra dinheiro para pagar a dívida de ${ano0}?</h3><p class="resposta">${cob.serie[0]! >= cob.regra.limite ? 'Sim, acima' : 'Não, abaixo'} do mínimo de ${vezes(cob.regra.limite)}.</p></div>${c.regras === ALERTAS_EXEMPLO ? etiqueta('Limite de exemplo') : ''}</header><button type="button" class="rm-numero t-indicador" data-origem="cobertura" aria-haspopup="dialog" style="align-self:flex-start">${vezes(cob.serie[0]).replace(' vezes', '<span class="t-unidade">vezes</span>')}</button><div id="h-med" style="margin-top:auto"></div></article>` : ''}</div>`)
  s.append(fecha)
  if (cob) medidor($('#h-med', fecha), { valor: cob.serie[0]!, limite: cob.regra.limite, max: 6, fmt: (v) => fmt(v, v % 1 ? 1 : 0), titulo: 'Folga para pagar a dívida' })
}

/* ---------- Ponte que abre ---------- */
export const linhasDaPonte = (e: Degrau[]) => ({ cab: ['R$ mil', 'Valor'], linhas: e.map((x) => [x.rotulo, `${!x.total && x.valor > 0 ? '+' : ''}${fmt(x.valor, 1)}`]) })
/** Cascata em que cada efeito pode abrir em outra. `voltar` é o nome da ponte de fora. */
export function ponteQueAbre({ pergunta, resposta, base, voltar, titulo, abrir, altura = 340 }: { pergunta: string; resposta: string; base: Degrau[]; voltar: string; titulo: string; altura?: number; abrir: (rotulo: string) => { degraus: Degrau[]; resposta: string } | null }) {
  const volta = el<HTMLButtonElement>(`<button type="button" class="rm-bt neutro pequeno" style="align-self:flex-start" hidden>${ic('voltar', 16)}${esc(voltar)}</button>`)
  const q = cartao({ pergunta, resposta, tabela: linhasDaPonte(base), acao: volta })
  const pintar = (bruto: Degrau[], nome: string, abre: boolean) => {
    const e = bruto.map((x, i): Degrau => (x.total ? { ...x, natureza: x.natureza ?? (i ? 'real' : 'orcado') } : abre && abrir(x.rotulo) ? { ...x, abre: `Abrir ${x.rotulo.toLowerCase()}` } : x)), lugar = el('<div></div>')
    q.desenho.replaceChildren(lugar)
    cascata(lugar, e, { fmt: mi, titulo: nome, altura, aoAbrir: (i) => { const d = abrir(e[i].rotulo)!; volta.hidden = false; q.tabela(linhasDaPonte(d.degraus)); q.resposta(semQuebra(d.resposta)); pintar(d.degraus, e[i].rotulo, false); volta.focus() } })
  }
  volta.onclick = () => { volta.hidden = true; q.tabela(linhasDaPonte(base)); q.resposta(resposta); pintar(base, titulo, true) }
  return { raiz: q.raiz, pintar: () => pintar(base, titulo, true) }
}
const lado = (v: number) => (v < 0 ? 'abaixo' : 'acima')
export function ponteDoEbitda(c: Contas, altura?: number) {
  const base = ponteEbitda(c.plano, c.real, 0, c.corte, 'Orçado', 'Realizado'), total = base.at(-1)!.valor - base[0].valor, maior = base.filter((e) => !e.total).reduce((a, b) => (b.valor * Math.sign(total) > a.valor * Math.sign(total) ? b : a))
  // Só diz que o resto se anula quando ele é menor que 10% da diferença.
  const resposta = semQuebra(maior.rotulo === 'Receita' ? `Receita ${reais(Math.abs(maior.valor))} ${lado(maior.valor)} do orçado${Math.abs(total - maior.valor) < Math.abs(total) * 0.1 ? '; os outros efeitos se anulam' : ''}.` : `${maior.rotulo} ${maior.valor < 0 ? 'tira' : 'põe'} ${reais(Math.abs(maior.valor))}.`)
  return ponteQueAbre({ pergunta: `Por que o EBITDA ficou ${lado(total)} do orçado?`, resposta, base, altura, voltar: 'EBITDA', titulo: 'Ponte do EBITDA', abrir: (r) => { const d = abrirDegrau(c, r); if (!d) return null; const v = d.at(-1)!.valor - d[0].valor; return { degraus: d, resposta: `${r}: ${reais(Math.abs(v))} ${lado(v)} do orçado.` } } })
}

/** A mesma leitura até a última linha: o que tirou e o que pôs no resultado líquido. */
export function ponteDoLiquido(c: Contas, altura?: number) {
  const base = ponteDoResultado(c), total = base.at(-1)!.valor - base[0].valor, maior = base.filter((e) => !e.total).reduce<Degrau | null>((a, b) => (!a || b.valor * Math.sign(total) > a.valor * Math.sign(total) ? b : a), null)
  return ponteQueAbre({ pergunta: `Por que o resultado líquido ficou ${lado(total)} do orçado?`, resposta: maior ? semQuebra(`${maior.rotulo} ${maior.valor < 0 ? 'tira' : 'põe'} ${reais(Math.abs(maior.valor))}.`) : 'Nada mudou.', base, altura, voltar: 'Resultado líquido', titulo: 'Ponte do resultado líquido', abrir: (r) => { const d = abrirDegrau(c, r); return d && { degraus: d, resposta: `${desvioEmFrase(r, d.at(-1)!.valor, d[0].valor)}.` } } })
}

/* ---------- Simulação ---------- */
export interface Regulador { raiz: HTMLElement; valor: () => number; por: (v: number) => void }
export function regulador({ id, nome, min, max, passo, sufixo, aoMudar }: { id: string; nome: string; min: number; max: number; passo: number; sufixo: string; aoMudar: () => void }): Regulador {
  const r = el(`<div class="reg"><label for="r-${id}">${esc(nome)}</label><output for="r-${id}"></output><div class="barra"><button type="button" class="rm-circulo" aria-label="Diminuir ${esc(nome.toLowerCase())}">${ic('menos', 18)}</button><input type="range" id="r-${id}" min="${min}" max="${max}" step="${passo}" value="0"><button type="button" class="rm-circulo" aria-label="Aumentar ${esc(nome.toLowerCase())}">${ic('mais', 18)}</button></div></div>`)
  const i = $<HTMLInputElement>('input', r), o = $('output', r), [b1, b2] = [...r.querySelectorAll('button')]
  const ler = () => { const v = Number(i.value); o.textContent = `${v > 0 ? '+' : ''}${fmt(v, passo % 1 ? 1 : 0)}${sufixo}`; i.setAttribute('aria-valuetext', o.textContent); i.style.setProperty('--p', `${((v - Number(i.min)) / (Number(i.max) - Number(i.min))) * 100}%`) }
  i.oninput = () => { ler(); aoMudar() }; b1.onclick = () => { i.stepDown(); ler(); aoMudar() }; b2.onclick = () => { i.stepUp(); ler(); aoMudar() }
  ler()
  return { raiz: r, valor: () => Number(i.value), por: (v) => { const m = Math.max(max, Math.abs(v)); i.min = String(-m); i.max = String(m); i.value = String(v); ler() } }
}

const SAIDAS = ['tributos', 'pessoal', 'operacao', 'contratuais', 'custos', 'ir', 'invest', 'divida', 'captacao']
/** Da premissa ao caixa: acende o que mudou contra a origem. `mudar` troca os planos; a árvore se redesenha na largura que tiver. */
export function arvore(caixa: HTMLElement, sim: Plano, origemP: Plano, ano: number) {
  const desenhar = () => {
    const nos = nosDoPlano(sim, ano, origemP), w = caixa.clientWidth, muda = (q: (typeof nos)[number]) => q.variacao !== null && Math.abs(q.variacao) >= 0.0005
    if (!w) return
    const no = (q: (typeof nos)[number], estilo = '') => { const m = muda(q), saida = SAIDAS.includes(q.id) || (q.id === 'prazos' && q.sinal === '−'), bom = (q.variacao ?? 0) > 0 !== saida, neutro = q.resultado || q.id === 'divid', grana = q.unidade.startsWith('R$'); return `<div class="no${q.resultado ? ' resultado' : ''}${m ? ' muda' : ''}" style="${estilo}"><span>${q.sinal ? `${q.sinal}&nbsp;` : ''}${esc(q.rotulo)}</span><b>${grana ? 'R$ ' : ''}${esc(q.valor)} <small>${esc(grana ? q.unidade.slice(2).trim() : q.unidade)}</small></b><span class="d rm-dif ${neutro || !m ? '' : bom ? 'bom' : 'ruim'}">${m ? ic(q.variacao! > 0 ? 'sobe' : 'desce', 11) + (q.variacao === Infinity ? 'era zero' : pctSinal(q.variacao!)) : ''}</span></div>` }
    if (w < 900) { caixa.className = 'arvore lista'; caixa.style.height = ''; // Na ordem da conta, em dois blocos: o que forma o EBITDA e o que leva dele ao caixa.
      const k = nos.findIndex((q) => q.id === 'inicial'), lado = (v: typeof nos) => `<div>${v.map((q) => `${q.grupo ? `<h3 class="t-rotulo t-2">${esc(q.grupo)}</h3>` : ''}${no(q)}`).join('')}</div>`
      caixa.innerHTML = lado(nos.slice(0, k)) + lado(nos.slice(k)); return }
    const L = Math.min(190, (w - 4 * 44) / 5), passoX = (w - L) / 4, H = 72, alt = 56, X = (k: number) => k * passoX, Y = (l: number) => l * H, por = new Map(nos.map((q) => [q.id, q]))
    caixa.className = 'arvore'; caixa.style.height = `${Math.max(...nos.map((q) => q.lin)) * H + alt + 4}px`; caixa.style.setProperty('--l', `${L}px`)
    caixa.innerHTML = `<svg width="100%" height="100%" aria-hidden="true">${nos.filter((q) => q.para && por.get(q.para)).map((q) => { const p = por.get(q.para!)!, atras = p.col <= q.col, x0 = atras ? X(q.col) + L / 2 : X(q.col) + L, y0 = Y(q.lin) + alt / 2, x1 = X(p.col), y1 = Y(p.lin) + alt / 2, m = (x0 + x1) / 2, f = muda(q); return `<path d="M${x0} ${y0}C${m} ${y0} ${m} ${y1} ${x1} ${y1}" fill="none" stroke="var(${f ? '--s-sim' : '--borda'})" stroke-width="2"${f ? ' stroke-dasharray="6 4"' : ''}/>` }).join('')}</svg>${nos.map((q) => no(q, `left:${X(q.col)}px;top:${Y(q.lin)}px`)).join('')}`
  }
  let larg = 0; new ResizeObserver(([e]) => { if (Math.abs(e.contentRect.width - larg) > 1) { larg = e.contentRect.width; desenhar() } }).observe(caixa)
  return { mudar: (s: Plano, o: Plano, a: number) => { sim = s; origemP = o; ano = a; desenhar() } }
}
/** Só os anos necessários: os meses seguintes não mudam os anteriores. */
export const ateOAno = (p: Premissas, ano: number): Premissas => ({ ...p, meses: (ano + 1) * 12 })
export const calcularAte = (p: Premissas, ano: number) => calcularPlano(ateOAno(p, ano))

/* ---------- Cartões de análise ---------- */
export function paraOndeVai(c: Contas, ano = 0) {
  const rep = reparteDaReceita(c.plano, ano), v = (n: string) => rep.partes.find((p) => p.rotulo === n)?.valor ?? 0, no = (cod: string) => valorDe(c.plano, cod, ano * 12, ano * 12 + 12), rec = rep.total.valor, fin = v('Resultado financeiro'), liq = v('Resultado líquido')
  const q = cartao({ pergunta: `Para onde vai a receita orçada de ${c.ano0 + ano}?`, resposta: semQuebra(liq >= 0 ? `De cada R$ 100, sobram R$ ${fmt((liq / rec) * 100)} de resultado.` : `De cada R$ 100, faltam R$ ${fmt((-liq / rec) * 100)}.`), tabela: { cab: ['R$ mil', 'Valor', '% da receita'], linhas: [...rep.partes.map((p) => [p.rotulo, fmt(p.valor), fmtPct(p.valor / rec)]), ['Receita', fmt(rec), '100,0%']] } })
  // Faixa não desenha prejuízo nem ganho financeiro: nesses anos a tabela mostra a conta inteira.
  const pintar = () => fluxo(q.desenho, [{ id: 'r', nome: 'Receita', valor: rec, col: 0, tom: 'base' }, { id: 't', nome: 'Tributos', valor: v('Tributos sobre a receita'), col: 1 }, { id: 'c', nome: 'Custos', valor: no('DRE200'), col: 1 }, { id: 'e', nome: 'EBITDA', valor: Math.max(0, no('DRE910')), col: 1, tom: 'forte' }, { id: 'f', nome: 'Mão de obra', valor: v('Mão de obra'), col: 2 }, { id: 'o', nome: 'Operação', valor: v('Operação e manutenção'), col: 2 }, { id: 'k', nome: 'Contrato', valor: v('Obrigações do contrato'), col: 2 }, { id: 'd', nome: 'Depreciação e juros', valor: v('Depreciação das obras') + Math.max(0, fin), col: 2 }, { id: 'i', nome: 'IR e CSLL', valor: v('IR e CSLL'), col: 2 }, { id: 'l', nome: 'Resultado', valor: Math.max(0, liq), col: 2, tom: 'forte' }], [['r', 't'], ['r', 'c'], ['r', 'e'], ['c', 'f'], ['c', 'o'], ['c', 'k'], ['e', 'd'], ['e', 'i'], ['e', 'l']], { fmt: mi, titulo: 'Da receita ao resultado', altura: 420 })
  return { raiz: q.raiz, pintar }
}
export function oQueMexe(premissas: Premissas, ano = 0) {
  const s = sensibilidade(premissas, 'DRE910', ano)
  const q = cartao({ pergunta: `O que mais mexe com o EBITDA orçado de ${premissas.anoInicial + ano}?`, resposta: `${fmt(s[0].passo * 100)}% de ${s[0].rotulo.toLowerCase()} valem ${mi(Math.abs(s[0].mais))}.`, tabela: { cab: ['R$ mil', 'Para menos', 'Para mais'], linhas: s.map((x) => [x.rotulo, fmt(x.menos), fmt(x.mais)]) } })
  return { raiz: q.raiz, pintar: () => tornado(q.desenho, s.map((x) => ({ nome: x.rotulo, passo: `± ${fmt(x.passo * 100, x.dec)}${x.pontos ? ' ponto' : '%'}`, menos: x.menos, mais: x.mais })), { fmt: mi, titulo: 'Sensibilidade do EBITDA' }) }
}
export function limites(c: Contas) {
  const aval = avaliarAlertas(c.plano, c.regras), r = el(`<article class="rm-painel rm-cartao" id="limites"><header><div><h3>O orçado de ${c.ano0} respeita os limites?</h3><p class="resposta"></p></div>${c.regras === ALERTAS_EXEMPLO ? etiqueta('Limites de exemplo') : ''}</header><div class="g" style="gap:10px"></div></article>`)
  const fora = aval.filter((a) => { const q = a.serie[0]; return q !== null && (a.regra.sinal === 'abaixo' ? q < a.regra.limite : q > a.regra.limite) })
  $('.resposta', r).textContent = fora.length ? `${fora.map((a) => a.regra.nome).join(', ')}: fora do limite.` : 'Todos dentro do limite.'
  return { raiz: r, pintar: () => aval.forEach((a) => {
    const v = a.serie[0], q = el(`<div><p class="t-rotulo lim">${v === null ? esc(a.regra.nome) : `<button type="button" class="rm-numero" data-origem="${esc(a.regra.metrica)}" aria-haspopup="dialog">${esc(a.regra.nome)}</button>`}${v === null ? situacao('semdados') : fora.includes(a) ? situacao('recusado', 'Fora') : situacao('aprovado', 'Dentro')}</p><div></div></div>`); $('.g', r).append(q)
    if (v !== null) regua(q.lastElementChild as HTMLElement, { valor: v, limite: a.regra.limite, sinal: a.regra.sinal, max: Math.max(a.regra.metrica === 'margem' ? 0.8 : a.regra.metrica === 'cobertura' ? 6 : 5, v * 1.1, a.regra.limite * 1.25), fmt: (x) => formatarMetrica(a.regra.metrica, x), titulo: a.regra.nome })
  }) }
}
/** Faixa de risco: só calcula quando chega perto da tela. `rodar` decide se é aqui mesmo ou em segundo plano. */
export function faixaDeRisco(ano0: number, rodadas: number, rodar: (aoAvancar: (feitas: number) => void) => Promise<ResultadoRisco>) {
  const q = cartao({ pergunta: 'Qual é a faixa provável do EBITDA?', resposta: `Recalculando o plano ${fmt(rodadas)} vezes`, tabela: { cab: ['R$ mil'], linhas: [] } }); q.desenho.style.minHeight = '330px' // a página não pula quando o cálculo termina
  const bTabela = $<HTMLButtonElement>('header button', q.raiz); bTabela.disabled = true // sem números ainda não há tabela
  const barra = el<HTMLProgressElement>(`<progress max="${rodadas}" value="0" aria-label="Cálculo da faixa de risco"></progress>`); q.desenho.append(barra)
  const o = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return
    o.disconnect()
    rodar((n) => { barra.value = n }).then((r) => {
      barra.remove(); bTabela.disabled = false
      const n = r.ebitda.length, anos = r.ebitda.map((_, i) => String(ano0 + i)), u = r.ebitda[n - 1].p
      q.resposta(semQuebra(`Em ${ano0 + n - 1}, metade dos casos fica entre ${reais(u[1])} e ${reais(u[3])}.`)); q.tabela({ cab: ['R$ mil', 'Plano', '5%', '25%', '75%', '95%'], linhas: r.ebitda.map((f, i) => [anos[i], fmt(f.base), fmt(f.p[0]), fmt(f.p[1]), fmt(f.p[3]), fmt(f.p[4])]) })
      leque(q.desenho, anos, r.ebitda, { fmt: mi, eixo: (x) => (x ? `R$ ${fmt(x / 1000)} mi` : '0'), titulo: 'Faixa provável do EBITDA', altura: 330 })
    }, (x: Error) => { barra.remove(); q.resposta(`Não foi possível calcular: ${x.message}`) })
  }, { rootMargin: '1500px' })
  o.observe(q.raiz)
  return q.raiz
}
/** Impacto em cadeia: a própria tabela é o gráfico. */
export function impacto(premissas: Premissas, ano = 0) {
  const elos = medirElos(premissas, ano), nivel = (x: number | null) => { const a = Math.abs(x ?? 0); return a < 0.0005 ? 0 : a < 0.02 ? 1 : a < 0.08 ? 2 : a < 0.2 ? 3 : 4 }
  return el(`<article class="rm-painel rm-cartao"><header><div><h3>Se uma premissa sobe 10%, quanto muda cada resultado${ano ? ` em ${premissas.anoInicial + ano}` : ''}?</h3><p class="resposta">Tráfego e tarifa chegam ao caixa multiplicados.</p></div></header><div class="rm-rola"><table class="rm-calor"><thead><tr><th scope="col">Sobe 10%</th>${RESULTADOS.map((r) => `<th scope="col">${esc(r.nome)}</th>`).join('')}</tr></thead><tbody>${ENTRADAS.map((e) => `<tr><th scope="row">${esc(e.nome)}</th>${RESULTADOS.map((r) => { const x = elos.find((q) => q.entrada === e.id && q.resultado === r.id)!; return `<td class="n${nivel(x.variacao)}" data-dica="${esc(`${e.nome} → ${r.nome}\n${x.diferenca < 0 ? '−' : '+'}${reais(Math.abs(x.diferenca))}`)}">${nivel(x.variacao) ? (x.variacao! < 0 ? ic('desce', 12) : '') + pctSinal(x.variacao!) : '0'}</td>` }).join('')}</tr>`).join('')}</tbody></table></div></article>`)
}

/* ---------- Tabelas dos demonstrativos ---------- */
export type Rubrica = { cod: string; pai?: string; /** Título de seção acima da linha. */ grupo?: string }
const SOBE_BOM = /^DRE(1[012]|4|7|81|9)/, NEUTRAS = /^(captacao|dividendosPagos)$/
/** Orçado contra realizado até o corte. Total abre nas partes; `estado` escreve a última coluna. */
export function tabelaRubricas(c: Contas, linhas: Rubrica[], { id = '', estado, cor = 'dre' }: { id?: string; /** Só no fluxo o sinal já vem na linha; no balanço a mudança não é boa nem ruim por si. */ cor?: 'dre' | 'fluxo' | 'balanco'; estado?: (cod: string, pct: number, ruim: boolean) => string } = {}) {
  const linha = ({ cod, pai, grupo }: Rubrica) => {
    const o = valorDe(c.plano, cod, 0, c.corte), r = valorDe(c.real, cod, 0, c.corte), v = dif(r, o), igual = Math.abs(v) < 0.0005, bom = cor === 'fluxo' ? r > o : (v > 0) === SOBE_BOM.test(cod), neutra = cor === 'balanco' || NEUTRAS.test(cod), filhas = linhas.some((l) => l.pai === cod), pct = cod === 'DRE920', e = estado?.(cod, v, !igual && !bom) ?? '', f = (x: number) => (pct ? fmtPct(x) : fmt(x))
    return `${grupo ? `<tr class="grupo"><th colspan="6">${esc(grupo)}</th></tr>` : ''}<tr class="${pai ? 'filha' : linhaDe(cod).total ? 'total' : ''}"${pai ? ` data-pai="${pai}" hidden` : ''}><th scope="row">${filhas ? `<button type="button" class="abre" aria-expanded="false" data-abre="${cod}">${ic('adiante', 14)}${nomeDe(cod)}</button>` : nomeDe(cod)}${e ? `<span class="so-cel falta">${ic('pendente', 14)}${esc(el(`<i>${e}</i>`).textContent)}</span>` : ''}</th><td class="so-largo">${f(o)}</td><td><button type="button" class="rm-numero" data-origem="${cod}" aria-haspopup="dialog">${f(r)}</button></td><td class="so-largo">${pct ? `${r > o ? '+' : ''}${fmt((r - o) * 100, 1)} p.p.` : Math.abs(r - o) < 0.5 ? '0' : `${r > o ? '+' : ''}${fmt(r - o)}`}</td><td>${pct ? '' : igual ? '<span class="t-2">0,0%</span>' : o === 0 ? '<span class="t-2">era zero</span>' : `<span class="rm-dif ${neutra ? '' : bom ? 'bom' : 'ruim'}">${ic(v > 0 ? 'sobe' : 'desce', 12)}${pctSinal(v)}</span>`}</td>${estado ? `<td class="so-largo">${e}</td>` : ''}</tr>`
  }
  const t = el(`<div class="rm-rola"><table class="rm-tabela rubricas${estado ? ' com-estado' : ''}"${id ? ` id="${id}"` : ''}><thead><tr><th scope="col">Rubrica</th><th scope="col" class="so-largo">${natureza('orcado')}</th><th scope="col">${natureza('real')}</th><th scope="col" class="so-largo">Diferença</th><th scope="col">%</th>${estado ? '<th scope="col" class="so-largo">Situação</th>' : ''}</tr></thead><tbody>${linhas.map(linha).join('')}</tbody></table></div>`)
  ligarAbre(t)
  return t
}
/** Linha de total que abre e fecha as suas partes. */
export function ligarAbre(t: HTMLElement) {
  t.querySelectorAll<HTMLButtonElement>('[data-abre]').forEach((b) => { b.onclick = () => { const a = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', String(a)); t.querySelectorAll<HTMLElement>(`[data-pai="${b.dataset.abre}"]`).forEach((l) => { l.hidden = !a }) } })
}
