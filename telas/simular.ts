// Simular: mexe nas alavancas, vê o efeito até o caixa, busca uma meta e mede o risco. Nada muda na versão.
import { ALAVANCAS, aplicarCenario, buscarMeta, NEUTRO, type Alavanca, type Cenario, type Metrica } from '../src/dominio/cenario'
import { INCERTEZA_INICIAL, type ResultadoRisco } from '../src/dominio/risco'
import type { Plano } from '../src/dominio/plano'
import type { Premissas } from '../src/dominio/premissas'
import { reais } from '../src/analise/alertas'
import { fmt, lerNumero, semQuebra } from '../src/analise/format'
import { pode, versaoDeSimulacao } from '../src/gestao/gestao'
import { colunas, type Coluna } from '../design-system/graficos'
import { ic } from '../design-system/icones'
import { campo, el, esc, folha, natureza, seletor } from '../design-system/pecas'
import type { App } from './app'
import { $, arvore, calcularAte, difTexto, faixaDeRisco, impacto, mi, num, oQueMexe, regulador } from './blocos'
import { dif, valorDe } from './contas'
import { frase, novoId } from './regras'

/** Alcance e passo de cada regulador, na unidade que a pessoa lê. */
const ALCANCE: Record<Alavanca, [number, number]> = { trafego: [20, 1], tarifa: [4, 0.5], opex: [5, 0.5], dissidio: [5, 0.5], cdi: [0.5, 0.1], capex: [30, 5] }
const METRICAS: { v: Metrica; nome: string }[] = [{ v: 'DRE910', nome: 'EBITDA' }, { v: 'DRE100', nome: 'Receita' }, { v: 'DRE900', nome: 'Resultado líquido' }, { v: 'saldoFinal', nome: 'Caixa em dezembro' }]
const sufixo = (a: Alavanca) => (ALAVANCAS.find((x) => x.id === a)!.pontos ? ' pontos' : '%')
const comSinal = (v: number, a: Alavanca, dec: number) => `${v > 0 ? '+' : ''}${fmt(v * 100, dec)}${sufixo(a)}`

/** O mesmo plano dá sempre a mesma faixa: voltar à tela não recalcula. */
const riscos = new WeakMap<Premissas, Promise<ResultadoRisco>>()
/** Risco em segundo plano: mil recálculos não podem travar a tela. */
const emSegundoPlano = (premissas: unknown, anos: number, aoAvancar: (feitas: number) => void) => new Promise<ResultadoRisco>((ok, erro) => {
  const w = new Worker(new URL('../src/dominio/risco.worker.ts', import.meta.url), { type: 'module' }), fim = (f: () => void) => { w.terminate(); f() }
  w.onmessage = (m: MessageEvent<{ resultado?: ResultadoRisco; erro?: string; feitas?: number }>) => { const { resultado, erro: x, feitas } = m.data; if (feitas) aoAvancar(feitas); if (resultado) fim(() => ok(resultado)); else if (x) fim(() => erro(new Error(x))) }
  w.onerror = (x) => fim(() => erro(new Error(x.message || 'o cálculo em segundo plano falhou')))
  w.postMessage({ premissas, incerteza: INCERTEZA_INICIAL, rodadas: 1000, anos })
})

export function telaSimular(app: App, s: HTMLElement) {
  const { premissas: p, ano0, plano } = app.c, anos = Math.floor(plano.meses / 12)
  let ano = 0, base: Plano = calcularAte(p, 0)
  s.append(app.cabeca('Simular'))

  const q = el(`<div class="rm-painel simula"><div class="sub"><h2 class="t-destaque">E se a premissa mudar?</h2>${natureza('simulado')}<div id="s-ano"></div><button type="button" class="rm-bt neutro" id="s-volta" disabled>${ic('desfazer', 18)}Restaurar</button>${pode(app.u.perfil, 'abrirPlanejamento') ? `<button type="button" class="rm-bt" id="s-salva" disabled>${ic('salvar', 18)}Salvar como versão</button>` : ''}</div>
    <div class="g g3 regs"></div><div class="g g3 efeito" aria-live="polite"></div><div class="arvore"></div></div>`)
  s.append(q)
  const volta = $<HTMLButtonElement>('#s-volta', q), salva = q.querySelector<HTMLButtonElement>('#s-salva'), desenho = arvore($('.arvore', q), base, base, 0)
  const cenario = (): Cenario => ({ ...NEUTRO, ...Object.fromEntries(regs.map(([id, r]) => [id, r.valor() / 100])) })
  const simular = () => {
    const c = cenario(), mudou = Object.values(c).some(Boolean); volta.disabled = !mudou; if (salva) salva.disabled = !mudou
    const sim = mudou ? calcularAte(aplicarCenario(p, c), ano) : base, de = ano * 12
    app.simulado = sim; desenho.mudar(sim, base, ano)
    $('.efeito', q).innerHTML = (['DRE910', 'DRE900', 'saldoFinal'] as const).map((cod, i) => { const v = valorDe(sim, cod, de, de + 12), o = valorDe(base, cod, de, de + 12); return `<div class="rm-grupo${mudou && Math.abs(v - o) >= 0.5 ? ' mexeu' : ''}"><h3 class="t-rotulo t-2">${['EBITDA', 'Resultado líquido', 'Caixa em dezembro'][i]}<span class="so-largo"> de ${ano0 + ano}</span></h3><button type="button" class="rm-numero t-titulo" data-origem="${cod}" data-tipo="${mudou ? 'simulado' : 'orcado'}" data-de="${de}" data-fim="${de + 12}" aria-haspopup="dialog">${num(v)}</button>${mudou ? (Math.abs(v - o) < 0.5 ? '<p class="linha t-rotulo t-2">não muda</p>' : `<p class="linha">${Math.abs(dif(v, o)) >= 0.0005 && o > 0 ? difTexto(dif(v, o), true) : ''}<span class="t-rotulo t-2">${v > o ? '+' : '−'}${semQuebra(reais(Math.abs(v - o)))}</span></p>`) : '<p class="linha t-rotulo t-2"><span>orçado<span class="so-largo">, sem mudança</span></span></p>'}</div>` }).join('')
  }
  const regs = ALAVANCAS.map((a) => [a.id, regulador({ id: a.id, nome: a.rotulo, min: -ALCANCE[a.id][0], max: ALCANCE[a.id][0], passo: ALCANCE[a.id][1], sufixo: sufixo(a.id), aoMudar: simular })] as const)
  $('.regs', q).append(...regs.map(([, r]) => r.raiz))
  volta.onclick = () => { regs.forEach(([, r]) => r.por(0)); simular() }
  if (salva) salva.onclick = () => {
    const c = cenario(), feito = ALAVANCAS.filter((a) => c[a.id]).map((a) => `${a.rotulo.toLowerCase()} ${comSinal(c[a.id], a.id, ALCANCE[a.id][1] % 1 ? 1 : 0)}`)
    const f = folha('Salvar como versão', `<p>Cria uma cópia de ${esc(app.v.nome)} com ${esc(feito.join(', '))}. Ela começa em preparação e segue o caminho de aprovação.</p>`, app.raiz), n = campo({ rotulo: 'Nome da versão', valor: `${app.v.nome}, ${feito[0]}` }), b = el<HTMLButtonElement>(`<button type="button" class="rm-bt" style="justify-self:start">${ic('salvar', 18)}Criar versão</button>`)
    b.onclick = () => { if (!n.texto()) { n.erro('Dê um nome.'); return } try { const id = novoId(app.e), e = versaoDeSimulacao(app.e, app.v.id, id, n.texto(), app.u, { agora: app.agora(), premissas: aplicarCenario(p, c) }); f.close(); app.gravar(e, { quieto: true, recado: `${n.texto()} criada.` }); app.ir('versoes', id) } catch (x) { n.erro(frase(x)) } }
    f.lastElementChild!.append(n.raiz, b); n.entrada.select()
  }
  if (app.cenario) { for (const [id, r] of regs) r.por((app.cenario[id] ?? 0) * 100); app.cenario = undefined }
  simular()

  // Meta: o caminho inverso, do resultado para a premissa
  const meta = el(`<div class="rm-painel meta" data-superficie="azul"><h2 class="t-destaque">Quanto precisa mudar para chegar lá?</h2><div class="g g3" id="m-campos"></div><div id="m-saida" aria-live="polite"></div><div id="m-graf"></div></div>`), lado = el('<div class="g g2"></div>'), mexe = el('<div class="casca"></div>')
  let metrica: Metrica = 'DRE910', alavanca: Alavanca = 'trafego', grafMeta: ((n: Coluna[]) => void) | undefined
  const atual = () => { const r = base; return metrica === 'saldoFinal' ? r.resultado.fluxo.saldoFinal[ano * 12 + 11] : valorDe(r, metrica, ano * 12, ano * 12 + 12) }
  const redondo = () => fmt(Math.round((atual() + Math.abs(atual()) * 0.05) / 100) * 100)
  const alvo = campo({ rotulo: 'Chegar a', valor: redondo(), antes: 'R$', unidade: 'mil', numero: true, aoMudar: () => achar() })
  const achar = (): string | void => {
    const v = lerNumero(alvo.texto()), saida = $('#m-saida', meta)
    if (v === null) return 'Digite um número.'
    const r = buscarMeta(p, alavanca, metrica, ano, v), nome = ALAVANCAS.find((a) => a.id === alavanca)!.rotulo, m = METRICAS.find((x) => x.v === metrica)!.nome
    const pontos: Coluna[] = [{ rotulo: 'Como está', valor: atual(), natureza: 'projetado' }, { rotulo: r.atingida ? 'Com a mudança' : 'O mais perto', valor: r.resultado, base: v, natureza: 'projetado' }]
    if (grafMeta) grafMeta(pontos); else grafMeta = colunas($('#m-graf', meta), pontos, { fmt: mi, titulo: 'Resultado hoje e com a mudança', nomeBase: 'Meta', altura: 170 })
    saida.innerHTML = r.atingida ? `<p class="t-indicador">${comSinal(r.valor, alavanca, 2).replace(/(%| pontos)$/, '<span class="t-unidade">$1</span>')}</p><p class="t-rotulo">${esc(nome)}, para ${esc(m)} de ${semQuebra(reais(r.resultado))} em ${ano0 + ano}. Hoje o plano dá ${semQuebra(reais(atual()))}.</p>` : `<p class="t-titulo">Só com ${esc(nome.toLowerCase())} não chega</p><p class="t-rotulo">O mais perto é ${semQuebra(reais(r.resultado))}, com ${comSinal(r.valor, alavanca, 1)}.</p>`
  }
  const rotulado = (t: string, x: HTMLElement) => { const r = el(`<div class="rm-campo"><span class="t-rotulo">${t}</span></div>`); r.append(x); return r }
  $('#m-campos', meta).append(rotulado('Resultado', seletor({ rotulo: 'Resultado', opcoes: METRICAS, valor: metrica, aoMudar: (v) => { metrica = v as Metrica; alvo.por(redondo()); achar() } })), alvo.raiz, rotulado('Mexendo em', seletor({ rotulo: 'Mexendo em', opcoes: ALAVANCAS.map((a) => ({ v: a.id, nome: a.rotulo })), valor: alavanca, aoMudar: (v) => { alavanca = v as Alavanca; achar() } })))
  lado.append(meta, mexe)

  const calor = el('<div class="casca"></div>')
  const doAno = () => { base = calcularAte(p, ano); simular(); alvo.por(redondo()); achar(); const t = oQueMexe(p, ano); mexe.replaceChildren(t.raiz); t.pintar(); calor.replaceChildren(impacto(p, ano)) }
  if (anos > 1) $('#s-ano', q).append(seletor({ rotulo: 'Ano da simulação', icone: 'calendario', valor: '0', opcoes: Array.from({ length: anos }, (_, i) => ({ v: String(i), nome: String(ano0 + i) })), aoMudar: (v) => { ano = Number(v); doAno() } }))
  s.append(el('<div class="sub separa"><h2 class="t-destaque">Com o plano como está</h2><p class="t-2">A mudança feita acima não entra daqui para baixo.</p></div>'), lado)
  if (anos > 1) s.append(faixaDeRisco(ano0, 1000, (avanco) => { const r = riscos.get(p) ?? emSegundoPlano(p, Math.min(10, anos), avanco); riscos.set(p, r); r.catch(() => riscos.delete(p)); return r }))
  s.append(calor); doAno()
}
