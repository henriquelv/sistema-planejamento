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
import type { Premissas } from './premissas'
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
  ajustes: AjusteRegistrado[]
  detalheCustos: LinhaDetalhe[]
  /** Receita de pedágio de cada praça, na ordem de `premissas.pracas`. */
  receitaPraca: number[][]
  intercompanyCusto: number[]
  intercompanyReceita: number[]
}

const zeros = (n: number) => new Array<number>(n).fill(0)
const soma = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0)

function validar(p: Premissas) {
  if (!Number.isInteger(p.meses) || p.meses < 1 || p.meses > 360) throw new RangeError('o horizonte vai de 1 a 360 meses (30 anos)')
  for (const [nome, v] of [['participação de pesados', p.participacaoPesado], ['participação da cobrança manual', p.participacaoManual], ['desconto AVI', p.descontoAVI]] as const) {
    if (!(v >= 0 && v <= 1)) throw new RangeError(`${nome} deve estar entre 0 e 1`)
  }
  if (!Number.isInteger(p.mesReajuste) || p.mesReajuste < 1 || p.mesReajuste > 12) throw new RangeError('mês de reajuste deve ser de 1 a 12')
  if (p.sazonalidade.length !== 12) throw new RangeError('a sazonalidade precisa de 12 fatores')
}

export function calcularPlano(p: Premissas): Plano {
  validar(p)
  const n = p.meses
  const ano = (i: number) => Math.floor(i / 12)
  const calendario = (i: number) => ({ y: ano(i), m: i % 12, dias: diasNoMes(p.anoInicial + ano(i), (i % 12) + 1) })

  // ----- Receita (RN-REC) -----
  const tarifaLeve = Array.from({ length: n }, (_, i) => {
    const { y, m } = calendario(i)
    return p.tarifaLeve * Math.pow(1 + p.indiceTarifa, y + (m + 1 >= p.mesReajuste ? 1 : 0))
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
      const g = Math.pow(1 + p.crescimentoVegetativo, y) - 1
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
    for (let i = 0; i < n; i++) {
      const a = p.anoInicial + ano(i)
      const reaj = Array.from({ length: ano(i) + 1 }, (_, k) => ({ dataBase: `${p.anoInicial + k}-${String(s.mesDataBase).padStart(2, '0')}`, percentual: s.percentual }))
      const diss = fatorDissidio(reaj, `${a}-${String((i % 12) + 1).padStart(2, '0')}`) - 1
      serie[i] += folhaMensal({
        quantidade: l.quantidade * Math.pow(1 + p.folha.crescimentoQuantidade, ano(i)),
        salarioMedio: l.salario, dissidio: diss, encargos: p.folha.encargos, beneficios: l.beneficios,
      }) / 1000
    }
    porCC.set(l.cc, serie)
  }
  for (const [cc, serie] of porCC) {
    detalheCustos.push({ cc, conta: '3.1.01', nome: 'Mão de obra e encargos', rubrica: 'DRE211', valores: serie })
    serie.forEach((v, i) => (folhaTotal[i] += v))
  }
  const provisao = folhaTotal.map((v) => v * p.folha.provisaoFeriasDecimo)
  const prov = cronogramaProvisao({ provisaoMensal: provisao, mesesPagamento: p.folha.mesesPagamento, mesInicial: 1 })
  const pagoFolha = folhaTotal.map((v, i) => v - provisao[i] + prov.pago[i])

  // ----- Opex (RN-OPX) -----
  const custos: Partial<Record<CodigoCusto, number[]>> = {}
  const intercompanyCusto = zeros(n)
  for (const l of p.opex) {
    const ano0 = projetarConta({
      realizadoNoPeriodo: l.realizadoNoPeriodo, mesesDoPeriodo: l.mesesDoPeriodo, indice: l.indice,
      mesesProjetados: 12, manual: l.manual,
    })
    const serie = Array.from({ length: n }, (_, i) =>
      l.regra ? receitaOperacional[i] * l.regra.pct : ano0[i % 12] * Math.pow(1 + l.indice, ano(i)))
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

  const pagoEspecifico: Partial<Record<CodigoCusto, number[]>> = { DRE211: pagoFolha }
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
    custos, pagamentoCustoNoMes: p.pagamentoNoMes, pagoEspecifico,
    depreciacao, capex, naoOperacional: zeros(n),
    outrasDespesasFinanceiras: Array.from({ length: n }, () => p.outrasDespesasFinanceirasMensal),
    dividendosDeclarados: Array.from({ length: n }, () => p.dividendoMensal),
    payoutDividendos: p.payoutDividendos,
    emprestimo: { saldoInicial: principal, taxaAnual, amortizacao, captacao, tranches },
    receitaFinanceira: {
      cdiMensal: Array.from({ length: n }, () => p.cdiMensal), percentualCDI: p.percentualCDI,
      percentualAplicado: p.percentualAplicado, aliquotaPIS: p.aliquotaPIS, aliquotaCOFINS: p.aliquotaCOFINS,
    },
    lalur: { ...p.lalur, adicoes: zeros(n), exclusoes: zeros(n) },
    caixaMinimo: p.caixaMinimo,
    quitarCaptacaoComSobra: p.quitarCaptacaoComSobra,
    inicial,
  }
  for (const c of Object.keys(custos)) if (!(CODIGOS_CUSTO as readonly string[]).includes(c)) throw new RangeError(`rubrica ${c} não suportada`)
  return { premissas: p, meses: n, entrada, resultado: calcularMensal(entrada), tarifaLeve, ajustes, detalheCustos, receitaPraca, intercompanyCusto, intercompanyReceita: interReceita }
}

/** Realizado sintético: mesmas regras, tráfego e custos um pouco diferentes do orçado, até o mês de corte. */
export function gerarRealizado(p: Premissas, _horizonte: number, mesCorte: number): Plano {
  let semente = 42
  const rnd = () => { semente = (semente * 1664525 + 1013904223) % 4294967296; return semente / 4294967296 }
  const pert: Premissas = {
    ...p, meses: mesCorte,
    pracas: p.pracas.map((x) => ({ ...x, vdm: x.vdm * (0.96 + rnd() * 0.05) })),
    opex: p.opex.map((l) => ({ ...l, manual: undefined, realizadoNoPeriodo: l.realizadoNoPeriodo * (0.92 + rnd() * 0.16) })),
  }
  return calcularPlano(pert)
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
