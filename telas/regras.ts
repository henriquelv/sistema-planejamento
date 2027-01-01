// O que cada pessoa vê e pode fazer nas telas. Funções puras, sem desenho; os códigos TL estão em docs/telas.md.
import { calcularPlano, consolidarPlanos, type Plano } from '../src/dominio/plano'
import { fatosDe, pivotar, type Dimensao, type Medida, type Tabela } from '../src/dominio/analise'
import { premissasServicos } from '../src/dominio/demo'
import type { ChaveAno, CodigoTributo, Premissas } from '../src/dominio/premissas'
import { NOME_CC } from '../src/dominio/usuarios'
import { exigeJustificativa } from '../src/engine/opex'
import { fmt, lerNumero, nomeMes, semQuebra } from '../src/analise/format'
import { avaliarAlertas, formatarMetrica, reais, serieMetrica } from '../src/analise/alertas'
import { ponteEbitda } from '../src/analise/pontes'
import { alterarPremissas, lancar, pode, type AcaoEtapa, type Estado, type Perfil, type RegistroAuditoria, type Usuario, type Versao } from '../src/gestao/gestao'
import { indiceDoMes } from '../src/engine/util'
import type { Degrau } from '../design-system/graficos'
import { desvios, pracaMaisLonge, type Contas } from './contas'

/* ---------- Abas ---------- */
export type IdAba = 'painel' | 'resultado' | 'custos' | 'analisar' | 'simular' | 'premissas' | 'versoes' | 'dados' | 'acessos'
/** Na ordem do trabalho: ver como foi, decidir o que vem e conferir a base. */
export const ABAS: { v: IdAba; nome: string; grupo: string }[] = ([['Acompanhar', { painel: 'Painel', resultado: 'Resultado', custos: 'Custos', analisar: 'Analisar' }], ['Planejar', { premissas: 'Premissas', simular: 'Simular', versoes: 'Versões' }], ['Conferir', { dados: 'Dados', acessos: 'Acessos' }]] as const).flatMap(([grupo, telas]) => Object.entries(telas).map(([v, nome]) => ({ v: v as IdAba, nome, grupo })))
export const abasDe = (p: Perfil) => ABAS.filter((a) => (a.v === 'acessos' ? pode(p, 'gerirUsuarios') : pode(p, 'consultarDemonstrativos') || (p === 'areas' && ['custos', 'analisar', 'premissas', 'versoes'].includes(a.v))))

/** Erro do núcleo em frase de tela: maiúscula, ponto final e data do Brasil. */
export const frase = (e: unknown) => { const t = (e instanceof Error ? e.message : String(e)).replace(/(\d{4})-(\d{2})-(\d{2})/g, '$3/$2/$1'); return `${t[0].toUpperCase()}${t.slice(1)}${/[.?!]$/.test(t) ? '' : '.'}` }

/* ---------- Premissas editáveis ---------- */
export type Grupo = 'receita' | 'pessoas' | 'custos' | 'obras' | 'divida'
export const GRUPOS: Record<Grupo, string> = { receita: 'Receita', pessoas: 'Pessoas', custos: 'Custos', obras: 'Obras', divida: 'Dívida e caixa' }
export interface Campo {
  id: string; grupo: Grupo; bloco: string; nome: string
  /** `%` é guardado como fração e mostrado de 0 a 100. */
  un: string; dec: number; min: number; max: number; inteiro?: boolean
  /** Centro de custo dono do valor: fora dele a área não vê. */
  cc?: string
  /** A área dona também lança. Salário e benefício ficam com a Controladoria. */
  lanca?: boolean
  ler: (p: Premissas) => number; por: (p: Premissas, v: number) => void
}
type Chaves<T> = { [K in keyof T]-?: T[K] extends number | undefined ? K : never }[keyof T]
/** Campo que mora numa propriedade: `onde` acha o dono dela em qualquer cópia das premissas. */
const em = <T>(onde: (p: Premissas) => T, k: Chaves<T>) => ({ ler: (p: Premissas) => (onde(p)[k] as number | undefined) ?? 0, por: (p: Premissas, v: number) => { (onde(p)[k] as number) = v } })
const pct = (min = -50, max = 100, dec = 1) => ({ un: '%', dec, min, max }), mil = { un: 'R$ mil', dec: 0, min: 0, max: 1e7 }, inteiro = (un: string, min: number, max: number) => ({ un, dec: 0, min, max, inteiro: true })

export function camposDe(p: Premissas): Campo[] {
  const r = (bloco: string) => ({ grupo: 'receita' as const, bloco }), d = (bloco: string) => ({ grupo: 'divida' as const, bloco }), eu = (q: Premissas) => q
  return [
    { ...r('Tarifa'), id: 'tarifaLeve', nome: 'Veículo leve', un: 'R$', dec: 2, min: 0.01, max: 1000, ...em(eu, 'tarifaLeve') },
    { ...r('Tarifa'), id: 'multiplicadorPesado', nome: 'Veículo pesado paga', un: 'vezes', dec: 1, min: 0, max: 20, ...em(eu, 'multiplicadorPesado') },
    { ...r('Tarifa'), id: 'indiceTarifa', nome: 'Reajuste por ano', ...pct(), ...em(eu, 'indiceTarifa') },
    { ...r('Tarifa'), id: 'mesReajuste', nome: 'Mês do reajuste', ...inteiro('mês', 1, 12), ...em(eu, 'mesReajuste') },
    { ...r('Tarifa'), id: 'descontoAVI', nome: 'Desconto na cobrança automática', ...pct(0), ...em(eu, 'descontoAVI') },
    ...p.pracas.map((x, i): Campo => ({ ...r('Tráfego'), id: `vdm:${x.id}`, nome: `${x.municipio}, veículos`, ...inteiro('por dia', 1, 1e6), ...em((q) => q.pracas[i], 'vdm') })),
    { ...r('Tráfego'), id: 'crescimentoVegetativo', nome: 'Crescimento por ano', ...pct(), ...em(eu, 'crescimentoVegetativo') },
    { ...r('Tráfego'), id: 'participacaoPesado', nome: 'Parte de veículos pesados', ...pct(0), ...em(eu, 'participacaoPesado') },
    { ...r('Recebimento'), id: 'participacaoManual', nome: 'Parte da cobrança manual', ...pct(0), ...em(eu, 'participacaoManual') },
    { ...r('Recebimento'), id: 'prazos.manual', nome: 'Manual cai em', ...inteiro('dias', 0, 120), ...em((q) => q.prazos, 'manual') },
    { ...r('Recebimento'), id: 'prazos.avi', nome: 'Automática cai em', ...inteiro('dias', 0, 120), ...em((q) => q.prazos, 'avi') },
    { ...r('Recebimento'), id: 'receitaAcessoriaMensal', nome: 'Receita acessória por mês', ...mil, ...em(eu, 'receitaAcessoriaMensal') },
    { ...r('Recebimento'), id: 'indiceAcessoria', nome: 'Reajuste da acessória por ano', ...pct(), ...em(eu, 'indiceAcessoria') },

    ...p.pracas.map((x, i): Campo => ({ ...r('ISS por município'), id: `iss:${x.id}`, nome: x.municipio, ...pct(0), ...em((q) => q.pracas[i], 'issAliquota') })),

    ...p.folha.linhas.flatMap((l, i): Campo[] => {
      const base = { grupo: 'pessoas' as const, bloco: 'Equipe', cc: l.cc }, onde = (q: Premissas) => q.folha.linhas[i], id = `equipe:${i}`
      return [{ ...base, id: `${id}:quantidade`, nome: `${l.funcao}, pessoas`, ...inteiro('pessoas', 0, 1e5), lanca: true, ler: (q) => onde(q).quantidade, por: (q, v) => { const x = onde(q); x.quantidade = v; delete x.quantidadeMes } },
        { ...base, id: `${id}:salario`, nome: `${l.funcao}, salário`, un: 'R$', dec: 0, min: 0, max: 1e6, ...em(onde, 'salario') }, { ...base, id: `${id}:beneficios`, nome: `${l.funcao}, benefícios`, un: 'R$', dec: 0, min: 0, max: 1e6, ...em(onde, 'beneficios') }]
    }),
    ...p.folha.sindicatos.map((s, i): Campo => ({ grupo: 'pessoas', bloco: 'Regras da folha', id: `dissidio:${s.id}`, nome: `Dissídio em ${nomeMes(s.mesDataBase - 1)}, ${s.nome.replace('Sindicato dos ', '')}`, ...pct(), ...em((q) => q.folha.sindicatos[i], 'percentual') })),
    { grupo: 'pessoas', bloco: 'Regras da folha', id: 'encargos', nome: 'Encargos', ...pct(0, 200), ...em((q) => q.folha, 'encargos') },
    { grupo: 'pessoas', bloco: 'Regras da folha', id: 'provisaoFeriasDecimo', nome: 'Provisão de férias e 13º', ...pct(0), ...em((q) => q.folha, 'provisaoFeriasDecimo') },
    { grupo: 'pessoas', bloco: 'Regras da folha', id: 'crescimentoQuantidade', nome: 'Crescimento da equipe por ano', ...pct(), ...em((q) => q.folha, 'crescimentoQuantidade') },

    ...p.opex.map((l, i): Campo => l.regra ? { grupo: 'custos', bloco: 'Contas', id: `regra:${l.id}`, nome: `${l.nome}, parte da receita`, ...pct(0), ler: (q) => q.opex[i].regra!.pct, por: (q, v) => { q.opex[i].regra!.pct = v } } : { grupo: 'custos', bloco: 'Contas', id: `indice:${l.id}`, nome: `${l.nome}, reajuste`, ...pct(), ...em((q) => q.opex[i], 'indice') }),

    ...p.investimentos.flatMap((x, i): Campo[] => [
      // As parcelas acompanham o valor total, como no simulador.
      { grupo: 'obras', bloco: 'Investimentos', id: `obra:${x.classe}`, nome: x.classe, ...mil, min: 1, ler: (q) => q.investimentos[i].valor, por: (q, v) => { const y = q.investimentos[i], k = v / y.valor; y.valor = v; y.cronograma = y.cronograma.map((c) => ({ ...c, valor: c.valor * k })) } },
      { grupo: 'obras', bloco: 'Investimentos', id: `taxa:${x.classe}`, nome: `${x.classe}, depreciação por ano`, ...pct(0), ...em((q) => q.investimentos[i], 'taxaAnual') }]),
    { grupo: 'obras', bloco: 'Bens existentes', id: 'depreciacaoExistente', nome: 'Depreciação por mês', ...mil, ...em(eu, 'depreciacaoExistente') },

    ...p.contratos.flatMap((x, i): Campo[] => { const b = d(x.nome), onde = (q: Premissas) => q.contratos[i], id = `contrato:${x.id}`; return [{ ...b, id: `${id}:principal`, nome: 'Saldo', ...mil, min: 1, ...em(onde, 'principal') }, { ...b, id: `${id}:taxaAnual`, nome: 'Juros por ano', ...pct(0), ...em(onde, 'taxaAnual') }, { ...b, id: `${id}:prazoMeses`, nome: 'Prazo', ...inteiro('meses', 2, 600), ...em(onde, 'prazoMeses') }, { ...b, id: `${id}:carenciaMeses`, nome: 'Carência', ...inteiro('meses', 0, 599), ...em(onde, 'carenciaMeses') }] }),
    { ...d('Caixa'), id: 'caixaMinimo', nome: 'Caixa mínimo', ...mil, ...em(eu, 'caixaMinimo') },
    { ...d('Caixa'), id: 'cdiMensal', nome: 'CDI por mês', ...pct(0, 10, 2), ...em(eu, 'cdiMensal') },
    { ...d('Caixa'), id: 'percentualCDI', nome: 'Aplicação rende do CDI', ...pct(0, 200), ...em(eu, 'percentualCDI') },
    { ...d('Caixa'), id: 'percentualAplicado', nome: 'Parte do caixa aplicada', ...pct(0), ...em(eu, 'percentualAplicado') },
    p.payoutDividendos === undefined ? { ...d('Caixa'), id: 'dividendoMensal', nome: 'Dividendos por mês', ...mil, ...em(eu, 'dividendoMensal') } : { ...d('Caixa'), id: 'payoutDividendos', nome: 'Lucro distribuído em dividendos', ...pct(0), ...em(eu, 'payoutDividendos') },
    { ...d('Impostos sobre o lucro'), id: 'aliquotaIR', nome: 'Imposto de renda', ...pct(0), ...em((q) => q.lalur, 'aliquotaIR') },
    { ...d('Impostos sobre o lucro'), id: 'aliquotaAdicional', nome: 'Adicional do imposto de renda', ...pct(0), ...em((q) => q.lalur, 'aliquotaAdicional') },
    { ...d('Impostos sobre o lucro'), id: 'aliquotaCSLL', nome: 'Contribuição social (CSLL)', ...pct(0), ...em((q) => q.lalur, 'aliquotaCSLL') },
  ]
}
/** Como o valor aparece no campo, sem a unidade. */
export const textoDo = (c: Campo, p: Premissas) => fmt(c.ler(p) * (c.un === '%' ? 100 : 1), c.dec)
const comUnidade = (c: Campo, p: Premissas) => (c.un === '%' ? `${textoDo(c, p)}%` : c.un === 'R$' ? `R$ ${textoDo(c, p)}` : `${textoDo(c, p)} ${c.un}`)

/** Valida, grava numa cópia e recalcula antes de aceitar (TL-03). Lança o motivo da recusa. */
export function mudarCampo(p: Premissas, c: Campo, texto: string): { premissas: Premissas; plano: Plano; antes: string; depois: string } {
  const v = lerNumero(texto.replace(/%|R\$/g, ''))
  if (v === null) throw new Error('digite um número')
  if (v < c.min || v > c.max) throw new Error(`use um número de ${fmt(c.min, c.min % 1 ? 2 : 0)} a ${fmt(c.max)}`)
  if (c.inteiro && !Number.isInteger(v)) throw new Error('use um número inteiro')
  const n = structuredClone(p); c.por(n, c.un === '%' ? v / 100 : v)
  return { premissas: n, plano: fecha(n), antes: comUnidade(c, p), depois: comUnidade(c, n) }
}
/** Nenhuma premissa é gravada se o plano não fecha com ela (TL-03). */
function fecha(p: Premissas): Plano {
  const plano = calcularPlano(p)
  if (!plano.resultado.dre.DRE910.every(Number.isFinite) || !plano.resultado.fluxo.saldoFinal.every(Number.isFinite)) throw new Error('com esse valor o plano não fecha')
  return plano
}
const copiar = (p: Premissas, mudar: (n: Premissas) => void) => { const n = structuredClone(p); mudar(n); fecha(n); return n }

/** "06/2029" vira "2029-06" (TL-13). */
export function lerMes(t: string): string {
  const m = /^(0?[1-9]|1[0-2])\/(\d{4})$/.exec(t.trim())
  if (!m) throw new Error('use mês e ano, como 06/2029')
  return `${m[2]}-${m[1].padStart(2, '0')}`
}
export const mesBr = (am: string) => am.split('-').reverse().join('/')
const andar = (am: string, n: number) => { const k = Number(am.slice(0, 4)) * 12 + Number(am.slice(5)) - 1 + n; return `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}` }
/** Muda a entrada em operação e leva as parcelas pelo mesmo número de meses (TL-13). */
export const adiarObra = (p: Premissas, classe: string, mes: string) => copiar(p, (n) => {
  const x = n.investimentos.find((i) => i.classe === classe)!, d = indiceDoMes(mes, 0) - indiceDoMes(x.entradaOperacao, 0)
  x.cronograma = x.cronograma.map((c) => ({ ...c, mes: andar(c.mes, d) })); x.entradaOperacao = mes
  if (d < 0 && x.cronograma.some((c) => c.mes < `${n.anoInicial}-01`)) throw new Error('assim uma parcela cairia antes do início do plano')
})
/** Alíquota nova a partir de um mês, até a próxima mudança já cadastrada (TL-14). */
export const mudarAliquota = (p: Premissas, cod: CodigoTributo, inicio: string, aliquota: number) => copiar(p, (n) => {
  const l = n.vigencias[cod], v = l.find((x) => x.inicio <= inicio && (!x.fim || inicio <= x.fim))
  if (!v) throw new Error(`não há alíquota cadastrada em ${mesBr(inicio)}`)
  if (v.inicio === inicio) v.aliquota = aliquota
  else { l.splice(l.indexOf(v) + 1, 0, { inicio, ...(v.fim ? { fim: v.fim } : {}), aliquota }); v.fim = andar(inicio, -1) }
})
export const tirarVigencia = (p: Premissas, cod: CodigoTributo, inicio: string) => copiar(p, (n) => {
  const l = n.vigencias[cod], i = l.findIndex((x) => x.inicio === inicio)
  if (i < 1) throw new Error('a primeira alíquota não pode sair')
  if (l[i].fim) l[i - 1].fim = l[i].fim; else delete l[i - 1].fim
  l.splice(i, 1)
})
/** Valor próprio de cada ano; vazio segue o padrão e, sem nenhum, a lista some (TL-15). */
export const mudarAnos = (p: Premissas, chave: ChaveAno, valores: (number | null)[]) => copiar(p, (n) => {
  n.porAno = { ...n.porAno, [chave]: valores }
  if (valores.every((v) => v === null)) delete n.porAno[chave]
})

/* ---------- Análise livre e grupo ---------- */
/** Orçado vai pelo plano inteiro; realizado e diferença param no mês de corte. */
export type Visao = 'orcado' | 'real' | 'dif'
/** Receita ou custo somado do jeito que a pessoa pedir; a área só recebe os seus centros (TL-16). */
export function analisar(c: Contas, q: { medida: Medida; linhas: Dimensao[]; coluna: Dimensao | null; ano: number | null; visao?: Visao }): Tabela {
  if (!c.macro && q.medida === 'receita') throw new Error('o seu perfil vê só os custos dos seus centros')
  const o = { medida: q.medida, versao: '', empresa: '', ...(c.macro ? {} : { ccs: [...c.ccs] }) }, real = { ...o, ate: c.corte }
  const fatos = q.visao === 'real' ? fatosDe(c.real, real) : q.visao === 'dif' ? [...fatosDe(c.real, real), ...fatosDe(c.plano, real).map((f) => ({ ...f, valor: -f.valor }))] : fatosDe(c.plano, o)
  return pivotar(fatos, { linhas: q.linhas, coluna: q.coluna, filtros: q.ano ? { ano: String(q.ano) } : {} })
}
/** Concessionária e Rota Serviços somadas no 1º ano, sem o que uma cobra da outra (TL-17). A participação de outros sócios ainda não é premissa. */
export function grupoDe(plano: Plano) {
  const b = calcularPlano({ ...premissasServicos(), anoInicial: plano.premissas.anoInicial, meses: 12 }), g = consolidarPlanos(plano, b, 1, 12)
  const de = (p: Plano) => { const t = (k: string) => p.resultado.dre[k].slice(0, 12).reduce((x, y) => x + y, 0); return { receita: t('DRE100'), custo: t('DRE200'), resultadoLiquido: t('DRE900') } }
  return { nome: b.premissas.nome, concessionaria: de(plano), servicos: de(b), entre: plano.intercompanyCusto.slice(0, 12).reduce((x, y) => x + y, 0), grupo: g.valores as ReturnType<typeof de>, fechado: g.fechado }
}

/** Média mensal que a conta teria no 1º ano sem nada digitado (RN-OPX-01 e 02). */
export const mediaDaConta = (l: Premissas['opex'][number]) => (l.realizadoNoPeriodo / l.mesesDoPeriodo) * (1 + l.indice)
/** Troca os 12 meses do 1º ano de uma conta. Mês vazio volta para a média; o 2º ano não muda (TL-06). */
export function orcarConta(p: Premissas, id: string, meses: (number | null)[], justificativa: string): Premissas {
  const n = structuredClone(p), l = n.opex.find((x) => x.id === id)
  if (!l) throw new Error('conta não encontrada')
  if (l.regra) throw new Error('conta calculada por regra própria: não aceita valor digitado')
  if (meses.some((v) => v !== null && v < 0)) throw new Error('o valor não pode ser negativo')
  const media = mediaDaConta(l), limite = p.limiteDesvioOpex ?? 0.2, fora = meses.findIndex((v) => v !== null && exigeJustificativa(v, media, limite))
  if (fora >= 0 && !justificativa.trim()) throw new Error(`${nomeMes(fora)} está mais de ${fmt(limite * 100)}% longe da média: escreva a justificativa`)
  l.manual = [...meses.map((v) => v ?? undefined), ...Array.from({ length: 12 }, (_, i) => l.manual?.[i + 12] ?? undefined)]
  l.justificativa = justificativa.trim() || undefined
  return n
}

/** "28/02/2027" vira "2027-02-28"; data que não existe é recusada. */
export function lerData(t: string): string {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t.trim()), d = m && new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]))
  if (!m || !d || d.getDate() !== Number(m[1]) || d.getMonth() !== Number(m[2]) - 1) throw new Error('use uma data que exista, como 28/02/2027')
  return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
}

/* ---------- O que pede ação ---------- */
export interface Ponto { tipo: 'limite' | 'justificar' | 'caixa' | 'praca'; nome: string; sub: string; /** Em R$ mil ou na unidade do limite. */ v: number; valor: string; /** Quando é uma conta só, qual. */ conta?: string }
/** Do que não pode esperar ao que se acompanha: limite fora do contrato, contas sem justificativa, captação e a praça com a maior falta (TL-21). */
export function pontosDe(c: Contas, { justificada = () => false, justifica = false }: { justificada?: (chave: string) => boolean; /** Quem vê pode escrever a justificativa. */ justifica?: boolean } = {}): Ponto[] {
  const r$ = (v: number) => semQuebra(reais(v)), ate = nomeMes(c.corte - 1), falta = desvios(c).filter((d) => d.pede && !justificada(d.chave)), v = falta.reduce((t, d) => t + d.dif, 0), uma = falta.length === 1 ? falta[0] : undefined
  const contas = falta.length ? [{ tipo: 'justificar' as const, nome: uma ? `${justifica ? 'Justificar ' : ''}${uma.nome}${justifica ? '' : ' sem justificativa'}` : justifica ? `Justificar ${falta.length} contas` : `${falta.length} contas sem justificativa`, sub: `Gasto acima do orçado até ${ate}`, v, valor: `+${r$(v)}`, conta: uma?.chave }] : []
  if (!c.macro) return contas
  const limites = avaliarAlertas(c.plano, c.regras).filter((a) => a.fora.includes(0)).map(({ regra: r, serie }) => ({ tipo: 'limite' as const, nome: `${r.nome} ${r.sinal === 'abaixo' ? 'abaixo do mínimo' : 'acima do máximo'}`, sub: `Orçado de ${c.ano0}; o limite é ${semQuebra(formatarMetrica(r.metrica, r.limite))}`, v: serie[0]!, valor: semQuebra(formatarMetrica(r.metrica, serie[0])) }))
  const capta = serieMetrica(c.plano, 'captacao').map((x) => x ?? 0), i = capta.findIndex((x) => x > 0.5), tudo = capta.reduce((t, x) => t + x, 0), longe = pracaMaisLonge(c)
  return [...limites, ...contas, ...(i >= 0 ? [{ tipo: 'caixa' as const, nome: 'Decidir a captação', sub: `Para manter o caixa mínimo, a partir de ${c.ano0 + i}`, v: tudo, valor: r$(tudo) }] : []), ...(longe && longe.d < -0.5 ? [{ tipo: 'praca' as const, nome: `Ver a receita de ${longe.p.municipio}`, sub: `A maior falta entre as praças até ${ate}`, v: longe.d, valor: `−${r$(-longe.d)}` }] : [])]
}

/* ---------- Travas ---------- */
/** Grava premissas pelo caminho certo de cada perfil: a Controladoria altera, a área lança no seu centro de custo. */
export function gravarPremissas(e: Estado, v: Versao, u: Usuario, cc: string | undefined, o: { agora: string; premissas: Premissas; descricao: string; antes: string; depois: string }): Estado {
  const d = { agora: o.agora, premissas: o.premissas, anterior: o.antes, novo: o.depois }
  return u.perfil === 'areas' && cc ? lancar(e, v.id, u, cc, { ...d, registro: `lancamento:${v.id}:${o.descricao}` }) : alterarPremissas(e, v.id, u, { ...d, descricao: o.descricao })
}
/** Motivo que impede a mudança, ou nulo se ela é permitida (TL-05). Ensaia a gravação para usar as regras do núcleo. */
export function trava(e: Estado, v: Versao, u: Usuario, { grupo, cc }: { grupo: Grupo; cc?: string }, agora: string): string | null {
  if (!pode(u.perfil, 'cadastrarPremissas') && !(u.perfil === 'areas' && cc)) return 'Só a Controladoria altera.'
  if (u.perfil === 'areas' && v.situacao !== 'Aberta' && v.situacao !== 'Aprovada') return `A versão está em "${v.situacao}". A área lança só enquanto ela está aberta.`
  if (v.situacao === 'Aberta' && v.modulosReabertos?.length && !v.modulosReabertos.includes(GRUPOS[grupo])) return `A Gerência reabriu só ${v.modulosReabertos.join(', ')}.`
  try { gravarPremissas(e, v, u, cc, { agora, premissas: v.premissas, descricao: '', antes: '', depois: '' }); return null } catch (x) { return frase(x) }
}

/* ---------- Etapas ---------- */
/** "Em aprovação da Gerência" vira "Com a Gerência". */
export const situacaoCurta = (s: string) => s.replace(/^Em aprovação d([ao]) /, 'Com $1 ')
export type Passo = { acao: AcaoEtapa | 'decidir'; nome: string } | { espera: string } | null
const PASSOS: Partial<Record<Versao['situacao'], { donos: Perfil[]; quem: string; acao: AcaoEtapa | 'decidir'; nome: string }>> = {
  'Em preparação': { donos: ['controladoria'], quem: 'a Controladoria', acao: 'liberar', nome: 'Liberar às áreas' },
  Aberta: { donos: ['controladoria', 'areas'], quem: 'as áreas e a Controladoria', acao: 'liberarParaControladoria', nome: 'Enviar para consolidação' },
  'Em consolidação': { donos: ['controladoria'], quem: 'a Controladoria', acao: 'enviarParaAprovacao', nome: 'Enviar à Gerência' },
  'Em demonstrativos': { donos: ['controladoria'], quem: 'a Controladoria', acao: 'enviarParaAprovacao', nome: 'Enviar à Diretoria' },
  'Em aprovação da Gerência': { donos: ['gerencia'], quem: 'a Gerência', acao: 'decidir', nome: 'Aprovar' },
  'Em aprovação da Diretoria': { donos: ['diretoria'], quem: 'a Diretoria', acao: 'decidir', nome: 'Aprovar' },
  'Em aprovação do Conselho': { donos: ['conselho'], quem: 'o Conselho', acao: 'decidir', nome: 'Aprovar' },
}
/** O que o perfil faz agora na versão, ou de quem é a vez (TL-07). Nulo quando a versão já foi aprovada. */
export function proximoPasso(v: Versao, perfil: Perfil): Passo {
  const p = PASSOS[v.situacao]
  return !p ? null : p.donos.includes(perfil) ? { acao: p.acao, nome: p.nome } : { espera: p.quem }
}
/** Em que pé a versão está, na conclusão que abre a tela (TL-20). */
export const situacaoEmFrase = (v: Versao, perfil: Perfil) => { const p = proximoPasso(v, perfil); return `${v.nome}: ${!p ? 'versão aprovada' : 'espera' in p ? `agora é com ${p.espera}` : 'agora é com você'}` }
/** A conclusão das Premissas: `livre` diz se há algo que esta pessoa pode mudar agora. */
export const premissasEmFrase = (v: Versao, livre: boolean) => `${v.nome}: ${v.situacao === 'Aprovada' ? 'versão aprovada, só para consulta' : livre ? 'o plano ainda aceita mudanças' : 'só para consulta'}`
export const ETAPAS_DE = (v: Versao): Versao['situacao'][] => ['Em preparação', 'Aberta', 'Em consolidação', 'Em aprovação da Gerência', ...(v.tipo === 'orcamento' ? ['Em demonstrativos'] as const : []), 'Em aprovação da Diretoria', ...(v.tipo === 'orcamento' ? ['Em aprovação do Conselho'] as const : []), 'Aprovada']
export const novoId = (e: Estado) => `v${Math.max(0, ...e.versoes.map((v) => Number(v.id.replace(/\D/g, '')) || 0)) + 1}`

/* ---------- Justificativa e histórico ---------- */
export const chaveDesvio = (versaoId: string, chave: string, ano: number, corte: number) => `desvio:${versaoId}:${chave}:${ano}-${String(corte).padStart(2, '0')}`
export const justificativaDe = (e: Estado, registro: string) => e.auditoria.findLast((r) => r.registro === registro)

/** O registro da mudança de premissa que levou de um estado ao outro, para o histórico oferecer a volta dela (TL-04). Nulo se as premissas da versão não mudaram ou se foi uma volta. */
export function mudancaRegistrada(antes: Estado, depois: Estado, versaoId: string): RegistroAuditoria | null {
  const p = (e: Estado) => e.versoes.find((v) => v.id === versaoId)?.premissas, r = depois.auditoria.at(-1)
  return r && p(antes) !== p(depois) && /^(premissa|lancamento):/.test(r.registro) && r.registro.split(':')[1] === versaoId ? r : null
}
/** Registros da versão, do mais novo ao mais antigo. A área só lê o que fez e as mudanças de etapa (TL-10). */
export const auditoriaVisivel = (e: Estado, versaoId: string, u: Usuario): RegistroAuditoria[] =>
  e.auditoria.filter((r) => r.registro.split(':')[1] === versaoId && (u.perfil !== 'areas' || r.usuario === u.id || r.registro === `versao:${versaoId}`)).reverse()
const TIPOS: Record<string, string> = { premissa: 'Premissa', lancamento: 'Lançamento', desfazer: 'Desfeito', desvio: 'Justificativa', versao: 'Etapa' }
/** O que aceita valor próprio em cada ano, por bloco da tela (TL-15). */
export const anoAAno = (p: Premissas): Record<string, { chave: ChaveAno; nome: string; padrao: number; dec: number }[]> => ({
  Tarifa: [{ chave: 'indiceTarifa', nome: 'Reajuste ano a ano', padrao: p.indiceTarifa, dec: 1 }],
  Tráfego: [{ chave: 'crescimentoVegetativo', nome: 'Crescimento ano a ano', padrao: p.crescimentoVegetativo, dec: 1 }],
  'Regras da folha': [{ chave: 'crescimentoQuadro', nome: 'Equipe ano a ano', padrao: p.folha.crescimentoQuantidade, dec: 1 }, { chave: 'encargos', nome: 'Encargos ano a ano', padrao: p.folha.encargos, dec: 1 }, ...p.folha.sindicatos.map((s) => ({ chave: `dissidio:${s.id}` as const, nome: `Dissídio de ${nomeMes(s.mesDataBase - 1)} ano a ano`, padrao: s.percentual, dec: 1 }))],
  Caixa: [{ chave: 'cdiMensal', nome: 'CDI ano a ano', padrao: p.cdiMensal, dec: 2 }],
})
export function descreverRegistro(r: RegistroAuditoria, nomeConta: (chave: string) => string): string {
  const [tipo, , ...resto] = r.registro.split(':'), t = TIPOS[tipo] ?? tipo
  return tipo === 'desvio' ? `${t}: ${nomeConta(resto[0])}` : resto.length ? `${t}: ${resto.join(':')}` : t
}

/* ---------- Comparação ---------- */
/** Ponte do EBITDA entre duas versões no mesmo ano do calendário, ainda que elas comecem em anos diferentes (TL-09). */
export function ponteVersoes(a: Plano, b: Plano, ano: number, rotA: string, rotB: string): Degrau[] {
  const noAno = (p: Plano): Plano => { const i = (ano - p.premissas.anoInicial) * 12; return { ...p, resultado: { ...p.resultado, dre: Object.fromEntries(Object.entries(p.resultado.dre).map(([k, s]) => [k, s.slice(i, i + 12)])) as Plano['resultado']['dre'] } } }
  return ponteEbitda(noAno(a), noAno(b), 0, 12, rotA, rotB)
}
export const anosComuns = (a: Premissas, b: Premissas) => { const de = Math.max(a.anoInicial, b.anoInicial), ate = Math.min(a.anoInicial + a.meses / 12, b.anoInicial + b.meses / 12); return Array.from({ length: Math.max(0, Math.floor(ate) - de) }, (_, i) => de + i) }
export const nomeCC = (cc: string) => `${cc} ${NOME_CC[cc] ?? ''}`.trim()
