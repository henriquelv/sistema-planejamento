// Assistente do plano: entende perguntas comuns em português e responde com os números calculados aqui.
// Não usa modelo de linguagem nem serviço externo: cada resposta sai do motor, então nunca inventa um valor.
import { ALAVANCAS, aplicarCenario, buscarMeta, NEUTRO, type Alavanca, type Cenario, type Metrica } from '../dominio/cenario'
import { calcularPlano, chaveCusto, type Plano } from '../dominio/plano'
import { NOME_CC } from '../dominio/usuarios'
import { anosDe } from '../engine/longoprazo'
import { acompanhar, avaliarAlertas, reais, serieMetrica } from './alertas'
import type { Etapa } from './tipos'
import { fmt, fmtPct, mesCurto } from './format'
import { GLOSSARIO } from './glossario'
import { marcosDaConcessao } from './marcos'
import { ponteEbitda, resumoAnual } from './pontes'
import type { RegraAlerta } from '../gestao/gestao'
import type { Tela } from './tipos'

export interface ContextoAssistente { plano: Plano; real: Plano; mesCorte: number; macro: boolean; ccs: readonly string[]; alertas: readonly RegraAlerta[]; telas: { id: Tela; rotulo: string }[] }
export interface Resposta {
  texto: string
  tabela?: { cab: string[]; linhas: string[][] }
  grafico?: { nome: string; rotulos: string[]; valores: number[]; formato: Formato; foco?: number[] }
  etapas?: Etapa[]
  tela?: Tela
  /** A mudança que foi testada, para o simulador abrir já com ela. */
  cenario?: Partial<Cenario>
  /** Como o número foi obtido, em uma frase. */
  como?: string
  sugestoes: string[]
  naoEntendi?: boolean
}
type Formato = 'moeda' | 'pct' | 'vezes' | 'tarifa' | 'veiculos'

export const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export const mostrar = (v: number, f: Formato) => (f === 'pct' ? fmtPct(v) : f === 'vezes' ? `${fmt(v, 2)} vezes` : f === 'tarifa' ? `R$ ${fmt(v, 2)}` : f === 'veiculos' ? `${fmt(v)} veículos por dia` : reais(v))

interface Medida { nome: string; padrao: RegExp; formato: Formato; tela: Tela; serie: (p: Plano) => number[]; estoque?: boolean; genero?: 'a'; alvo?: Metrica }
const linha = (cod: string) => (p: Plano) => anosDe(p.resultado.dre[cod], 'soma')
const semNulo = (s: (number | null)[]) => s.map((v) => v ?? 0)
// A ordem importa: o nome mais específico vem antes ("margem ebitda" antes de "ebitda").
const MEDIDAS: Medida[] = [
  { nome: 'margem EBITDA', padrao: /\bmargem\b/, formato: 'pct', tela: 'dre', serie: (p) => semNulo(serieMetrica(p, 'margem')), genero: 'a', estoque: true },
  { nome: 'dívida líquida sobre EBITDA', padrao: /alavancagem|divida (liquida )?(sobre|\/|por) ?(o )?ebitda/, formato: 'vezes', tela: 'divida', serie: (p) => semNulo(serieMetrica(p, 'dividaEbitda')), genero: 'a', estoque: true },
  { nome: 'EBITDA', padrao: /\bebitda\b|geracao operacional/, formato: 'moeda', tela: 'dre', serie: linha('DRE910'), alvo: 'DRE910' },
  { nome: 'receita líquida', padrao: /receita liquida/, formato: 'moeda', tela: 'dre', serie: (p) => resumoAnual(p).liquida, genero: 'a' },
  { nome: 'captação sugerida', padrao: /captac|\bcaptar|\bemprestar/, formato: 'moeda', tela: 'divida', serie: (p) => anosDe(p.resultado.captacaoAutomatica, 'soma'), genero: 'a' },
  { nome: 'receita', padrao: /\breceitas?\b|faturamento|arrecada/, formato: 'moeda', tela: 'receita', serie: linha('DRE100'), genero: 'a', alvo: 'DRE100' },
  { nome: 'resultado líquido', padrao: /\blucro|resultado( liquido)?\b|prejuizo/, formato: 'moeda', tela: 'dre', serie: linha('DRE900'), alvo: 'DRE900' },
  { nome: 'caixa de dezembro', padrao: /\bcaixa\b|\bsaldo\b/, formato: 'moeda', tela: 'fluxo', serie: (p) => resumoAnual(p).caixa, estoque: true, alvo: 'saldoFinal' },
  { nome: 'dívida', padrao: /\bdividas?\b|emprestimos?|financiamentos?/, formato: 'moeda', tela: 'divida', serie: (p) => anosDe(p.resultado.balanco.emprestimos, 'ultimo'), genero: 'a', estoque: true },
  { nome: 'folha', padrao: /\bfolha\b|pessoal|salarios?|mao de obra/, formato: 'moeda', tela: 'folha', serie: linha('DRE211'), genero: 'a' },
  { nome: 'investimento', padrao: /investiment|\bcapex\b|\bobras?\b/, formato: 'moeda', tela: 'capex', serie: (p) => resumoAnual(p).invest },
  { nome: 'dividendo', padrao: /dividendos?/, formato: 'moeda', tela: 'fluxo', serie: (p) => resumoAnual(p).dividendos },
  { nome: 'imposto sobre o lucro', padrao: /\bir\b|csll|imposto de renda/, formato: 'moeda', tela: 'fluxo', serie: (p) => resumoAnual(p).ir },
  { nome: 'tributo sobre a receita', padrao: /tributos?|impostos?|\biss\b|\bcbs\b/, formato: 'moeda', tela: 'dre', serie: linha('DRE130') },
  { nome: 'juros e amortização', padrao: /\bjuros\b|amortizacao|servico da divida/, formato: 'moeda', tela: 'divida', serie: (p) => resumoAnual(p).servico },
  { nome: 'Opex', padrao: /\bopex\b|operacao e manutencao/, formato: 'moeda', tela: 'opex', serie: (p) => resumoAnual(p).operacao },
  { nome: 'custo total', padrao: /\bcustos?\b|\bgastos?\b|despesas?/, formato: 'moeda', tela: 'opex', serie: linha('DRE200') },
  { nome: 'tarifa leve', padrao: /\btarifas?\b|pedagio/, formato: 'tarifa', tela: 'receita', serie: (p) => anosDe(p.tarifaLeve, 'ultimo'), genero: 'a', estoque: true },
  { nome: 'tráfego', padrao: /trafego|veiculos?|\bvdm\b|movimento/, formato: 'veiculos', tela: 'receita', serie: (p) => resumoAnual(p).vdm, estoque: true },
]
const ALAV: [Alavanca, RegExp][] = [['trafego', /trafego|veiculos?|movimento|\bvdm\b/], ['tarifa', /tarifa|reajuste/], ['capex', /\bobras?\b|investiment|capex/], ['dissidio', /dissidio|salarios?|folha/], ['cdi', /\bcdi\b|juros/], ['opex', /opex|inflacao|custos?|despesas?|gastos?/]]

/** Lê "R$ 80 milhões", "1,2 bi" ou "500 mil" e devolve em R$ mil. Sem unidade não arrisca. */
export function lerValor(t: string): number | null {
  const m = /(\d+(?:\.\d{3})*(?:,\d+)?|\d+(?:\.\d+)?)\s*(milhoes|milhao|mi|bilhoes|bilhao|bi|mil)\b/.exec(t)
  if (!m) return null
  const n = m[1].includes(',') ? Number(m[1].replace(/\./g, '').replace(',', '.')) : /^\d+(\.\d{3})+$/.test(m[1]) ? Number(m[1].replace(/\./g, '')) : Number(m[1])
  return n * (m[2].startsWith('mil') && m[2] !== 'mil' ? 1e3 : m[2] === 'mi' ? 1e3 : m[2].startsWith('bi') ? 1e6 : 1)
}
const lerPct = (t: string) => { const m = /(\d+(?:[.,]\d+)?)\s*(%|por ?cento|pontos?)/.exec(t); return m ? Number(m[1].replace(',', '.')) / 100 : null }

/** Só sugere anos que a versão aberta tem. */
export const sugestoesDoPlano = (p: Plano) => {
  const a0 = p.premissas.anoInicial, n = Math.floor(p.meses / 12)
  return ['O que merece atenção agora?', `Quanto é o EBITDA de ${a0 + Math.min(3, n - 1)}?`, 'E se o tráfego cair 10%?', ...(n > 1 ? [`Por que o EBITDA muda em ${a0 + 1}?`] : []), 'Quais são os maiores custos?', 'Quando vamos precisar captar?']
}
export const SUGESTOES_AREA = ['O que merece atenção agora?', 'Quais são os maiores custos?', 'Onde gastamos mais do que o orçado?', 'O que é Opex?']

export function responder(pergunta: string, c: ContextoAssistente): Resposta {
  const t = ` ${semAcento(pergunta).replace(/[?!;]/g, ' ').replace(/\s+/g, ' ').trim()} `
  const p = c.plano, a0 = p.premissas.anoInicial, anos = Math.floor(p.meses / 12), aN = a0 + anos - 1, rot = Array.from({ length: anos }, (_, i) => String(a0 + i))
  const citados = [...t.matchAll(/\b(20\d\d)\b/g)].map((m) => Number(m[1])), dentro = citados.filter((y) => y >= a0 && y <= aN)
  const sugestoes = c.macro ? sugestoesDoPlano(c.plano) : SUGESTOES_AREA
  const medida = MEDIDAS.find((m) => m.padrao.test(t)), ate = mesCurto(c.mesCorte - 1, a0)
  const barrado = (): Resposta => ({ texto: 'Seu perfil não consulta os demonstrativos da empresa. Posso responder sobre os custos dos seus centros de custo.', sugestoes: SUGESTOES_AREA })

  if (t.trim().length < 2) return { texto: 'Escreva uma pergunta, por exemplo: quais são os maiores custos?', sugestoes, naoEntendi: true }

  // O que é um termo
  if (/o que (e|significa|quer dizer)|significado|explique o termo/.test(t)) {
    const termo = [...GLOSSARIO].sort((x, y) => y[0].length - x[0].length).find(([g]) => new RegExp(`(?<![a-z0-9])${semAcento(g).replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}(?![a-z0-9])`).test(t))
    if (termo) return { texto: `${termo[0]}: ${termo[1]}`, sugestoes }
  }
  // Abrir uma tela
  if (/\b(abrir|abra|ir para|mostre a tela|va para)\b/.test(t)) {
    const alvo = [...c.telas].sort((x, y) => y.rotulo.length - x.rotulo.length).find((x) => t.includes(semAcento(x.rotulo)))
    if (alvo) return { texto: `A tela ${alvo.rotulo} está no botão abaixo.`, tela: alvo.id, sugestoes }
  }
  if (citados.length && !dentro.length) return { texto: `Este plano vai de ${a0} a ${aN}. Não tenho números de ${citados.join(' e ')}.`, sugestoes }

  // E se...
  const alav = ALAV.find(([, r]) => r.test(t)), pct = lerPct(t)
  if (/\be se\b|^ se\b|simul/.test(t) && alav) {
    if (!c.macro) return barrado()
    const a = ALAVANCAS.find((x) => x.id === alav[0])!
    if (pct === null) return { texto: `De quanto seria a mudança? Escreva, por exemplo: e se ${a.rotulo.toLowerCase()} cair 10%?`, sugestoes, naoEntendi: true }
    const cai = /\b(cair|cai|caia|queda|reduz\w*|diminu\w*|baix\w*|menos|menor|perder)\b/.test(t), pedido = cai ? -pct : pct, v = Math.min(a.max, Math.max(a.min, pedido))
    const novo = calcularPlano(aplicarCenario(p.premissas, { ...NEUTRO, [a.id]: v })), i = (dentro[0] ?? a0) - a0
    const linhas = (['DRE100', 'DRE910', 'DRE900'] as const).map((cod, k) => [['Receita', 'EBITDA', 'Resultado líquido'][k], anosDe(p.resultado.dre[cod], 'soma')[i], anosDe(novo.resultado.dre[cod], 'soma')[i]] as const)
    const cap = [p, novo].map((x) => anosDe(x.resultado.captacaoAutomatica, 'soma').reduce((s, k) => s + k, 0)), de = linhas[1][1], para = linhas[1][2]
    const quanto = a.pontos ? `${fmt(Math.abs(v) * 100, v * 100 % 1 ? 1 : 0)} ${Math.abs(v) === 0.01 ? 'ponto' : 'pontos'}` : fmtPct(Math.abs(v), v * 100 % 1 ? 1 : 0)
    const limite = v !== pedido ? ` O pedido passava do limite do simulador, usei ${quanto}.` : ''
    return {
      texto: `Com ${a.rotulo.toLowerCase()} ${quanto} ${v < 0 ? 'menor' : 'maior'}, o EBITDA de ${a0 + i} vai de ${reais(de)} para ${reais(para)}${de ? ` (${para >= de ? '+' : '−'}${fmtPct(Math.abs(para / de - 1))})` : ''}. ${Math.abs(cap[1] - cap[0]) < 0.5 ? 'A captação sugerida não muda.' : `A captação sugerida no horizonte vai de ${reais(cap[0])} para ${reais(cap[1])}.`}${limite}`,
      tabela: { cab: [String(a0 + i), 'Plano', 'Cenário', 'Diferença'], linhas: linhas.map(([n, x, y]) => [n, reais(x), reais(y), `${y >= x ? '+' : '−'}${reais(Math.abs(y - x))}`]) },
      etapas: [{ rotulo: 'EBITDA do plano', valor: de, total: true }, { rotulo: a.rotulo, valor: para - de }, { rotulo: 'EBITDA do cenário', valor: para, total: true }],
      como: 'Recalculei o plano inteiro com essa única mudança. A versão de origem não foi alterada.', tela: 'simulador', cenario: { [a.id]: v }, sugestoes: ['E se a tarifa subir 2 pontos?', 'E se as obras custarem 20% a mais?', ...sugestoes.slice(0, 2)],
    }
  }

  // Chegar a uma meta
  const alvo = lerValor(t)
  if (alvo !== null && medida?.alvo && /chegar|atingir|alcancar|precisa|necessario|bater|meta/.test(t)) {
    if (!c.macro) return barrado()
    const i = (dentro[0] ?? a0) - a0, prem = p.premissas
    const linhas = (['trafego', 'tarifa', 'opex'] as const).map((id) => { const a = ALAVANCAS.find((x) => x.id === id)!, r = buscarMeta(prem, id, medida.alvo!, i, alvo); return [a.rotulo, r.atingida ? `${r.valor >= 0 ? '+' : '−'}${fmt(Math.abs(r.valor) * 100, 1)}${a.pontos ? ' pontos' : '%'}` : 'não chega lá sozinha'] })
    return { texto: `Para ${medida.genero === 'a' ? 'a' : 'o'} ${medida.nome} de ${a0 + i} chegar a ${reais(alvo)}, qualquer um destes caminhos basta. Hoje o plano dá ${reais(medida.serie(p)[i])}.`, tabela: { cab: ['Premissa', 'Mudança necessária'], linhas }, como: 'Cada caminho muda uma premissa e mantém as outras.', tela: 'metas', sugestoes }
  }

  // Panorama
  if (/atencao|preocup|alerta|resumo|panorama|como (esta|vai|estamos)|situacao|novidade|importante/.test(t)) {
    const ach = acompanhar(p, c.real, c.mesCorte, c).slice(0, 5), al = c.macro ? avaliarAlertas(p, c.alertas).filter((x) => x.fora.length) : []
    if (!ach.length && !al.length) return { texto: `Nada fora do plano até ${ate}.`, sugestoes }
    return {
      texto: `${ach.length ? `Os ${ach.length} pontos de maior efeito até ${ate}.` : ''}${al.length ? ` Limites descumpridos: ${al.map((x) => `${x.regra.nome}, em ${x.fora.length} ${x.fora.length === 1 ? 'ano' : 'anos'}, o primeiro em ${a0 + x.fora[0]}`).join('; ')}.` : ''}`.trim(),
      tabela: { cab: ['O que', 'Detalhe'], linhas: ach.map((x) => [x.titulo, x.texto]) }, como: 'Comparei orçado e realizado e ordenei pelo efeito em reais.', tela: 'acompanhamento', sugestoes: sugestoes.slice(1),
    }
  }

  // Maiores custos e desvios, sempre dentro dos centros de custo do perfil
  const doPerfil = p.detalheCustos.filter((d) => c.ccs.includes(d.cc)), i0 = (dentro[0] ?? a0) - a0
  if (/orcado|realizado|desvio|estour|a mais|acima do/.test(t) && !(medida && !/gast|custo|desp|conta/.test(t))) {
    const ac = (s: readonly number[]) => s.slice(0, c.mesCorte).reduce((x, y) => x + y, 0), r = new Map(c.real.detalheCustos.map((d) => [chaveCusto(d), ac(d.valores)]))
    const ls = doPerfil.map((d) => ({ d, o: ac(d.valores), v: (r.get(chaveCusto(d)) ?? 0) - ac(d.valores) })).sort((x, y) => y.v - x.v), acima = ls.filter((x) => x.v >= 0.5)
    if (!acima.length) return { texto: `Nenhuma conta passou do orçado até ${ate}.`, tela: 'orcadoreal', sugestoes }
    return { texto: `${acima.length} ${acima.length === 1 ? 'conta passou' : 'contas passaram'} do orçado até ${ate}. A maior diferença é ${acima[0].d.nome}, com ${reais(acima[0].v)}.`, tabela: { cab: ['Conta', 'Centro de custo', 'Orçado', 'A mais'], linhas: acima.slice(0, 6).map((x) => [x.d.nome, NOME_CC[x.d.cc] ?? x.d.cc, reais(x.o), reais(x.v)]) }, tela: 'orcadoreal', sugestoes }
  }
  if (/maior(es)?|principa(l|is)|ranking|onde (mais )?gast|top/.test(t) && /custo|gasto|gast|conta|despesa/.test(t)) {
    const ls = doPerfil.map((d) => ({ d, v: d.valores.slice(i0 * 12, i0 * 12 + 12).reduce((x, y) => x + y, 0) })).sort((x, y) => y.v - x.v), tot = ls.reduce((s, x) => s + x.v, 0)
    if (!ls.length) return { texto: 'Não há contas nos seus centros de custo.', sugestoes }
    const top = ls.slice(0, 6), parte = tot ? top.slice(0, 3).reduce((s, x) => s + x.v, 0) / tot : 0
    return { texto: `Em ${a0 + i0}, ${top[0].d.nome} é o maior custo: ${reais(top[0].v)}. ${top.length > 2 ? `Os três primeiros somam ${fmtPct(parte, 0)} do total de ${reais(tot)}.` : ''}`.trim(), tabela: { cab: ['Conta', 'Centro de custo', String(a0 + i0), 'Parte do total'], linhas: top.map((x) => [x.d.nome, NOME_CC[x.d.cc] ?? x.d.cc, reais(x.v), fmtPct(tot ? x.v / tot : 0)]) }, tela: 'opex', sugestoes }
  }

  if (!c.macro) return medida ? barrado() : naoSei(sugestoes)

  if (/\bpracas?\b/.test(t)) {
    const ls = p.premissas.pracas.map((x, k) => ({ n: x.nome, v: p.receitaPraca[k].slice(i0 * 12, i0 * 12 + 12).reduce((s, y) => s + y, 0) })).sort((x, y) => y.v - x.v), tot = ls.reduce((s, x) => s + x.v, 0)
    if (ls.length) return { texto: `${ls[0].n} é a praça que mais arrecada em ${a0 + i0}: ${reais(ls[0].v)}, ${fmtPct(tot ? ls[0].v / tot : 0, 0)} do pedágio.`, tabela: { cab: ['Praça', String(a0 + i0), 'Parte'], linhas: ls.map((x) => [x.n, reais(x.v), fmtPct(tot ? x.v / tot : 0)]) }, tela: 'receita', sugestoes }
  }

  // Quando algo acontece
  if (/\bquando\b|em que ano|qual (o )?ano/.test(t)) {
    if (/captar|captac|emprest|faltar? (dinheiro|caixa)|caixa minimo/.test(t)) {
      const s = anosDe(p.resultado.captacaoAutomatica, 'soma'), k = s.flatMap((v, i) => (v > 0.5 ? [i] : []))
      return k.length ? { texto: `O plano sugere captar a partir de ${a0 + k[0]}: ${k.map((i) => `${reais(s[i])} em ${a0 + i}`).slice(0, 4).join(', ')}.`, grafico: { nome: 'Captação sugerida', rotulos: rot.slice(0, Math.max(8, k[k.length - 1] + 2)), valores: s.slice(0, Math.max(8, k[k.length - 1] + 2)), formato: 'moeda', foco: k }, como: `Captação para o caixa não ficar abaixo de ${reais(p.premissas.caixaMinimo)}.`, tela: 'divida', sugestoes } : { texto: `O plano não precisa de captação até ${aN}.`, tela: 'divida', sugestoes }
    }
    if (medida && alvo !== null) {
      const s = medida.serie(p), k = s.findIndex((v) => v >= alvo)
      return { texto: k < 0 ? `${maiuscula(artigo(medida))} não chega a ${reais(alvo)} até ${aN}. O maior valor é ${mostrar(Math.max(...s), medida.formato)}.` : `${maiuscula(artigo(medida))} passa de ${reais(alvo)} em ${a0 + k}, com ${mostrar(s[k], medida.formato)}.`, grafico: { nome: maiuscula(medida.nome), rotulos: rot, valores: s, formato: medida.formato, foco: k < 0 ? [] : [k] }, tela: medida.tela, sugestoes }
    }
    const marcos = marcosDaConcessao(p)
    if (marcos.length) return { texto: 'Estas são as datas importantes da concessão no plano.', tabela: { cab: ['Ano', 'Marco'], linhas: marcos.map((m) => [String(Math.floor(m.t)), m.rot]) }, sugestoes }
  }

  if (!medida) return naoSei(sugestoes)
  const s = medida.serie(p), art = artigo(medida), moeda = medida.formato === 'moeda'

  // Orçado x realizado de uma medida da empresa
  if (/orcado|realizado|desvio/.test(t) && !medida.estoque) {
    const cod = { receita: 'DRE100', EBITDA: 'DRE910', 'resultado líquido': 'DRE900', folha: 'DRE211', 'custo total': 'DRE200', 'tributo sobre a receita': 'DRE130' }[medida.nome]
    if (cod) {
      const ac = (x: Plano) => x.resultado.dre[cod].slice(0, c.mesCorte).reduce((a, b) => a + b, 0), o = ac(p), r = ac(c.real)
      return { texto: `Até ${ate}, ${art} realizad${medida.genero ?? 'o'} é ${reais(r)}, contra ${reais(o)} orçados: ${reais(Math.abs(r - o))} ${r >= o ? 'acima' : 'abaixo'}${o ? ` (${r >= o ? '+' : '−'}${fmtPct(Math.abs(r / o - 1))})` : ''}.`, etapas: medida.nome === 'EBITDA' ? ponteEbitda(p, c.real, 0, c.mesCorte, 'Orçado', 'Realizado') : undefined, tela: 'orcadoreal', sugestoes }
    }
  }
  // Por que mudou, contra o ano anterior
  if (/por ?que|motivo|explic|causa/.test(t) && ['EBITDA', 'margem EBITDA', 'resultado líquido'].includes(medida.nome)) {
    const i = Math.max(1, i0 || 1)
    if (anos > 1) {
      const e = linha('DRE910')(p)
      const desl: Plano = { ...p, resultado: { ...p.resultado, dre: Object.fromEntries(Object.entries(p.resultado.dre).map(([k, v]) => [k, v.slice(12)])) as Plano['resultado']['dre'] } }
      const et = ponteEbitda(p, desl, (i - 1) * 12, i * 12, String(a0 + i - 1), String(a0 + i))
      const maior = et.slice(1, -1).reduce((x, y) => (Math.abs(y.valor) > Math.abs(x.valor) ? y : x)), d = e[i] - e[i - 1]
      return { texto: `De ${a0 + i - 1} para ${a0 + i} o EBITDA ${d >= 0 ? 'sobe' : 'cai'} ${reais(Math.abs(d))}. O que mais pesa é ${maior.rotulo.toLowerCase()}: ${maior.valor >= 0 ? '+' : '−'}${reais(Math.abs(maior.valor))}.`, etapas: et, como: 'Cada degrau é a diferença de uma linha da DRE entre os dois anos.', tela: 'dre', sugestoes }
    }
  }
  // Dois anos, evolução ou um ano
  const [i, j] = dentro.length >= 2 ? [Math.min(dentro[0], dentro[1]) - a0, Math.max(dentro[0], dentro[1]) - a0] : [-1, -1]
  if (j > i && i >= 0) {
    const d = s[j] - s[i], cagr = moeda && s[i] > 0 && s[j] > 0 ? Math.pow(s[j] / s[i], 1 / (j - i)) - 1 : null
    return { texto: `${maiuscula(art)} vai de ${mostrar(s[i], medida.formato)} em ${a0 + i} para ${mostrar(s[j], medida.formato)} em ${a0 + j}: ${d >= 0 ? 'sobe' : 'cai'} ${medida.formato === 'pct' ? `${fmt(Math.abs(d) * 100, 1)} pontos` : mostrar(Math.abs(d), medida.formato)}${cagr !== null ? `, em média ${fmtPct(cagr)} por ano` : ''}.`, grafico: { nome: maiuscula(medida.nome), rotulos: rot.slice(i, j + 1), valores: s.slice(i, j + 1), formato: medida.formato, foco: [0, j - i] }, tela: medida.tela, sugestoes }
  }
  if (dentro.length === 0 && /evolu|cresc|ao longo|anos|tendencia|historico|todos/.test(t) && anos > 1) {
    const cagr = moeda && s[0] > 0 && s[anos - 1] > 0 ? Math.pow(s[anos - 1] / s[0], 1 / (anos - 1)) - 1 : null
    return { texto: `${maiuscula(art)} vai de ${mostrar(s[0], medida.formato)} em ${a0} para ${mostrar(s[anos - 1], medida.formato)} em ${aN}${cagr !== null ? `, em média ${fmtPct(cagr)} por ano` : ''}.`, grafico: { nome: maiuscula(medida.nome), rotulos: rot, valores: s, formato: medida.formato }, tela: medida.tela, sugestoes }
  }
  const v = s[i0], ant = i0 > 0 ? s[i0 - 1] : null
  const muda = ant === null ? '' : medida.formato === 'pct' ? ` São ${fmt(Math.abs(v - ant) * 100, 1)} pontos ${v >= ant ? 'acima' : 'abaixo'} de ${a0 + i0 - 1}.` : ant ? ` É ${fmtPct(Math.abs(v / ant - 1))} ${v >= ant ? 'acima' : 'abaixo'} de ${a0 + i0 - 1}.` : ''
  const de = Math.max(0, i0 - 2), fim = Math.min(anos, de + 8)
  return { texto: `${maiuscula(art)} ${medida.genero === 'a' ? 'orçada' : 'orçado'} de ${a0 + i0} é ${mostrar(v, medida.formato)}.${muda}`, grafico: fim - de > 1 ? { nome: maiuscula(medida.nome), rotulos: rot.slice(de, fim), valores: s.slice(de, fim), formato: medida.formato, foco: [i0 - de] } : undefined, como: dentro.length ? undefined : `Você não disse o ano: usei ${a0}, o primeiro do plano.`, tela: medida.tela, sugestoes: [`Por que o EBITDA muda em ${Math.min(aN, a0 + i0 + 1)}?`, `Qual a evolução ${medida.genero === 'a' ? 'da' : 'do'} ${medida.nome}?`, ...sugestoes.slice(2, 4)] }
}
const artigo = (m: Medida) => (/^(juros)/.test(m.nome) ? 'o total de juros e amortização' : `${m.genero ?? 'o'} ${m.nome}`)
const maiuscula = (x: string) => x[0].toUpperCase() + x.slice(1)
const naoSei = (sugestoes: string[]): Resposta => ({ texto: 'Não entendi essa pergunta. Respondo sobre receita, custos, EBITDA, resultado, caixa, dívida, investimentos, tarifa e tráfego, por ano, e simulo mudanças. Tente uma destas:', sugestoes, naoEntendi: true })
