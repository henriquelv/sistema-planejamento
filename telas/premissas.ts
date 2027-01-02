// Premissas: cada valor que alimenta o plano. Muda no lugar, recalcula na hora, mostra o efeito e oferece Desfazer.
import { calcularPlano } from '../src/dominio/plano'
import type { CodigoTributo, Premissas } from '../src/dominio/premissas'
import { reais } from '../src/analise/alertas'
import { fmt, fmtPct, lerNumero, nomeMes, semQuebra } from '../src/analise/format'
import { desfazerAlteracao, pode } from '../src/gestao/gestao'
import { colunas, type Coluna } from '../design-system/graficos'
import { ic } from '../design-system/icones'
import { abas, campo, el, esc, folha, seletor, situacao } from '../design-system/pecas'
import type { App } from './app'
import { $, ligarAbre, marcarSerie, mi, num, PASSOS, tabelaConta } from './blocos'
import { muda, nomeDe, valorDe, type Contas } from './contas'
import './planejar.css'
import { adiarObra, anoAAno, camposDe, frase, gravarPremissas, GRUPOS, lerMes, mediaDaConta, mesBr, mudarAliquota, mudarAnos, mudarCampo, nomeCC, orcarConta, textoDo, tirarVigencia, trava, type Campo, type Grupo } from './regras'

const soma = (v: readonly number[]) => v.reduce((a, b) => a + b, 0)
const dosCentros = (c: Contas, ano = 0, ccs = c.ccs) => soma(c.plano.detalheCustos.filter((d) => ccs.includes(d.cc)).map((d) => soma(d.valores.slice(ano * 12, ano * 12 + 12))))
type Celula = string | HTMLElement
type Secao = { secao: string; total: string; /** Coluna em que o total cai, na unidade dela. Sem ela o total diz o que é. */ na?: number; /** Linhas que a seção guarda fechadas. */ filhas?: Celula[][] }
/** O que a mudança fez: no 1º ano, e só se ele não mexeu, no plano inteiro. */
function efeito(a: Contas, b: Contas): string {
  if (!a.macro) return muda(`o custo dos seus centros em ${a.ano0}`, dosCentros(b) - dosCentros(a)) || `o custo de ${a.ano0} não muda`
  const d = (cod: string, de: number, fim: number) => valorDe(b.plano, cod, de, fim) - valorDe(a.plano, cod, de, fim), n = a.plano.meses, junta = (x: string[]) => x.filter(Boolean).join(' e ')
  return junta([muda(`EBITDA de ${a.ano0}`, d('DRE910', 0, 12)), muda('caixa de dezembro', d('saldoFinal', 0, 12))]) || (junta([muda(`EBITDA em ${n / 12} anos`, d('DRE910', 0, n)), muda('caixa final', d('saldoFinal', 0, n))]) || 'nenhum resultado muda')
}

/** O plano de cada versão como estava quando esta pessoa chegou: é o contorno que mostra o que ela mudou. Trocar de pessoa recomeça. */
const aoAbrir = new Map<string, { contas: Contas; n: number }>(); let quemAbriu = ''
/** Alguém além desta pessoa registrou algo depois, ou o histórico foi trocado: voltar ao ponto de partida apagaria trabalho alheio. */
export const pontoVencido = (auditoria: readonly { usuario: string }[], desde: number, usuario: string) => auditoria.length < desde || auditoria.slice(desde).some((r) => r.usuario !== usuario)
/** Igualdade de premissas sem o ruído de ponto flutuante: digitar o valor antigo de volta é não ter mudado. */
const assinatura = (p: Premissas) => JSON.stringify(p, (_, v) => (typeof v === 'number' ? Number(v.toPrecision(12)) : v))
let grupo: Grupo = 'receita', serieViva = 'DRE910'
/** Uma linha da conta no alto da tela: a mesma que o gráfico mostra ano a ano. */
interface Serie { id: string; nome: string; sinal?: string; filha?: boolean; sobeBom: boolean; /** Linha do demonstrativo, para o número abrir a origem. */ cod?: string; f: (x: Contas, ano?: number) => number }
export function telaPremissas(app: App, s: HTMLElement) {
  const area = app.u.perfil === 'areas', grupos = (Object.keys(GRUPOS) as Grupo[]).filter((g) => !area || g === 'pessoas' || g === 'custos'), visivel = (cc?: string) => !cc || app.c.ccs.includes(cc)
  if (!grupos.includes(grupo)) grupo = grupos[0]
  const topo = app.cabeca('Premissas', '')
  const vivo = el(`<div class="p-des vivo"><div class="esq saldo"><div aria-live="polite"></div><div></div></div><div class="heroi" data-superficie="azul"><div class="alto"><h2 class="t-rotulo" id="p-serie"></h2><p class="rm-legenda" id="p-leg"><span class="rm-natureza"><i class="projetado"></i>Agora</span><span class="rm-natureza"><i class="orcado"></i>Antes da sua mudança</span></p></div><div id="p-graf"></div></div></div>`), p = el('<div class="premissas"><div id="p-grupos"></div><div id="p-trava"></div></div>'), corpo = el('<div class="g" id="p-corpo"></div>')
  // O efeito de cada mudança aparece aqui na hora: hachura é como está, contorno é como estava.
  if (quemAbriu !== app.u.id) { aoAbrir.clear(); quemAbriu = app.u.id }
  let partida = aoAbrir.get(app.v.id)
  if (!partida || pontoVencido(app.e.auditoria, partida.n, app.u.id)) aoAbrir.set(app.v.id, (partida = { contas: app.c, n: app.e.auditoria.length }))
  const antes = partida.contas, mudado = () => assinatura(app.v.premissas) !== assinatura(antes.premissas)
  const original = el<HTMLButtonElement>(`<button type="button" class="rm-bt neutro" id="p-original" hidden>${ic('desfazer', 18)}Voltar ao original</button>`), marcas: (() => void)[] = []
  $('.ctl', topo).append(original)
  /** Campo que saiu do valor de partida: borda e o valor de antes escrito embaixo. */
  const marcar = (raiz: HTMLElement, ler: (p: Premissas) => string) => {
    const era = el('<small class="era t-legenda" hidden></small>'); raiz.append(era)
    const f = () => { const a = ler(antes.premissas), m = a !== ler(app.v.premissas); raiz.classList.toggle('mudado', m); era.hidden = !m; era.textContent = `antes ${a}` }
    marcas.push(f); f()
  }
  const daLinha = (cod: string) => (x: Contas, i = 0) => valorDe(x.plano, cod, i * 12, i * 12 + 12)
  const series: Serie[] = area ? [{ id: 'todos', nome: app.c.ccs.length === 1 ? nomeCC(app.c.ccs[0]) : 'Seus centros', sobeBom: false, f: (x, i) => dosCentros(x, i) }, ...(app.c.ccs.length === 1 ? [] : app.c.ccs).map((cc): Serie => ({ id: cc, nome: nomeCC(cc), filha: true, sobeBom: false, f: (x, i) => dosCentros(x, i, [cc]) }))] : [...PASSOS.map(({ cod, ...x }): Serie => ({ ...x, id: cod, cod, f: daLinha(cod) })), { id: 'saldoFinal', nome: 'Caixa em dezembro', sobeBom: true, cod: 'saldoFinal', f: daLinha('saldoFinal') }]
  const principal = series.find((x) => x.id === (area ? 'todos' : 'DRE910'))!, vista = () => series.find((x) => x.id === serieViva) ?? principal
  const pontos = (): Coluna[] => Array.from({ length: Math.floor(app.c.plano.meses / 12) }, (_, i) => ({ rotulo: String(app.c.ano0 + i), valor: vista().f(app.c, i), base: mudado() ? vista().f(antes, i) : undefined, natureza: 'projetado' }))
  const numero = (x: Serie, texto: string, classe = '') => (x.cod ? `<button type="button" class="rm-numero ${classe}" data-origem="${x.cod}" data-tipo="orcado" data-de="0" data-fim="12" aria-haspopup="dialog">${texto}</button>` : `<span class="${classe}">${texto}</span>`)
  const mudou = (x: Serie) => { const d = x.f(app.c) - x.f(antes); return Math.abs(d) < 0.5 ? '' : `<span class="rm-dif t-rotulo ${d > 0 === x.sobeBom ? 'bom' : 'ruim'}">${ic(d > 0 ? 'sobe' : 'desce', 13)}${d > 0 ? '+' : ''}${mi(d)}</span>` }
  const resumo = () => {
    const c = app.c, n = `${area ? 'Custo orçado dos seus centros' : 'EBITDA orçado'} de ${c.ano0}`, [alto, conta] = $('.saldo', vivo).children
    alto.innerHTML = `<h2 class="t-rotulo t-2">${n}</h2><p class="p-num" style="margin-top:6px">${numero(principal, num(principal.f(c)), 't-indicador')}${mudou(principal)}</p>`
    const algum = series.some((x) => mudou(x))
    conta.innerHTML = tabelaConta([area ? 'Centro de custo' : 'Da receita ao caixa', `Em ${c.ano0}`, ...(algum ? ['Você mudou'] : [])], series.map((x) => ({ ...x, valor: numero(x, mi(x.f(c))), dif: algum ? mudou(x) || '<span class="t-2">-</span>' : undefined })))
    // A conclusão da tela é o número e, quando ele mudou aqui, quanto e para que lado.
    const agora = principal.f(c), d = agora - principal.f(antes), nome = area ? 'Custo dos seus centros' : 'EBITDA', margem = area ? '' : `, margem ${fmtPct(valorDe(c.plano, 'DRE920', 0, 12))}`
    $('.frase', topo).innerHTML = Math.abs(d) < 0.5 ? `${nome} de ${esc(semQuebra(reais(agora)))} em ${c.ano0}${margem}` : `${nome} de ${c.ano0} <mark class="${d > 0 === principal.sobeBom ? 'bom' : 'ruim'}">${d > 0 ? 'sobe' : 'cai'} ${esc(semQuebra(reais(Math.abs(d))))}</mark>, para ${esc(semQuebra(reais(agora)))}${margem}`
    original.hidden = !mudado() || grupos.every((g) => motivoDe({ grupo: g, cc: app.c.ccs[0], lanca: area }))
    marcas.forEach((f) => f()); mostrar(); pesoDosTributos?.()
  }
  const mostrar = () => { marcarSerie(vivo, vista().id); $('#p-serie', vivo).textContent = `${vista().id === 'saldoFinal' ? 'Caixa no fim de cada ano' : `${vista().nome.split(',')[0]} por ano`}`; redesenhar?.(pontos()); $('#p-leg', vivo).hidden = !mudado() }
  vivo.onclick = (e) => { const b = (e.target as Element).closest<HTMLElement>('[data-serie]'); if (b) { serieViva = b.dataset.serie!; mostrar() } }
  let redesenhar: ((n: Coluna[]) => void) | undefined, pesoDosTributos: (() => void) | undefined

  /** Grava pelo caminho do perfil, diz o efeito e guarda a volta. */
  const gravar = (nova: Premissas, cc: string | undefined, descricao: string, antes: string, depois: string, quieto: boolean) => {
    const velhas = app.v.premissas, a = app.c, id = app.v.id, autorId = app.u.id
    const e = gravarPremissas(app.e, app.v, app.u, cc, { agora: app.agora(), premissas: nova, descricao, antes, depois }), b = app.contasDaVersao({ ...app.v, premissas: nova })
    app.gravar(e, { quieto, recado: `${descricao}: ${antes} → ${depois}. ${frase(efeito(a, b))}`, desfazer: () => desfazerAlteracao(app.e, id, app.u, { agora: app.agora(), premissas: velhas, autorId, descricao }) })
    resumo()
  }
  const motivoDe = (c: { grupo: Grupo; cc?: string; lanca?: boolean }) => trava(app.e, app.v, app.u, { grupo: c.grupo, cc: c.lanca ? c.cc : undefined }, app.agora())
  const entrada = (c: Campo, classe: string) => {
    const k = campo({ rotulo: c.nome, valor: textoDo(c, app.v.premissas), numero: true, travado: !!motivoDe(c), ...(c.un.startsWith('R$') ? { antes: 'R$', unidade: c.un.slice(3) } : { unidade: c.un }), aoMudar: (t) => {
      try { const r = mudarCampo(app.v.premissas, c, t); if (r.antes !== r.depois) gravar(r.premissas, c.lanca ? c.cc : undefined, c.nome, r.antes, r.depois, true); k.por(textoDo(c, app.v.premissas)) } catch (x) { return frase(x) }
    } })
    k.raiz.classList.add(classe)
    marcar(k.raiz, (p) => textoDo(c, p))
    return k.raiz
  }
  const mesDoReajuste = (c: Campo) => { const r = el(`<div class="rm-campo linha-campo"><span class="nome">${esc(c.nome)}</span></div>`); r.append(seletor({ rotulo: c.nome, valor: String(c.ler(app.v.premissas)), travado: !!motivoDe(c), opcoes: Array.from({ length: 12 }, (_, i) => ({ v: String(i + 1), nome: nomeMes(i) })), aoMudar: (v) => app.tentar(() => { const q = app.v.premissas, r2 = mudarCampo(q, c, v); gravar(r2.premissas, undefined, c.nome, nomeMes(c.ler(q) - 1), nomeMes(Number(v) - 1), true) }) })); marcar(r, (p) => nomeMes(c.ler(p) - 1)); return r }
  const bloco = (nome: string, cs: Campo[]) => { const b = el(`<div class="rm-painel"><h2 class="t-destaque">${esc(nome)}</h2><div class="campos"></div></div>`); $('.campos', b).append(...cs.map((c) => (c.id === 'mesReajuste' ? mesDoReajuste(c) : entrada(c, 'linha-campo'))))
    const mais = [...(anoAAno(app.v.premissas)[nome] ?? []).map((x) => botao(`${x.nome}${quantos(app.v.premissas.porAno?.[x.chave]) ? ` (${quantos(app.v.premissas.porAno?.[x.chave])})` : ''}`, () => porAno(x))), ...(nome === 'Tráfego' ? [botao('Mês a mês', sazonalidade, 'Tráfego mês a mês')] : [])]
    if (mais.length) { const l = el('<div class="linha series"></div>'); l.append(...mais); b.append(l) }
    return b }
  /** Tabela com campos nas células. Seção junta as linhas de um centro de custo com o subtotal; no celular cada linha vira um bloco com os nomes das colunas. */
  const tabela = (titulo: string, cab: string[], linhas: (Celula[] | Secao)[], nota = '') => {
    const t = el(`<div class="rm-painel"><h2 class="t-destaque">${esc(titulo)}</h2><div class="rm-rola"><table class="rm-tabela editavel empilha"><thead><tr>${cab.map((x) => `<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody></tbody></table></div>${nota ? `<p class="t-legenda t-2">${esc(nota)}</p>` : ''}</div>`)
    $('tbody', t).append(...linhas.flatMap((l, i): HTMLElement[] => {
      if (Array.isArray(l)) return [linha(l)]
      const na = l.na ?? 1, nome = l.filhas ? `<button type="button" class="abre" aria-expanded="false" data-abre="s${i}">${ic('adiante', 14)}${esc(l.secao)}</button>` : esc(l.secao)
      return [el(`<tr class="grupo${l.na ? '' : ' solto'}"><th scope="colgroup" colspan="${na}">${nome}</th><td colspan="${l.na ? 1 : cab.length - 1}"><b>${esc(l.total)}</b></td>${l.na && na < cab.length - 1 ? `<td colspan="${cab.length - 1 - na}"></td>` : ''}</tr>`), ...(l.filhas ?? []).map((f) => { const r = linha(f); r.className = 'filha'; r.dataset.pai = `s${i}`; r.hidden = true; return r })]
    }))
    ligarAbre(t)
    return t
    function linha(l: Celula[]) {
      const r = document.createElement('tr')
      r.append(...l.map((x, i) => { const q = document.createElement(i ? 'td' : 'th'); if (i) q.dataset.nome = cab[i]; else q.scope = 'row'; q.append(x); return q }))
      return r
    }
  }
  /** Junta as linhas por centro de custo, com o orçado do ano em cada um. */
  const porCentro = <T extends { cc: string }>(itens: T[], linha: (x: T) => Celula[], total: (cc: string) => Pick<Secao, 'total' | 'na'>) => [...new Set(itens.map((x) => x.cc))].sort().flatMap((cc): (Celula[] | Secao)[] => [{ secao: nomeCC(cc), ...total(cc) }, ...itens.filter((x) => x.cc === cc).map(linha)])

  /** Uma série em uma folha: um campo por mês ou por ano, e vazio segue o padrão escrito no campo. */
  const serie = (o: { titulo: string; topo: string; nomes: string[]; valores: (string | undefined)[]; dicas: string[]; un?: string; motivo: string | null; limpar: string; /** Frase com o total, refeita a cada tecla. */ total?: (vs: (number | null)[]) => string; justificativa?: { dica: string; valor: string }; aoGravar: (vs: (number | null)[], porque: string) => () => void }) => {
    const f = folha(o.titulo, `${o.topo}${o.motivo ? `<p class="linha t-rotulo">${situacao('bloqueado')}${esc(o.motivo)}</p>` : ''}<div class="g meses"></div><div class="bloco" id="por-mes"></div>`, app.raiz)
    const ms = o.nomes.map((n, i) => campo({ rotulo: n, valor: o.valores[i] ?? '', dica: o.dicas[i], unidade: o.un, numero: true, travado: !!o.motivo })), j = o.justificativa && campo({ rotulo: 'Justificativa', dica: o.justificativa.dica, valor: o.justificativa.valor, linhas: 2, travado: !!o.motivo }), erro = el('<p class="erro-folha" role="alert" hidden></p>'), pe = $('#por-mes', f)
    $('.meses', f).append(...ms.map((m) => m.raiz)); if (j) pe.append(j.raiz)
    const ler = () => ms.map((m) => (m.texto() ? lerNumero(m.texto().replace('%', '')) ?? undefined : null))
    if (o.total) { const t = el('<p class="t-destaque" aria-live="polite"></p>'), somar = () => { const v = ler(); t.textContent = v.includes(undefined) ? 'Há um número inválido.' : semQuebra(o.total!(v as (number | null)[])) }; $('.meses', f).after(t); ms.forEach((m) => m.entrada.addEventListener('input', somar)); f.addEventListener('click', () => queueMicrotask(somar)); somar() }
    if (o.motivo) return
    const b = el<HTMLButtonElement>(`<button type="button" class="rm-bt">${ic('salvar', 18)}Gravar</button>`), limpa = el<HTMLButtonElement>(`<button type="button" class="rm-bt neutro">${o.limpar}</button>`), botoes = el('<div class="linha"></div>')
    limpa.onclick = () => { ms.forEach((m) => m.por('')); j?.por('') }
    b.onclick = () => {
      const vs = ms.map((m) => (m.texto() ? lerNumero(m.texto().replace('%', '')) : undefined)), ruim = vs.indexOf(null)
      ms.forEach((m) => m.erro()); erro.hidden = true
      if (ruim >= 0) { ms[ruim].erro('Número inválido.'); ms[ruim].entrada.focus(); return }
      try { const grava = o.aoGravar(vs.map((v) => v ?? null), j?.texto() ?? ''); f.close(); grava() } catch (x) { erro.hidden = false; erro.innerHTML = ic('recusado', 16) + esc(frase(x)); (j ?? ms[0]).entrada.focus() }
    }
    botoes.append(b, limpa); pe.append(erro, botoes)
  }
  const meses = Array.from({ length: 12 }, (_, i) => nomeMes(i)), anos = Array.from({ length: Math.floor(app.c.plano.meses / 12) }, (_, i) => String(app.c.ano0 + i))
  /** Os 12 meses de uma conta: vazio segue a média. */
  const porMes = (id: string) => {
    const l = app.v.premissas.opex.find((x) => x.id === id)!, media = mediaDaConta(l), limite = app.v.premissas.limiteDesvioOpex ?? 0.2
    const ano = (x: Premissas) => soma(calcularPlano({ ...x, meses: 12 }).detalheCustos.find((d) => d.conta === l.conta && d.cc === l.cc)!.valores)
    serie({
      titulo: l.nome, topo: `<div><p class="t-indicador">${num(media)}</p><p class="t-rotulo t-2">Média por mês, com reajuste de ${fmt(l.indice * 100, 1)}%. ${esc(nomeCC(l.cc))}</p></div><p>Valores em R$ mil. Mês mais de ${fmt(limite * 100)}% longe da média pede justificativa.</p>`,
      nomes: meses, valores: meses.map((_, i) => (l.manual?.[i] == null ? undefined : fmt(l.manual[i], l.manual[i]! % 1 ? 1 : 0))), dicas: meses.map(() => `média ${fmt(media)}`), total: (vs) => (vs.some((v) => v !== null && v < 0) ? 'O valor não pode ser negativo.' : `${reais(ano(orcarConta(app.v.premissas, id, vs, '-')))} em ${app.c.ano0}`), motivo: motivoDe({ grupo: 'custos', cc: l.cc, lanca: true }), limpar: 'Voltar todos para a média',
      justificativa: { dica: 'O que acontece nesse mês', valor: l.justificativa ?? '' },
      aoGravar: (vs, porque) => {
        const q = app.v.premissas, n = orcarConta(q, id, vs, porque)
        return () => gravar(n, l.cc, l.nome, semQuebra(reais(ano(q))), semQuebra(reais(ano(n))), false)
      },
    })
  }
  const quantos = (v?: readonly (number | null)[]) => v?.filter((x) => x !== null).length ?? 0, resumoAnos = (v?: readonly (number | null)[]) => (quantos(v) ? `${quantos(v)} ${quantos(v) === 1 ? 'ano próprio' : 'anos próprios'}` : 'igual em todos os anos')
  const porAno = ({ chave, nome, padrao, dec }: ReturnType<typeof anoAAno>[string][number]) => {
    const tem = app.v.premissas.porAno?.[chave]
    serie({ titulo: nome, topo: `<p>Ano vazio usa o padrão de <b>${fmt(padrao * 100, dec)}%</b>.${chave === 'crescimentoVegetativo' ? ` ${app.c.ano0} é a base e não cresce.` : ''}</p>`, nomes: anos, valores: anos.map((_, i) => (tem?.[i] == null ? undefined : fmt(tem[i]! * 100, dec))), dicas: anos.map(() => fmt(padrao * 100, dec)), un: '%', motivo: motivoDe({ grupo }), limpar: 'Voltar todos ao padrão',
      aoGravar: (vs) => { const fracao = vs.map((v) => (v === null ? null : v / 100)); if (fracao.some((v) => v !== null && (v < -0.5 || v > 2))) throw new Error('use valores de -50% a 200%'); const n = mudarAnos(app.v.premissas, chave, fracao); return () => gravar(n, undefined, nome, resumoAnos(tem), resumoAnos(fracao), false) } })
  }
  const sazonalidade = () => {
    const tem = app.v.premissas.sazonalidade, media = (v: readonly number[]) => `${fmt((soma(v) / 12) * 100, 1)}%`
    serie({ titulo: 'Tráfego mês a mês', topo: `<p>100% é um mês médio. A média dos 12 meses hoje é <b>${media(tem)}</b>; acima de 100%, o ano inteiro cresce.</p>`, nomes: meses, valores: tem.map((v) => fmt(v * 100, 1)), dicas: meses.map(() => '100'), un: '%', motivo: motivoDe({ grupo }), limpar: 'Todos os meses iguais',
      aoGravar: (vs) => { const novo = vs.map((v) => (v ?? 100) / 100); if (novo.some((v) => v < 0 || v > 3)) throw new Error('use valores de 0% a 300%'); const n = { ...app.v.premissas, sazonalidade: novo }; calcularPlano(n); return () => gravar(n, undefined, 'Tráfego mês a mês', `média ${media(tem)}`, `média ${media(novo)}`, false) } })
  }
  /** As alíquotas de um imposto no tempo: a lei já cadastrada e a próxima mudança. */
  const aliquotas = (cod: CodigoTributo) => {
    const nome = nomeDe(cod), motivo = motivoDe({ grupo }), f = folha(nome, `${cod === 'DRE133' ? '<p>100% é a alíquota cheia de cada município. A reforma tributária reduz essa parte ano a ano.</p>' : ''}<ul class="rm-lista solta"></ul>`, app.raiz), c = f.lastElementChild!
    const aplicar = (n: Premissas, antes: string, depois: string) => { f.close(); gravar(n, undefined, nome, antes, depois, false) }
    $('ul', f).append(...app.v.premissas.vigencias[cod].map((x, i) => {
      const l = el(`<li><div class="rm-linha parada"><span class="nome">${fmt(x.aliquota * 100, 2)}%<small class="t-legenda t-2">${x.fim ? `De ${esc(mesBr(x.inicio))} a ${esc(mesBr(x.fim))}` : `Desde ${esc(mesBr(x.inicio))}`}</small></span></div></li>`)
      if (i && !motivo) { const b = el<HTMLButtonElement>(`<button type="button" class="rm-bt neutro pequeno" aria-label="Tirar a mudança de ${esc(mesBr(x.inicio))}">${ic('excluir', 16)}Tirar</button>`); b.onclick = () => app.tentar(() => aplicar(tirarVigencia(app.v.premissas, cod, x.inicio), `${fmt(x.aliquota * 100, 2)}% em ${mesBr(x.inicio)}`, 'sem essa mudança')); l.firstElementChild!.append(b) }
      return l
    }))
    if (motivo) { c.append(el(`<p class="linha t-rotulo">${situacao('bloqueado')}${esc(motivo)}</p>`)); return }
    const quando = campo({ rotulo: 'Muda a partir de', dica: 'mm/aaaa' }), quanto = campo({ rotulo: 'Nova alíquota', unidade: '%', numero: true }), b = el<HTMLButtonElement>(`<button type="button" class="rm-bt" style="justify-self:start">${ic('salvar', 18)}Gravar mudança</button>`), dois = el('<div class="g g2 dois"></div>')
    b.onclick = () => {
      quando.erro(); quanto.erro(); const v = lerNumero(quanto.texto().replace('%', '')); let mes = ''
      try { mes = lerMes(quando.texto()) } catch (x) { quando.erro(frase(x)); quando.entrada.focus(); return }
      if (v === null || v < 0 || v > 100) { quanto.erro('Use um número de 0 a 100.'); quanto.entrada.focus(); return }
      try { aplicar(mudarAliquota(app.v.premissas, cod, mes, v / 100), 'como estava', `${fmt(v, 2)}% a partir de ${mesBr(mes)}`) } catch (x) { quando.erro(frase(x)) }
    }
    dois.append(quando.raiz, quanto.raiz); c.append(dois, b)
  }
  const botao = (nome: string, aoTocar: () => void, rotulo = nome) => { const b = el<HTMLButtonElement>(`<button type="button" class="rm-bt neutro pequeno" aria-label="${esc(rotulo)}">${esc(nome)}</button>`); b.onclick = aoTocar; return b }
  /** A linha inteira abre o detalhe; a seta no fim é o botão, com o nome para quem não vê a linha. */
  const abrir = (rotulo: string, aoTocar: () => void) => { const b = el<HTMLButtonElement>(`<button type="button" class="vai" aria-label="${esc(rotulo)}">${ic('adiante', 18)}</button>`); b.onclick = aoTocar; return b }
  const linhasTocaveis = (t: HTMLElement) => { t.addEventListener('click', (e) => { const x = e.target as Element; if (!x.closest('button, input, label, .rm-campo')) x.closest('tr')?.querySelector<HTMLButtonElement>('.vai')?.click() }); return t }
  /** Entrada em operação: muda no lugar e leva as parcelas junto. */
  const entradaObra = (classe: string) => {
    const de = () => mesBr(app.v.premissas.investimentos.find((x) => x.classe === classe)!.entradaOperacao)
    const k = campo({ rotulo: `${classe}, entra em operação`, valor: de(), numero: true, travado: !!motivoDe({ grupo }), aoMudar: (t) => { try { const antes = de(), n = adiarObra(app.v.premissas, classe, lerMes(t)); gravar(n, undefined, `${classe}, entrada em operação`, antes, mesBr(lerMes(t)), true); k.por(de()) } catch (x) { return frase(x) } } })
    k.raiz.classList.add('celula', 'curta'); marcar(k.raiz, (p) => mesBr(p.investimentos.find((x) => x.classe === classe)!.entradaOperacao)); return k.raiz
  }

  const pintar = () => {
    const q = app.v.premissas, cs = camposDe(q).filter((c) => c.grupo === grupo && visivel(c.cc)), por = (id: string) => cs.find((c) => c.id === id)!, blocos = (nomes: string[]) => nomes.map((n) => bloco(n, cs.filter((c) => c.bloco === n)))
    const motivo = motivoDe({ grupo, cc: app.c.ccs[0], lanca: area })
    $('#p-trava', p).replaceChildren(...(motivo ? [el(`<p class="linha trava">${situacao('bloqueado')}<span>${esc(motivo)}</span></p>`)] : []))
    if (motivo && pode(app.u.perfil, 'abrirPlanejamento') && app.v.situacao === 'Aprovada') { const b = el<HTMLButtonElement>('<button type="button" class="rm-bt secundario pequeno">Criar nova versão</button>'); b.onclick = () => app.ir('versoes'); $('.trava', p).append(b) }
    corpo.replaceChildren(); corpo.className = 'g'; pesoDosTributos = undefined; marcas.length = 0
    if (grupo === 'pessoas') {
      const eq = q.folha.linhas.map((l, i) => ({ l, i })).filter(({ l }) => visivel(l.cc)), ate = app.c.plano.detalheCustos.filter((d) => d.rubrica === 'DRE211' && visivel(d.cc))
      corpo.append(tabela('Equipe', ['Função', 'Quantidade', 'Salário', 'Benefícios'], porCentro(eq.map((x) => ({ ...x, cc: x.l.cc })), ({ l, i }) => [`${l.funcao}, ${l.nivel.toLowerCase()}`, ...['quantidade', 'salario', 'beneficios'].map((k) => entrada(por(`equipe:${i}:${k}`), 'celula'))], (cc) => ({ total: `Folha de ${app.c.ano0} com encargos: ${semQuebra(reais(soma(ate.filter((d) => d.cc === cc).map((d) => soma(d.valores.slice(0, 12))))))}` })), 'Salário e benefício são por pessoa e por mês.'))
      if (!area) corpo.append(...blocos(['Regras da folha']))
    } else if (grupo === 'custos') {
      const vistas = q.opex.filter((l) => visivel(l.cc)), linhas = vistas.filter((l) => !l.regra), partes = vistas.filter((l) => l.regra), det = new Map(app.c.plano.detalheCustos.map((d) => [`${d.conta}/${d.cc}`, soma(d.valores.slice(0, 12))]))
      const doAno = (l: { conta: string; cc: string }) => det.get(`${l.conta}/${l.cc}`) ?? 0
      corpo.append(linhasTocaveis(tabela('Contas', ['Conta', 'Média por mês', 'Reajuste por ano', `Orçado em ${app.c.ano0}`, ''], porCentro(linhas, (l) => {
        const b = abrir(`Orçar ${l.nome} por mês`, () => porMes(l.id)), dig = l.manual?.slice(0, 12).some((v) => v != null)
        const orcado = `${fmt(doAno(l))}${dig ? ' *' : ''}`
        return [l.nome, fmt(mediaDaConta(l)), area ? `${fmt(l.indice * 100, 1)}%` : entrada(por(`indice:${l.id}`), 'celula'), orcado, b]
      }, (cc) => ({ total: fmt(soma(linhas.filter((l) => l.cc === cc).map(doAno))), na: 3 })), `Valores em R$ mil.${linhas.some((l) => l.manual?.slice(0, 12).some((v) => v != null)) ? ' * Tem mês digitado no lugar da média.' : ''}`)))
      // Estas contas não têm média nem reajuste: são uma parte da receita.
      if (partes.length) corpo.append(tabela('Contas que são parte da receita', ['Conta', 'Parte da receita', `Orçado em ${app.c.ano0}`], partes.map((l) => [l.nome, area ? `${fmt(l.regra!.pct * 100, 1)}%` : entrada(por(`regra:${l.id}`), 'celula'), fmt(doAno(l))]), 'Valores em R$ mil.'))
    } else if (grupo === 'obras') {
      // Obras que se repetem todo ano, com o ano no nome, ficam juntas e fechadas.
      const linhaObra = (x: typeof q.investimentos[number]): Celula[] => [x.classe, entradaObra(x.classe), entrada(por(`obra:${x.classe}`), 'celula'), entrada(por(`taxa:${x.classe}`), 'celula')], semAno = (n: string) => n.replace(/\s+\d{4}$/, '')
      const familias = [...new Set(q.investimentos.map((x) => semAno(x.classe)))].map((n) => ({ n, obras: q.investimentos.filter((x) => semAno(x.classe) === n) }))
      corpo.append(tabela('Investimentos', ['Obra', 'Entra em operação', 'Valor', 'Depreciação por ano'], familias.map(({ n, obras }) => (obras.length === 1 ? linhaObra(obras[0]) : { secao: n, total: `${obras.length} obras, ${semQuebra(reais(soma(obras.map((x) => x.valor))))}`, filhas: obras.map(linhaObra) })), 'Mudar o valor redistribui as parcelas na mesma proporção. Mudar a entrada em operação leva as parcelas junto.'), ...blocos(['Bens existentes']))
    } else { const nomes = [...new Set(cs.map((c) => c.bloco))]; corpo.className = 'g g3 lado'; corpo.append(...blocos(nomes))
      if (grupo === 'receita') {
        const hoje = `${app.c.ano0}-01`, peso = (i: number) => fmtPct(valorDe(app.c.plano, 'DRE130', i * 12, i * 12 + 12) / valorDe(app.c.plano, 'DRE110', i * 12, i * 12 + 12))
        // A reforma tributária muda o peso ano a ano: a nota diz onde começa e onde termina.
        const nota = () => `Peso sobre a receita: ${peso(0)} em ${anos[0]}${anos.length > 1 ? ` e ${peso(anos.length - 1)} em ${anos.at(-1)}` : ''}. No ISS, 100% é a alíquota cheia de cada município.`
        const t = linhasTocaveis(tabela('Tributos sobre a receita', ['Tributo', `Em ${app.c.ano0}`, 'Próxima mudança', ''], (Object.keys(q.vigencias) as CodigoTributo[]).map((cod) => { const l = q.vigencias[cod], ja = l.findLast((x) => x.inicio <= hoje), vem = l.find((x) => x.inicio > hoje); return [nomeDe(cod), `${fmt((ja?.aliquota ?? 0) * 100, 2)}%`, vem ? `${fmt(vem.aliquota * 100, 2)}% em ${mesBr(vem.inicio)}` : '-', abrir(`Alíquotas de ${nomeDe(cod)}`, () => aliquotas(cod))] }), nota()))
        t.classList.add('dupla'); corpo.append(t); pesoDosTributos = () => { t.lastElementChild!.textContent = nota() } } }
  }
  $('#p-grupos', p).append(abas(grupos.map((g) => ({ v: g, nome: GRUPOS[g] })), { rotulo: 'Grupo de premissas', valor: grupo, aoMudar: (g) => { grupo = g as Grupo; pintar() } }))
  original.onclick = () => app.tentar(() => {
    const velhas = app.v.premissas, id = app.v.id, autorId = app.u.id
    // Pelo mesmo caminho do Desfazer: só quem mudou, com a versão aberta e dentro do calendário.
    const por = (premissas: Premissas) => desfazerAlteracao(app.e, id, app.u, { agora: app.agora(), premissas, autorId, descricao: 'voltar ao original' })
    app.gravar(por(antes.premissas), { quieto: true, recado: 'Premissas de volta ao original.', desfazer: () => por(velhas) })
    pintar(); resumo()
  })
  topo.append(vivo); s.append(topo, p, corpo); resumo(); pintar()
  redesenhar = colunas($('#p-graf', vivo), pontos(), { fmt: mi, titulo: 'A linha escolhida, ano a ano', nomeBase: 'Antes', antes: 'antes', altura: 330 })
}
