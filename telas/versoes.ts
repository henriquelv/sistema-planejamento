// Versões: em que etapa está, de quem é a vez, o que mudou e quem mudou.
import { diferencasPremissas } from '../src/dominio/diferencas'
import { USUARIOS_DEMO } from '../src/dominio/usuarios'
import { dataHora, fmt, lerNumero, nomeMes } from '../src/analise/format'
import { aprovar, avancar, definirCalendario, definirOficial, novaVersaoDe, pode, reprovar, type Estado, type Versao } from '../src/gestao/gestao'
import { tabelaHtml } from '../design-system/graficos'
import { ic } from '../design-system/icones'
import { campo, deslizar, el, esc, etapas, folha, seletor, situacao } from '../design-system/pecas'
import type { App } from './app'
import { $, destacar, kpis, mi, num, ponteQueAbre } from './blocos'
import { nomeDe, planoDoAno, valorDe, type Contas } from './contas'
import { anosComuns, auditoriaVisivel, descreverRegistro, ETAPAS_DE, frase, GRUPOS, lerData, novoId, ponteVersoes, proximoPasso, situacaoCurta } from './regras'
import './conferir.css'

const CURTO: Record<Versao['situacao'], string> = { 'Em preparação': 'Preparação', Aberta: 'Aberta', 'Em consolidação': 'Consolidação', 'Em aprovação da Gerência': 'Gerência', 'Em demonstrativos': 'Demonstrativos', 'Em aprovação da Diretoria': 'Diretoria', 'Em aprovação do Conselho': 'Conselho', Aprovada: 'Aprovada' }
const selo = (v: Versao) => (v.situacao === 'Aprovada' ? situacao('aprovado', 'Aprovada') : v.situacao.startsWith('Em aprovação') ? situacao('pendente', situacaoCurta(v.situacao)) : `<span class="rm-estado">${ic('editar', 16)}${esc(v.situacao)}</span>`)
const br = (iso: string) => iso.split('-').reverse().join('/')

const NUMEROS = [['EBITDA', 'DRE910'], ['Resultado líquido', 'DRE900'], ['Caixa em dezembro', 'saldoFinal']] as const
/** A aprovada contra a qual as outras se medem: a oficial, ou a primeira aprovada. */
const aprovadaDe = (vs: readonly Versao[]) => vs.find((v) => v.oficial && v.situacao === 'Aprovada') ?? vs.find((v) => v.situacao === 'Aprovada')
const noAno = (v: Versao, c: Contas, ano: number) => { const i = ano - c.ano0, p = planoDoAno(v, c, i); return NUMEROS.map(([, cod]) => valorDe(p, cod, i * 12, i * 12 + 12)) }
/** EBITDA, resultado líquido e caixa de cada versão no ano dela, e a distância da aprovada no mesmo ano. */
export function numerosDasVersoes(vs: readonly Versao[], contas: (v: Versao) => Contas) {
  const base = aprovadaDe(vs)
  return vs.map((v) => {
    const valores = noAno(v, contas(v), v.ano), ref = base && base !== v && anosComuns(base.premissas, v.premissas).includes(v.ano) ? noAno(base, contas(base), v.ano) : null
    return { ano: v.ano, valores, dif: ref && valores.map((x, i) => x - ref[i]) }
  })
}
/** "+0,4" ou "−0,5 ponto"; vazio quando um dos lados não é número. */
export function diferencaTexto(antes: string, depois: string): string {
  const [a, b] = [antes, depois].map((t) => lerNumero(t.replace('%', '')))
  if (a === null || b === null) return ''
  const d = Math.round((b - a) * 1e6) / 1e6, pct = antes.endsWith('%')
  return `${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d).toLocaleString('pt-BR', { maximumFractionDigits: 6 })}${pct ? (Math.abs(d) < 2 ? ' ponto' : ' pontos') : ''}`
}
const distancia = (d: number) => (Math.abs(d) < 0.5 ? '<span class="rm-dif t-2">igual</span>' : `<span class="rm-dif ${d > 0 ? 'bom' : 'ruim'}">${ic(d > 0 ? 'sobe' : 'desce', 11)}${d > 0 ? '+' : ''}${mi(d)}</span>`)

/** Folha com campos e um botão: devolve o erro da ação embaixo do primeiro campo. */
function pedir(app: App, titulo: string, texto: string, campos: ReturnType<typeof campo>[], botao: string, acao: () => void, extra?: HTMLElement) {
  const f = folha(titulo, texto ? `<p>${esc(texto)}</p>` : '', app.raiz), b = el<HTMLButtonElement>(botao)
  b.onclick = () => { campos.forEach((c) => c.erro()); try { acao(); f.close() } catch (x) { campos[0].erro(frase(x)); campos[0].entrada.focus() } }
  f.lastElementChild!.append(...campos.map((c) => c.raiz), ...(extra ? [extra] : []), b); campos[0].entrada.focus()
}

const POR_PAGINA = 20
const maisLinhas = (faltam: number, aoTocar: () => void) => { const b = el<HTMLButtonElement>(`<button type="button" class="rm-bt neutro pequeno" style="margin-top:12px;align-self:flex-start">Mostrar mais ${Math.min(POR_PAGINA, faltam)} de ${fmt(faltam)}</button>`); b.onclick = aoTocar; return b }
export function telaVersoes(app: App, s: HTMLElement) {
  const { v, u } = app, macro = pode(u.perfil, 'consultarDemonstrativos'), dona = pode(u.perfil, 'abrirPlanejamento'), nomeU = (id: string) => (app.e.usuarios ?? USUARIOS_DEMO).find((x) => x.id === id)?.nome ?? id
  // Em que pé está a versão escolhida, o que ela entrega e o próximo passo; as outras ficam embaixo.
  const c = app.c, previsao = v.tipo === 'forecast', base = aprovadaDe(app.e.versoes)
  // A conclusão é o número: EBITDA contra a aprovada (ou a origem), e com quem está quando não é com quem lê.
  const ref = [base, app.e.versoes.find((x) => x.id === v.origemId), ...app.e.versoes].find((x) => x && x.id !== v.id && anosComuns(x.premissas, v.premissas).length)
  let conclusao = `${v.nome}: ${situacaoCurta(v.situacao).toLowerCase()}`
  if (macro && ref) {
    const anos = anosComuns(ref.premissas, v.premissas), ano = anos.includes(v.ano) ? v.ano : anos[0], d = noAno(v, c, ano)[0] - noAno(ref, app.contasDaVersao(ref), ano)[0], q = proximoPasso(v, u.perfil)
    conclusao = `${v.nome}: EBITDA de ${ano} ${Math.abs(d) < 0.5 ? `igual ao de ${ref.nome}` : `${mi(Math.abs(d))} ${d > 0 ? 'acima' : 'abaixo'} de ${ref.nome}`}${q && 'espera' in q ? `. Com ${q.espera}` : ''}`
  }
  const topo = app.cabeca('Versões', conclusao)
  $('.frase', topo).innerHTML = destacar(conclusao, false)
  topo.append(el(etapas(ETAPAS_DE(v).map((x) => CURTO[x]), ETAPAS_DE(v).indexOf(v.situacao))), el(`<div id="v-passo"></div>`))
  if (macro) topo.append(el(kpis(([['EBITDA', 'DRE910'], ['Resultado líquido', 'DRE900'], ['Caixa em dezembro', 'saldoFinal']] as const).map(([n, cod]) => ({ nome: `${n.replace(/^(EBITDA|Resultado líquido|Caixa)/, `$1 ${previsao ? 'previsto' : 'orçado'}`)} de ${c.ano0}`, valor: `<button type="button" class="rm-numero" data-origem="${cod}" data-tipo="${previsao ? 'projetado' : 'orcado'}" data-de="0" data-fim="12" aria-haspopup="dialog">${num(valorDe(planoDoAno(v, c, 0), cod, 0, 12))}</button>`, ...(previsao ? { nota: `<span class="t-2">realizado até ${nomeMes(c.corte - 1)}</span>` } : {}) })))))
  const numeros = macro ? numerosDasVersoes(app.e.versoes, (x) => app.contasDaVersao(x)) : null
  const colunas = (i: number) => { const n = numeros?.[i]; return n ? NUMEROS.map(([nome], k) => `<span class="conf-num"><small>${nome}</small><b>${mi(n.valores[k])}</b>${n.dif ? distancia(n.dif[k]) : ''}</span>`).join('') : '' }
  const g = el(`<article class="rm-painel rm-cartao"><header><div><h3>${numeros && base ? `Versões, com a diferença para ${esc(base.nome)} no mesmo ano` : 'Versões'}</h3></div></header>${numeros ? `<div class="conf-versoes-cab" aria-hidden="true"><span>Versão</span>${NUMEROS.map(([n]) => `<span>${n}</span>`).join('')}</div>` : ''}<ul class="rm-lista solta versoes">${app.e.versoes.map((x, i) => `<li><button type="button" class="rm-linha" data-v="${esc(x.id)}"${x.id === v.id ? ' aria-current="true"' : ''}><span class="nome">${esc(x.nome)}${selo(x)}<small class="t-legenda t-2">${[x.ano, x.oficial ? 'oficial' : ''].filter(Boolean).join(', ')}</small></span>${colunas(i)}</button></li>`).join('')}</ul><div class="linha" id="v-cal">${ic('calendario', 18)}<p class="t-rotulo">Planejamento de ${br(app.e.calendario.inicio)} a ${br(app.e.calendario.fim)}</p></div></article>`)
  s.append(topo, g)
  g.querySelectorAll<HTMLElement>('[data-v]').forEach((b) => { b.onclick = () => app.ir('versoes', b.dataset.v) })
  if (dona) {
    const b = el<HTMLButtonElement>(`<button type="button" class="rm-bt neutro pequeno">${ic('editar', 16)}Alterar</button>`)
    b.onclick = () => { const i = campo({ rotulo: 'Início', valor: br(app.e.calendario.inicio) }), f = campo({ rotulo: 'Fim', valor: br(app.e.calendario.fim) }); pedir(app, 'Calendário de planejamento', 'Fora destas datas ninguém lança nem altera premissas.', [i, f], `<button type="button" class="rm-bt" style="justify-self:start">${ic('salvar', 18)}Gravar</button>`, () => app.gravar(definirCalendario(app.e, u, { inicio: lerData(i.texto()), fim: lerData(f.texto()) }, { agora: app.agora() }), { recado: 'Calendário gravado.' })) }
    $('#v-cal', g).append(b)
  }

  // Próximo passo: uma ação principal, só para o dono da etapa
  const passo = proximoPasso(v, u.perfil), lugar = $('#v-passo', topo), ultima = app.e.aprovacoes.findLast((a) => a.versaoId === v.id), fecha = c.plano.resultado.check.every((x) => Math.abs(x) < 0.01)
  if (ultima?.decisao === 'reprovou' && v.situacao !== 'Aprovada') lugar.append(el(`<blockquote class="fala"><p>${situacao('recusado', `Devolvida pela ${ultima.nivel}`.replace('pela Conselho', 'pelo Conselho'))}</p><p>${esc(ultima.motivo)}</p><footer class="t-legenda t-2">${esc(nomeU(ultima.usuario))}, ${dataHora(ultima.em)}</footer></blockquote>`))
  const mudar = (e: Estado, texto: string) => app.gravar(e, { recado: texto })
  if (passo && 'acao' in passo && passo.acao !== 'decidir') {
    const acao = passo.acao, b = el<HTMLButtonElement>(`<button type="button" class="rm-bt" id="v-avanca">${ic('direita', 18)}${esc(passo.nome)}</button>`), l = el('<div class="linha"></div>')
    b.onclick = () => app.tentar(() => { const e = avancar(app.e, v.id, u, acao, { agora: app.agora(), checkZero: fecha }); mudar(e, `${v.nome}: ${situacaoCurta(e.versoes.find((x) => x.id === v.id)!.situacao).toLowerCase()}.`) })
    if (acao === 'enviarParaAprovacao') l.append(el(`<span>${situacao(fecha ? 'aprovado' : 'divergente', fecha ? 'Balanço confere' : 'Balanço não fecha')}</span>`))
    l.append(b); $('.ctl', topo).append(l)
  } else if (passo && 'acao' in passo) {
    // Quem elaborou não aprova: o ensaio diz isso antes de a pessoa deslizar.
    let motivo = '', acaba = false; try { acaba = aprovar(app.e, v.id, u, { agora: app.agora() }).versoes.find((x) => x.id === v.id)!.situacao === 'Aprovada' } catch (x) { motivo = frase(x) }
    const aprovarAgora = () => app.tentar(() => { const e = aprovar(app.e, v.id, u, { agora: app.agora() }), depois = proximoPasso(e.versoes.find((x) => x.id === v.id)!, u.perfil); mudar(e, acaba ? `${v.nome} aprovada.` : `Sua etapa de ${v.nome} está aprovada.${depois && 'espera' in depois ? ` Agora é com ${depois.espera}.` : ''}`) })
    const l = el('<div class="linha"></div>')
    if (motivo) l.append(el(`<p class="linha">${situacao('bloqueado')}<span>${esc(motivo)}</span></p>`))
    else {
      const d = deslizar({ frase: 'Deslize para aprovar', feito: 'Aprovado', aoAprovar: () => setTimeout(aprovarAgora, 600) }), b = el<HTMLButtonElement>('<button type="button" class="rm-bt secundario" id="v-aprova">Aprovar</button>'), nao = el<HTMLButtonElement>(`<button type="button" class="rm-bt perigo-leve" id="v-devolve">${ic('voltar', 18)}Devolver</button>`)
      // O segundo toque só vale depois de dar tempo de ler: um clique duplo não aprova.
      b.onclick = (e) => { if (b.dataset.certo && e.timeStamp - Number(b.dataset.certo) < 600) return; if (b.dataset.certo) { b.disabled = nao.disabled = true; d.aprovar() } else { b.dataset.certo = String(e.timeStamp); b.textContent = 'Confirmar aprovação' } }; b.onblur = () => { if (!b.disabled) { delete b.dataset.certo; b.textContent = 'Aprovar' } }
      nao.onclick = () => {
        const m = campo({ rotulo: 'Motivo', linhas: 3 }), gerencia = u.perfil === 'gerencia', mods = el(`<fieldset class="marcas"><legend class="t-rotulo">O que reabre</legend>${Object.values(GRUPOS).map((x) => `<button type="button" class="rm-bt neutro pequeno" aria-pressed="false">${ic('certo', 16)}${x}</button>`).join('')}</fieldset>`)
        mods.onclick = (e) => { const q = (e.target as Element).closest('button'); q?.setAttribute('aria-pressed', String(q.getAttribute('aria-pressed') !== 'true')) }
        pedir(app, `Devolver ${v.nome}`, gerencia ? 'A versão volta para as áreas só nos módulos marcados.' : 'A versão volta para a Gerência.', [m], `<button type="button" class="rm-bt perigo" style="justify-self:start">${ic('voltar', 18)}Devolver</button>`, () => mudar(reprovar(app.e, v.id, u, { agora: app.agora(), motivo: m.texto(), ...(gerencia ? { modulosReabertos: [...mods.querySelectorAll('[aria-pressed="true"]')].map((x) => x.textContent!) } : {}) }), `${v.nome} devolvida.`), gerencia ? mods : undefined)
      }
      l.append(d.raiz, b, nao)
    }
    lugar.append(l); if (!motivo) lugar.append(el(`<p class="t-legenda t-2">Aprovar não tem Desfazer: ${acaba ? 'a versão aprovada não muda mais' : 'depois, só a próxima etapa pode devolver'}.</p>`))
  }
  if (dona) {
    const nova = el<HTMLButtonElement>(`<button type="button" class="rm-bt ${passo ? 'neutro' : ''}">${ic('mais', 18)}Nova versão</button>`)
    nova.onclick = () => { const n = campo({ rotulo: 'Nome', valor: `${v.nome}, revisão` }), id = novoId(app.e); pedir(app, 'Nova versão', 'Começa em preparação, com as mesmas premissas.', [n], `<button type="button" class="rm-bt" style="justify-self:start">${ic('mais', 18)}Criar</button>`, () => { if (!n.texto()) throw new Error('dê um nome'); app.gravar(novaVersaoDe(app.e, v.id, id, n.texto(), u, { agora: app.agora() }), { quieto: true, recado: `${n.texto()} criada.` }); app.ir('versoes', id) }) }
    $('.ctl .rm-seletor', topo).after(nova)
    if (v.tipo === 'orcamento' && v.situacao === 'Aprovada' && !v.oficial) { const o = el<HTMLButtonElement>(`<button type="button" class="rm-bt secundario">${ic('bandeira', 18)}Tornar oficial</button>`); o.onclick = () => app.tentar(() => mudar(definirOficial(app.e, v.id, u, { agora: app.agora() }), `${v.nome} é o orçamento oficial de ${v.ano}.`)); $('.ctl .rm-seletor', topo).after(o) }
  }

  if (!lugar.childElementCount) lugar.remove() // a situação já está na lista

  // Comparação com outra versão, no mesmo ano do calendário
  const outras = app.e.versoes.filter((x) => x.id !== v.id && anosComuns(x.premissas, v.premissas).length)
  if (macro && outras.length) {
    const q = el('<article class="rm-painel rm-cartao comparar"></article>'), filtros = el('<div class="sub"><h2 class="t-destaque">Comparar com</h2></div>'), corpo = el('<div class="g g2"></div>'); let com = outras.find((x) => x.id === v.origemId) ?? outras[0], ano = 0, vistas = POR_PAGINA
    const pintar = () => {
      const anos = anosComuns(com.premissas, v.premissas); if (!anos.includes(ano)) ano = anos[0]
      filtros.replaceChildren(filtros.firstElementChild!, seletor({ rotulo: 'Outra versão', icone: 'planilha', valor: com.id, opcoes: outras.map((x) => ({ v: x.id, nome: x.nome })), aoMudar: (x) => { com = outras.find((y) => y.id === x)!; vistas = POR_PAGINA; pintar() } }), seletor({ rotulo: 'Ano', icone: 'calendario', valor: String(ano), opcoes: anos.map((a) => ({ v: String(a), nome: String(a) })), aoMudar: (a) => { ano = Number(a); pintar() } }))
      const dela = app.contasDaVersao(com), planos = [planoDoAno(com, dela, ano - dela.ano0), planoDoAno(v, c, ano - c.ano0)] as const, base = ponteVersoes(...planos, ano, com.nome, v.nome).map((e, i) => (e.total ? { ...e, natureza: i ? 'real' as const : 'orcado' as const } : e)), difs = diferencasPremissas(com.premissas, v.premissas) // a outra é contorno, a aberta é cheia
      const zero = base.every((e) => e.total || Math.abs(e.valor) < 0.5)
      const ponte = ponteQueAbre({ titulo: `Diferença no EBITDA de ${ano}`, base, voltar: 'EBITDA', abrir: () => null })
      const linhas = difs.slice(0, vistas).map((x) => `<tr><th scope="row">${esc(x.rotulo)}</th><td class="n" data-nome="${esc(com.nome)}">${esc(x.antes)}</td><td class="n" data-nome="${esc(v.nome)}">${esc(x.depois)}</td><td class="n" data-nome="Diferença"><b>${esc(diferencaTexto(x.antes, x.depois))}</b></td></tr>`).join('')
      const lista = el(`<div class="rm-painel rm-cartao"><header><div><h3>Premissas diferentes</h3>${difs.length ? '' : '<p class="t-rotulo t-2">Nenhuma premissa muda.</p>'}</div></header>${difs.length ? `<div class="rm-rola conf-rola baixa"><table class="rm-tabela conf-tab empilha"><thead><tr><th scope="col">Premissa</th><th scope="col" class="n">${esc(com.nome)}</th><th scope="col" class="n">${esc(v.nome)}</th><th scope="col" class="n">Diferença</th></tr></thead><tbody>${linhas}</tbody></table></div>` : ''}</div>`)
      if (difs.length > vistas) lista.append(maisLinhas(difs.length - vistas, () => { vistas += POR_PAGINA; pintar() }))
      corpo.className = zero ? 'g' : 'g g2'; if (zero) corpo.replaceChildren(lista); else { corpo.replaceChildren(ponte.raiz, lista); ponte.pintar() }
    }
    q.append(filtros, corpo); s.append(q); pintar()
  }

  const regs = auditoriaVisivel(app.e, v.id, u), contas = new Map(c.plano.detalheCustos.map((d) => [d.rubrica === 'DRE211' ? `${d.conta}/${d.cc}` : d.conta, d.nome])); let quantos = POR_PAGINA
  const h = el('<div class="rm-painel"><h2 class="t-destaque">Histórico</h2><div></div></div>'), pintarH = () => {
    h.lastElementChild!.innerHTML = regs.length ? `<div class="rm-rola conf-rola">${tabelaHtml({ cab: ['Quando', 'Quem', 'O quê', 'Antes', 'Depois'], linhas: regs.slice(0, quantos).map((r) => [dataHora(r.em), nomeU(r.usuario), descreverRegistro(r, (k) => contas.get(k) ?? nomeDe(k)), r.anterior, r.novo]) }).replace('rm-tabela', 'rm-tabela textos conf-tab empilha')}</div>` : `<p class="t-2" style="margin-top:8px">Nenhuma mudança registrada nesta versão.${ETAPAS_DE(v).indexOf(v.situacao) > 0 ? ' As etapas já concluídas aconteceram antes de o registro começar.' : ''}</p>`
    // Enquanto a página está aberta, a última mudança de premissa pode ser desfeita daqui, mesmo depois de o aviso sumir.
    const volta = app.volta, linha = volta ? regs.indexOf(volta.registro) : -1
    if (volta && linha >= 0 && linha < quantos) { const b = el<HTMLButtonElement>(`<button type="button" class="rm-bt neutro pequeno">${ic('desfazer', 16)}Desfazer</button>`); b.onclick = volta.desfazer
      // Coluna própria, à direita: o botão não mexe no valor nem na altura das outras linhas.
      h.querySelector('thead tr')!.insertAdjacentHTML('beforeend', '<th scope="col" class="n"><span class="so-leitor">Ação</span></th>')
      h.querySelectorAll('tbody tr').forEach((tr, i) => { const td = document.createElement('td'); td.className = 'n'; if (i === linha) td.append(b); tr.append(td) })
    }
    if (regs.length > quantos) h.lastElementChild!.append(maisLinhas(regs.length - quantos, () => { quantos += POR_PAGINA; pintarH() }))
  }
  pintarH(); s.append(h)
}
