// Resultado: por que o resultado mudou, se o plano respeita os limites, os três demonstrativos e para onde vai a receita.
import type { Plano } from '../src/dominio/plano'
import { fmt, lerNumero, mesCurto, nomeMes, semQuebra } from '../src/analise/format'
import { formatarMetrica, METRICAS, reais, serieMetrica } from '../src/analise/alertas'
import { marcosDaConcessao } from '../src/analise/marcos'
import { ALERTAS_EXEMPLO } from '../src/analise/tipos'
import { pode, salvarAlertas, type MetricaAlerta, type RegraAlerta } from '../src/gestao/gestao'
import { BALANCO, DRE, FLUXO, serieAnual, serieMensal } from '../src/analise/relatorio'
import { baixarXlsx } from '../src/exportar/baixar'
import { colunas } from '../design-system/graficos'
import { ic } from '../design-system/icones'
import { abas, campo, el, esc, etiqueta, folha, natureza, seletor, situacao } from '../design-system/pecas'
import type { App } from './app'
import { $, curtoEm, kpiDe, kpis, limites, marcarSerie, mi, paraOndeVai, ponteDoLiquido, tabelaConta, tabelaRubricas, type Rubrica } from './blocos'
import { desvioEmFrase, desvios, folhasDe, linhaDe, nomeDe, valorDe, type Contas } from './contas'
import { chaveDesvio, frase, grupoDe, justificativaDe } from './regras'

type Demo = 'dre' | 'fluxo' | 'balanco'
const NOMES: Record<Demo, string> = { dre: 'DRE', fluxo: 'Caixa', balanco: 'Balanço' }
/** Linhas de cada demonstrativo, com as partes penduradas no total. Linha zerada no plano inteiro não aparece. */
function rubricas(c: Contas, d: Demo): Rubrica[] {
  const viva = (cod: string) => [c.plano, c.real].some((p) => serieMensal(p, linhaDe(cod)).some((v) => Math.abs(v) > 0.05)), com = (pai: string, cods: string[]): Rubrica[] => [{ cod: pai }, ...cods.filter(viva).map((cod) => ({ cod, pai }))]
  if (d === 'dre') return [...com('DRE100', folhasDe('DRE100')), ...com('DRE130', folhasDe('DRE130')), ...com('DRE200', folhasDe('DRE200')), { cod: 'DRE910' }, { cod: 'DRE300' }, ...com('DRE700', ['DRE501', ...folhasDe('DRE600')]), { cod: 'DRE810' }, { cod: 'DRE821' }, { cod: 'DRE823' }, { cod: 'DRE900' }]
  if (d === 'fluxo') return FLUXO.filter((l) => l.total || viva(l.cod)).map((l) => ({ cod: l.cod }))
  return BALANCO.filter((l) => l.cod !== 'check' && (l.total || viva(l.cod))).map((l) => ({ cod: l.cod, grupo: l.grupo, ...(l.cod === 'emprestimosCurto' || l.cod === 'emprestimosLongo' ? { pai: 'emprestimos' } : {}) }))
}

interface Ponto { nome: string; de: number; fim: number; plano: Plano; tipo: 'real' | 'projetado' | 'orcado' }
const escolhida: Record<Demo, string> = { dre: 'DRE910', fluxo: 'saldoFinal', balanco: '' }
/** No tempo, a lista escolhe a linha e o gráfico mostra: um número por linha em vez de uma grade (TL-25). */
function noTempo(c: Contas, d: Demo, linhas: Rubrica[], pontos: Ponto[], quando: string) {
  const r = el(`<div class="comando"><div class="lista"></div><div class="heroi-claro"><div class="alto"><h3 class="t-destaque" aria-live="polite"></h3><div class="rm-legenda">${[...new Set(pontos.map((p) => p.tipo))].map(natureza).join('')}${pontos[0].tipo === 'orcado' ? '' : natureza('orcado')}</div></div><div class="graf"></div><p class="t-legenda t-2"></p></div></div>`), ano0 = c.ano0
  if (!linhas.some((l) => l.cod === escolhida[d])) escolhida[d] = (linhas.find((l) => linhaDe(l.cod).total) ?? linhas[0]).cod
  const pintar = () => {
    const cod = escolhida[d], aberta = linhas.find((l) => l.cod === cod)?.pai ?? cod, vis = linhas.filter((l) => !l.pai || l.pai === aberta), primeiro = pontos[0], ultimo = pontos.at(-1)!, doMes = primeiro.fim - primeiro.de === 1
    $('.lista', r).innerHTML = tabelaConta(['', doMes ? String(ano0) : primeiro.nome, ...(doMes ? [] : [ultimo.nome])], vis.map((l) => ({ id: l.cod, nome: nomeDe(l.cod), filha: !!l.pai, grupo: l.grupo, valor: mi(valorDe(primeiro.plano, l.cod, primeiro.de, doMes ? 12 : primeiro.fim)), dif: doMes ? undefined : mi(valorDe(ultimo.plano, l.cod, ultimo.de, ultimo.fim)) })))
    marcarSerie(r, cod)
    const vs = pontos.map((p) => valorDe(p.plano, cod, p.de, p.fim)), base = doMes ? pontos.map((p) => valorDe(c.plano, cod, p.de, p.fim)) : [], e = curtoEm([...vs, ...base])
    $('h3', r).textContent = semQuebra(`${nomeDe(cod)} ${quando}`); $('p', r).textContent = e.nome
    const novo = el('<div class="graf"></div>'); $('.graf', r).replaceWith(novo)
    colunas(novo, vs.map((valor, i) => ({ rotulo: pontos[i].nome, valor, natureza: pontos[i].tipo, ...(doMes ? { base: base[i] } : {}) })), { fmt: e.fmt, titulo: `${nomeDe(cod)} ${quando}`, nomeBase: 'Orçado', altura: 340 })
  }
  r.onclick = (e) => { const b = (e.target as Element).closest<HTMLElement>('[data-serie]'); if (!b) return; escolhida[d] = b.dataset.serie!; pintar(); $(`[data-serie="${escolhida[d]}"]`, r).focus({ preventScroll: true }) }
  return { raiz: r, pintar }
}

function exportar(app: App) {
  const { plano, ano0 } = app.c, anos = Array.from({ length: Math.floor(plano.meses / 12) }, (_, i) => String(ano0 + i)), meses = Array.from({ length: plano.meses }, (_, i) => mesCurto(i, ano0))
  const folhas = ([['DRE', DRE], ['Fluxo de caixa', FLUXO], ['Balanço', BALANCO]] as const).flatMap(([nome, ls]) => [{ nome: `${nome} por ano`, linhas: [['R$ mil', ...anos], ...ls.map((l) => [l.rotulo, ...serieAnual(plano, l)])] }, { nome: `${nome} por mês`, linhas: [['R$ mil', ...meses], ...ls.map((l) => [l.rotulo, ...serieMensal(plano, l)])] }])
  baixarXlsx(`${app.v.nome.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-')}.xlsx`, folhas)
}

let demo: Demo = 'dre', periodo = 'ate'
export function telaResultado(app: App, s: HTMLElement) {
  if (app.chegada?.tipo === 'caixa') { demo = 'fluxo'; periodo = 'ano' } // a captação é uma linha do caixa, ano a ano
  app.chegada = undefined
  const { c } = app, { ano0, corte } = c, vai = paraOndeVai(c), lim = limites(c), ponte = ponteDoLiquido(c), [r, o] = [c.real, c.plano].map((p) => valorDe(p, 'DRE900', 0, corte))
  const topo = app.cabeca(`Resultado de ${ano0}`, desvioEmFrase('Resultado líquido', r, o), { corte: true })
  topo.insertAdjacentHTML('beforeend', kpis([kpiDe(c, 'Receita', 'DRE100'), kpiDe(c, 'EBITDA', 'DRE910'), kpiDe(c, 'Margem EBITDA', 'DRE920'), kpiDe(c, 'Resultado líquido', 'DRE900'), kpiDe(c, `Caixa no fim de ${nomeMes(corte - 1)}`, 'saldoFinal')]))
  const causa = el('<div class="g g95"></div>'); causa.append(ponte.raiz, lim.raiz); s.append(topo, causa); ponte.pintar(); lim.pintar()
  if (pode(app.u.perfil, 'cadastrarPremissas')) { const b = el<HTMLButtonElement>(`<button type="button" class="rm-bt neutro pequeno">${ic('ajustes', 16)}Mudar limites</button>`); b.onclick = () => mudarLimites(app); lim.raiz.append(b) }

  // Quantas contas de cada rubrica ainda esperam justificativa: o selo leva para Custos.
  const porRubrica = new Map<string, number>()
  for (const d of desvios(c)) if (d.pede && !justificativaDe(app.e, chaveDesvio(app.v.id, d.chave, ano0, corte))) for (const k of [d.rubrica, 'DRE200']) porRubrica.set(k, (porRubrica.get(k) ?? 0) + 1)
  const p = el(`<div class="rm-painel" id="demos"><div class="sub dem"><div id="d-qual"></div><div id="d-quando"></div><button type="button" class="rm-bt neutro" id="d-xlsx">${ic('baixar', 18)}Excel</button></div><div id="d-tab"></div><p class="t-legenda t-2" id="d-pe"></p></div>`), lugar = $('#d-tab', p)
  const pintar = () => {
    const ls = rubricas(c, demo), anos = Math.floor(c.plano.meses / 12)
    const bate = (demo === 'balanco' ? c.plano.resultado.check : []).every((x) => Math.abs(x) < 0.01)
    $('#d-pe', p).innerHTML = demo === 'balanco' ? situacao(bate ? 'aprovado' : 'divergente', bate ? `Ativo e passivo conferem nos ${c.plano.meses} meses` : 'Ativo e passivo não conferem') : ''
    if (periodo === 'ate') { lugar.replaceChildren(tabelaRubricas(c, ls, { cor: demo, nota: (cod) => { const n = demo === 'dre' && porRubrica.get(cod); return n ? `<button type="button" class="como-selo" data-custos>${situacao('pendente', `${n} a justificar`)}</button>` : '' } })); return }
    const t = periodo === 'mes' ? noTempo(c, demo, ls, Array.from({ length: 12 }, (_, i): Ponto => ({ nome: nomeMes(i), de: i, fim: i + 1, plano: c.previsto, tipo: i < corte ? 'real' : 'projetado' })), `em ${ano0}, mês a mês`)
      : noTempo(c, demo, ls, Array.from({ length: anos }, (_, i): Ponto => ({ nome: String(ano0 + i), de: i * 12, fim: i * 12 + 12, plano: c.plano, tipo: 'orcado' })), `de ${ano0} a ${ano0 + anos - 1}`)
    lugar.replaceChildren(t.raiz); t.pintar()
  }
  $('#d-qual', p).append(abas((Object.keys(NOMES) as Demo[]).map((v) => ({ v, nome: NOMES[v] })), { rotulo: 'Demonstrativo', valor: demo, aoMudar: (v) => { demo = v as Demo; pintar() } }))
  $('#d-quando', p).append(abas([{ v: 'ate', nome: `Até ${nomeMes(corte - 1)}` }, { v: 'mes', nome: 'Por mês' }, { v: 'ano', nome: 'Por ano' }], { rotulo: 'Período', valor: periodo, escolha: true, aoMudar: (v) => { periodo = v; pintar() } }))
  $('#d-xlsx', p).onclick = () => app.tentar(() => exportar(app))
  lugar.onclick = (e) => { if ((e.target as Element).closest('[data-custos]')) app.ir('custos') }
  s.append(p); pintar()

  const g = el('<div class="g g32"></div>'); g.append(vai.raiz, marcos(c)); s.append(g, grupo(c)); vai.pintar()
}

/** O que já está marcado até o fim da concessão, com o EBITDA do ano em que acontece. */
function marcos(c: Contas) {
  const ms = marcosDaConcessao(c.plano)
  const q = el(`<div class="rm-painel rm-cartao"><header><div><h3>Marcos da concessão</h3></div><span class="t-legenda t-2">EBITDA</span></header><ol class="marcos">${ms.map((m) => { const ano = Math.floor(m.t), i = (ano - c.ano0) * 12; return `<li><b>${ano}</b><span>${esc(m.rot)}</span><span class="t-rotulo t-2"><button type="button" class="rm-numero" data-origem="DRE910" data-tipo="orcado" data-de="${i}" data-fim="${i + 12}" aria-haspopup="dialog">${mi(valorDe(c.plano, 'DRE910', i, i + 12))}</button></span></li>` }).join('')}</ol><div class="graf"></div></div>`)
  colunas($('.graf', q), ms.map((m) => ({ rotulo: String(Math.floor(m.t)), valor: valorDe(c.plano, 'DRE910', (Math.floor(m.t) - c.ano0) * 12, (Math.floor(m.t) - c.ano0) * 12 + 12), natureza: 'orcado' })), { fmt: mi, titulo: 'EBITDA nos anos dos marcos', nomeBase: '', altura: 200 })
  return q
}
/** As duas empresas somadas, sem o que uma cobra da outra (TL-17). */
function grupo(c: Contas) {
  const g = grupoDe(c.plano), linhas = [['Receita', 'receita', -g.entre, 'DRE100'], ['Custos', 'custo', -g.entre, 'DRE200'], ['Resultado líquido', 'resultadoLiquido', 0, 'DRE900']] as const
  return el(`<div class="rm-painel rm-cartao grupo"><header><div><h3>Grupo com ${esc(g.nome)}</h3></div>${etiqueta('Empresa de exemplo')}</header><div class="rm-rola"><table class="rm-tabela empilha"><thead><tr><th scope="col"></th><th scope="col">Concessionária</th><th scope="col">Serviços</th><th scope="col">Entre elas</th><th scope="col">Grupo</th></tr></thead><tbody>${linhas.map(([n, k, e, cod]) => `<tr class="${k === 'resultadoLiquido' ? 'total' : ''}"><th scope="row">${n}</th><td data-nome="Concessionária"><button type="button" class="rm-numero" data-origem="${cod}" data-tipo="orcado" data-de="0" data-fim="12" aria-haspopup="dialog">${mi(g.concessionaria[k])}</button></td><td data-nome="Serviços">${mi(g.servicos[k])}</td><td data-nome="Entre elas">${mi(e)}</td><td data-nome="Grupo"><b>${mi(g.grupo[k])}</b></td></tr>`).join('')}</tbody></table></div><p class="t-legenda t-2">${g.fechado ? `Entre elas: ${semQuebra(reais(g.entre))} cobrados da concessionária.` : 'O que uma empresa lançou contra a outra não bate: confira a conta de serviços.'} Sem a participação de outros sócios.</p></div>`)
}

/** Os limites valem para todas as versões. Percentual e vezes são digitados como a pessoa lê. */
function mudarLimites(app: App) {
  const regras = [...(app.e.alertas ?? ALERTAS_EXEMPLO)], f = folha('Limites do contrato', '<p>Valem para todas as versões. Quando o plano passa de um limite, o Resultado e os avisos mostram.</p><div class="bloco" id="l-lista"></div>', app.raiz), lista = $('#l-lista', f), erro = el('<p class="erro-folha" role="alert" hidden></p>')
  const un = (m: MetricaAlerta) => METRICAS[m].formato, fator = (m: MetricaAlerta) => (un(m) === 'pct' ? 100 : 1), unidade = (m: MetricaAlerta) => ({ pct: '%', vezes: 'vezes', moeda: 'R$ mil' })[un(m)]
  const escrito = (m: MetricaAlerta, v: number) => fmt(v * fator(m), { moeda: 0, pct: 1, vezes: 2 }[un(m)])
  const falhou = (x: unknown) => { erro.hidden = false; erro.innerHTML = ic('recusado', 16) + esc(frase(x)) }
  let campos: ReturnType<typeof campo>[] = []
  const ler = () => campos.forEach((c, i) => { const v = lerNumero(c.texto().replace('%', '')); if (v === null) { c.erro('Digite um número.'); c.entrada.focus(); throw new Error('confira os limites marcados') } c.erro(); regras[i] = { ...regras[i], limite: v / fator(regras[i].metrica) } })
  const pintar = () => {
    campos = regras.map((r) => campo({ rotulo: `${r.nome}, ${r.sinal === 'abaixo' ? 'mínimo' : 'máximo'}`, valor: escrito(r.metrica, r.limite), unidade: unidade(r.metrica), numero: true }))
    lista.replaceChildren(...campos.map((c, i) => { const l = el('<div class="com-tirar"></div>'), b = el<HTMLButtonElement>(`<button type="button" class="rm-bt neutro pequeno" aria-label="Tirar o limite ${esc(regras[i].nome)}">${ic('excluir', 16)}Tirar</button>`); b.onclick = () => { try { ler(); regras.splice(i, 1); pintar() } catch (x) { falhou(x) } }; l.append(c.raiz, b); return l }))
  }
  let metrica: MetricaAlerta = 'caixa', sinal: RegraAlerta['sinal'] = 'abaixo', quanto: ReturnType<typeof campo>
  const novo = el('<div class="rm-grupo bloco"><h3 class="t-rotulo">Novo limite</h3><div class="bloco dois"></div><div id="l-valor"></div></div>'), mais = el<HTMLButtonElement>(`<button type="button" class="rm-bt neutro pequeno" style="justify-self:start">${ic('mais', 16)}Acrescentar</button>`), b = el<HTMLButtonElement>(`<button type="button" class="rm-bt" style="justify-self:start">${ic('salvar', 18)}Gravar limites</button>`)
  $('.dois', novo).append(seletor({ rotulo: 'O que medir', valor: metrica, opcoes: (Object.keys(METRICAS) as MetricaAlerta[]).map((m) => ({ v: m, nome: METRICAS[m].rotulo })), aoMudar: (v) => { metrica = v as MetricaAlerta; valorDeHoje() } }), seletor({ rotulo: 'Tipo de limite', valor: sinal, opcoes: [{ v: 'abaixo', nome: 'Mínimo' }, { v: 'acima', nome: 'Máximo' }], aoMudar: (v) => { sinal = v as RegraAlerta['sinal'] } }))
  // O limite novo começa no valor de hoje: a pessoa ajusta a partir de algo que existe.
  const valorDeHoje = () => { quanto = campo({ rotulo: 'Limite', valor: escrito(metrica, serieMetrica(app.c.plano, metrica)[0] ?? 0), unidade: unidade(metrica), numero: true }); $('#l-valor', novo).replaceChildren(quanto.raiz) }
  valorDeHoje()
  mais.onclick = () => { quanto.erro(); const v = lerNumero(quanto.texto().replace('%', '')); if (v === null) { quanto.erro('Digite um número.'); quanto.entrada.focus(); return } try { ler(); if (regras.some((r) => r.metrica === metrica && r.sinal === sinal)) throw new Error('esse limite já existe; mude o valor dele'); regras.push({ id: `l${Date.now()}`, nome: METRICAS[metrica].rotulo, metrica, sinal, limite: v / fator(metrica) }); erro.hidden = true; pintar(); campos.at(-1)!.entrada.focus() } catch (x) { falhou(x) } }
  b.onclick = () => { try { ler(); const antes = app.e.alertas, e = salvarAlertas(app.e, regras, app.u, { agora: app.agora(), descricao: regras.map((r) => `${r.nome} ${r.sinal === 'abaixo' ? 'mínimo' : 'máximo'} ${formatarMetrica(r.metrica, r.limite)}`).join('; ') || 'nenhum limite' }); f.close(); app.gravar(e, { recado: 'Limites gravados.', desfazer: () => ({ ...app.e, alertas: antes, auditoria: [...app.e.auditoria, { em: app.agora(), usuario: app.u.id, registro: 'alertas', anterior: '', novo: 'mudança desfeita' }] }) }) } catch (x) { falhou(x) } }
  novo.append(mais); f.lastElementChild!.append(novo, erro, b); pintar()
}
