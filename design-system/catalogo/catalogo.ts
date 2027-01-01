import '@fontsource-variable/red-hat-display'
import '@fontsource-variable/red-hat-text'
import '../tokens.css'
import '../pecas.css'
import './catalogo.css'
import { aplicarCenario, NEUTRO, sensibilidade } from '../../src/dominio/cenario'
import { calcularPlano } from '../../src/dominio/plano'
import { INCERTEZA_INICIAL, simularRisco } from '../../src/dominio/risco'
import { acompanhar, avaliarAlertas, formatarMetrica, reais } from '../../src/analise/alertas'
import { responder, sugestoesDoPlano } from '../../src/analise/assistente'
import { fmt, fmtPct, mesCurto, nomeMes, semQuebra } from '../../src/analise/format'
import { dinheiro, nosDoPlano, ponteEbitda, reparteDaReceita } from '../../src/analise/pontes'
import { EXPLICACOES, partesDe } from '../../src/analise/relatorio'
import { ENTRADAS, medirElos, RESULTADOS } from '../../src/motor/regras'
import { reconciliar } from '../../src/motor/motor'
import { cartao, cascata, colunasUso, fluxo, intervalo, leque, medidor, regua, tabelaHtml, tornado, type DadosIntervalo, type Degrau } from '../graficos'
import { ic, type Nome } from '../icones'
import { ATIVOS, ativo, mapa, type Ativo } from '../maquete'
import { abas, deslizar, el, esc, etiqueta, folha, ligarDicas, natureza, par, seletor, situacao, SITUACOES, variacao, type Situacao } from '../pecas'
import { abrirDegrau, ano0, ate, ccs, CORTE, folhasDe, LIMITE_DESVIO, nomeDe, OPEX, opexDe, plano, premissas, previsto, real, regras, serieAno } from './dados'

const raiz = document.body, conteudo = document.querySelector<HTMLElement>('#conteudo')!
const $ = <T extends HTMLElement = HTMLElement>(s: string, de: ParentNode = document) => de.querySelector<T>(s)!
const mi = (v: number) => semQuebra(reais(v))
/** Dinheiro na ordem brasileira: R$ na frente, a grandeza atrás e o sinal antes de tudo. */
const num = (v: number) => { const d = dinheiro(v), u = d.u.replace('R$', '').trim(); return `${/^[-−]/.test(d.v) ? '−' : ''}<span class="t-unidade antes">R$</span>${d.v.replace(/^[-−]/, '')}${u ? `<span class="t-unidade">${u}</span>` : ''}` }
const dif = (v: number, base: number) => (base ? v / base - 1 : 0)
const pctSinal = (v: number) => `${v > 0 ? '+' : ''}${fmtPct(v)}`
const logo = (alt: number) => `<svg height="${alt}" viewBox="0 0 404 176" role="img" aria-label="Rota Mogiana"><path fill="#fff" d="M0 50h54v125H0zM52 0c38 0 73 15 99 43-10 17-18 37-21 57C112 72 84 54 52 54z"/><path fill="#00d5fb" d="M141 175v-25C141 60 200 0 280 0v54c-50 0-85 36-85 96v25zM263 175v-25C263 60 322 0 402 0v54c-50 0-85 36-85 96v25z"/></svg>`
const secao = (id: string, n: string, titulo: string, html: string) => { const s = el(`<section id="${id}" aria-labelledby="${id}-t"><div class="cab">${n ? `<b aria-hidden="true">${n}</b>` : ''}<h2 class="t-titulo" id="${id}-t">${titulo}</h2></div>${html}</section>`); conteudo.append(s); return s }

/* ---------- Topo ---------- */
const SECOES = [['painel', 'Painel'], ['cor', 'Cor'], ['tipo', 'Tipo'], ['acoes', 'Ações'], ['pecas', 'Peças'], ['forma', 'Forma'], ['graficos', 'Gráficos']]
const topo = $('#topo')
topo.innerHTML = `<a class="topo-logo" href="#painel" aria-label="Rota Mogiana, início">${logo(24)}</a>`
const nav = el('<nav aria-label="Seções"></nav>')
let rolando = 0
const navAbas = abas(SECOES.map(([v, nome]) => ({ v, nome })), { rotulo: 'Seções', valor: 'painel', classe: 'rm-vidro', aoMudar: (v) => { if (!rolando) $(`#${v}`).scrollIntoView() } })
nav.append(navAbas)
const bBusca = el<HTMLButtonElement>(`<button type="button" class="rm-vidro rm-circulo" aria-label="Buscar (Ctrl K)" data-dica="Buscar  Ctrl K">${ic('busca', 22)}</button>`)
const bTema = el<HTMLButtonElement>(`<button type="button" class="rm-vidro rm-circulo" aria-label="Trocar para o tema marinho">${ic('lua', 22)}</button>`)
topo.append(nav, el('<span class="vao"></span>'), bBusca, bTema)
const aplicarTema = (t: string) => { document.documentElement.dataset.tema = t; bTema.innerHTML = ic(t === 'marinho' ? 'sol' : 'lua', 22); bTema.setAttribute('aria-label', `Trocar para o tema ${t === 'marinho' ? 'claro' : 'marinho'}`) }
bTema.onclick = () => aplicarTema(document.documentElement.dataset.tema === 'marinho' ? 'claro' : 'marinho')
aplicarTema(new URLSearchParams(location.search).get('tema') === 'marinho' ? 'marinho' : 'claro')

/* ---------- Origem do número ---------- */
function origem(cod: string, tipo: 'real' | 'orcado') {
  const p = tipo === 'real' ? real : plano, x = EXPLICACOES[cod], v = ate(p, cod)
  const partes = partesDe(plano, cod, 0, 0).map(({ linha, valor }) => { const s = ate(p, linha.cod), troca = Math.sign(valor) === -1 && s > 0; return { nome: linha.rotulo, v: troca ? -s : s } }).filter((q) => Math.abs(q.v) > 0.5)
  folha(nomeDe(cod), `<div><p class="t-indicador">${num(v)}</p><div class="linha" style="margin-top:12px">${natureza(tipo)}<span class="t-rotulo t-2">jan a ${nomeMes(CORTE - 1)} de ${ano0}</span></div></div>
    ${tipo === 'real' ? par(v, ate(plano, cod), mi) : ''}
    ${partes.length ? `<div><h3 class="t-rotulo t-2">Composição</h3><dl class="partes">${partes.map((q) => `<div><dt>${esc(q.nome)}</dt><dd>${q.v < 0 ? '−' : ''}${mi(Math.abs(q.v))}</dd></div>`).join('')}<div><dt>Total</dt><dd>${mi(v)}</dd></div></dl></div>` : ''}
    <div class="rm-grupo"><h3 class="t-rotulo t-2">${x ? `Regra ${esc(x.origem)}` : 'Sem regra mapeada'}</h3>${x ? `<p style="margin-top:6px">${esc(x.formula)}</p>` : ''}</div>`, raiz)
}
raiz.addEventListener('click', (e) => { const b = (e.target as Element).closest<HTMLElement>('[data-origem]'); if (b) origem(b.dataset.origem!, (b.dataset.tipo as 'real') ?? 'real') })

/* ---------- Busca universal ---------- */
function buscar(inicial = '') {
  if ($('.rm-busca')) return
  const ctx = { plano, real, mesCorte: CORTE, macro: true, ccs, alertas: regras, telas: [] }, volta = document.activeElement as HTMLElement | null
  const d = el<HTMLDialogElement>(`<dialog class="rm-busca" aria-label="Busca universal"><form>${ic('busca', 24)}<input type="text" aria-label="Busque um valor ou faça uma pergunta" placeholder="Valor ou pergunta" autocomplete="off" enterkeyhint="search"><button type="button" class="rm-vidro rm-circulo" aria-label="Fechar">${ic('fechar', 18)}</button></form><div class="saida" aria-live="polite"></div></dialog>`)
  const campo = $<HTMLInputElement>('input', d), saida = $('.saida', d)
  const sugestoes = (s: string[]) => `<div class="rm-sugestoes">${s.map((t) => `<button type="button" class="rm-bt neutro pequeno" data-p="${esc(t)}">${esc(t)}</button>`).join('')}</div>`
  const perguntar = (t: string) => { campo.value = t; const r = responder(t, ctx); saida.innerHTML = `<p class="t-destaque">${esc(semQuebra(r.texto))}</p>${r.tabela ? `<div class="rm-rola">${tabelaHtml({ cab: r.tabela.cab, linhas: r.tabela.linhas })}</div>` : ''}${r.como ? `<p class="t-rotulo t-2">${esc(r.como)}</p>` : ''}${sugestoes(r.sugestoes.slice(0, 4))}` }
  saida.innerHTML = sugestoes(sugestoesDoPlano(plano))
  $('form', d).onsubmit = (e) => { e.preventDefault(); if (campo.value.trim()) perguntar(campo.value.trim()) }
  d.onclick = (e) => { const p = (e.target as Element).closest<HTMLElement>('[data-p]'); if (p) { perguntar(p.dataset.p!); campo.focus() } else if (e.target === d || (e.target as Element).closest('.rm-circulo')) d.close() }
  d.onclose = () => { d.remove(); volta?.focus?.({ preventScroll: true }) }
  raiz.append(d); d.showModal(); campo.focus(); if (inicial) perguntar(inicial)
}
bBusca.onclick = () => buscar()
document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); buscar() } })

/* ---------- Painel ---------- */
{
  const s = el('<section id="painel" aria-labelledby="painel-t"></section>'); conteudo.append(s)
  const eR = ate(real, 'DRE910'), eO = ate(plano, 'DRE910'), vE = dif(eR, eO)
  const quatro: [string, number, number, boolean, string][] = [['Receita', ate(real, 'DRE100'), ate(plano, 'DRE100'), true, 'DRE100'], ['Tributos', ate(real, 'DRE130'), ate(plano, 'DRE130'), false, 'DRE130'], ['Folha', ate(real, 'DRE211'), ate(plano, 'DRE211'), false, 'DRE211'], ['Custos', ate(real, 'DRE200'), ate(plano, 'DRE200'), false, 'DRE200']]
  const difTexto = (v: number, sobeBom: boolean) => Math.abs(v) < 0.0005 ? '<span class="rm-dif t-rotulo t-2">igual ao orçado</span>' : `<span class="rm-dif t-rotulo ${(v > 0) === sobeBom ? 'bom' : 'ruim'}">${ic(v > 0 ? 'sobe' : 'desce', 13)}${pctSinal(v)}</span>`
  const obras = [real, plano].map((p, i) => p.entrada.capex.slice(0, i ? 12 : CORTE).reduce((a, b) => a + b, 0))
  const uso = [['Receita', ate(real, 'DRE100'), ate(plano, 'DRE100', 0, 12), 1], ['Folha', ate(real, 'DRE211'), ate(plano, 'DRE211', 0, 12), 2], ['Opex', opexDe(real), opexDe(plano, 12), 2], ['Obras', obras[0], obras[1], 2]] as const
  const achados = acompanhar(plano, real, CORTE, { macro: true, ccs }), cob = avaliarAlertas(plano, regras).find((a) => a.regra.metrica === 'cobertura')!
  const principal = achados.find((a) => a.titulo.startsWith('EBITDA')) ?? achados[0], outros = achados.filter((a) => a !== principal && !a.titulo.startsWith('Receita')).slice(0, 3)
  s.innerHTML = `<div class="p-topo"><h1 class="t-titulo" id="painel-t">Desempenho de ${ano0}</h1><span class="linha t-rotulo"><span class="ticks" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<i class="${i < CORTE ? '' : 'falta'}"></i>`).join('')}</span>${CORTE} de 12 meses realizados</span>${etiqueta('Concessão fictícia')}</div>
    <div class="rm-painel p-des"><div class="esq"><div><h2 class="t-rotulo t-2">EBITDA até ${nomeMes(CORTE - 1)}</h2><p class="p-num" style="margin-top:6px"><button type="button" class="rm-numero t-indicador" data-origem="DRE910" aria-haspopup="dialog">${num(eR)}</button>${variacao(`${pctSinal(vE)} do orçado`, vE > 0, vE > 0)}</p></div>
      ${par(eR, eO, mi)}
      <div class="p-quatro">${quatro.map(([n, r, o, bom, cod]) => `<div class="rm-grupo"><h3>${n}</h3><button type="button" class="rm-numero v" data-origem="${cod}" aria-haspopup="dialog">${num(r)}</button>${difTexto(dif(r, o), bom)}</div>`).join('')}</div></div>
      <div class="heroi" data-superficie="azul"><div class="alto"><div><div id="h-metrica"></div><p class="t-titulo" id="h-num" style="margin-top:10px"></p><p class="t-rotulo" id="h-que"></p></div><div id="h-faixa"></div></div><div id="h-graf"></div></div></div>
    <div class="rm-painel mapa" id="mapa"><div class="rola" tabindex="0" role="group" aria-label="Mapa da rodovia"><div class="palco"><div class="dentro"></div></div></div><dl aria-live="polite"></dl></div>
    <div class="p-tres"><div class="rm-painel"><h2>Uso do orçamento de ${ano0}</h2>${colunasUso(uso.map(([nome, r, o, tom]) => ({ nome, parte: r / o, tom, dica: `${nome}: ${mi(r)} de ${mi(o)}` })), CORTE / 12)}<p class="t-legenda t-2 agora-leg"><i></i>Fim de ${nomeMes(CORTE - 1)}: ${fmt((CORTE / 12) * 100)}% do ano</p></div>
      <div class="rm-painel"><h2>Folga para pagar a dívida</h2><p class="t-indicador">${formatarMetrica('cobertura', cob.serie[0]).replace(' vezes', '<span class="t-unidade">vezes</span>')}</p><div id="h-med" style="margin-top:auto"></div><p class="t-rotulo t-2">Mínimo de exemplo: ${formatarMetrica('cobertura', cob.regra.limite)}</p></div>
      <div class="rm-painel leitura" data-superficie="marinho"><h2>Leitura do período</h2><p class="frase">${esc(semQuebra(principal.titulo))}</p><ol>${outros.map((a) => `<li>${ic(a.tom === 'bom' ? 'aprovado' : 'alerta', 18).replace('rm-ic', `rm-ic ${a.tom}`)}<span>${esc(semQuebra(a.titulo))}</span></li>`).join('')}</ol></div></div>`
  medidor($('#h-med'), { valor: cob.serie[0] ?? 0, limite: cob.regra.limite, max: 6, fmt: (v) => fmt(v, v % 1 ? 1 : 0), titulo: 'Folga para pagar a dívida' })
  const METR = [{ v: 'DRE910', nome: 'EBITDA' }, { v: 'DRE100', nome: 'Receita' }, { v: 'DRE900', nome: 'Resultado líquido' }]
  let metrica = 'DRE910', faixa = '1'
  const monta = (): { d: DadosIntervalo; ini: [number, number]; total: number } => {
    const nome = METR.find((m) => m.v === metrica)!.nome
    if (faixa === '1') { const v = previsto.resultado.dre[metrica].slice(0, 12); return { d: { rotulos: v.map((_, i) => nomeMes(i)), valores: v, corte: CORTE, fmt: mi, eixo: mi, titulo: `${nome} por mês em ${ano0}` }, ini: [1, CORTE - 1], total: v.reduce((a, b) => a + b, 0) } }
    const n = Number(faixa), v = serieAno(metrica).slice(0, n)
    return { d: { rotulos: v.map((_, i) => String(ano0 + i)), valores: v, corte: 0, fmt: mi, eixo: mi, titulo: `${nome} por ano, de ${ano0} a ${ano0 + n - 1}` }, ini: [0, Math.min(n - 1, 4)], total: v.reduce((a, b) => a + b, 0) }
  }
  const que = () => (faixa === '1' ? `Soma de ${ano0}, realizado e projetado` : `Soma de ${ano0} a ${ano0 + Number(faixa) - 1}, projetado`)
  const ini = monta(), atualizar = intervalo($('#h-graf'), ini.d, ini.ini, 290)
  const pintar = () => { const m = monta(); atualizar(m.d, m.ini); $('#h-num').innerHTML = num(m.total); $('#h-que').textContent = que() }
  $('#h-num').innerHTML = num(ini.total); $('#h-que').textContent = que()
  $('#h-metrica').append(seletor({ rotulo: 'Indicador do gráfico', opcoes: METR, valor: metrica, aoMudar: (v) => { metrica = v; pintar() } }))
  $('#h-faixa').append(abas([{ v: '1', nome: '1 ano' }, { v: '5', nome: '5 anos' }, { v: '10', nome: '10 anos' }, { v: '30', nome: '30 anos' }], { rotulo: 'Período', valor: faixa, escolha: true, classe: '', aoMudar: (v) => { faixa = v; pintar() } }))

  // A rodovia é o painel das praças: cada ponto mostra o próprio número e abre os detalhes embaixo
  const m = mapa([{ id: 'P1', tipo: 'praca' }, { id: 'obra', tipo: 'obra' }, { id: 'P2', tipo: 'praca' }, { id: 'base', tipo: 'base' }, { id: 'P3', tipo: 'praca' }]), dentro = $('.dentro', s), dl = $('#mapa dl', s)
  const amp = premissas.investimentos.find((i) => i.classe.startsWith('Ampliação'))!, soma = (v: number[]) => v.slice(0, CORTE).reduce((a, b) => a + b, 0), daPraca = (p: typeof plano) => p.receitaPraca.map(soma), rP = daPraca(real), oP = daPraca(plano), ateMes = `até ${nomeMes(CORTE - 1)}`
  const conserva = plano.detalheCustos.filter((d) => d.cc === '2100').reduce((t, d) => t + d.valores.slice(0, 12).reduce((a, b) => a + b, 0), 0)
  const info: Record<string, { nome: string; v: string; d: [string, string][] }> = { obra: { nome: 'Terceira faixa, total', v: mi(amp.valor), d: [['Obra', 'Terceira faixa'], ['Custo total', mi(amp.valor)], [`Em ${ano0}`, mi(amp.cronograma.filter((c) => c.mes.startsWith(String(ano0))).reduce((t, c) => t + c.valor, 0))], ['Entra em operação', amp.entradaOperacao.split('-').reverse().join('/')]] }, base: { nome: `Conservação em ${ano0}`, v: mi(conserva), d: [['Centro de custo', '2100 Conservação'], [`Orçado em ${ano0}`, mi(conserva)], ['Parte dos custos', fmtPct(conserva / ate(plano, 'DRE200', 0, 12))], ['Pessoas', fmt(premissas.folha.linhas.filter((l) => l.cc === '2100').reduce((t, l) => t + l.quantidade, 0))]] } }
  premissas.pracas.forEach((p, k) => { info[p.id] = { nome: `${p.municipio} ${ateMes}`, v: mi(rP[k]), d: [['Praça', p.municipio], [`Receita ${ateMes}`, `${mi(rP[k])} ${difTexto(dif(rP[k], oP[k]), true)}`], ['Veículos por dia', fmt(p.vdm)], ['Parte da receita', fmtPct(rP[k] / rP.reduce((a, b) => a + b, 0))]] } })
  const palco = el(`<div style="position:relative">${m.html}${m.pontos.map((p) => `<button type="button" class="rm-vidro pino-mapa" data-id="${p.id}" style="left:${p.x * 100}%;top:calc(${p.y * 100}% - 20px)"><span>${esc(info[p.id].nome)}</span><b>${info[p.id].v}</b></button>`).join('')}</div>`)
  dentro.style.paddingTop = '30px'; palco.querySelector<SVGElement>('.maquete')!.style.overflow = 'visible'; dentro.append(palco)
  const escolher = (id: string) => { dentro.querySelectorAll<HTMLElement>('.pino-mapa').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === id))); dl.innerHTML = info[id].d.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${b}</dd></div>`).join('') }
  dentro.onclick = (e) => { const b = (e.target as Element).closest<HTMLElement>('.pino-mapa'); if (b) escolher(b.dataset.id!) }
  escolher('P1')
}

/* ---------- 01 Cor ---------- */
{
  const inst = [['Azul-marinho', '#021A54', 'Identidade principal', '#fff'], ['Azul institucional', '#0056FF', 'Ações e navegação', '#fff'], ['Ciano', '#00D5FB', 'Destaques e seleção', '#021a54'], ['Branco', '#FFFFFF', 'Superfícies', '#0b1a3e']]
  const sig: [string, string, string, string, Nome][] = [['Verde', '#087A3F', 'Favorável e confirmado', '#fff', 'aprovado'], ['Vermelho', '#C4231C', 'Desfavorável e destrutivo', '#fff', 'recusado'], ['Âmbar', '#FFA30F', 'Atenção e pendências', '#021a54', 'alerta']]
  const prop: [string, number, string][] = [['Neutros', 65, '#fff'], ['Marinho', 20, '#021a54'], ['Azul', 10, '#0056ff'], ['Ciano', 5, '#00d5fb']]
  const amostra = (sup: string, nome: string) => `<div data-superficie="${sup}"><div class="sub"><h3 class="t-destaque">${nome}</h3><span class="t-rotulo t-2">Texto de apoio</span></div><div class="linha"><button type="button" class="rm-bt">${ic('certo', 18)}Confirmar</button><button type="button" class="rm-bt secundario">Comparar</button></div><div class="linha"><button type="button" class="rm-bt neutro">Voltar</button><button type="button" class="rm-bt perigo-leve">${ic('excluir', 18)}Excluir</button></div><div class="linha">${situacao('aprovado')}${situacao('pendente')}${situacao('recusado')}</div><div class="linha">${variacao('+4,2%', true, true)}${variacao('−6,6%', false, false)}</div><div class="amostra-sel linha"></div></div>`
  const s = secao('cor', '01', 'Cor', `<div class="cores">${inst.map(([n, h, u, t], i) => `<div style="background:${h};color:${t}">${i ? '<span></span>' : logo(56)}<dl><dt>${n}</dt><dd>${h}</dd><dd>${u}</dd></dl></div>`).join('')}</div>
    <div class="g g3 tres-cores">${sig.map(([n, h, u, t, i]) => `<div style="background:${h};color:${t}">${ic(i, 30)}<div><p class="t-destaque">${n}</p><p class="t-rotulo">${h}</p><p class="t-rotulo">${u}</p></div></div>`).join('')}</div>
    <div class="sub" style="margin-top:20px"><h3 class="t-destaque">Proporção de uso</h3></div><div class="prop" aria-hidden="true">${prop.map(([, p, c]) => `<span style="flex:${p};background:${c}"></span>`).join('')}</div><ul class="prop-leg">${prop.map(([n, p, c]) => `<li><i style="background:${c}"></i>${n} ${p}%</li>`).join('')}</ul>
    <div class="sub" style="margin-top:20px"><h3 class="t-destaque">A mesma peça em cada superfície</h3></div><div class="g g3 sups">${amostra('claro', 'Branco')}${amostra('marinho', 'Marinho')}${amostra('azul', 'Azul')}</div>`)
  s.querySelectorAll('.amostra-sel').forEach((a) => { a.append(seletor({ rotulo: 'Versão', icone: 'planilha', valor: 'o', opcoes: [{ v: 'o', nome: `Orçamento ${ano0}`, nota: 'Aprovado' }, { v: 'f', nome: 'Previsão de junho', nota: 'Em análise' }, { v: 'c', nome: 'Cenário tráfego −10%', nota: 'Simulado' }] })) })
}

/* ---------- 02 Tipo ---------- */
{
  const t: [string, string, string, string, string][] = [['t-indicador', `${num(ate(plano, 'DRE910', 0, 12))}`, 'Indicador principal', '46/48', '800'], ['t-titulo', 'Resultado antes do IR e CSLL', 'Título', '34/37', '800'], ['t-destaque', 'Receita de pedágio por praça', 'Destaque', '20/25', '700'], ['t-corpo', 'Dissídio de 4% em maio para o Sindicato dos Rodoviários', 'Corpo', '17/23', '500'], ['t-rotulo', 'Saldo final de caixa', 'Rótulo', '15/20', '600'], ['t-legenda', 'Valores em R$ mil', 'Legenda', '13/17', '600']]
  const v = [0, 1, 2].map((i) => [`${nomeMes(i)}/27`, fmt(real.resultado.dre.DRE100[i], 2), fmt(real.resultado.dre.DRE130[i], 2), fmt(real.resultado.dre.DRE910[i], 2)])
  secao('tipo', '02', 'Tipo', `<div class="rm-painel tipos">${t.map(([c, x, n, m, p]) => `<div><span class="${c}">${x}</span><span>${c === 't-corpo' || c === 't-rotulo' || c === 't-legenda' ? 'Red Hat Text' : 'Red Hat Display'}</span><span>${n}</span><span>${m}</span><span>${p}</span></div>`).join('')}</div>
    <div class="rm-painel"><div class="rm-rola">${tabelaHtml({ cab: ['R$ mil', 'Receita', 'Tributos', 'EBITDA'], linhas: v })}</div></div>`)
}

/* ---------- 03 Ações ---------- */
{
  // Só fica selecionado o que liga e desliga
  const tipos: [string, string, string, Nome, boolean][] = [['', 'Primário', 'Salvar', 'salvar', false], ['secundario', 'Secundário', 'Comparar', 'balanco', true], ['neutro', 'Neutro', 'Tabela', 'tabela', true], ['perigo', 'Destrutivo', 'Excluir', 'excluir', false], ['perigo-leve', 'Destrutivo leve', 'Excluir', 'excluir', false]]
  const avisos = acompanhar(plano, real, CORTE, { macro: true, ccs }).filter((a) => a.tom !== 'bom')
  const est = ['Padrão', 'Pressionado', 'Foco', 'Selecionado', 'Carregando', 'Desativado']
  const s = secao('acoes', '03', 'Ações', `<div class="rm-painel rm-rola"><div class="estados"><h4></h4>${est.map((e) => `<h4>${e}</h4>`).join('')}${tipos.map(([c, n, t, i, liga]) => `<b>${n}</b>${['', 'pressionado', 'foco', 'selecionado', 'carregando', 'desativado'].map((e) => e === 'selecionado' && !liga ? '<span></span>' : `<button type="button" class="rm-bt ${c}"${e && e !== 'carregando' && e !== 'desativado' ? ` data-estado="${e}"` : ''}${e === 'selecionado' ? ' aria-pressed="true"' : ''}${e === 'carregando' ? ' aria-busy="true"' : ''}${e === 'desativado' ? ' disabled' : ''}>${e === 'carregando' ? '<span class="gira"></span>' : ic(i, 18)}${t}</button>`).join('')}`).join('')}</div></div>
    <div class="g g2"><div class="vitrine" data-superficie="marinho"><div class="fundo">${ativo('praca', 52)}</div><div class="linha" style="justify-content:flex-end"><button type="button" class="rm-vidro rm-circulo" aria-label="Buscar" id="v-busca">${ic('busca', 22)}</button><button type="button" class="rm-vidro rm-circulo" aria-label="Avisos, ${avisos.length} abertos" id="v-avisos">${ic('sino', 22)}<span class="ponto"></span></button></div><div class="linha"><button type="button" class="rm-vidro rm-pilula" id="v-mapa">${ic('estrada', 20)}Ver no mapa</button><button type="button" class="rm-vidro rm-pilula" id="v-simular">${ic('ajustes', 20)}Simular tráfego</button></div></div>
      <div class="rm-painel rm-cartao" id="aprova" style="justify-content:space-between"><div class="sub"><h3 class="t-destaque">Orçamento ${ano0}</h3><span id="ap-est">${situacao('pendente')}</span></div><dl class="partes"><div style="font-weight:inherit"><dt>EBITDA</dt><dd>${mi(ate(plano, 'DRE910', 0, 12))}</dd></div><div style="font-weight:inherit"><dt>Conferência do balanço</dt><dd>Fecha em ${plano.meses} meses</dd></div></dl><div class="linha" id="ap-acao"></div></div></div>
    <div class="rm-painel"><div class="sub" style="margin-bottom:16px"><h3 class="t-destaque">Lista de escolha única</h3></div><div class="linha" id="listas"></div></div>`)
  $('#v-busca', s).onclick = () => buscar()
  $('#v-avisos', s).onclick = () => folha('Avisos', `<ul class="avisos">${avisos.map((a) => `<li>${ic('alerta', 20)}<div><p class="t-rotulo">${esc(semQuebra(a.titulo))}</p><p class="t-legenda t-2">${esc(semQuebra(a.texto))}</p></div></li>`).join('')}</ul>`, raiz)
  $('#v-mapa', s).onclick = () => $('#mapa').scrollIntoView({ block: 'center' }); $('#v-simular', s).onclick = () => $('#g-arv').scrollIntoView()
  const acao = $('#ap-acao', s), armar = () => {
    acao.innerHTML = ''; $('#ap-est').innerHTML = situacao('pendente')
    const d = deslizar({ frase: 'Deslize para aprovar', feito: 'Aprovado', aoAprovar: () => { $('#ap-est').innerHTML = situacao('aprovado'); b.replaceWith(refaz) } })
    const b = el<HTMLButtonElement>('<button type="button" class="rm-bt secundario">Aprovar</button>'), refaz = el<HTMLButtonElement>(`<button type="button" class="rm-bt neutro">${ic('desfazer', 18)}Desfazer</button>`)
    b.onclick = () => { if (b.dataset.certo) d.aprovar(); else { b.dataset.certo = '1'; b.textContent = 'Confirmar aprovação' } }; b.onblur = () => { if (b.isConnected) { delete b.dataset.certo; b.textContent = 'Aprovar' } }
    refaz.onclick = armar; acao.append(d.raiz, b)
  }
  armar()
  const listas = $('#listas', s), meses = Array.from({ length: 24 }, (_, i) => ({ v: String(i), nome: mesCurto(i, ano0), nota: i < CORTE ? 'Realizado' : 'Projetado' }))
  listas.append(seletor({ rotulo: 'Versão', icone: 'planilha', valor: 'o', opcoes: [{ v: 'o', nome: `Orçamento ${ano0}`, nota: 'Aprovado' }, { v: 'f', nome: 'Previsão de junho', nota: 'Em análise' }, { v: 'x', nome: `Orçamento ${ano0 - 1}`, nota: 'Bloqueado', travada: true }] }), seletor({ rotulo: 'Período', icone: 'calendario', valor: '5', opcoes: meses }), seletor({ rotulo: 'Cenário', icone: 'ajustes', valor: 'b', opcoes: [{ v: 'b', nome: 'Base' }, { v: 'o', nome: 'Otimista' }, { v: 'p', nome: 'Pessimista' }] }), seletor({ rotulo: 'Empresa', valor: 'a', travado: true, opcoes: [{ v: 'a', nome: premissas.nome }] }))
}

/* ---------- 04 Peças ---------- */
{
  const sit = Object.keys(SITUACOES) as Situacao[], conf = reconciliar(plano)
  const itens: [Nome, string, string, string, string][] = [['receita', 'azul', 'Receita de pedágio', 'DRE110', 'DRE110'], ['pessoas', '', 'Mão de obra', 'DRE211', 'DRE211'], ['pavimento', '', 'Manutenção', 'DRE214', 'DRE214'], ['tributo', '', 'Tributos sobre a receita', 'DRE130', 'DRE130'], ['contrato', '', 'Custos contratuais', 'DRE220', 'DRE220']]
  const linhasDre: [string, string | null][] = [['DRE100', null], ...['DRE111', 'DRE112', 'DRE113'].map((c): [string, string] => [c, 'DRE100']), ['DRE130', null], ...folhasDe('DRE130').filter((c) => ate(plano, c) > 0.5).map((c): [string, string] => [c, 'DRE130']), ['DRE200', null], ...['DRE211', ...OPEX, 'DRE220'].map((c): [string, string] => [c, 'DRE200']), ['DRE910', null]]
  const linha = ([cod, pai]: [string, string | null]) => {
    const o = ate(plano, cod), r = ate(real, cod), v = dif(r, o), sobeBom = /^DRE(1[012]|9)/.test(cod), ruim = Math.abs(v) >= 0.0005 && (v > 0) !== sobeBom, filhas = linhasDre.some((l) => l[1] === cod), falta = ruim && Math.abs(v) > LIMITE_DESVIO
    return `<tr class="${pai ? 'filha' : 'total'}"${pai ? ` data-pai="${pai}" hidden` : ''}><th scope="row">${filhas ? `<button type="button" class="abre" aria-expanded="false" data-abre="${cod}">${ic('adiante', 14)}${nomeDe(cod)}</button>` : nomeDe(cod)}${falta ? `<span class="so-cel falta">${ic('pendente', 14)}Falta justificar</span>` : ''}</th><td class="so-largo">${fmt(o)}</td><td><button type="button" class="rm-numero" data-origem="${cod}" aria-haspopup="dialog">${fmt(r)}</button></td><td class="so-largo">${Math.abs(r - o) < 0.5 ? '0' : `${r > o ? '+' : ''}${fmt(r - o)}`}</td><td>${Math.abs(v) < 0.0005 ? '<span class="t-2">0,0%</span>' : `<span class="rm-dif ${ruim ? 'ruim' : 'bom'}">${ic(v > 0 ? 'sobe' : 'desce', 12)}${pctSinal(v)}</span>`}</td><td class="so-largo">${falta ? situacao('pendente', 'Falta justificar') : ''}</td></tr>`
  }
  const s = secao('pecas', '04', 'Peças', `<div class="g g2"><div class="rm-painel rm-cartao"><h3>Natureza do número</h3><div class="rm-legenda" style="gap:16px 32px">${natureza('real')}${natureza('orcado')}${natureza('projetado')}${natureza('simulado')}</div></div><div class="rm-painel rm-cartao"><h3>Situação</h3><div class="linha">${sit.map((x) => situacao(x)).join('')}</div></div></div>
    <div class="g g2"><ul class="rm-lista">${itens.map(([i, c, n, cod]) => `<li><button type="button" class="rm-linha" data-origem="${cod}"><span class="rm-icone ${c}">${ic(i, 18)}</span><span class="nome">${n}</span><span class="valor">${mi(ate(real, cod))}</span>${ic('adiante', 16)}</button></li>`).join('')}</ul>
      <ul class="rm-lista" aria-label="Confiabilidade dos dados">${conf.slice(0, 5).map((c) => `<li><div class="rm-linha" style="cursor:default"><span class="rm-icone ${c.bate ? 'verde' : 'vermelho'}">${ic(c.bate ? 'aprovado' : 'divergente', 18)}</span><span class="nome">${esc(c.nome)}</span><span class="t-rotulo t-2">${c.bate ? 'Confere' : 'Divergente'}</span></div></li>`).join('')}</ul></div>
    <div class="g g2"><div class="rm-painel rm-cartao" id="demo-abas"><div id="abas-aqui"></div><p class="t-indicador" id="abas-num" role="tabpanel"></p></div><button type="button" class="rm-painel rm-cartao" id="abre-busca" style="border:0;text-align:left;cursor:pointer;justify-content:center"><span class="linha" style="flex-wrap:nowrap"><span class="rm-icone grande azul">${ic('busca', 24)}</span><span class="t-destaque" style="flex:1">E se o tráfego cair 10%?</span><kbd class="rm-estado">Ctrl K</kbd></span></button></div>
    <div class="rm-painel"><div class="sub" style="margin-bottom:8px"><h3 class="t-destaque">DRE, jan a ${nomeMes(CORTE - 1)} de ${ano0}</h3><span class="t-rotulo t-2">R$ mil</span></div><div class="rm-rola"><table class="rm-tabela" id="dre"><thead><tr><th scope="col">Rubrica</th><th scope="col" class="so-largo">${natureza('orcado')}</th><th scope="col">${natureza('real')}</th><th scope="col" class="so-largo">Diferença</th><th scope="col">%</th><th scope="col" class="so-largo">Situação</th></tr></thead><tbody>${linhasDre.map(linha).join('')}</tbody></table></div></div>`)
  s.querySelectorAll<HTMLButtonElement>('[data-abre]').forEach((b) => { b.onclick = () => { const a = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', String(a)); s.querySelectorAll<HTMLElement>(`[data-pai="${b.dataset.abre}"]`).forEach((l) => { l.hidden = !a }) } })
  const quad: Record<string, () => number> = { dre: () => ate(plano, 'DRE900', 0, 12), caixa: () => plano.resultado.fluxo.saldoFinal[11], bal: () => plano.resultado.balanco.ativoTotal[11] }
  const por = (v: string) => { $('#abas-num').innerHTML = num(quad[v]()) }
  $('#abas-aqui', s).append(abas([{ v: 'dre', nome: 'Resultado' }, { v: 'caixa', nome: 'Caixa' }, { v: 'bal', nome: 'Ativo total' }], { rotulo: 'Demonstrativo', valor: 'dre', aoMudar: por })); por('dre')
  $('#abre-busca', s).onclick = () => buscar('E se o tráfego cair 10%?')
}

/* ---------- 05 Forma e matéria ---------- */
{
  secao('forma', '05', 'Forma e matéria', `<div class="g g2"><div class="rm-painel rm-cartao"><h3>Espaço</h3><div class="medidas">${[4, 8, 12, 16, 24, 32, 48].map((n) => `<div><i style="width:${n}px;height:${n}px"></i>${n}</div>`).join('')}</div></div>
      <div class="rm-painel rm-cartao"><h3>Raio</h3><div class="g raios">${[['8px', 'Ícone 8'], ['22px', 'Grupo 22'], ['34px', 'Painel 34'], ['999px', 'Pílula']].map(([r, n]) => `<div><i style="border-radius:${r}"></i>${n}</div>`).join('')}</div></div></div>
    <div class="g g3 niveis"><figure><div class="chao"><div class="rm-painel"><p class="t-rotulo t-2">Caixa em dezembro</p><p class="t-titulo">${num(plano.resultado.fluxo.saldoFinal[11])}</p></div></div><figcaption>1. Painel sobre o fundo</figcaption></figure>
      <figure><div class="chao">${ativo('ponte', 52)}<div class="linha"><span class="rm-vidro rm-pilula">${ic('estrada', 20)}Ponte e viaduto</span></div></div><figcaption>2. Controle de vidro sobre o conteúdo</figcaption></figure>
      <figure><div class="chao"><div class="rm-painel"><p class="t-rotulo t-2">Receita de ${ano0}</p><p class="t-titulo">${num(ate(plano, 'DRE100', 0, 12))}</p></div><div class="rm-lista-esc" aria-hidden="true">${[`Orçamento ${ano0}`, 'Previsão de junho'].map((t, k) => `<div class="rm-opcao" ${k ? '' : 'aria-selected="true"'}><span>${t}</span>${ic('certo', 18)}</div>`).join('')}</div></div><figcaption>3. Lista, folha e busca sobre tudo</figcaption></figure></div>
    <div class="g g3 pecas3d">${(Object.keys(ATIVOS) as Ativo[]).map((a) => `<figure>${ativo(a)}<figcaption>${ATIVOS[a]}</figcaption></figure>`).join('')}</div>`)
}

/* ---------- 06 Gráficos ---------- */
{
  const s = secao('graficos', '06', 'Gráficos', '<div class="g" id="g-ponte"></div><div class="rm-painel" id="g-arv"></div><div class="g g32" id="g-a"></div><div class="g g2" id="g-b"></div><div class="g" id="g-c"></div><div class="g g3" id="g-d"></div>')
  // Ponte do EBITDA, que abre em cada efeito
  const ponte = (): Degrau[] => ponteEbitda(plano, real, 0, CORTE, 'Orçado', 'Realizado').map((e) => { const abre = !e.total && abrirDegrau(e.rotulo); return { ...e, ...(abre ? { abre: `Abrir ${e.rotulo.toLowerCase()}` } : {}) } })
  const linhasDe = (e: Degrau[]) => ({ cab: ['R$ mil', 'Valor'], linhas: e.map((x) => [x.rotulo, `${!x.total && x.valor > 0 ? '+' : ''}${fmt(x.valor, 1)}`]) }), perda = ate(plano, 'DRE910') - ate(real, 'DRE910'), efeitoRec = ate(plano, 'DRE100') - ate(real, 'DRE100')
  // Só diz que o resto se anula quando ele é menor que 10% da diferença.
  const resumoPonte = semQuebra(`Receita ${reais(efeitoRec)} abaixo do orçado${Math.abs(perda - efeitoRec) < perda * 0.1 ? '; os outros efeitos se anulam' : ''}.`)
  const volta = el<HTMLButtonElement>(`<button type="button" class="rm-bt neutro pequeno" style="align-self:flex-start" hidden>${ic('voltar', 16)}EBITDA</button>`)
  const c1 = cartao({ pergunta: 'Por que o EBITDA ficou abaixo do orçado?', resposta: resumoPonte, tabela: linhasDe(ponte()), acao: volta })
  let base = ponte()
  const pintar = (bruto: Degrau[], titulo: string) => { const e = bruto.map((x, i) => (x.total ? { ...x, natureza: i ? 'real' as const : 'orcado' as const } : x)); c1.desenho.replaceChildren(); const q = el('<div></div>'); c1.desenho.append(q); cascata(q, e, { fmt: mi, titulo, altura: 340, aoAbrir: (i) => { const nome = e[i].rotulo, d = abrirDegrau(nome)!; volta.hidden = false; c1.tabela(linhasDe(d)); c1.resposta(semQuebra(`${nome}: ${reais(Math.abs(d[d.length - 1].valor - d[0].valor))} ${d[d.length - 1].valor < d[0].valor ? 'abaixo' : 'acima'} do orçado.`)); pintar(d, nome); volta.focus() } }) }
  volta.onclick = () => { volta.hidden = true; base = ponte(); c1.tabela(linhasDe(base)); c1.resposta(resumoPonte); pintar(base, 'Ponte do EBITDA') }
  $('#g-ponte', s).append(c1.raiz); pintar(base, 'Ponte do EBITDA')

  // Árvore de direcionadores com simulação
  const arv = $('#g-arv', s)
  arv.innerHTML = `<div class="sub" style="margin-bottom:18px"><h3 class="t-destaque">E se o tráfego e a tarifa mudarem?</h3>${natureza('simulado')}<button type="button" class="rm-bt neutro pequeno" id="a-volta" disabled>${ic('desfazer', 16)}Restaurar</button></div><div class="g g2" style="gap:20px 40px;margin-bottom:24px" id="regs"></div><div class="arvore"></div>`
  const curto = { ...premissas, meses: 12 }, origemP = calcularPlano(curto), cen = { ...NEUTRO }, caixa = $('.arvore', arv)
  const regulador = (id: 'trafego' | 'tarifa', nome: string, min: number, max: number, passo: number, sufixo: string) => {
    const r = el(`<div class="reg"><label for="r-${id}">${nome}</label><output for="r-${id}"></output><div class="barra"><button type="button" class="rm-circulo" aria-label="Diminuir ${nome.toLowerCase()}">${ic('menos', 18)}</button><input type="range" id="r-${id}" min="${min}" max="${max}" step="${passo}" value="0"><button type="button" class="rm-circulo" aria-label="Aumentar ${nome.toLowerCase()}">${ic('mais', 18)}</button></div></div>`)
    const i = $<HTMLInputElement>('input', r), o = $('output', r), [b1, b2] = [...r.querySelectorAll('button')]
    const ler = () => { const v = Number(i.value); o.textContent = `${v > 0 ? '+' : ''}${fmt(v, passo % 1 ? 1 : 0)}${sufixo}`; i.style.setProperty('--p', `${((v - min) / (max - min)) * 100}%`); cen[id] = v / 100 }
    const mudar = () => { ler(); desenharArv() }
    i.oninput = mudar; b1.onclick = () => { i.stepDown(); mudar() }; b2.onclick = () => { i.stepUp(); mudar() }
    ler(); $('#regs', arv).append(r); return () => { i.value = '0'; ler() }
  }
  const zera = [regulador('trafego', 'Tráfego', -20, 20, 1, '%'), regulador('tarifa', 'Reajuste da tarifa', -4, 4, 0.5, ' pontos')]
  const desenharArv = () => {
    const mudou = cen.trafego !== 0 || cen.tarifa !== 0, sim = mudou ? calcularPlano(aplicarCenario(curto, cen)) : origemP, nos = nosDoPlano(sim, 0, origemP), w = caixa.clientWidth
    $<HTMLButtonElement>('#a-volta', arv).disabled = !mudou
    const no = (q: (typeof nos)[number], estilo = '') => { const m = q.variacao !== null && Math.abs(q.variacao) >= 0.0005, saida = ['tributos', 'pessoal', 'operacao', 'contratuais', 'custos', 'ir', 'invest', 'divida', 'captacao'].includes(q.id) || (q.id === 'prazos' && q.sinal === '−'), bom = (q.variacao ?? 0) > 0 !== saida, neutro = q.resultado || q.id === 'divid', grana = q.unidade.startsWith('R$'); return `<div class="no${q.resultado ? ' resultado' : ''}${m ? ' muda' : ''}" style="${estilo}"><span>${q.sinal ? `${q.sinal}&nbsp;` : ''}${esc(q.rotulo)}</span><b>${grana ? 'R$ ' : ''}${esc(q.valor)} <small>${esc(grana ? q.unidade.slice(2).trim() : q.unidade)}</small></b><span class="d rm-dif ${neutro || !m ? '' : bom ? 'bom' : 'ruim'}">${m ? ic(q.variacao! > 0 ? 'sobe' : 'desce', 11) + (q.variacao === Infinity ? 'era zero' : pctSinal(q.variacao!)) : ''}</span></div>` }
    if (w < 900) { caixa.className = 'arvore lista'; caixa.style.height = ''; caixa.innerHTML = [...nos].sort((a, b) => Number(!!b.resultado) - Number(!!a.resultado)).map((q) => no(q)).join(''); return } // no celular o resultado fica colado nos controles
    const L = Math.min(190, (w - 4 * 44) / 5), passoX = (w - L) / 4, H = 72, alt = 56, X = (c: number) => c * passoX, Y = (l: number) => l * H
    caixa.className = 'arvore'; caixa.style.height = `${Math.max(...nos.map((q) => q.lin)) * H + alt + 4}px`; caixa.style.setProperty('--l', `${L}px`)
    const por = new Map(nos.map((q) => [q.id, q]))
    caixa.innerHTML = `<svg width="100%" height="100%" aria-hidden="true">${nos.filter((q) => q.para && por.get(q.para)).map((q) => { const p = por.get(q.para!)!, atras = p.col <= q.col, x0 = atras ? X(q.col) + L / 2 : X(q.col) + L, y0 = Y(q.lin) + alt / 2, x1 = X(p.col), y1 = Y(p.lin) + alt / 2, m = (x0 + x1) / 2, f = q.variacao !== null && Math.abs(q.variacao) >= 0.0005; return `<path d="M${x0} ${y0}C${m} ${y0} ${m} ${y1} ${x1} ${y1}" fill="none" stroke="var(${f ? '--s-real' : '--linha'})" stroke-width="${f ? 3 : 2}"/>` }).join('')}</svg>${nos.map((q) => no(q, `left:${X(q.col)}px;top:${Y(q.lin)}px`)).join('')}`
  }
  $('#a-volta', arv).onclick = () => { zera.forEach((z) => z()); desenharArv() }
  let larg = 0; new ResizeObserver(([e]) => { if (Math.abs(e.contentRect.width - larg) > 1) { larg = e.contentRect.width; desenharArv() } }).observe(caixa)

  // Para onde vai a receita
  const rep = reparteDaReceita(plano, 0), v = (n: string) => rep.partes.find((p) => p.rotulo === n)?.valor ?? 0, rec = rep.total.valor, eb = ate(plano, 'DRE910', 0, 12), fin = v('Resultado financeiro')
  const c2 = cartao({ pergunta: `Para onde vai a receita de ${ano0}?`, resposta: semQuebra(`De cada R$ 100, sobram R$ ${fmt((v('Resultado líquido') / rec) * 100)} de resultado.`), tabela: { cab: ['R$ mil', 'Valor', '% da receita'], linhas: [...rep.partes.map((p) => [p.rotulo, fmt(p.valor), fmtPct(p.valor / rec)]), ['Receita', fmt(rec), '100,0%']] } })
  const c3 = cartao({ pergunta: `O que mais mexe com o EBITDA de ${ano0}?`, resposta: 'O tráfego.', tabela: { cab: ['R$ mil', 'Para menos', 'Para mais'], linhas: [] } })
  $('#g-a', s).append(c2.raiz, c3.raiz)
  fluxo(c2.desenho, [{ id: 'r', nome: 'Receita', valor: rec, col: 0, tom: 'base' }, { id: 't', nome: 'Tributos', valor: v('Tributos sobre a receita'), col: 1 }, { id: 'c', nome: 'Custos', valor: ate(plano, 'DRE200', 0, 12), col: 1 }, { id: 'e', nome: 'EBITDA', valor: eb, col: 1, tom: 'forte' }, { id: 'f', nome: 'Mão de obra', valor: v('Mão de obra'), col: 2 }, { id: 'o', nome: 'Operação', valor: v('Operação e manutenção'), col: 2 }, { id: 'k', nome: 'Contrato', valor: v('Obrigações do contrato'), col: 2 }, { id: 'd', nome: 'Depreciação e juros', valor: v('Depreciação das obras') + Math.max(0, fin), col: 2 }, { id: 'i', nome: 'IR e CSLL', valor: v('IR e CSLL'), col: 2 }, { id: 'l', nome: 'Resultado', valor: v('Resultado líquido'), col: 2, tom: 'forte' }], [['r', 't'], ['r', 'c'], ['r', 'e'], ['c', 'f'], ['c', 'o'], ['c', 'k'], ['e', 'd'], ['e', 'i'], ['e', 'l']], { fmt: mi, titulo: 'Da receita ao resultado', altura: 420 })
  const sens = sensibilidade(premissas, 'DRE910', 0)
  c3.resposta(`${fmt(sens[0].passo * 100)}% de ${sens[0].rotulo.toLowerCase()} valem ${mi(Math.abs(sens[0].mais))}.`); c3.tabela({ cab: ['R$ mil', 'Para menos', 'Para mais'], linhas: sens.map((x) => [x.rotulo, fmt(x.menos), fmt(x.mais)]) })
  tornado(c3.desenho, sens.map((x) => ({ nome: x.rotulo, passo: `± ${fmt(x.passo * 100, x.dec)}${x.pontos ? ' ponto' : '%'}`, menos: x.menos, mais: x.mais })), { fmt: mi, titulo: 'Sensibilidade do EBITDA' })

  // Risco (200 recálculos) só quando a seção chega perto da tela
  const c4 = cartao({ pergunta: 'Qual é a faixa provável do EBITDA?', resposta: 'Recalculando o plano 200 vezes', tabela: { cab: ['R$ mil'], linhas: [] } }); c4.desenho.style.minHeight = '370px' // a página não pula quando o cálculo termina
  const aval = avaliarAlertas(plano, regras), c5 = el(`<article class="rm-painel rm-cartao"><header><div><h3>Os limites do contrato estão de pé em ${ano0}?</h3><p class="resposta"></p></div>${etiqueta('Limites de exemplo')}</header><div class="g" style="gap:10px"></div></article>`)
  $('#g-b', s).append(c4.raiz, c5)
  const foraAgora = aval.filter((a) => { const q = a.serie[0]; return q !== null && (a.regra.sinal === 'abaixo' ? q < a.regra.limite : q > a.regra.limite) })
  $('.resposta', c5).textContent = foraAgora.length ? `${foraAgora.map((a) => a.regra.nome).join(', ')}: fora do limite.` : 'Todos dentro do limite.'
  aval.forEach((a) => { const q = el(`<div><p class="t-rotulo lim">${esc(a.regra.nome)}${foraAgora.includes(a) ? situacao('recusado', 'Fora') : situacao('aprovado', 'Dentro')}</p><div></div></div>`); $('.g', c5).append(q); regua(q.lastElementChild as HTMLElement, { valor: a.serie[0] ?? 0, limite: a.regra.limite, sinal: a.regra.sinal as 'abaixo', max: a.regra.metrica === 'margem' ? 0.8 : a.regra.metrica === 'cobertura' ? 6 : 5, fmt: (x) => formatarMetrica(a.regra.metrica, x), titulo: a.regra.nome }) })
  const risco = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; risco.disconnect(); setTimeout(() => { const r = simularRisco(premissas, INCERTEZA_INICIAL, { rodadas: 200, anos: 10 }), anos = r.ebitda.map((_, i) => String(ano0 + i)), u = r.ebitda[9].p; c4.resposta(semQuebra(`Em ${ano0 + 9}, metade dos casos fica entre ${reais(u[1])} e ${reais(u[3])}.`)); c4.tabela({ cab: ['R$ mil', 'Plano', '5%', '25%', '75%', '95%'], linhas: r.ebitda.map((f, i) => [anos[i], fmt(f.base), fmt(f.p[0]), fmt(f.p[1]), fmt(f.p[3]), fmt(f.p[4])]) }); leque(c4.desenho, anos, r.ebitda, { fmt: mi, eixo: (x) => `${fmt(x / 1000)} mi`, titulo: 'Faixa provável do EBITDA', altura: 330 }) }, 30) }, { rootMargin: '400px' }); risco.observe(c4.raiz)

  // Impacto em cadeia: a própria tabela é o gráfico
  const elos = medirElos(premissas, 0), colunas = [...RESULTADOS].sort((a, b) => Number(['ebitda', 'geracao'].includes(b.id)) - Number(['ebitda', 'geracao'].includes(a.id))), nivel = (x: number | null) => { const a = Math.abs(x ?? 0); return a < 0.0005 ? 0 : a < 0.02 ? 1 : a < 0.08 ? 2 : a < 0.2 ? 3 : 4 }
  const c6 = el(`<article class="rm-painel rm-cartao"><header><div><h3>Se uma premissa sobe 10%, quanto muda cada resultado?</h3><p class="resposta">Tráfego e tarifa chegam ao caixa multiplicados.</p></div></header><div class="rm-rola"><table class="rm-calor"><thead><tr><th scope="col">Sobe 10%</th>${colunas.map((r) => `<th scope="col">${esc(r.nome)}</th>`).join('')}</tr></thead><tbody>${ENTRADAS.map((e) => `<tr><th scope="row">${esc(e.nome)}</th>${colunas.map((r) => { const x = elos.find((q) => q.entrada === e.id && q.resultado === r.id)!; return `<td class="n${nivel(x.variacao)}" data-dica="${esc(`${e.nome} → ${r.nome}\n${x.diferenca < 0 ? '−' : '+'}${reais(Math.abs(x.diferenca))}`)}">${nivel(x.variacao) ? (x.variacao! < 0 ? ic('desce', 12) : '') + pctSinal(x.variacao!) : '0'}</td>` }).join('')}</tr>`).join('')}</tbody></table></div></article>`)
  $('#g-c', s).append(c6)
}

ligarDicas(raiz)
const vigia = new IntersectionObserver((es) => { const e = es.find((x) => x.isIntersecting); if (!e) return; rolando = 1; navAbas.querySelector<HTMLButtonElement>(`[data-v="${e.target.id}"]`)?.click(); rolando = 0 }, { rootMargin: '-20% 0px -70% 0px' })
document.querySelectorAll('main > section').forEach((x) => vigia.observe(x))
