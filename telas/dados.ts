// Dados: dá para confiar nos números? Confere, mede o histórico, carrega arquivos e guarda uma cópia.
import { gerarBackup, lerBackup } from '../src/dominio/backup'
import { aplicarCarga, LAYOUTS, LINHAS_REAL, validarCarga, type Layout } from '../src/dominio/importar'
import { NOME_CC } from '../src/dominio/usuarios'
import { calcularPlano, chaveCusto } from '../src/dominio/plano'
import { INDICADORES } from '../src/motor/hipoteses'
import { dataHora, fmt } from '../src/analise/format'
import { baixarBlob } from '../src/exportar/baixar'
import { lerXlsx, linhasParaTexto } from '../src/exportar/lerXlsx'
import { analisarHistorico, reconciliar } from '../src/motor/motor'
import { alterarPremissas, desfazerAlteracao, pode, substituirDados } from '../src/gestao/gestao'
import { tabelaHtml } from '../design-system/graficos'
import { ic } from '../design-system/icones'
import { campo, el, esc, etiqueta, folha, seletor, situacao } from '../design-system/pecas'
import type { App } from './app'
import { $, kpis } from './blocos'
import { frase, nomeCC, trava } from './regras'

/** Botão que abre o escolhedor de arquivo do sistema. */
const escolherArquivo = (aceita: string, aoLer: (f: File) => void) => { const i = el<HTMLInputElement>(`<input type="file" accept="${aceita}">`); i.hidden = true; i.onchange = () => { i.remove(); if (i.files?.[0]) aoLer(i.files[0]) }; i.oncancel = () => i.remove(); document.body.append(i); i.click() }

export function telaDados(app: App, s: HTMLElement) {
  const { c } = app, dona = pode(app.u.perfil, 'cadastrarPremissas'), conf = reconciliar(c.plano), ruins = conf.filter((x) => !x.bate), h = analisarHistorico(c.premissas), ok = h.relacoes.filter((r) => r.estado === 'aprovada')
  const erradas = new Set(h.problemas.map((x) => x.indicador)).size, meses = Math.max(...conf.map((x) => x.meses))
  const topo = app.cabeca('Dados', ruins.length ? `${ruins.length} de ${conf.length} conferências não batem` : erradas ? `As contas batem, mas ${erradas} ${erradas === 1 ? 'série do histórico precisa' : 'séries do histórico precisam'} de correção` : 'As contas batem e o histórico está limpo')
  topo.insertAdjacentHTML('beforeend', kpis([{ nome: 'Conferências que batem', valor: `${conf.length - ruins.length}<span class="t-unidade">de ${conf.length}</span>`, nota: `<span class="t-2">em ${fmt(meses)} meses</span>` }, { nome: 'Séries para corrigir', valor: String(erradas), nota: `<span class="t-2">em ${fmt(h.meses)} meses de histórico</span>` }, { nome: 'Relações confirmadas', valor: `${ok.length}<span class="t-unidade">de ${h.relacoes.length}</span>`, nota: '<span class="t-2">entre os setores</span>' }]))
  if (dona && erradas) $('.ctl', topo).insertAdjacentHTML('beforeend', `<button type="button" class="rm-bt" id="d-corrige">${ic('planilha', 18)}Carregar histórico corrigido</button>`)
  const g = el(`<div class="g g2 dados"><div class="g">${h.problemas.length ? `<article class="rm-painel rm-cartao"><header><div><h3>O que corrigir no histórico?</h3><p class="resposta">${h.problemas.length} ${h.problemas.length === 1 ? 'problema' : 'problemas'} em ${erradas} ${erradas === 1 ? 'série' : 'séries'}.</p></div>${h.exemplo ? etiqueta('Histórico de exemplo') : ''}</header><ul class="rm-lista solta">${h.problemas.map((x) => `<li><div class="rm-linha parada"><span class="rm-icone ambar">${ic('alerta', 18)}</span><span class="nome">${esc(x.frase)}</span></div></li>`).join('')}</ul></article>` : ''}
      <article class="rm-painel rm-cartao"><header><div><h3>Os números batem entre os setores?</h3><p class="resposta">${ruins.length ? `${ruins.length} de ${conf.length} conferências não batem.` : `Sim, nas ${conf.length} conferências.`}</p></div></header><ul class="rm-lista solta">${[...ruins, ...conf.filter((x) => x.bate)].map((x) => `<li><div class="rm-linha parada"><span class="rm-icone ${x.bate ? 'verde' : 'vermelho'}">${ic(x.bate ? 'aprovado' : 'divergente', 18)}</span><span class="nome">${esc(x.nome)}<small class="t-legenda t-2">${esc([...new Set(x.setores)].join(' e '))}</small></span>${x.bate ? '<span class="so-leitor">bate</span>' : `<span class="t-rotulo">${esc(x.frase)}</span>`}</div></li>`).join('')}</ul></article></div>
    <article class="rm-painel rm-cartao"><header><div><h3>O que anda junto na operação?</h3><p class="resposta">${ok.length ? `${ok.length} de ${h.relacoes.length} relações se confirmam.` : 'Nenhuma relação se confirma.'}</p><p class="t-rotulo t-2">Andar junto não prova a causa.</p></div></header><ul class="rm-lista solta relacoes">${h.relacoes.map((r) => `<li><div class="rm-linha parada"><span class="nome">${esc(r.frase)}<small class="t-legenda t-2">${esc(r.motivoEstado)}</small></span>${r.estado === 'aprovada' ? situacao('aprovado', 'Confirmada') : r.estado === 'reprovada' ? `<span class="rm-nota">${ic('menos', 16)}Não confirmada</span>` : situacao('semdados')}</div></li>`).join('')}</ul></article></div>`)
  s.append(topo)
  s.append(g)
  if (!dona) return

  /* ---------- Carga ---------- */
  let layout: Layout = 'realizado'
  const q = el(`<div class="rm-painel rm-cartao carga"><div class="sub"><h2 class="t-destaque">Carregar dados</h2><div id="i-layout"></div></div><p id="i-sub" class="t-2"></p><div class="linha"><button type="button" class="rm-bt secundario" id="i-arq">${ic('planilha', 18)}Escolher arquivo</button><button type="button" class="rm-bt neutro" id="i-cola">Colar linhas</button><button type="button" class="rm-bt neutro" id="i-ex">Ver exemplo</button><button type="button" class="rm-bt neutro" id="i-cod">Códigos aceitos</button></div><div id="i-texto" hidden></div><div id="i-saida" aria-live="polite"></div></div>`), saida = $('#i-saida', q), lugarTexto = $('#i-texto', q), colar = () => { lugarTexto.hidden = false; texto.entrada.focus({ preventScroll: true }) }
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
  const trocar = () => { $('#i-sub', q).innerHTML = `${esc(LAYOUTS[layout].sub)} Aceita CSV ou Excel, com as colunas <b>${esc(LAYOUTS[layout].formato.replaceAll(';', '; '))}</b>.`; $('#i-cod', q).hidden = !codigos().length; lugarTexto.hidden = true; texto.por(''); conferir() }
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
  const k = el(`<div class="rm-painel"><div class="sub"><h2 class="t-destaque">Cópia de segurança</h2><button type="button" class="rm-bt neutro" id="b-baixa">${ic('baixar', 18)}Baixar cópia</button><button type="button" class="rm-bt neutro" id="b-volta">${ic('atualizar', 18)}Restaurar de um arquivo</button></div><p class="t-2" style="margin-top:8px">Os dados ficam só neste navegador. Limpar o navegador apaga tudo; a cópia traz de volta.</p></div>`)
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
