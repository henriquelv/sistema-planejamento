import '@fontsource-variable/red-hat-display'
import '@fontsource-variable/red-hat-text'
import '../tokens.css'
import '../pecas.css'
import '../../telas/telas.css'
import './catalogo.css'
import { aplicarCenario, NEUTRO } from '../../src/dominio/cenario'
import { INCERTEZA_INICIAL, simularRisco } from '../../src/dominio/risco'
import { premissasDemo } from '../../src/dominio/demo'
import { acompanhar } from '../../src/analise/alertas'
import { fmt, mesCurto, nomeMes, semQuebra } from '../../src/analise/format'
import { reconciliar } from '../../src/motor/motor'
import { contasDe, desvioEmFrase, folhasDe, LIMITE_DESVIO, OPEX, valorDe } from '../../telas/contas'
import { $, arvore, botaoTema, buscar, calcularAte, capa, faixaDeRisco, impacto, ligarOrigem, limites, logo, mi, num, oQueMexe, painel, paraOndeVai, ponteDoEbitda, regulador, tabelaRubricas, ticks, type Rubrica } from '../../telas/blocos'
import { tabelaHtml } from '../graficos'
import { ic, type Nome } from '../icones'
import { ATIVOS, ativo, type Ativo } from '../maquete'
import { abas, campo, deslizar, el, esc, etapas, etiqueta, folha, ligarDicas, natureza, recado, seletor, situacao, SITUACOES, variacao, type Situacao } from '../pecas'

// Os números saem do núcleo, com a concessão fictícia. Nada é digitado à mão.
const contas = contasDe(premissasDemo()), { premissas, plano, real, corte: CORTE, ano0, ccs } = contas
const ate = (p: typeof plano, cod: string, de = 0, fim = CORTE) => valorDe(p, cod, de, fim)
const raiz = document.body, conteudo = document.querySelector<HTMLElement>('#conteudo')!
const secao = (id: string, n: string, titulo: string, html: string) => { const s = el(`<section id="${id}" aria-labelledby="${id}-t"><div class="cab">${n ? `<b aria-hidden="true">${n}</b>` : ''}<h2 class="t-titulo" id="${id}-t">${titulo}</h2></div>${html}</section>`); conteudo.append(s); return s }

/* ---------- Topo ---------- */
const SECOES = [['painel', 'Painel'], ['cor', 'Cor'], ['tipo', 'Tipo'], ['acoes', 'Ações'], ['pecas', 'Peças'], ['forma', 'Forma'], ['graficos', 'Gráficos']]
const topo = $('#topo')
topo.innerHTML = `<a class="topo-logo" href="#painel" aria-label="Rota Mogiana, início">${logo(24)}</a>`
const nav = el('<nav aria-label="Seções"></nav>')
let rolando = 0
const navAbas = abas(SECOES.map(([v, nome]) => ({ v, nome })), { rotulo: 'Seções', valor: 'painel', classe: '', aoMudar: (v) => { if (!rolando) $(`#${v}`).scrollIntoView() } })
nav.append(navAbas)
const bBusca = el<HTMLButtonElement>(`<button type="button" class="rm-vidro rm-circulo" aria-label="Buscar (Ctrl K)" data-dica="Buscar  Ctrl K">${ic('busca', 22)}</button>`)
const tema = botaoTema()
topo.append(nav, el('<span class="vao"></span>'), bBusca, tema.raiz)
tema.aplicar(new URLSearchParams(location.search).get('tema') === 'marinho' ? 'marinho' : 'claro')
ligarOrigem(raiz, () => contas)
bBusca.onclick = () => buscar(contas, raiz)
document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); buscar(contas, raiz) } })

/* ---------- Painel ---------- */
{
  const s = el('<section id="painel" aria-label="Painel"></section>'), topo = capa(`Desempenho de ${ano0}`, desvioEmFrase('EBITDA', ate(real, 'DRE910'), ate(plano, 'DRE910')), ticks(CORTE) + etiqueta('Concessão fictícia'))
  s.append(topo); conteudo.append(s); painel(topo, s, contas)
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
  $('#v-busca', s).onclick = () => buscar(contas, raiz)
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
  const com = (pai: string, cods: string[]): Rubrica[] => [{ cod: pai }, ...cods.filter((c) => Math.abs(ate(plano, c)) > 0.5).map((cod) => ({ cod, pai }))]
  const linhasDre = [...com('DRE100', ['DRE111', 'DRE112', 'DRE113']), ...com('DRE130', folhasDe('DRE130')), ...com('DRE200', ['DRE211', ...OPEX, 'DRE220']), { cod: 'DRE910' }]
  const s = secao('pecas', '04', 'Peças', `<div class="g g2"><div class="rm-painel rm-cartao"><h3>Natureza do número</h3><div class="rm-legenda" style="gap:16px 32px">${natureza('real')}${natureza('orcado')}${natureza('projetado')}${natureza('simulado')}</div></div><div class="rm-painel rm-cartao"><h3>Situação</h3><div class="linha">${sit.map((x) => situacao(x)).join('')}</div></div></div>
    <div class="g g2"><ul class="rm-lista">${itens.map(([i, c, n, cod]) => `<li><button type="button" class="rm-linha" data-origem="${cod}"><span class="rm-icone ${c}">${ic(i, 18)}</span><span class="nome">${n}</span><span class="valor">${mi(ate(real, cod))}</span>${ic('adiante', 16)}</button></li>`).join('')}</ul>
      <ul class="rm-lista" aria-label="Confiabilidade dos dados">${conf.slice(0, 5).map((c) => `<li><div class="rm-linha" style="cursor:default"><span class="rm-icone ${c.bate ? 'verde' : 'vermelho'}">${ic(c.bate ? 'aprovado' : 'divergente', 18)}</span><span class="nome">${esc(c.nome)}</span><span class="t-rotulo t-2">${c.bate ? 'Confere' : 'Divergente'}</span></div></li>`).join('')}</ul></div>
    <div class="g g2"><div class="rm-painel rm-cartao" id="demo-abas"><div id="abas-aqui"></div><p class="t-indicador" id="abas-num" role="tabpanel"></p></div><button type="button" class="rm-painel rm-cartao" id="abre-busca" style="border:0;text-align:left;cursor:pointer;justify-content:center"><span class="linha" style="flex-wrap:nowrap"><span class="rm-icone grande azul">${ic('busca', 24)}</span><span class="t-destaque" style="flex:1">E se o tráfego cair 10%?</span><kbd class="rm-estado">Ctrl K</kbd></span></button></div>
    <div class="g g2"><div class="rm-painel rm-cartao"><h3>Campo</h3><div class="g g2" id="campos"></div></div><div class="rm-painel rm-cartao" style="justify-content:space-between"><h3>Recado</h3><div class="linha"><button type="button" class="rm-bt neutro" id="r-ok">${ic('aprovado', 18)}Gravado</button><button type="button" class="rm-bt neutro" id="r-erro">${ic('alerta', 18)}Erro</button></div></div></div>
    <div class="rm-painel rm-cartao"><h3>Caminho da versão</h3>${etapas(['Preparação', 'Aberta', 'Consolidação', 'Gerência', 'Demonstrativos', 'Diretoria', 'Conselho', 'Aprovada'], 3)}</div>
    <div class="rm-painel"><div class="sub" style="margin-bottom:8px"><h3 class="t-destaque">DRE, jan a ${nomeMes(CORTE - 1)} de ${ano0}</h3><span class="t-rotulo t-2">R$ mil</span></div><div id="dre-aqui"></div></div>`)
  $('#dre-aqui', s).replaceWith(tabelaRubricas(contas, linhasDre, { id: 'dre', estado: (_, v, ruim) => (ruim && Math.abs(v) > LIMITE_DESVIO ? situacao('pendente', 'Falta justificar') : '') }))
  const invalido = campo({ rotulo: 'Cobrança manual', valor: '140', unidade: '%', numero: true }); invalido.erro('Use um número de 0 a 100.')
  $('#campos', s).append(campo({ rotulo: 'Tarifa', valor: fmt(premissas.tarifaLeve, 2), antes: 'R$', numero: true }).raiz, invalido.raiz, campo({ rotulo: 'Saldo', valor: fmt(premissas.contratos[0].principal), unidade: 'R$ mil', numero: true, travado: true }).raiz, campo({ rotulo: 'Motivo', dica: 'O que aconteceu' }).raiz)
  $('#r-ok', s).onclick = () => recado('Tarifa gravada.', raiz, { acao: { nome: 'Desfazer', feito: () => recado('Tarifa de volta ao valor anterior.', raiz) } }); $('#r-erro', s).onclick = () => recado('Não foi possível gravar neste navegador.', raiz, { erro: true })
  const quad: Record<string, () => number> = { dre: () => ate(plano, 'DRE900', 0, 12), caixa: () => plano.resultado.fluxo.saldoFinal[11], bal: () => plano.resultado.balanco.ativoTotal[11] }
  const por = (v: string) => { $('#abas-num').innerHTML = num(quad[v]()) }
  $('#abas-aqui', s).append(abas([{ v: 'dre', nome: 'Resultado' }, { v: 'caixa', nome: 'Caixa' }, { v: 'bal', nome: 'Ativo total' }], { rotulo: 'Demonstrativo', valor: 'dre', aoMudar: por })); por('dre')
  $('#abre-busca', s).onclick = () => buscar(contas, raiz, { inicial: 'E se o tráfego cair 10%?' })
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
  const s = secao('graficos', '06', 'Gráficos', '<div class="g" id="g-ponte"></div><div class="rm-painel" id="g-arv"></div><div class="g g32" id="g-a"></div><div class="g g2" id="g-b"></div><div class="g" id="g-c"></div>')
  const ponte = ponteDoEbitda(contas), vai = paraOndeVai(contas), mexe = oQueMexe(premissas), lim = limites(contas)
  $('#g-ponte', s).append(ponte.raiz); ponte.pintar()

  const arv = $('#g-arv', s)
  arv.innerHTML = `<div class="sub" style="margin-bottom:18px"><h3 class="t-destaque">E se o tráfego e a tarifa mudarem?</h3>${natureza('simulado')}<button type="button" class="rm-bt neutro pequeno" id="a-volta" disabled>${ic('desfazer', 16)}Restaurar</button></div><div class="g g2" style="gap:20px 40px;margin-bottom:24px" id="regs"></div><div class="arvore"></div>`
  const base = calcularAte(premissas, 0), arvr = arvore($('.arvore', arv), base, base, 0), volta = $<HTMLButtonElement>('#a-volta', arv)
  const simular = () => { const cen = { ...NEUTRO, trafego: tr.valor() / 100, tarifa: ta.valor() / 100 }, mudou = !!(cen.trafego || cen.tarifa); volta.disabled = !mudou; arvr.mudar(mudou ? calcularAte(aplicarCenario(premissas, cen), 0) : base, base, 0) }
  const tr = regulador({ id: 'trafego', nome: 'Tráfego', min: -20, max: 20, passo: 1, sufixo: '%', aoMudar: simular }), ta = regulador({ id: 'tarifa', nome: 'Reajuste da tarifa', min: -4, max: 4, passo: 0.5, sufixo: ' pontos', aoMudar: simular })
  $('#regs', arv).append(tr.raiz, ta.raiz)
  volta.onclick = () => { tr.por(0); ta.por(0); simular() }

  $('#g-a', s).append(vai.raiz, mexe.raiz); vai.pintar(); mexe.pintar()
  // O catálogo abre como arquivo solto, sem segundo plano: 200 rodadas aqui mesmo, quando a seção chega perto.
  const risco = faixaDeRisco(ano0, 200, () => new Promise((ok) => setTimeout(() => ok(simularRisco(premissas, INCERTEZA_INICIAL, { rodadas: 200, anos: 10 })), 30)))
  $('#g-b', s).append(risco, lim.raiz); lim.pintar()
  $('#g-c', s).append(impacto(premissas))
}

ligarDicas(raiz)
const vigia = new IntersectionObserver((es) => { const e = es.find((x) => x.isIntersecting); if (!e) return; rolando = 1; navAbas.querySelector<HTMLButtonElement>(`[data-v="${e.target.id}"]`)?.click(); rolando = 0 }, { rootMargin: '-20% 0px -70% 0px' })
document.querySelectorAll('main > section').forEach((x) => vigia.observe(x))
