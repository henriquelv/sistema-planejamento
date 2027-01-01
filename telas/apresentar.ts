// Apresentação: os blocos das telas, um por vez, no tamanho da sala. Imprimir gera um PDF com uma página por quadro.
import { reais } from '../src/analise/alertas'
import { fmt, nomeMes, semQuebra } from '../src/analise/format'
import { ic } from '../design-system/icones'
import { el, esc, etiqueta, par, situacao } from '../design-system/pecas'
import type { App } from './app'
import { $, difTexto, limites, logo, mi, num, oQueMexe, paraOndeVai, ponteDoEbitda } from './blocos'
import { desvios, dif, valorDe } from './contas'
import { chaveDesvio, ETAPAS_DE, justificativaDe, nomeCC, proximoPasso, situacaoCurta } from './regras'

const POR_QUADRO = 6
export function apresentar(app: App) {
  const { c, v } = app, ate = nomeMes(c.corte - 1), ano = (cod: string) => valorDe(c.plano, cod, 0, 12), eR = valorDe(c.real, 'DRE910', 0, c.corte), eO = valorDe(c.plano, 'DRE910', 0, c.corte), passo = proximoPasso(v, 'administrador')
  const ponte = ponteDoEbitda(c), pede = desvios(c).filter((d) => d.pede).sort((a, b) => b.dif - a.dif)
  const quadro = (html: string) => el(`<section class="quadro">${html}</section>`), bloco = (b: { raiz: HTMLElement; pintar: () => void }) => { const q = quadro(''); q.append(b.raiz); return { q, pintar: b.pintar } }
  const capa = quadro(`<div class="q-capa rm-painel" data-superficie="marinho"><p class="t-destaque">${esc(v.nome)}</p><h2>EBITDA de ${semQuebra(mi(eR))} até ${ate}</h2><p class="t-destaque">${difTexto(dif(eR, eO), true)} do orçado</p>${par(eR, eO, mi)}<p class="t-destaque t-2">${esc($('.resposta', ponte.raiz).textContent)}</p></div>`)
  const gastos = quadro(`<div class="rm-painel rm-cartao"><header><div><h3>Que contas passaram mais de 5% do orçado?</h3><p class="resposta">${pede.length ? `${pede.length} ${pede.length === 1 ? 'conta' : 'contas'}, ${semQuebra(reais(pede.reduce((t, d) => t + d.dif, 0)))} acima do orçado até ${ate}.` : 'Nenhuma.'}</p></div></header><ul class="rm-lista solta">${pede.slice(0, POR_QUADRO).map((d) => { const j = justificativaDe(app.e, chaveDesvio(v.id, d.chave, c.ano0, c.corte)); return `<li><div class="rm-linha parada"><span class="nome">${esc(d.nome)}<small class="t-legenda t-2">${esc(j ? j.novo : nomeCC(d.cc))}</small></span><b>+${semQuebra(reais(d.dif))} (${fmt((d.dif / d.orc) * 100, 1)}%)</b>${j ? situacao('aprovado', 'Justificado') : situacao('pendente', 'A justificar')}</div></li>` }).join('')}</ul>${pede.length > POR_QUADRO ? `<p class="t-legenda t-2">As ${POR_QUADRO} maiores de ${pede.length}</p>` : ''}</div>`)
  const fim = quadro(`<div class="q-capa rm-painel" data-superficie="marinho"><p class="t-destaque">Próximo passo</p><h2>${!passo ? `${esc(v.nome)} está aprovada` : `${esc(v.nome)}: ${'espera' in passo ? `agora é com ${esc(passo.espera)}` : esc(passo.nome)}`}</h2><p class="t-destaque t-2">${ETAPAS_DE(v).indexOf(v.situacao) + 1}ª de ${ETAPAS_DE(v).length} etapas: ${esc(situacaoCurta(v.situacao).toLowerCase())}</p><div class="g g3">${([['EBITDA', 'DRE910'], ['Resultado líquido', 'DRE900'], ['Caixa em dezembro', 'saldoFinal']] as const).map(([n, cod]) => `<div class="rm-grupo"><h3 class="t-rotulo t-2">${n} de ${c.ano0}</h3><p class="t-titulo">${num(ano(cod))}</p></div>`).join('')}</div></div>`)
  const quadros = [{ q: capa, pintar: () => undefined }, bloco(ponte), { q: gastos, pintar: () => undefined }, bloco(paraOndeVai(c)), bloco(limites(c)), bloco(oQueMexe(c.premissas)), { q: fim, pintar: () => undefined }]

  const d = el<HTMLDialogElement>(`<dialog class="rm-apresenta" aria-label="Apresentação"><header>${logo(22)}<span class="t-rotulo">Até ${ate} de ${c.ano0}</span>${etiqueta('Concessão fictícia')}<span class="vao"></span><button type="button" class="rm-bt neutro so-icone" id="q-pdf">${ic('baixar', 18)}<span>Imprimir ou PDF</span></button><button type="button" class="rm-vidro rm-circulo" id="q-sai" aria-label="Sair da apresentação">${ic('fechar', 20)}</button></header><div class="palco-q"></div><footer><button type="button" class="rm-vidro rm-circulo" id="q-antes" aria-label="Quadro anterior">${ic('voltar', 22)}</button><span class="t-rotulo" aria-live="polite"></span><button type="button" class="rm-vidro rm-circulo" id="q-depois" aria-label="Próximo quadro">${ic('adiante', 22)}</button></footer></dialog>`)
  const volta = document.activeElement as HTMLElement | null, conta = $('footer span', d), antes = $<HTMLButtonElement>('#q-antes', d), depois = $<HTMLButtonElement>('#q-depois', d); let i = 0
  // O quadro é desenhado na largura de uma página e ampliado inteiro até encher a sala: letra e gráfico crescem juntos.
  // Todos têm a altura do mais alto: trocar de quadro não mexe a moldura. No celular cada um fica com a sua.
  const caber = () => {
    const folhas = quadros.map(({ q }) => q.firstElementChild as HTMLElement), q0 = quadros[0].q, w = q0.clientWidth - 2 * parseFloat(getComputedStyle(q0).paddingLeft), h = q0.clientHeight - 16
    folhas.forEach((f) => { f.style.minHeight = '' }); const alto = Math.max(...folhas.map((f) => f.offsetHeight)), k = Math.max(1, Math.min(w / folhas[0].offsetWidth, h / alto))
    folhas.forEach((f) => { f.style.minHeight = w < 640 ? '' : `${alto}px`; f.style.setProperty('--k', String(k)) })
  }
  const ir = (k: number) => { i = Math.max(0, Math.min(quadros.length - 1, k)); quadros.forEach((x, j) => { x.q.classList.toggle('visto', j === i); x.q.inert = j !== i }); conta.textContent = `${i + 1} de ${quadros.length}`; antes.disabled = i === 0; depois.disabled = i === quadros.length - 1; caber() }
  $('.palco-q', d).append(...quadros.map((x) => x.q)); app.raiz.append(d)
  antes.onclick = () => ir(i - 1); depois.onclick = () => ir(i + 1)
  d.onkeydown = (e) => { const p = { ArrowRight: 1, PageDown: 1, ' ': 1, ArrowLeft: -1, PageUp: -1 }[e.key]; if (p && !(e.key === ' ' && (e.target as Element).closest('button'))) { e.preventDefault(); ir(i + p) } }
  $('#q-pdf', d).onclick = () => print(); $('#q-sai', d).onclick = () => d.close()
  // Uma janela modal não se divide em páginas: para imprimir, os quadros vão para uma folha solta e depois voltam.
  const papel = el('<div class="papel"></div>'), imprime = () => { papel.append(...quadros.map((x) => x.q)); app.raiz.append(papel) }, voltaDoPapel = () => { $('.palco-q', d).append(...quadros.map((x) => x.q)); papel.remove() }
  const ouvir = (f: typeof addEventListener) => { f('resize', caber); f('beforeprint', imprime); f('afterprint', voltaDoPapel) }
  ouvir(addEventListener)
  d.onclose = () => { ouvir(removeEventListener); d.remove(); volta?.focus?.({ preventScroll: true }) }
  d.showModal(); quadros.forEach((x) => x.pintar()); ir(0); depois.focus()
}
