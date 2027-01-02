// Dados: dá para confiar nos números? Confere, mede o histórico, carrega arquivos e guarda uma cópia.
import { gerarBackup, lerBackup } from '../src/dominio/backup'
import { aplicarCarga, LAYOUTS, LINHAS_REAL, validarCarga, type Layout } from '../src/dominio/importar'
import { NOME_CC } from '../src/dominio/usuarios'
import { calcularPlano, chaveCusto, type Plano } from '../src/dominio/plano'
import { INDICADORES } from '../src/motor/hipoteses'
import { dataHora, fmt, mesLongo } from '../src/analise/format'
import { baixarBlob } from '../src/exportar/baixar'
import { lerXlsx, linhasParaTexto } from '../src/exportar/lerXlsx'
import { analisarHistorico, reconciliar } from '../src/motor/motor'
import { alterarPremissas, desfazerAlteracao, pode, substituirDados } from '../src/gestao/gestao'
import { tabelaHtml } from '../design-system/graficos'
import { ic } from '../design-system/icones'
import { campo, el, esc, etiqueta, folha, medido, seletor, situacao } from '../design-system/pecas'
import type { App } from './app'
import { $, kpis, mi } from './blocos'
import { frase, nomeCC, trava } from './regras'
import './conferir.css'

/** Botão que abre o escolhedor de arquivo do sistema. */
const escolherArquivo = (aceita: string, aoLer: (f: File) => void) => { const i = el<HTMLInputElement>(`<input type="file" accept="${aceita}">`); i.hidden = true; i.onchange = () => { i.remove(); if (i.files?.[0]) aoLer(i.files[0]) }; i.oncancel = () => i.remove(); document.body.append(i); i.click() }

/** Os dois valores de cada conferência, na ordem de `reconciliar`: total do período nas três primeiras, saldo do último mês nas outras. */
export function ladosDasConferencias(p: Plano): [number, number][] {
  const { dre, fluxo, balanco } = p.resultado, ini = p.premissas.inicial, n = p.meses - 1
  const tudo = (s: readonly number[]) => s.reduce((a, b) => a + b, 0), custos = (r?: string) => p.detalheCustos.filter((d) => !r || d.rubrica === r).reduce((t, d) => t + tudo(d.valores), 0)
  const receber = (i: number) => (i < 0 ? ini.contasReceber : balanco.contasReceber[i] + balanco.numerarioTransito[i]), ant = (s: readonly number[], i0: number) => (n ? s[n - 1] : i0)
  return [
    [p.receitaPraca.reduce((t, s) => t + tudo(s), 0), tudo(dre.DRE111) + tudo(dre.DRE112)],
    [custos('DRE211'), tudo(dre.DRE211)],
    [custos(), tudo(dre.DRE200)],
    [receber(n - 1) + dre.DRE100[n] - fluxo.recebimentos[n], receber(n)],
    [ant(balanco.permanente, ini.permanente) + p.entrada.capex[n] + dre.DRE120[n] - dre.DRE301[n], balanco.permanente[n]],
    [ant(balanco.emprestimos, balanco.emprestimos[0] - fluxo.captacao[0] + fluxo.amortizacao[0]) + fluxo.captacao[n] - fluxo.amortizacao[n], balanco.emprestimos[n]],
    [balanco.ativoTotal[n], balanco.passivoTotal[n]],
  ]
}

export function telaDados(app: App, s: HTMLElement) {
  const { c } = app, dona = pode(app.u.perfil, 'cadastrarPremissas'), conf = reconciliar(c.plano), ruins = conf.filter((x) => !x.bate), h = analisarHistorico(c.premissas), ok = h.relacoes.filter((r) => r.estado === 'aprovada')
  const erradas = new Set(h.problemas.map((x) => x.indicador)).size, meses = Math.max(...conf.map((x) => x.meses))
  const series = `${erradas} ${erradas === 1 ? 'série' : 'séries'} para corrigir`, batem = `${conf.length - ruins.length} de ${conf.length}`
  const topo = app.cabeca('Dados', `${batem} contas batem${erradas ? `, ${series}` : ''}`)
  $('.frase', topo).innerHTML = `${ruins.length ? `<mark class="ruim">${ruins.length} de ${conf.length}</mark> contas não batem` : `<mark class="bom">${batem}</mark> contas batem`}${erradas ? `, <mark class="pede">${series}</mark>` : ''}`
  topo.insertAdjacentHTML('beforeend', kpis([{ nome: 'Conferências que batem', valor: `<mark class="${ruins.length ? 'ruim' : 'bom'}">${conf.length - ruins.length}</mark><span class="t-unidade">de ${conf.length}</span>`, nota: `<span class="t-2">em ${fmt(meses)} meses</span>` }, { nome: 'Séries para corrigir', valor: `<mark class="${erradas ? 'pede' : 'bom'}">${erradas}</mark>`, nota: `<span class="t-2">em ${fmt(h.meses)} meses de histórico</span>` }, { nome: 'Relações confirmadas', valor: `${ok.length}<span class="t-unidade">de ${h.relacoes.length}</span>`, nota: '<span class="t-2">entre os setores</span>' }]))
  if (dona && erradas) $('.ctl', topo).insertAdjacentHTML('beforeend', `<button type="button" class="rm-bt" id="d-corrige">${ic('planilha', 18)}Carregar histórico corrigido</button>`)
  // Cada valor a corrigir aparece na mesma régua do valor normal da série: o erro salta pelo tamanho.
  const conta = (v: number, un: string) => { const t = fmt(v, Math.abs(v) < 100 ? 2 : 0); return un.startsWith('R$') ? `R$ ${t}${un.slice(2)}` : `${t} ${un}` }, MOTIVO = { lacuna: 'Mês sem registro', digitacao: 'Perto de 100 vezes fora do normal', escala: 'Duas unidades no mesmo campo', falha: 'Código de falha no lugar do valor' }, zero = Number(h.historico.inicio.slice(5)) - 1, ano1 = Number(h.historico.inicio.slice(0, 4))
  const linha = (serie: string, mes: string, veio: string, normal: string, problema: string) => `<tr><th scope="row">${esc(serie)}</th><td data-nome="Mês">${esc(mes)}</td><td data-nome="No arquivo">${veio}</td><td data-nome="Normal">${normal}</td><td data-nome="Problema">${esc(problema)}</td></tr>`
  const aCorrigir = h.problemas.flatMap((x): string[] => {
    const ind = INDICADORES.find((q) => q.id === x.indicador)!
    if (x.tipo === 'repetido') return [linha(ind.nome, 'Todos', '', '', x.frase)]
    const motivo = MOTIVO[x.tipo as keyof typeof MOTIVO]
    return [...x.meses.slice(0, 3).map((m, k) => {
      const v = x.valores[k], mx = Math.max(Math.abs(v ?? 0), Math.abs(x.tipico)) || 1
      return linha(ind.nome, mesLongo(zero + m, ano1), v === null ? '<mark class="pede">vazio</mark>' : medido(Math.abs(v) / mx, 'ruim', esc(conta(v, ind.unidade))), medido(Math.abs(x.tipico) / mx, 'orcado', esc(conta(x.tipico, ind.unidade))), motivo)
    }), ...(x.meses.length > 3 ? [linha(ind.nome, `mais ${x.meses.length - 3} meses`, '', '', motivo)] : [])]
  })
  const lados = ladosDasConferencias(c.plano)
  const conferencias = conf.map((x, i) => ({ x, l: lados[i], i })).sort((p, q) => Number(p.x.bate) - Number(q.x.bate)).map(({ x, l, i }) => `<tr><th scope="row">${esc(x.nome)}<small>${esc([...new Set(x.setores)].join(' e '))}, ${i < 3 ? 'total do período' : 'saldo final'}</small>${x.bate ? '' : `<small class="prejuizo">${esc(x.frase)}</small>`}</th><td class="n" data-nome="Valores">${mi(l[0])} ${x.bate ? '=' : '≠'} ${mi(l[1])}</td><td class="n" data-nome="Diferença"><span class="rm-dif ${x.bate ? 'bom' : 'ruim'}">${ic(x.bate ? 'aprovado' : 'divergente', 16)}${mi(x.maior)}</span></td></tr>`).join('')
  const relacoes = h.relacoes.map((r) => {
    const ok = r.estado === 'aprovada', forca = r.treino && Math.abs(r.treino.r), nome = (id: string) => INDICADORES.find((q) => q.id === id)!.nome
    return `<tr${ok ? '' : ' class="conf-escondida"'} data-dica="${esc(`${r.frase}\n${r.motivoEstado}`)}" tabindex="0"><th scope="row">${esc(nome(r.hipotese.de))} e ${esc(nome(r.hipotese.para).toLowerCase())}${ok ? '' : '<small>não confirmada</small>'}</th><td class="n" data-nome="Atraso">${r.defasagem ? `${r.defasagem} ${r.defasagem === 1 ? 'mês' : 'meses'}` : 'no mesmo mês'}</td><td data-nome="Força">${forca === null ? situacao('semdados') : medido(forca, ok ? 'real' : 'orcado', fmt(forca, 2))}</td></tr>`
  }).join('')
  const outras = h.relacoes.length - ok.length
  const tabela = (cab: [string, boolean?][], corpo: string) => `<div class="rm-rola conf-rola"><table class="rm-tabela conf-tab empilha"><thead><tr>${cab.map(([t, n]) => `<th scope="col"${n ? ' class="n"' : ''}>${t}</th>`).join('')}</tr></thead><tbody>${corpo}</tbody></table></div>`
  const g = el(`<div class="g">${aCorrigir.length ? `<article class="rm-painel rm-cartao"><header><div><h3>Correções no histórico</h3></div>${h.exemplo ? etiqueta('Histórico de exemplo') : ''}</header>${tabela([['Série'], ['Mês'], ['No arquivo'], ['Normal da série'], ['Problema']], aCorrigir.join(''))}</article>` : ''}
    <div class="g g2"><article class="rm-painel rm-cartao"><header><div><h3>Conferência entre setores</h3></div></header>${tabela([['Conferência'], ['Os dois lados', true], ['Diferença', true]], conferencias)}</article>
    <article class="rm-painel rm-cartao"><header><div><h3 data-dica="Andar junto não prova a causa." tabindex="0">Relações da operação</h3></div></header>${tabela([['Par'], ['Atraso', true], ['Força, de 0 a 1']], relacoes)}${outras ? `<button type="button" class="rm-bt neutro pequeno" id="d-outras">Ver ${outras} não confirmadas</button>` : ''}</article></div></div>`)
  const bOutras = g.querySelector<HTMLButtonElement>('#d-outras'); if (bOutras) bOutras.onclick = () => { bOutras.remove(); g.querySelectorAll('.conf-escondida').forEach((x) => x.classList.remove('conf-escondida')) }
  s.append(topo)
  s.append(g)
  if (!dona) return

  /* ---------- Carga ---------- */
  let layout: Layout = 'realizado'
  const q = el(`<div class="rm-painel rm-cartao carga"><div class="sub"><h2 class="t-destaque">Carregar dados</h2><div id="i-layout"></div></div><div id="i-sub" class="conf-chips" aria-label="Colunas do arquivo"></div><div class="linha"><button type="button" class="rm-bt" id="i-arq">${ic('planilha', 18)}Escolher arquivo CSV ou Excel</button><button type="button" class="rm-bt secundario" id="i-ex">Ver exemplo</button><button type="button" class="rm-bt neutro pequeno" id="i-cola">Colar linhas</button><button type="button" class="rm-bt neutro pequeno" id="i-cod">Códigos aceitos</button></div><div id="i-texto" hidden></div><div id="i-saida" aria-live="polite"></div></div>`), saida = $('#i-saida', q), lugarTexto = $('#i-texto', q), colar = () => { lugarTexto.hidden = false; texto.entrada.focus({ preventScroll: true }) }
  const texto = campo({ rotulo: 'Linhas', linhas: 7 }), motivo = trava(app.e, app.v, app.u, { grupo: 'receita' }, app.agora())
  // O campo só ocupa a tela quando há o que colar ou conferir.
  const conferir = () => {
    const t = texto.texto(); saida.replaceChildren(); if (!t) return
    lugarTexto.hidden = false
    const r = validarCarga(layout, t, app.v.premissas), n = r.aceitas.length, bloco = el(`<div class="g" style="gap:12px"><div class="linha">${n ? situacao('aprovado', `${fmt(n)} ${n === 1 ? 'linha aceita' : 'linhas aceitas'}`) : ''}${r.rejeitadas.length ? situacao('recusado', `${fmt(r.rejeitadas.length)} ${r.rejeitadas.length === 1 ? 'recusada' : 'recusadas'}`) : ''}</div>${r.rejeitadas.length ? `<div class="rm-rola baixa">${tabelaHtml({ cab: ['Linha', 'Conteúdo', 'Por que foi recusada'], linhas: r.rejeitadas.slice(0, 100).map((x) => [x.linha, x.texto, frase(x.motivo)]) }).replace('rm-tabela', 'rm-tabela textos empilha')}</div>` : ''}${r.rejeitadas.length > 100 ? `<p class="t-legenda t-2">Mostrando 100 de ${fmt(r.rejeitadas.length)}</p>` : ''}</div>`)
    saida.append(bloco)
    if (motivo) { bloco.append(el(`<p class="linha">${situacao('bloqueado')}<span>${esc(motivo)}</span></p>`)); return }
    if (!n) return
    const b = el<HTMLButtonElement>(`<button type="button" class="rm-bt" style="justify-self:start">${ic('salvar', 18)}Gravar ${fmt(n)} ${n === 1 ? 'linha' : 'linhas'} em ${esc(app.v.nome)}</button>`)
    b.onclick = () => app.tentar(() => {
      // A média do Opex divide pelos meses que vieram no arquivo.
      const velhas = app.v.premissas, id = app.v.id, autorId = app.u.id, nome = LAYOUTS[layout].rotulo, nova = aplicarCarga(layout, r, velhas, Math.max(1, new Set(r.aceitas.map((a) => a.campos[1])).size)); calcularPlano(nova)
      app.gravar(alterarPremissas(app.e, id, app.u, { agora: app.agora(), premissas: nova, descricao: `Carga de ${nome.toLowerCase()}`, novo: `${n} linhas` }), { recado: `${nome}: ${fmt(n)} ${n === 1 ? 'linha gravada' : 'linhas gravadas'}.`, desfazer: () => desfazerAlteracao(app.e, id, app.u, { agora: app.agora(), premissas: velhas, autorId, descricao: `Carga de ${nome.toLowerCase()}` }) })
    })
    bloco.append(b)
  }
  /** O que a primeira coluna do arquivo aceita, com o nome de cada código neste plano. */
  const codigos = (): [string, string][] => {
    const contas = c.plano.detalheCustos.map((d): [string, string] => [chaveCusto(d), d.rubrica === 'DRE211' ? `${d.nome}, ${nomeCC(d.cc)}` : d.nome]), primeira = LAYOUTS[layout].formato.split(';')[0]
    return ({ linha: [...Object.entries(LINHAS_REAL), ...contas], conta: contas.filter(([k]) => !k.includes('/')), indicador: INDICADORES.map((x) => [x.id, `${x.nome}, ${x.unidade}`]), praca: app.v.premissas.pracas.map((x) => [x.id, x.municipio]), cc: Object.entries(NOME_CC) } as Record<string, [string, string][]>)[primeira] ?? []
  }
  const trocar = () => { $('#i-sub', q).innerHTML = LAYOUTS[layout].formato.split(';').map((x) => `<span class="conf-chip">${esc(x)}</span>`).join(''); $('#i-cod', q).hidden = !codigos().length; lugarTexto.hidden = true; texto.por(''); conferir() }
  const escolhaLayout = () => $('#i-layout', q).replaceChildren(seletor({ rotulo: 'Tipo de carga', icone: 'tabela', valor: layout, opcoes: (Object.keys(LAYOUTS) as Layout[]).map((v) => ({ v, nome: LAYOUTS[v].rotulo, nota: LAYOUTS[v].grupo })), aoMudar: (v) => { layout = v as Layout; trocar() } }))
  escolhaLayout()
  topo.querySelector<HTMLElement>('#d-corrige')?.addEventListener('click', () => { layout = 'historico'; escolhaLayout(); trocar(); q.scrollIntoView(); colar() })
  lugarTexto.append(texto.raiz); let espera = 0
  texto.entrada.oninput = () => { clearTimeout(espera); espera = window.setTimeout(conferir, 150) } // milhares de linhas não são conferidas a cada tecla
  $('#i-cola', q).onclick = colar
  $('#i-cod', q).onclick = () => folha('Códigos aceitos', `<p>A primeira coluna do arquivo usa um destes códigos.</p><div class="rm-rola">${tabelaHtml({ cab: ['Código', 'O que é'], linhas: codigos() }).replace('rm-tabela', 'rm-tabela textos')}</div>`, app.raiz)
  $('#i-ex', q).onclick = () => { texto.por(LAYOUTS[layout].exemplo); conferir() }
  $('#i-arq', q).onclick = () => escolherArquivo('.csv,.txt,.xlsx', async (f) => { try { texto.por(/\.xlsx$/i.test(f.name) ? linhasParaTexto(await lerXlsx(new Uint8Array(await f.arrayBuffer()))) : await f.text()); conferir() } catch (x) { texto.erro(frase(x)) } })
  s.append(q); trocar()

  /* ---------- Cópia ---------- */
  const k = el(`<div class="rm-painel"><div class="sub"><h2 class="t-destaque">Cópia de segurança</h2><span class="t-rotulo t-2">Os dados ficam só neste navegador</span><span style="flex:1"></span><button type="button" class="rm-bt neutro" id="b-baixa">${ic('baixar', 18)}Baixar cópia</button><button type="button" class="rm-bt neutro" id="b-volta">${ic('atualizar', 18)}Restaurar de um arquivo</button></div></div>`)
  $('#b-baixa', k).onclick = () => baixarBlob(`rota-mogiana-${app.agora().slice(0, 10)}.json`, new Blob([gerarBackup(app.e, app.agora())], { type: 'application/json' }))
  $('#b-volta', k).onclick = () => escolherArquivo('.json', async (f) => {
    const t = await f.text()
    app.tentar(() => {
      const { estado, geradoEm } = lerBackup(t), antes = app.e
      const d = folha('Restaurar cópia', `<p>A cópia de <b>${esc(dataHora(geradoEm))}</b> tem ${estado.versoes.length} ${estado.versoes.length === 1 ? 'versão' : 'versões'}. Ela troca tudo o que está aqui agora: ${antes.versoes.length} ${antes.versoes.length === 1 ? 'versão' : 'versões'} e o histórico.</p>`, app.raiz), b = el<HTMLButtonElement>(`<button type="button" class="rm-bt perigo" style="justify-self:start">${ic('atualizar', 18)}Trocar pelos dados da cópia</button>`)
      b.onclick = () => { d.close(); app.tentar(() => app.gravar(substituirDados(app.e, estado, app.u, { agora: app.agora(), registro: 'restauracao' }), { recado: 'Cópia restaurada.', desfazer: () => antes })) }
      d.lastElementChild!.append(b)
    })
  })
  s.append(k)
}
