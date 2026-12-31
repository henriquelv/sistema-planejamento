// Monta a entrada do motor a partir das premissas e calcula o plano (DRE, Fluxo, Balanço).
import { diasNoMes, receitaPedagio } from '../engine/index'
import { calcularMensal, CODIGOS_CUSTO, type CodigoCusto, type EntradaMensal, type ResultadoMensal } from '../engine/mensal'
import { aliquotaEfetiva, aliquotasPorMes } from '../engine/tributos'
import { cronogramaProvisao, fatorDissidio } from '../engine/folha'
import { folhaMensal } from '../engine/index'
import { projetarConta } from '../engine/opex'
import { depreciacaoLinear, serieCapex } from '../engine/capex'
import { cronogramaContrato } from '../engine/emprestimos'
import { consolidar } from '../engine/consolidacao'
import type { ChaveAno, Premissas } from './premissas'
import { indiceDoMes } from '../engine/util'

export interface LinhaDetalhe { cc: string; conta: string; nome: string; rubrica: CodigoCusto; valores: number[]; intercompany?: boolean }
export interface AjusteRegistrado {
  praca: string; mes: number; fator: number; motivo: string; autor: string
  valorCalculado: number; valorAjustado: number
}
export interface Plano {
  premissas: Premissas
  meses: number
  entrada: EntradaMensal
  resultado: ResultadoMensal
  tarifaLeve: number[]
  /** Crescimento acumulado do tráfego em cada ano (1º ano = 1). */
  fatorTrafego: number[]
  ajustes: AjusteRegistrado[]
  detalheCustos: LinhaDetalhe[]
  /** Receita de pedágio de cada praça, na ordem de `premissas.pracas`. */
  receitaPraca: number[][]
  intercompanyCusto: number[]
  intercompanyReceita: number[]
}

const zeros = (n: number) => new Array<number>(n).fill(0)
/** Valor da premissa em um ano: o próprio daquele ano, se houver, ou o padrão. */
export const premissaDoAno = (p: Premissas, chave: ChaveAno, ano: number, padrao: number) => p.porAno?.[chave]?.[ano] ?? padrao

const soma = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0)

function validar(p: Premissas) {
  if (!Number.isInteger(p.meses) || p.meses < 1 || p.meses > 360) throw new RangeError('o horizonte vai de 1 a 360 meses (30 anos)')
  for (const [nome, v] of [['participação de pesados', p.participacaoPesado], ['participação da cobrança manual', p.participacaoManual], ['desconto AVI', p.descontoAVI]] as const) {
    if (!(v >= 0 && v <= 1)) throw new RangeError(`${nome} deve estar entre 0 e 1`)
  }
  if (!Number.isInteger(p.mesReajuste) || p.mesReajuste < 1 || p.mesReajuste > 12) throw new RangeError('mês de reajuste deve ser de 1 a 12')
  for (const [cod, f] of Object.entries(p.pagamentoFracionado ?? {})) {
    if (f.some((x) => !(x >= 0))) throw new RangeError(`o pagamento de ${cod} não pode ter percentual negativo`)
    if (Math.abs(soma(f) - 1) > 1e-9) throw new RangeError(`o pagamento fracionado de ${cod} precisa somar 100%`)
  }
  if (p.sazonalidade.length !== 12) throw new RangeError('a sazonalidade precisa de 12 fatores')
}

/** Quando cada custo é pago: férias e 13º nos meses parametrizados (RN-FOL-08) e rubricas fracionadas (RN-FC-05). */
export function pagamentosDe(p: Premissas, custos: Partial<Record<CodigoCusto, number[]>>): Partial<Record<CodigoCusto, number[]>> {
  const folha = custos.DRE211!, provisao = folha.map((v) => v * p.folha.provisaoFeriasDecimo)
  const { pago } = cronogramaProvisao({ provisaoMensal: provisao, mesesPagamento: p.folha.mesesPagamento, mesInicial: 1 })
  const saida: Partial<Record<CodigoCusto, number[]>> = { DRE211: folha.map((v, i) => v - provisao[i] + pago[i]) }
  for (const [cod, partes] of Object.entries(p.pagamentoFracionado ?? {}) as [CodigoCusto, number[]][]) {
    const c = custos[cod]
    if (c && cod !== 'DRE211') saida[cod] = c.map((_, i) => partes.reduce((t, x, k) => t + (i >= k ? x * c[i - k] : 0), 0))
  }
  return saida
}

/** Roda o motor e divide a dívida em curto prazo (principal a vencer em 12 meses) e longo prazo, com os ajustes do usuário (RN-BAL-03). */
export function calcularResultado(p: Premissas, entrada: EntradaMensal): ResultadoMensal {
  const r = calcularMensal(entrada), n = entrada.meses, total = r.balanco.emprestimos
  const curto = zeros(n), contratado = zeros(n)
  for (const c of p.contratos) {
    const i0 = c.inicio ?? 0, ini = i0 === 0 ? 0 : i0 + 1, { amortizacao, saldo } = cronogramaContrato(c)
    for (let i = i0; i < n; i++) {
      contratado[i] += i < ini ? c.principal : saldo[i - ini] ?? 0
      for (let k = Math.max(0, i + 1 - ini); k <= i + 12 - ini; k++) curto[i] += amortizacao[k] ?? 0
    }
  }
  const ajustes = (p.ajustesPrazo ?? []).map((a) => ({ de: indiceDoMes(a.mes, p.anoInicial), valor: a.valor }))
  r.balanco.emprestimosCurto = total.map((v, i) => {
    const sugerida = Math.max(0, v - contratado[i]) // a captação sugerida é quitada com a primeira sobra de caixa
    return Math.min(v, Math.max(0, curto[i] + sugerida + ajustes.reduce((t, a) => t + (i >= a.de ? a.valor : 0), 0)))
  })
  r.balanco.emprestimosLongo = total.map((v, i) => v - r.balanco.emprestimosCurto[i])
  return r
}

export function calcularPlano(p: Premissas): Plano {
  validar(p)
  const n = p.meses
  const ano = (i: number) => Math.floor(i / 12)
  const calendario = (i: number) => ({ y: ano(i), m: i % 12, dias: diasNoMes(p.anoInicial + ano(i), (i % 12) + 1) })

  // ----- Receita (RN-REC) -----
  const nAnos = Math.ceil(n / 12), porAno = (c: ChaveAno, padrao: number) => Array.from({ length: nAnos }, (_, y) => premissaDoAno(p, c, y, padrao))
  const acumular = (taxas: number[], ate: number) => taxas.slice(0, ate).reduce((f, t) => f * (1 + t), 1)
  const reajusteTarifa = porAno('indiceTarifa', p.indiceTarifa), quadro = porAno('crescimentoQuadro', p.folha.crescimentoQuantidade), encargos = porAno('encargos', p.folha.encargos), cdi = porAno('cdiMensal', p.cdiMensal)
  const crescimento = porAno('crescimentoVegetativo', p.crescimentoVegetativo).slice(1) // o 1º ano é a base
  const fatorTrafego = Array.from({ length: nAnos }, (_, y) => acumular(crescimento, y))
  const tarifaLeve = Array.from({ length: n }, (_, i) => {
    const { y, m } = calendario(i)
    return p.tarifaLeve * acumular(reajusteTarifa, y + (m + 1 >= p.mesReajuste ? 1 : 0))
  })
  const ajustes: AjusteRegistrado[] = []
  const ajustesPorChave = new Map<string, typeof p.ajustesVdm>()
  for (const a of p.ajustesVdm) { const k = `${a.praca}:${a.mes}`; ajustesPorChave.set(k, [...(ajustesPorChave.get(k) ?? []), a]) }
  const ajusteDe = (praca: string, mes: number) => (ajustesPorChave.get(`${praca}:${mes}`) ?? []).reduce((f, a) => f * a.fator, 1)
  // Entrada e saída de cada praça: valida antes de calcular, para recusar período invertido ou data malformada.
  const janela = p.pracas.map((pr) => {
    const ini = pr.inicio ? indiceDoMes(pr.inicio, p.anoInicial) : -Infinity
    const fi = pr.fim ? indiceDoMes(pr.fim, p.anoInicial) : Infinity
    if (fi < ini) throw new RangeError(`a saída da ${pr.nome} não pode ser anterior à entrada`)
    return [ini, fi] as const
  })
  const manual = zeros(n), avi = zeros(n)
  const receitaPraca = p.pracas.map(() => zeros(n))
  for (let i = 0; i < n; i++) {
    const { y, m, dias } = calendario(i)
    p.pracas.forEach((pr, k) => {
      if (i < janela[k][0] || i > janela[k][1]) return // praça fora de operação neste mês
      const fator = ajusteDe(pr.id, i)
      const g = fatorTrafego[y] - 1
      const vdmCalculado = pr.vdm * (1 + g) * p.sazonalidade[m]
      if (fator !== 1) {
        const a = ajustesPorChave.get(`${pr.id}:${i}`)![0]
        ajustes.push({ ...a, fator, valorCalculado: vdmCalculado, valorAjustado: vdmCalculado * fator })
      }
      for (const [partCat, mult] of [[1 - p.participacaoPesado, 1], [p.participacaoPesado, p.multiplicadorPesado]] as const) {
        for (const [canal, partCanal, desc] of [['manual', p.participacaoManual, 0], ['avi', 1 - p.participacaoManual, p.descontoAVI]] as const) {
          const r = receitaPedagio({
            vdmReal: pr.vdm * fator, crescimento: g, sazonalidade: p.sazonalidade[m], dias,
            participacaoCanal: partCat * partCanal, tarifa: tarifaLeve[i] * mult, descontoCanal: desc,
          }) / 1000
          receitaPraca[k][i] += r
          if (canal === 'manual') manual[i] += r; else avi[i] += r
        }
      }
    })
  }
  const interReceita = Array.from({ length: n }, () => p.receitaIntercompanyMensal ?? 0)
  const acessoria = Array.from({ length: n }, (_, i) => p.receitaAcessoriaMensal * Math.pow(1 + p.indiceAcessoria, ano(i)) + interReceita[i])
  const receitaOperacional = Array.from({ length: n }, (_, i) => manual[i] + avi[i] + acessoria[i])

  // ----- Tributos (RN-TRI) -----
  const vig = (c: keyof Premissas['vigencias']) => aliquotasPorMes(p.vigencias[c], p.anoInicial, n)
  const fatorISS = vig('DRE133')
  const issMes = Array.from({ length: n }, (_, i) => {
    const efetiva = p.pracas.length ? aliquotaEfetiva(receitaPraca.map((r) => r[i]), p.pracas.map((x) => x.issAliquota)) : 0
    return efetiva * fatorISS[i]
  })

  // ----- Folha (RN-FOL) -----
  const detalheCustos: LinhaDetalhe[] = []
  const folhaTotal = zeros(n)
  const porCC = new Map<string, number[]>()
  for (const l of p.folha.linhas) {
    const s = p.folha.sindicatos.find((x) => x.id === l.sindicato)
    if (!s) throw new RangeError(`sindicato desconhecido: ${l.sindicato}`)
    const serie = porCC.get(l.cc) ?? zeros(n)
    const dissidio = porAno(`dissidio:${s.id}`, s.percentual)
    for (let i = 0; i < n; i++) {
      const a = p.anoInicial + ano(i)
      const reaj = Array.from({ length: ano(i) + 1 }, (_, k) => ({ dataBase: `${p.anoInicial + k}-${String(s.mesDataBase).padStart(2, '0')}`, percentual: dissidio[k] }))
      const diss = fatorDissidio(reaj, `${a}-${String((i % 12) + 1).padStart(2, '0')}`) - 1
      serie[i] += folhaMensal({
        quantidade: (l.quantidadeMes?.[Math.min(i, 11)] ?? l.quantidade) * acumular(quadro.slice(1), ano(i)),
        salarioMedio: l.salario, dissidio: diss, encargos: encargos[ano(i)], beneficios: l.beneficios,
      }) / 1000
    }
    porCC.set(l.cc, serie)
  }
  for (const [cc, serie] of porCC) {
    detalheCustos.push({ cc, conta: '3.1.01', nome: 'Mão de obra e encargos', rubrica: 'DRE211', valores: serie })
    serie.forEach((v, i) => (folhaTotal[i] += v))
  }

  // ----- Opex (RN-OPX) -----
  const custos: Partial<Record<CodigoCusto, number[]>> = {}
  const intercompanyCusto = zeros(n)
  for (const l of p.opex) {
    const ano0 = projetarConta({
      realizadoNoPeriodo: l.realizadoNoPeriodo, mesesDoPeriodo: l.mesesDoPeriodo, indice: l.indice,
      mesesProjetados: 12, manual: l.manual,
    })
    const ano2 = ano0.map((v, m) => l.manual?.[12 + m] ?? v * (1 + (l.indiceAno2 ?? l.indice)))
    const serie = Array.from({ length: n }, (_, i) => (l.regra ? receitaOperacional[i] * l.regra.pct
      : ano(i) === 0 ? ano0[i] : ano2[i % 12] * Math.pow(1 + l.indice, ano(i) - 1)))
    detalheCustos.push({ cc: l.cc, conta: l.conta, nome: l.nome, rubrica: l.rubrica, valores: serie, intercompany: l.intercompany })
    const acc = (custos[l.rubrica] ??= zeros(n))
    serie.forEach((v, i) => (acc[i] += v))
    if (l.intercompany) serie.forEach((v, i) => (intercompanyCusto[i] += v))
  }
  custos.DRE211 = folhaTotal

  // ----- Capex e depreciação (RN-DEP, RN-CPX) -----
  const capex = serieCapex(p.investimentos, p.anoInicial, n)
  const depreciacao = Array.from({ length: n }, () => p.depreciacaoExistente)
  for (const inv of p.investimentos) {
    depreciacaoLinear({ custo: inv.valor, taxaAnual: inv.taxaAnual, entradaOperacao: inv.entradaOperacao, anoInicial: p.anoInicial, meses: n, fimConcessao: p.fimConcessao })
      .forEach((v, i) => (depreciacao[i] += v))
  }

  // ----- Dívida (RN-FIN) -----
  const principal = soma(p.contratos.filter((c) => (c.inicio ?? 0) === 0).map((c) => c.principal))
  const amortizacao = zeros(n)
  const captacao = zeros(n)
  // Cada contrato rende juros na sua própria taxa; o novo entra como captação no mês de início.
  const tranches = p.contratos.map((c) => {
    const i0 = c.inicio ?? 0
    const desloca = i0 === 0 ? 0 : i0 + 1 // a 1ª parcela vem no mês seguinte ao da captação
    const am = zeros(n), cap = zeros(n)
    cronogramaContrato(c).amortizacao.forEach((v, k) => { if (desloca + k < n) { am[desloca + k] += v; amortizacao[desloca + k] += v } })
    if (i0 > 0 && i0 < n) { cap[i0] += c.principal; captacao[i0] += c.principal }
    return { taxaAnual: c.taxaAnual, saldoInicial: i0 === 0 ? c.principal : 0, amortizacao: am, captacao: cap }
  })
  // A captação sugerida para o caixa mínimo usa a taxa do primeiro contrato, ou a do mais recente se não houver.
  const taxaAnual = p.contratos[0]?.taxaAnual ?? 0

  const inicial = { ...p.inicial, patrimonioLiquido: 0 }
  inicial.patrimonioLiquido =
    p.inicial.caixa + p.inicial.contasReceber + p.inicial.permanente -
    (p.inicial.fornecedores + p.inicial.tributosAPagar + p.inicial.impostoRendaAPagar + p.inicial.dividendosAPagar + principal)

  const entrada: EntradaMensal = {
    anoInicial: p.anoInicial, meses: n,
    receita: { DRE111: manual, DRE112: avi, DRE113: acessoria, DRE120: zeros(n) },
    prazosRecebimento: { DRE111: p.prazos.manual, DRE112: p.prazos.avi, DRE113: p.prazos.acessoria },
    aliquotasReceita: {
      DRE131: vig('DRE131'), DRE132: vig('DRE132'), DRE133: issMes,
      DRE134: vig('DRE134'), DRE135: vig('DRE135'), DRE136: vig('DRE136'),
    },
    custos, pagamentoCustoNoMes: p.pagamentoNoMes, pagoEspecifico: pagamentosDe(p, custos),
    depreciacao, capex, naoOperacional: zeros(n),
    outrasDespesasFinanceiras: Array.from({ length: n }, () => p.outrasDespesasFinanceirasMensal),
    dividendosDeclarados: Array.from({ length: n }, () => p.dividendoMensal),
    payoutDividendos: p.payoutDividendos,
    emprestimo: { saldoInicial: principal, taxaAnual, amortizacao, captacao, tranches },
    receitaFinanceira: {
      cdiMensal: Array.from({ length: n }, (_, i) => cdi[ano(i)]), percentualCDI: p.percentualCDI,
      percentualAplicado: p.percentualAplicado, aliquotaPIS: p.aliquotaPIS, aliquotaCOFINS: p.aliquotaCOFINS,
    },
    lalur: { ...p.lalur, adicoes: zeros(n), exclusoes: zeros(n) },
    caixaMinimo: p.caixaMinimo,
    quitarCaptacaoComSobra: p.quitarCaptacaoComSobra,
    inicial,
  }
  for (const c of Object.keys(custos)) if (!(CODIGOS_CUSTO as readonly string[]).includes(c)) throw new RangeError(`rubrica ${c} não suportada`)
  return { premissas: p, meses: n, entrada, resultado: calcularResultado(p, entrada), tarifaLeve, fatorTrafego, ajustes, detalheCustos, receitaPraca, intercompanyCusto, intercompanyReceita: interReceita }
}

type Canal = 'DRE111' | 'DRE112' | 'DRE113'
/** Recalcula os três demonstrativos trocando séries de entrada (realizado importado, previsão). As regras são as mesmas do plano. */
export function remontar(base: Plano, m: { meses: number; receita: Record<Canal, number[]>; receitaPraca: number[][]; detalhe: LinhaDetalhe[]; capex: number[]; rendimento?: (number | null)[]; aliquotas?: EntradaMensal['aliquotasReceita'] }): Plano {
  const { premissas: p, entrada: e } = base, n = m.meses, corta = (s: number[]) => s.slice(0, n)
  const custos: Partial<Record<CodigoCusto, number[]>> = {}, intercompanyCusto = zeros(n)
  for (const d of m.detalhe) {
    const acc = (custos[d.rubrica] ??= zeros(n))
    d.valores.forEach((v, i) => { acc[i] += v; if (d.intercompany) intercompanyCusto[i] += v })
  }
  custos.DRE211 ??= zeros(n)
  const entrada: EntradaMensal = {
    ...e, meses: n, receita: { ...m.receita, DRE120: corta(e.receita.DRE120) },
    aliquotasReceita: Object.fromEntries(Object.entries(m.aliquotas ?? e.aliquotasReceita).map(([k, s]) => [k, corta(s)])) as EntradaMensal['aliquotasReceita'],
    custos, pagoEspecifico: pagamentosDe(p, custos), depreciacao: corta(e.depreciacao), capex: m.capex, naoOperacional: corta(e.naoOperacional),
    outrasDespesasFinanceiras: corta(e.outrasDespesasFinanceiras), dividendosDeclarados: corta(e.dividendosDeclarados),
    emprestimo: {
      ...e.emprestimo, amortizacao: corta(e.emprestimo.amortizacao), captacao: corta(e.emprestimo.captacao),
      tranches: e.emprestimo.tranches?.map((t) => ({ ...t, amortizacao: corta(t.amortizacao), captacao: corta(t.captacao) })),
    },
    receitaFinanceira: { ...e.receitaFinanceira, cdiMensal: corta(e.receitaFinanceira.cdiMensal), realizado: m.rendimento },
    lalur: { ...e.lalur, adicoes: corta(e.lalur.adicoes), exclusoes: corta(e.lalur.exclusoes) },
  }
  return {
    ...base, premissas: { ...p, meses: n }, meses: n, entrada, resultado: calcularResultado(p, entrada), detalheCustos: m.detalhe, receitaPraca: m.receitaPraca,
    tarifaLeve: corta(base.tarifaLeve), intercompanyCusto, intercompanyReceita: corta(base.intercompanyReceita),
  }
}

/** Chave de uma linha de custo no realizado: a conta, ou conta/CC quando a mesma conta existe em vários CCs (folha). */
export const chaveCusto = (d: Pick<LinhaDetalhe, 'conta' | 'cc' | 'rubrica'>) => (d.rubrica === 'DRE211' ? `${d.conta}/${d.cc}` : d.conta)

/** Realizado de demonstração: mesmas regras, tráfego e custos um pouco diferentes do orçado, até o mês de corte. */
export function gerarRealizado(p: Premissas, _horizonte: number, mesCorte: number): Plano {
  let semente = 42
  const rnd = () => { semente = (semente * 1664525 + 1013904223) % 4294967296; return semente / 4294967296 }
  const pert: Premissas = {
    ...p, meses: mesCorte,
    pracas: p.pracas.map((x) => ({ ...x, vdm: x.vdm * (0.96 + rnd() * 0.05) })),
    opex: p.opex.map((l) => ({ ...l, manual: undefined, realizadoNoPeriodo: l.realizadoNoPeriodo * (0.92 + rnd() * 0.16) })),
  }
  const r = calcularPlano(pert), imp = p.realizado
  if (!imp || !Object.keys(imp).length) return r
  const troca = (chave: string, s: number[]) => s.map((v, i) => imp[chave]?.[i] ?? v), rec = r.entrada.receita
  const receita = { DRE111: troca('DRE111', rec.DRE111), DRE112: troca('DRE112', rec.DRE112), DRE113: troca('DRE113', rec.DRE113) }
  const fator = Array.from({ length: mesCorte }, (_, i) => (receita.DRE111[i] + receita.DRE112[i]) / (rec.DRE111[i] + rec.DRE112[i] || 1))
  return remontar(r, {
    meses: mesCorte, receita, receitaPraca: r.receitaPraca.map((s) => s.map((v, i) => v * fator[i])), capex: troca('capex', r.entrada.capex),
    detalhe: r.detalheCustos.map((d) => ({ ...d, valores: troca(chaveCusto(d), d.valores) })), rendimento: imp.DRE501,
  })
}

/** Consolida a controladora (100%) com a controlada (integral, com minoritários) e elimina o intercompany. */
export function consolidarPlanos(a: Plano, b: Plano, participacaoB: number, meses: number) {
  const tot = (pl: Plano, c: string) => soma(pl.resultado.dre[c].slice(0, meses))
  const valores = (pl: Plano) => ({ receita: tot(pl, 'DRE100'), custo: tot(pl, 'DRE200'), resultadoLiquido: tot(pl, 'DRE900') })
  return consolidar(
    [
      { id: a.premissas.nome, participacao: 1, metodo: 'integral', valores: valores(a) },
      { id: b.premissas.nome, participacao: participacaoB, metodo: 'integral', valores: valores(b) },
    ],
    [{
      de: a.premissas.nome, para: b.premissas.nome, contaDe: 'custo', contaPara: 'receita',
      valorDe: soma(a.intercompanyCusto.slice(0, meses)), valorPara: soma(b.intercompanyReceita.slice(0, meses)),
    }],
  )
}
