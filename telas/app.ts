// O aplicativo: quem está usando, qual versão está aberta, o que foi gravado e qual tela aparece.
import '@fontsource-variable/red-hat-display'
import '@fontsource-variable/red-hat-text'
import '../design-system/tokens.css'
import '../design-system/pecas.css'
import './telas.css'
import { armazemIndexedDB, carregarEstado, gravarComPausa } from '../src/dominio/armazem'
import { estadoInicial } from '../src/dominio/inicial'
import { MES_CORTE } from '../src/dominio/importar'
import type { Cenario } from '../src/dominio/cenario'
import type { Plano } from '../src/dominio/plano'
import type { Premissas } from '../src/dominio/premissas'
import { NOME_PERFIL, USUARIOS_DEMO } from '../src/dominio/usuarios'
import { acompanhar } from '../src/analise/alertas'
import { nomeMes, semQuebra } from '../src/analise/format'
import { ALERTAS_EXEMPLO, type Tela } from '../src/analise/tipos'
import { ccsVisiveis, pode, tarefasDe, type Estado, type Usuario, type Versao } from '../src/gestao/gestao'
import { ic } from '../design-system/icones'
import { abas, el, esc, etiqueta, folha, ligarDicas, recado, seletor } from '../design-system/pecas'
import { $, botaoTema, buscar, ligarOrigem, logo, painel, ticks } from './blocos'
import { contasDe, TODOS_CCS, type Contas } from './contas'
import { ABAS, abasDe, frase, situacaoCurta, type IdAba } from './regras'
import { telaResultado } from './resultado'
import { telaCustos } from './custos'
import { telaAnalisar } from './analisar'
import { telaSimular } from './simular'
import { telaPremissas } from './premissas'
import { telaVersoes } from './versoes'
import { telaDados } from './dados'
import { sigla, telaAcessos } from './acessos'
import { apresentar } from './apresentar'

export interface App {
  readonly raiz: HTMLElement; readonly e: Estado; readonly u: Usuario; readonly v: Versao; readonly corte: number; readonly c: Contas
  agora(): string
  contasDaVersao(v: Versao): Contas
  ir(aba: IdAba, versaoId?: string): void
  /** Guarda o novo estado e refaz a tela; `quieto` deixa a tela como está, para não tirar o foco de quem digita. */
  gravar(e: Estado, o?: { quieto?: boolean; recado?: string; desfazer?: () => Estado }): void
  /** Cenário que a busca testou e o Simular abre já aplicado. */
  cenario?: Partial<Cenario>
  /** O plano que está na tela Simular, para os números dela também abrirem a origem. */
  simulado?: Plano
  /** Roda uma ação que pode ser recusada pelo núcleo e mostra o motivo. */
  tentar(f: () => void): void
  cabeca(titulo: string, o?: { corte?: boolean; ticks?: boolean }): HTMLElement
}

const raiz = document.body, topo = $('#topo'), conteudo = $('#conteudo'), CHAVE = 'rota-mogiana:tela'
const agora = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 19) }
const lembrado = (() => { try { return JSON.parse(localStorage.getItem(CHAVE) ?? '{}') as { u?: string; v?: string; corte?: number; tema?: string } } catch { return {} } })()
const lembrar = (o: typeof lembrado) => { Object.assign(lembrado, o); try { localStorage.setItem(CHAVE, JSON.stringify(lembrado)) } catch { /* sem armazenamento a escolha só não é lembrada */ } }

const armazem = armazemIndexedDB()
const fila = gravarComPausa(armazem, 300, () => recado('O navegador não guardou a mudança. Baixe uma cópia em Dados antes de fechar.', raiz, { erro: true }))
document.addEventListener('visibilitychange', () => { if (document.hidden) void fila.descarregar() })
// Duas abas abertas mostram o mesmo estado; sem isso a última a gravar apagaria o trabalho da outra.
const canal = new BroadcastChannel('rota-mogiana')
canal.onmessage = (m: MessageEvent<Estado>) => { estado = m.data; fecharTudo(); desenhar() }

let estado: Estado = await carregarEstado(armazem, () => null, () => estadoInicial(new Date()))
const usuarios = () => (estado.usuarios ?? USUARIOS_DEMO).filter((x) => !x.inativo)
const usuario = () => usuarios().find((x) => x.id === lembrado.u) ?? usuarios()[0], versao = () => estado.versoes.find((x) => x.id === lembrado.v) ?? estado.versoes[0]
const fecharTudo = (quais = 'dialog, .rm-recado, .rm-lista-esc') => { raiz.querySelectorAll(quais).forEach((x) => x.remove()) }

const prontas = new WeakMap<Premissas, Map<number, Contas>>()
const app: App = {
  raiz, agora,
  get e() { return estado }, get u() { return usuario() }, get v() { return versao() }, get corte() { return Math.min(MES_CORTE, Math.max(1, lembrado.corte ?? MES_CORTE)) },
  get c() { return app.contasDaVersao(app.v) },
  contasDaVersao(v) {
    const porCorte = prontas.get(v.premissas) ?? new Map<number, Contas>(); prontas.set(v.premissas, porCorte)
    const k = porCorte.get(app.corte) ?? contasDe(v.premissas, { corte: app.corte }); porCorte.set(app.corte, k)
    return { ...k, regras: estado.alertas ?? ALERTAS_EXEMPLO, ccs: ccsVisiveis(app.u, TODOS_CCS), macro: pode(app.u.perfil, 'consultarDemonstrativos') }
  },
  ir(aba, versaoId) { if (versaoId) lembrar({ v: versaoId }); if (location.hash === `#${aba}`) desenhar(); else location.hash = aba },
  gravar(e, { quieto, recado: texto, desfazer } = {}) {
    estado = e; fila.agendar(e); canal.postMessage(e)
    if (!quieto) desenhar()
    if (texto) recado(texto, raiz, desfazer && { acao: { nome: 'Desfazer', feito: () => app.tentar(() => app.gravar(desfazer(), { recado: 'Mudança desfeita.' })) } })
    avisos()
  },
  tentar(f) { try { f() } catch (x) { recado(frase(x), raiz, { erro: true }) } },
  cabeca(titulo, o = {}) {
    const r = el(`<div class="p-topo"><h1 class="t-titulo">${esc(titulo)}</h1>${o.ticks ? ticks(app.corte) : ''}<div class="linha"></div>${etiqueta('Concessão fictícia')}</div>`)
    $('.linha:last-of-type', r).append(seletor({ rotulo: 'Versão', icone: 'planilha', valor: app.v.id, opcoes: estado.versoes.map((v) => ({ v: v.id, nome: v.nome, nota: situacaoCurta(v.situacao) })), aoMudar: (v) => { lembrar({ v }); fecharTudo(); desenhar() } }))
    if (o.corte) $('.linha:last-of-type', r).append(seletor({ rotulo: 'Realizado até', icone: 'calendario', valor: String(app.corte), opcoes: Array.from({ length: MES_CORTE }, (_, i) => ({ v: String(i + 1), nome: `Até ${nomeMes(i)}` })), aoMudar: (v) => { lembrar({ corte: Number(v) }); desenhar() } }))
    return r
  },
}

/* ---------- Topo ---------- */
const nav = el('<nav aria-label="Telas"></nav>')
const bBusca = el<HTMLButtonElement>(`<button type="button" class="rm-vidro rm-circulo" aria-label="Buscar (Ctrl K)" data-dica="Buscar  Ctrl K">${ic('busca', 22)}</button>`), bAvisos = el<HTMLButtonElement>('<button type="button" class="rm-vidro rm-circulo"></button>'), bQuem = el<HTMLButtonElement>('<button type="button" class="rm-vidro rm-circulo quem"></button>')
const tema = botaoTema((t) => lembrar({ tema: t })), inicio = el(`<a class="topo-logo" href="#" aria-label="Rota Mogiana, início">${logo(24)}</a>`)
topo.append(inicio, nav, el('<span class="vao"></span>'), bBusca, bAvisos, tema.raiz, bQuem)
tema.aplicar(lembrado.tema === 'marinho' ? 'marinho' : 'claro')
ligarOrigem(raiz, () => ({ ...app.c, simulado: app.simulado })); ligarDicas(raiz)

// A resposta da busca aponta para uma tela do núcleo; aqui cada uma cai na aba que a mostra.
const ONDE: Partial<Record<Tela, IdAba>> = { painel: 'painel', dre: 'resultado', fluxo: 'resultado', balanco: 'resultado', orcadoreal: 'custos', opex: 'custos', folha: 'custos', analise: 'analisar', usuarios: 'acessos', simulador: 'simular', cenarios: 'simular', risco: 'simular', metas: 'simular', mapa: 'simular', premissas: 'premissas', receita: 'premissas', capex: 'premissas', divida: 'premissas', versoes: 'versoes', auditoria: 'versoes', importacao: 'dados', motor: 'dados' }
const abrirBusca = () => app.tentar(() => {
  if (bBusca.hidden) return
  const minhas = abasDe(app.u.perfil), telas = (Object.entries(ONDE) as [Tela, IdAba][]).filter(([, a]) => minhas.some((m) => m.v === a)).map(([id, a]) => ({ id, rotulo: ABAS.find((x) => x.v === a)!.nome }))
  buscar(app.c, raiz, { telas, aoAbrir: (t, cenario) => { app.cenario = cenario; app.ir(ONDE[t]!) } })
})
bBusca.onclick = abrirBusca
document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); abrirBusca() } })

const avisos = () => {
  const n = tarefasDe(estado, app.u, agora()).length
  bAvisos.innerHTML = ic('sino', 22) + (n ? '<span class="ponto"></span>' : ''); bAvisos.setAttribute('aria-label', n ? `Avisos, ${n} ${n === 1 ? 'tarefa sua' : 'tarefas suas'}` : 'Avisos')
}
bAvisos.onclick = () => app.tentar(() => {
  const tarefas = tarefasDe(estado, app.u, agora()), c = app.c, nota = acompanhar(c.plano, c.real, c.corte, { macro: c.macro, ccs: c.ccs }).filter((a) => a.tom !== 'bom')
  const d = folha('Avisos', `<div><h3 class="t-rotulo t-2">Sua vez</h3>${tarefas.length ? `<ul class="rm-lista solta">${tarefas.map((t) => `<li><button type="button" class="rm-linha" data-v="${esc(t.versaoId)}"><span class="rm-icone ambar">${ic(t.tipo === 'prazo' ? 'calendario' : 'pendente', 18)}</span><span class="nome">${esc(t.titulo)}<small class="t-legenda t-2">${esc(estado.versoes.find((v) => v.id === t.versaoId)!.nome)}</small></span>${ic('adiante', 16)}</button></li>`).join('')}</ul>` : '<p style="margin-top:6px">Nada esperando por você.</p>'}</div>
    ${nota.length ? `<div><h3 class="t-rotulo t-2">Merece atenção em ${esc(app.v.nome)}</h3><ul class="avisos">${nota.map((a) => `<li>${ic('alerta', 20)}<div><p class="t-rotulo">${esc(semQuebra(a.titulo))}</p><p class="t-legenda t-2">${esc(semQuebra(a.texto))}</p></div></li>`).join('')}</ul></div>` : ''}`, raiz)
  d.querySelectorAll<HTMLElement>('[data-v]').forEach((b) => { b.onclick = () => { d.close(); app.ir('versoes', b.dataset.v) } })
})

bQuem.onclick = () => {
  const d = folha('Ver como', `<p class="t-rotulo t-2">Sem login nesta versão: troque de pessoa para ver o que cada perfil acessa.</p><ul class="rm-lista solta">${usuarios().map((x) => `<li><button type="button" class="rm-linha" data-u="${esc(x.id)}"${x.id === app.u.id ? ' aria-current="true"' : ''}><span class="rm-icone grande sigla">${esc(sigla(x.nome))}</span><span class="nome">${esc(x.nome)}<small class="t-legenda t-2">${esc(NOME_PERFIL[x.perfil])}${x.ccs.length ? `, ${x.ccs.join(', ')}` : ''}</small></span>${x.id === app.u.id ? ic('certo', 18) : ''}</button></li>`).join('')}</ul>`, raiz)
  d.querySelectorAll<HTMLElement>('[data-u]').forEach((b) => { b.onclick = () => { lembrar({ u: b.dataset.u }); fecharTudo(); montarAbas(); desenhar() } })
}

/* ---------- Telas ---------- */
const TELAS: Record<IdAba, (app: App, s: HTMLElement) => void> = {
  painel: (a, s) => {
    const t = a.cabeca(`Desempenho de ${a.c.ano0}`, { corte: true, ticks: true }), b = el<HTMLButtonElement>(`<button type="button" class="rm-bt neutro">${ic('apresentar', 20)}Apresentar</button>`)
    b.onclick = () => a.tentar(() => apresentar(a)); $('.linha:last-of-type', t).append(b); s.append(t); painel(s, a.c)
  },
  resultado: telaResultado, custos: telaCustos, analisar: telaAnalisar, simular: telaSimular, premissas: telaPremissas, versoes: telaVersoes, dados: telaDados, acessos: telaAcessos,
}
const abaAtual = (): IdAba => { const minhas = abasDe(app.u.perfil), h = location.hash.slice(1); return minhas.find((a) => a.v === h)?.v ?? minhas[0].v }
function montarAbas() {
  nav.replaceChildren(abas(abasDe(app.u.perfil), { rotulo: 'Telas', valor: abaAtual(), classe: 'rm-vidro', aoMudar: (v) => { if (abaAtual() !== v) location.hash = v } }))
  bBusca.hidden = bAvisos.hidden = app.u.perfil === 'administrador' // busca e avisos respondem com números
  bQuem.innerHTML = `<b>${esc(sigla(app.u.nome))}</b>`; bQuem.setAttribute('aria-label', `${app.u.nome}, ${NOME_PERFIL[app.u.perfil]}. Trocar de pessoa`)
}
let aberta = ''
function desenhar() {
  const aba = abaAtual(), y = scrollY, nome = ABAS.find((a) => a.v === aba)!.nome
  if (location.hash.slice(1) !== aba) history.replaceState(null, '', `#${aba}`)
  nav.querySelector<HTMLButtonElement>(`[data-v="${aba}"]`)?.click()
  document.title = `${nome} | Rota Mogiana`
  const s = el(`<section id="${aba}" aria-label="${nome}"></section>`)
  conteudo.replaceChildren(s)
  try { TELAS[aba](app, s) } catch (x) {
    console.error(x)
    s.replaceChildren(app.cabeca(nome), el(`<div class="rm-painel rm-vazio">${ic('divergente', 36)}<p class="t-destaque">${esc(app.v.nome)} não fecha um cálculo</p><p>${esc(frase(x))}</p><p class="t-rotulo t-2">Escolha outra versão acima ou restaure uma cópia em Dados.</p></div>`))
  }
  scrollTo({ top: aberta === aba ? y : 0, behavior: 'instant' }); aberta = aba; avisos()
}
addEventListener('hashchange', () => { fecharTudo('dialog, .rm-lista-esc'); desenhar() }) // o recado fica: quem salvou e mudou de tela ainda precisa do Desfazer
inicio.onclick = (e) => { e.preventDefault(); app.ir(abasDe(app.u.perfil)[0].v) }
montarAbas(); desenhar()
