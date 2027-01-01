// Analisar: a pessoa monta a pergunta em uma frase; a lista responde de relance e a linha tocada aparece no tempo.
import { DIMENSOES, type Dimensao, type Medida } from '../src/dominio/analise'
import { fmtPct, nomeMes, semQuebra } from '../src/analise/format'
import { reais } from '../src/analise/alertas'
import { baixarXlsx } from '../src/exportar/baixar'
import { colunas, intervalo } from '../design-system/graficos'
import { ic } from '../design-system/icones'
import { el, lida, medido, natureza, seletor, type LinhaLida } from '../design-system/pecas'
import type { App } from './app'
import { $, curtoEm, destacar, ligarAbre, mi } from './blocos'
import { nomeDe as nomeDaLinha } from './contas'
import { analisar, type Visao } from './regras'

const NOME: Partial<Record<Dimensao, string>> = { rubrica: 'tipo de custo', conta: 'conta', cc: 'centro de custo', praca: 'praça', canal: 'forma de cobrança' }
type Tempo = 'mes' | 'trimestre' | 'ano'
const TEMPO: Record<Tempo, string> = { mes: 'mês', trimestre: 'trimestre', ano: 'ano' }
const PRIMEIRAS = 8, POR_PAGINA = 300, NADA = '-', MAX_COLUNAS = 40
let medida: Medida = 'custo', linha: Dimensao = 'cc', dentro: Dimensao | typeof NADA = 'conta', tempo: Tempo = 'mes', ano = 0, visao: Visao = 'orcado'

export function telaAnalisar(app: App, s: HTMLElement) {
  const { c } = app, anos = Array.from({ length: Math.floor(c.plano.meses / 12) }, (_, i) => c.ano0 + i), ate = nomeMes(c.corte - 1)
  if (!c.macro) medida = 'custo'
  if (ano > 0 && !anos.includes(ano)) ano = 0
  // A pergunta fica na faixa de abertura e a resposta é a conclusão da tela.
  const topo = app.cabeca('Analisar', ''), resposta = $('.frase', topo), pergunta = el('<div class="frase-montada"></div>'), q = el('<article class="rm-painel rm-cartao" id="a-graf"></article>'); resposta.setAttribute('aria-live', 'polite'); topo.append(pergunta); s.append(topo, q)
  // O centro de custo vai sem o código na leitura; no Excel ele continua.
  const inteiro = (d: Dimensao, chave: string) => (d === 'rubrica' ? nomeDaLinha(chave) : chave), nomeDe = (d: Dimensao, chave: string) => inteiro(d, chave).replace(/^\d{4} (?=\D)/, '')
  let quantas = PRIMEIRAS

  const pintar = () => {
    const dims = DIMENSOES[medida].filter((d) => NOME[d])
    // Trocar de medida pode deixar para trás uma quebra que ela não tem.
    if (!dims.includes(linha)) linha = dims[0]
    if (dentro !== NADA && (!dims.includes(dentro) || dentro === linha)) dentro = dims.find((d) => d !== linha)!
    if (visao !== 'orcado') ano = 0
    if (tempo === 'ano' && ano !== -1) tempo = 'mes'
    const muda = (f: (v: string) => void) => (v: string) => { f(v); quantas = PRIMEIRAS; pintar() }, palavra = (t: string) => el(`<span>${t}</span>`), genero = medida === 'receita' ? 'a' : 'os'
    pergunta.replaceChildren(
      palavra('Quero ver'), ...(c.macro ? [seletor({ rotulo: 'O que somar', valor: medida, opcoes: [{ v: 'custo', nome: 'os custos' }, { v: 'receita', nome: 'a receita' }], aoMudar: muda((v) => { medida = v as Medida }) })] : [palavra('os seus custos')]),
      seletor({ rotulo: 'Orçado ou realizado', valor: visao, opcoes: [{ v: 'orcado', nome: `orçad${genero}` }, { v: 'real', nome: `realizad${genero} até ${ate}` }, { v: 'dif', nome: `longe do orçado até ${ate}` }], aoMudar: muda((v) => { visao = v as Visao }) }),
      palavra('por'), seletor({ rotulo: 'Dividir por', valor: linha, opcoes: dims.map((d) => ({ v: d, nome: NOME[d]! })), aoMudar: muda((v) => { linha = v as Dimensao }) }),
      palavra('e, dentro, por'), seletor({ rotulo: 'Abrir em', valor: dentro, opcoes: [{ v: NADA, nome: 'nada mais' }, ...dims.filter((d) => d !== linha).map((d) => ({ v: d, nome: NOME[d]! }))], aoMudar: muda((v) => { dentro = v as Dimensao }) }),
      palavra('em'), visao !== 'orcado' ? palavra(String(c.ano0)) : seletor({ rotulo: 'Ano', icone: 'calendario', valor: String(ano || c.ano0), opcoes: [...anos.map((a) => ({ v: String(a), nome: String(a) })), { v: '-1', nome: `todos os ${anos.length} anos` }].slice(0, anos.length > 1 ? undefined : 1), aoMudar: muda((v) => { ano = Number(v); if (ano === -1) tempo = 'ano' }) }))
    responder()
  }
  const responder = () => {
    const doAno = visao !== 'orcado' ? c.ano0 : ano === -1 ? null : ano || c.ano0, linhas = [linha, ...(dentro === NADA ? [] : [dentro])], t = analisar(c, { medida, linhas, coluna: tempo, ano: doAno, visao }), dif = visao === 'dif'
    if (!t.linhas.length) { resposta.textContent = `Nada para somar em ${doAno ?? 'nenhum ano'}`; q.innerHTML = `<div class="rm-vazio">${ic('semdados', 32)}<p>Escolha outro ano ou outra quebra.</p></div>`; return }
    const grupos = new Map<string, { valores: number[]; total: number; filhas: typeof t.linhas }>()
    for (const l of t.linhas) { const g = grupos.get(l.chaves[0]) ?? { valores: t.colunas.map(() => 0), total: 0, filhas: [] }; l.valores.forEach((v, i) => { g.valores[i] += v }); g.total += l.total; if (dentro !== NADA) g.filhas.push(l); grupos.set(l.chaves[0], g) }
    const tam = (x: { total: number }) => (dif ? Math.abs(x.total) : x.total), lista = [...grupos].sort((a, b) => tam(b[1]) - tam(a[1])), maior = lista[0], nome = nomeDe(linha, maior[0]), quando = visao !== 'orcado' ? `até ${ate} de ${c.ano0}` : doAno ? `em ${doAno}` : `em ${anos.length} anos`
    // Na diferença o que interessa é o lado ruim: custo que passou ou receita que faltou.
    const lado = medida === 'custo' ? 1 : -1, ruim = lista.reduce((a, b) => (b[1].total * lado > a[1].total * lado ? b : a)), longe = (v: number) => `${semQuebra(reais(Math.abs(v)))} ${v > 0 ? 'acima' : 'abaixo'} do orçado`, como = visao === 'orcado' ? ' orçados' : ' realizados'
    const manchete = dif ? (ruim[1].total * lado < 0.5 ? `Nada ${medida === 'custo' ? 'passou' : 'ficou abaixo'} do orçado ${quando}` : `${nomeDe(linha, ruim[0])}: ${longe(ruim[1].total)} ${quando}`) : lista.length === 1 ? `${nome}: ${semQuebra(reais(t.total))}${como} ${quando}` : `${nome} é o maior: ${semQuebra(reais(maior[1].total))} de ${semQuebra(reais(t.total))}${como} ${quando}`
    resposta.innerHTML = destacar(manchete, medida === 'custo')

    // No orçado do ano em curso, o contorno já vai cheio até onde se realizou.
    const jaFoi = visao === 'orcado' && doAno === c.ano0 ? analisar(c, { medida, linhas, coluna: null, ano: c.ano0, visao: 'real' }) : null, feito = (v: number, ...chaves: string[]) => (jaFoi && v ? jaFoi.linhas.filter((l) => chaves.every((k, i) => l.chaves[i] === k)).reduce((x, l) => x + l.total, 0) / v : undefined)
    const mx = Math.max(1, ...lista.map(([, g]) => Math.abs(g.total))), series = new Map<string, { nome: string; valores: number[] }>([['', { nome: medida === 'receita' ? 'Receita' : c.macro ? 'Custos' : 'Seus custos', valores: t.totais }]])
    const celulas = (v: number, cheio?: number) => (dif ? [medido(Math.abs(v) / mx, v * lado > 0 ? 'ruim' : 'bom', Math.abs(v) < 0.5 ? 'igual' : `${v > 0 ? '+' : ''}${mi(v)}`)] : [medido(v / mx, visao === 'real' ? 'real' : 'orcado', mi(v), cheio), fmtPct(v / t.total)])
    const corpo: LinhaLida[] = [{ nome: 'Total', forte: true, attr: 'data-k=""', celulas: dif ? [medido(0, 'neutro', `${t.total >= 0.5 ? '+' : ''}${mi(t.total)}`)] : [medido(0, 'neutro', mi(t.total)), '100%'] }]
    lista.slice(0, quantas).forEach(([n, g], i) => {
      series.set(String(i), { nome: nomeDe(linha, n), valores: g.valores })
      corpo.push({ nome: nomeDe(linha, n), attr: `data-k="${i}"`, abre: g.filhas.length ? `g${i}` : undefined, celulas: celulas(g.total, feito(g.total, n)) })
      if (dentro !== NADA) [...g.filhas].sort((a, b) => tam(b) - tam(a)).forEach((l, j) => { series.set(`${i}.${j}`, { nome: nomeDe(dentro as Dimensao, l.chaves[1]), valores: l.valores }); corpo.push({ nome: nomeDe(dentro as Dimensao, l.chaves[1]), pai: `g${i}`, attr: `data-k="${i}.${j}"`, celulas: celulas(l.total, feito(l.total, n, l.chaves[1])) }) })
    })
    q.innerHTML = `<header><div><h3>${dif ? `Diferença do orçado por ${NOME[linha]}` : `${medida === 'receita' ? 'Receita' : 'Custos'} por ${NOME[linha]}`}</h3></div><button type="button" class="rm-bt neutro pequeno" id="a-xlsx">${ic('baixar', 16)}Excel</button></header>
      <div class="comando meio"><div class="lista"><div class="rm-rola">${lida(dif ? ['', 'Diferença do orçado'] : ['', `${visao === 'real' ? '' : natureza('orcado')}${visao === 'real' || jaFoi ? natureza('real') : ''}`, 'Parte'], corpo)}</div></div><div class="heroi-claro"><div class="alto"><h3 class="t-destaque" aria-live="polite"></h3><div id="a-tempo"></div></div><div class="graf"></div><p class="t-legenda t-2"></p></div></div>`
    if (lista.length > quantas) { const b = el<HTMLButtonElement>(`<button type="button" class="rm-bt neutro pequeno" style="margin-top:12px">Mostrar mais ${Math.min(POR_PAGINA, lista.length - quantas)}</button>`); b.onclick = () => { quantas += POR_PAGINA; responder() }; $('.lista', q).append(b) }
    const tempos: Tempo[] = ano === -1 && visao === 'orcado' ? ['ano', 'trimestre', 'mes'] : ['mes', 'trimestre']
    $('#a-tempo', q).append(seletor({ rotulo: 'Ver por', valor: tempo, opcoes: tempos.map((v) => ({ v, nome: `Por ${TEMPO[v]}` })), aoMudar: (v) => { tempo = v as Tempo; responder() } }))
    const mostrar = (k: string) => {
      const x = series.get(k)!, e = curtoEm(x.valores), titulo = `${x.nome} por ${TEMPO[tempo]}`, lugar = el('<div class="graf"></div>'), sinal = (v: number) => `${dif && v >= 0.05 ? '+' : ''}${e.fmt(v)}`
      q.querySelectorAll<HTMLElement>('[data-k]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === k)))
      $('.heroi-claro h3', q).textContent = titulo; $('.heroi-claro p', q).textContent = e.nome; $('.graf', q).replaceWith(lugar)
      if (x.valores.length > MAX_COLUNAS) intervalo(lugar, { rotulos: t.colunas, valores: x.valores, corte: 0, fmt: mi, eixo: mi, titulo }, [0, x.valores.length - 1])
      else colunas(lugar, x.valores.map((valor, i) => ({ rotulo: t.colunas[i].replace(/\/\d\d$/, doAno ? '' : '$&'), valor, natureza: visao === 'real' ? 'real' : 'orcado', ...(dif ? { bom: valor * lado <= 0 } : {}) })), { fmt: sinal, titulo, nomeBase: '', altura: 300 })
    }
    ligarAbre(q); q.onclick = (ev) => { const b = (ev.target as Element).closest<HTMLElement>('[data-k]'); if (b) mostrar(b.dataset.k!) }; mostrar('')
    $('#a-xlsx', q).onclick = () => app.tentar(() => baixarXlsx(`analise-${medida}-${visao}-${doAno ?? 'todos'}.xlsx`, [{ nome: 'Análise', linhas: [[...linhas.map((d) => NOME[d]!), ...t.colunas, 'Total (R$ mil)'], ...t.linhas.map((l) => [...l.chaves.map((k, i) => inteiro(linhas[i], k)), ...l.valores, l.total])] }]))
  }
  pintar()
}
