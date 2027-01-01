// Premissas: cada valor que alimenta o plano. Muda no lugar, recalcula na hora, mostra o efeito e oferece Desfazer.
import { calcularPlano } from '../src/dominio/plano'
import type { Premissas } from '../src/dominio/premissas'
import { reais } from '../src/analise/alertas'
import { anoMesLegivel, fmt, lerNumero, nomeMes, semQuebra } from '../src/analise/format'
import { desfazerAlteracao, pode } from '../src/gestao/gestao'
import { ic } from '../design-system/icones'
import { abas, campo, el, esc, folha, seletor, situacao } from '../design-system/pecas'
import type { App } from './app'
import { $, num } from './blocos'
import { valorDe, type Contas } from './contas'
import { camposDe, frase, gravarPremissas, GRUPOS, mediaDaConta, mudarCampo, nomeCC, orcarConta, textoDo, trava, type Campo, type Grupo } from './regras'

const soma = (v: readonly number[]) => v.reduce((a, b) => a + b, 0)
const dosCentros = (c: Contas) => soma(c.plano.detalheCustos.filter((d) => c.ccs.includes(d.cc)).map((d) => soma(d.valores.slice(0, 12))))
const muda = (nome: string, v: number) => (Math.abs(v) < 0.5 ? '' : `${nome} ${v > 0 ? 'sobe' : 'cai'} ${semQuebra(reais(Math.abs(v)))}`)
/** O que a mudança fez: no 1º ano, e só se ele não mexeu, no plano inteiro. */
function efeito(a: Contas, b: Contas): string {
  if (!a.macro) return muda(`o custo dos seus centros em ${a.ano0}`, dosCentros(b) - dosCentros(a)) || `o custo de ${a.ano0} não muda`
  const d = (cod: string, de: number, fim: number) => valorDe(b.plano, cod, de, fim) - valorDe(a.plano, cod, de, fim), n = a.plano.meses, junta = (x: string[]) => x.filter(Boolean).join(' e ')
  return junta([muda(`EBITDA de ${a.ano0}`, d('DRE910', 0, 12)), muda('caixa de dezembro', d('saldoFinal', 0, 12))]) || (junta([muda(`EBITDA em ${n / 12} anos`, d('DRE910', 0, n)), muda('caixa final', d('saldoFinal', 0, n))]) || 'nenhum resultado muda')
}

let grupo: Grupo = 'receita'
export function telaPremissas(app: App, s: HTMLElement) {
  const area = app.u.perfil === 'areas', grupos = (Object.keys(GRUPOS) as Grupo[]).filter((g) => !area || g === 'pessoas' || g === 'custos'), visivel = (cc?: string) => !cc || app.c.ccs.includes(cc)
  if (!grupos.includes(grupo)) grupo = grupos[0]
  s.append(app.cabeca('Premissas'))

  const p = el(`<div class="rm-painel premissas"><div class="sub dem"><div id="p-grupos"></div><dl class="saldo" aria-live="polite"></dl></div><div id="p-trava"></div></div>`), corpo = el('<div class="g" id="p-corpo"></div>')
  const resumo = () => { const c = app.c; $('.saldo', p).innerHTML = (area ? [[`Seus centros em ${c.ano0}`, dosCentros(c)]] : [[`EBITDA de ${c.ano0}`, valorDe(c.plano, 'DRE910', 0, 12)], ['Caixa em dezembro', valorDe(c.plano, 'saldoFinal', 0, 12)]] as const).map(([n, v]) => `<div><dt>${n}</dt><dd>${num(v as number)}</dd></div>`).join('') }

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
    return k.raiz
  }
  const mesDoReajuste = (c: Campo) => { const r = el(`<div class="rm-campo linha-campo"><span class="nome">${esc(c.nome)}</span></div>`); r.append(seletor({ rotulo: c.nome, valor: String(c.ler(app.v.premissas)), travado: !!motivoDe(c), opcoes: Array.from({ length: 12 }, (_, i) => ({ v: String(i + 1), nome: nomeMes(i) })), aoMudar: (v) => app.tentar(() => { const q = app.v.premissas, r2 = mudarCampo(q, c, v); gravar(r2.premissas, undefined, c.nome, nomeMes(c.ler(q) - 1), nomeMes(Number(v) - 1), true) }) })); return r }
  const bloco = (nome: string, cs: Campo[]) => { const b = el(`<div class="rm-painel"><h2 class="t-destaque">${esc(nome)}</h2><div class="campos"></div></div>`); $('.campos', b).append(...cs.map((c) => (c.id === 'mesReajuste' ? mesDoReajuste(c) : entrada(c, 'linha-campo')))); return b }
  /** Tabela com campos nas células; cada célula recebe um elemento pronto ou texto. */
  const tabela = (titulo: string, cab: string[], linhas: (string | HTMLElement)[][], nota = '') => {
    const t = el(`<div class="rm-painel"><h2 class="t-destaque">${esc(titulo)}</h2><div class="rm-rola"><table class="rm-tabela editavel"><thead><tr>${cab.map((x) => `<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody></tbody></table></div>${nota ? `<p class="t-legenda t-2">${esc(nota)}</p>` : ''}</div>`)
    $('tbody', t).append(...linhas.map((l) => { const r = document.createElement('tr'); l.forEach((x, i) => { const q = document.createElement(i ? 'td' : 'th'); if (!i) q.scope = 'row'; q.append(x); r.append(q) }); return r }))
    return t
  }

  /** Os 12 meses de uma conta: vazio segue a média. */
  const porMes = (id: string) => {
    const l = app.v.premissas.opex.find((x) => x.id === id)!, media = mediaDaConta(l), motivo = motivoDe({ grupo: 'custos', cc: l.cc, lanca: true }), limite = app.v.premissas.limiteDesvioOpex ?? 0.2
    const f = folha(l.nome, `<div><p class="t-indicador">${num(media)}</p><p class="t-rotulo t-2">Média por mês, com reajuste de ${fmt(l.indice * 100, 1)}%. ${esc(nomeCC(l.cc))}</p></div>${motivo ? `<p class="linha t-rotulo">${situacao('bloqueado')}${esc(motivo)}</p>` : ''}<div class="g meses"></div><div class="bloco" id="por-mes"></div>`, app.raiz)
    const ms = Array.from({ length: 12 }, (_, i) => campo({ rotulo: nomeMes(i), valor: l.manual?.[i] == null ? '' : fmt(l.manual[i], l.manual[i]! % 1 ? 1 : 0), dica: fmt(media), numero: true, travado: !!motivo })), j = campo({ rotulo: 'Justificativa', dica: `Obrigatória acima de ${fmt(limite * 100)}% da média`, valor: l.justificativa ?? '', linhas: 2, travado: !!motivo })
    $('.meses', f).append(...ms.map((m) => m.raiz)); $('#por-mes', f).append(j.raiz)
    if (motivo) return
    const b = el<HTMLButtonElement>(`<button type="button" class="rm-bt">${ic('salvar', 18)}Gravar</button>`), limpa = el<HTMLButtonElement>('<button type="button" class="rm-bt neutro">Voltar todos para a média</button>'), pe = el('<div class="linha"></div>')
    limpa.onclick = () => { ms.forEach((m) => m.por('')); j.por('') }
    b.onclick = () => {
      const vs = ms.map((m) => (m.texto() ? lerNumero(m.texto()) : undefined)), ruim = vs.indexOf(null)
      ms.forEach((m) => m.erro()); j.erro()
      if (ruim >= 0) { ms[ruim].erro('Número inválido.'); ms[ruim].entrada.focus(); return }
      try {
        const q = app.v.premissas, n = orcarConta(q, id, vs.map((v) => v ?? null), j.texto()), ano = (x: Premissas) => soma(calcularPlano({ ...x, meses: 12 }).detalheCustos.find((d) => d.conta === l.conta && d.cc === l.cc)!.valores)
        const [a, d] = [ano(q), ano(n)]; gravarPremissas(app.e, app.v, app.u, l.cc, { agora: app.agora(), premissas: n, descricao: l.nome, antes: '', depois: '' })
        f.close(); gravar(n, l.cc, l.nome, semQuebra(reais(a)), semQuebra(reais(d)), false)
      } catch (x) { j.erro(frase(x)); j.entrada.focus() }
    }
    pe.append(b, limpa); $('#por-mes', f).append(pe)
  }

  const pintar = () => {
    const q = app.v.premissas, cs = camposDe(q).filter((c) => c.grupo === grupo && visivel(c.cc)), por = (id: string) => cs.find((c) => c.id === id)!, blocos = (nomes: string[]) => nomes.map((n) => bloco(n, cs.filter((c) => c.bloco === n)))
    const motivo = motivoDe({ grupo, cc: app.c.ccs[0], lanca: area })
    $('#p-trava', p).replaceChildren(...(motivo ? [el(`<p class="linha trava">${situacao('bloqueado')}<span>${esc(motivo)}</span></p>`)] : []))
    if (motivo && pode(app.u.perfil, 'abrirPlanejamento') && app.v.situacao === 'Aprovada') { const b = el<HTMLButtonElement>('<button type="button" class="rm-bt secundario pequeno">Criar nova versão</button>'); b.onclick = () => app.ir('versoes'); $('.trava', p).append(b) }
    corpo.replaceChildren(); corpo.className = 'g'
    if (grupo === 'pessoas') {
      const eq = q.folha.linhas.map((l, i) => ({ l, i })).filter(({ l }) => visivel(l.cc)), ate = app.c.plano.detalheCustos.filter((d) => d.rubrica === 'DRE211' && visivel(d.cc))
      corpo.append(tabela('Equipe', ['Função', 'Centro de custo', 'Quantidade', 'Salário', 'Benefícios'], eq.map(({ l, i }) => [`${l.funcao}, ${l.nivel.toLowerCase()}`, nomeCC(l.cc), ...['quantidade', 'salario', 'beneficios'].map((k) => entrada(por(`equipe:${i}:${k}`), 'celula'))]), `Folha de ${app.c.ano0} com encargos: ${semQuebra(reais(soma(ate.map((d) => soma(d.valores.slice(0, 12))))))}. Salário e benefício são por pessoa e por mês.`))
      if (!area) corpo.append(...blocos(['Regras da folha']))
    } else if (grupo === 'custos') {
      const linhas = q.opex.filter((l) => visivel(l.cc)), det = new Map(app.c.plano.detalheCustos.map((d) => [`${d.conta}/${d.cc}`, soma(d.valores.slice(0, 12))]))
      corpo.append(tabela('Contas', ['Conta', 'Centro de custo', 'Média por mês', 'Reajuste por ano', `Orçado em ${app.c.ano0}`, ''], linhas.map((l) => {
        const b = el<HTMLButtonElement>(`<button type="button" class="rm-bt neutro pequeno" aria-label="Orçar ${esc(l.nome)} por mês">${ic('calendario', 16)}Por mês</button>`), dig = l.manual?.slice(0, 12).some((v) => v != null)
        b.onclick = () => porMes(l.id)
        return [l.nome, nomeCC(l.cc), l.regra ? 'Parte da receita' : fmt(mediaDaConta(l)), area ? `${fmt((l.regra?.pct ?? l.indice) * 100, 1)}%` : entrada(por(`${l.regra ? 'regra' : 'indice'}:${l.id}`), 'celula'), `${fmt(det.get(`${l.conta}/${l.cc}`) ?? 0)}${dig ? ' *' : ''}`, l.regra ? '' : b]
      }), `Valores em R$ mil.${linhas.some((l) => l.manual?.slice(0, 12).some((v) => v != null)) ? ' * Tem mês digitado no lugar da média.' : ''}`))
    } else if (grupo === 'obras') {
      corpo.append(tabela('Investimentos', ['Obra', 'Entra em operação', 'Valor', 'Depreciação por ano'], q.investimentos.map((x) => [x.classe, anoMesLegivel(x.entradaOperacao), entrada(por(`obra:${x.classe}`), 'celula'), entrada(por(`taxa:${x.classe}`), 'celula')]), 'Mudar o valor redistribui as parcelas na mesma proporção.'), ...blocos(['Bens existentes']))
    } else { const nomes = [...new Set(cs.map((c) => c.bloco))]; corpo.className = 'g g3 lado'; corpo.append(...blocos(nomes)) }
  }
  $('#p-grupos', p).append(abas(grupos.map((g) => ({ v: g, nome: GRUPOS[g] })), { rotulo: 'Grupo de premissas', valor: grupo, aoMudar: (g) => { grupo = g as Grupo; pintar() } }))
  s.append(p, corpo); resumo(); pintar()
}
