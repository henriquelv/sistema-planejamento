// Motor mensal integrado: DRE, Fluxo de Caixa e Balanço na ordem da seção 4.15.
// Valores em R$ mil, sem arredondamento intermediário (RNF-06). O balanço é montado por
// partidas dobradas (cada lançamento tem contrapartida), por isso o Check só falha se a
// entrada for inconsistente. No Fluxo, saídas ficam como valores positivos "pagos".

import { apurarLalur, diasNoMes, recebimentoComPrazo } from './index'

/** O Check é zero; esta folga só absorve o erro de ponto flutuante. */
export const TOLERANCIA_CHECK = 1e-6

export const CODIGOS_CUSTO = [
  'DRE211', 'DRE212', 'DRE213', 'DRE214', 'DRE215', 'DRE216',
  'DRE221', 'DRE222', 'DRE223', 'DRE224', 'DRE225', 'DRE231',
] as const
export type CodigoCusto = (typeof CODIGOS_CUSTO)[number]
type CanalReceita = 'DRE111' | 'DRE112' | 'DRE113'
const CANAIS: CanalReceita[] = ['DRE111', 'DRE112', 'DRE113']
const TRIBUTOS_RECEITA = ['DRE131', 'DRE132', 'DRE133', 'DRE134', 'DRE135', 'DRE136'] as const

export interface EntradaMensal {
  /** O primeiro mês é sempre janeiro de anoInicial. */
  anoInicial: number
  meses: number
  receita: Record<CanalReceita | 'DRE120', number[]>
  /** Prazo D+N em dias, de 0 até o menor mês do período (prazos de até um mês). */
  prazosRecebimento: Record<CanalReceita, number>
  /** Alíquotas por mês, já com a vigência aplicada. */
  aliquotasReceita: Record<'DRE131' | 'DRE132' | 'DRE133', number[]> &
    Partial<Record<'DRE134' | 'DRE135' | 'DRE136', number[]>>
  custos: Partial<Record<CodigoCusto, number[]>>
  /** Fração do custo paga no próprio mês; o resto é pago no mês seguinte. Padrão 1. */
  pagamentoCustoNoMes: Partial<Record<CodigoCusto, number>>
  /** Calendário de pagamento próprio, mês a mês: substitui pagamentoCustoNoMes naquele custo. */
  pagoEspecifico?: Partial<Record<CodigoCusto, number[]>>
  depreciacao: number[]
  capex: number[]
  naoOperacional: number[]
  outrasDespesasFinanceiras: number[]
  dividendosDeclarados: number[]
  /** RN-FC-09: se informado, do 2º mês em diante o dividendo é este percentual do lucro líquido do mês anterior. */
  payoutDividendos?: number
  /**
   * Dívida. Sem `tranches`, tudo é um único contrato na taxa informada. Com `tranches`, cada contrato rende juros na
   * sua própria taxa; `taxaAnual` passa a ser a taxa da captação sugerida automaticamente para o caixa mínimo.
   */
  emprestimo: {
    saldoInicial: number; taxaAnual: number; amortizacao: number[]; captacao: number[]
    tranches?: { taxaAnual: number; saldoInicial: number; amortizacao: number[]; captacao: number[] }[]
  }
  receitaFinanceira: {
    cdiMensal: number[]; percentualCDI: number; percentualAplicado: number
    aliquotaPIS: number; aliquotaCOFINS: number
    /** Rendimento já realizado (importado): substitui o cálculo naquele mês (RF-18). */
    realizado?: (number | null)[]
  }
  lalur: {
    aliquotaIR: number; aliquotaAdicional: number; limiteAdicionalMensal: number; aliquotaCSLL: number
    prejuizoInicial: number; baseNegativaInicial: number
    adicoes: number[]; exclusoes: number[]
  }
  caixaMinimo: number
  /** A captação sugerida para o caixa mínimo é quitada com a sobra de caixa acima do mínimo. Padrão: sim. */
  quitarCaptacaoComSobra?: boolean
  /** Balanço de abertura: precisa fechar (ativo = passivo + patrimônio líquido). */
  inicial: {
    caixa: number; contasReceber: number; permanente: number; fornecedores: number
    tributosAPagar: number; impostoRendaAPagar: number; dividendosAPagar: number; patrimonioLiquido: number
  }
}

export interface ResultadoMensal {
  dre: Record<string, number[]>
  /** Percentual em fração (0,35 = 35%). Fica nulo quando a receita líquida é zero. */
  margemEbitda: (number | null)[]
  fluxo: Record<string, number[]>
  balanco: Record<string, number[]>
  check: number[]
  alertasCaixaMinimo: boolean[]
  captacaoAutomatica: number[]
  dividendosDeclarados: number[]
}

const soma = (xs: number[]) => xs.reduce((a, b) => a + b, 0)

function validar(e: EntradaMensal) {
  const n = e.meses
  if (!Number.isInteger(n) || n < 1 || n > 360) throw new RangeError('meses deve ser de 1 a 360')
  if (!Number.isInteger(e.anoInicial)) throw new RangeError('anoInicial inválido')
  const exigir = (nome: string, s: number[]) => {
    if (s.length !== n) throw new RangeError(`a série ${nome} tem ${s.length} meses, esperado ${n}`)
  }
  for (const [k, s] of Object.entries(e.receita)) exigir(`receita ${k}`, s)
  for (const [k, s] of Object.entries(e.aliquotasReceita)) exigir(`alíquota ${k}`, s)
  for (const [k, s] of Object.entries(e.custos)) {
    if (!(CODIGOS_CUSTO as readonly string[]).includes(k)) throw new RangeError(`código de custo não suportado: ${k}`)
    exigir(`custo ${k}`, s as number[])
  }
  for (const [k, f] of Object.entries(e.pagamentoCustoNoMes)) {
    if (f! < 0 || f! > 1) throw new RangeError(`pagamento no mês de ${k} deve estar entre 0 e 1`)
  }
  for (const [k, s] of Object.entries(e.pagoEspecifico ?? {})) exigir(`pagamento ${k}`, s as number[])
  exigir('depreciação', e.depreciacao); exigir('capex', e.capex)
  exigir('não operacional', e.naoOperacional); exigir('outras despesas financeiras', e.outrasDespesasFinanceiras)
  exigir('dividendos', e.dividendosDeclarados)
  exigir('amortização', e.emprestimo.amortizacao); exigir('captação', e.emprestimo.captacao)
  for (const t of e.emprestimo.tranches ?? []) { exigir('amortização do contrato', t.amortizacao); exigir('captação do contrato', t.captacao) }
  if (e.emprestimo.tranches && Math.abs(e.emprestimo.tranches.reduce((a, t) => a + t.saldoInicial, 0) - e.emprestimo.saldoInicial) > TOLERANCIA_CHECK) {
    throw new RangeError('o saldo inicial da dívida não é a soma dos saldos iniciais dos contratos')
  }
  exigir('CDI', e.receitaFinanceira.cdiMensal)
  exigir('adições', e.lalur.adicoes); exigir('exclusões', e.lalur.exclusoes)

  const i = e.inicial
  const ativo = i.caixa + i.contasReceber + i.permanente
  const passivo = i.fornecedores + i.tributosAPagar + i.impostoRendaAPagar + i.dividendosAPagar + e.emprestimo.saldoInicial + i.patrimonioLiquido
  if (Math.abs(ativo - passivo) > TOLERANCIA_CHECK) {
    throw new RangeError(`o balanço de abertura não fecha: ativo ${ativo}, passivo mais patrimônio ${passivo}`)
  }
}

export function calcularMensal(e: EntradaMensal): ResultadoMensal {
  validar(e)
  const n = e.meses
  const z = () => new Array<number>(n).fill(0)
  const mapa = (cods: string[]) => Object.fromEntries(cods.map((c) => [c, z()])) as Record<string, number[]>

  const dre = mapa([
    'DRE100', 'DRE110', 'DRE111', 'DRE112', 'DRE113', 'DRE120', 'DRE130', 'DRE131', 'DRE132', 'DRE133', 'DRE134', 'DRE135', 'DRE136',
    'DRE200', 'DRE210', ...CODIGOS_CUSTO.slice(0, 6), 'DRE220', ...CODIGOS_CUSTO.slice(6, 11), 'DRE230', 'DRE231',
    'DRE300', 'DRE301', 'DRE400', 'DRE500', 'DRE501', 'DRE600', 'DRE601', 'DRE605', 'DRE610', 'DRE611',
    'DRE700', 'DRE800', 'DRE810', 'DRE821', 'DRE823', 'DRE900', 'DRE910',
  ])
  const fluxo = mapa([
    'saldoInicial', 'recebimentos', 'receitaFinanceira', 'naoOperacional', 'tributosPagos', 'custosPagos',
    'custoConstrucao', 'investimentos', 'juros', 'outrasDespesasFinanceiras', 'impostoRendaPago',
    'amortizacao', 'captacao', 'dividendosPagos', 'geracaoDeCaixa', 'ajusteCambial', 'saldoFinal',
  ])
  const balanco = mapa([
    'disponivel', 'aplicacoes', 'numerarioTransito', 'contasReceber', 'permanente', 'ativoTotal', 'fornecedores', 'tributos',
    'impostoRendaAPagar', 'dividendosAPagar', 'emprestimos', 'patrimonioLiquido', 'passivoTotal',
  ])
  const check = z()
  const margemEbitda: (number | null)[] = new Array(n).fill(null)
  const alertasCaixaMinimo: boolean[] = new Array(n).fill(false)
  const captacaoAutomatica = z()
  const dividendosDeclarados = z()

  const taxaMensal = Math.pow(1 + e.emprestimo.taxaAnual, 1 / 12) - 1
  const l = e.lalur
  const rf = e.receitaFinanceira

  // Saldos que passam de um mês para o seguinte.
  let carryReceber = e.inicial.contasReceber
  let carryCusto: Partial<Record<CodigoCusto, number>> = {}
  let fornecedoresAnterior = e.inicial.fornecedores
  let apuradoAnterior = e.inicial.tributosAPagar
  let irPagarAnterior = e.inicial.impostoRendaAPagar
  let dividendosPagarAnterior = e.inicial.dividendosAPagar
  const mensalDe = (a: number) => Math.pow(1 + a, 1 / 12) - 1
  const tr = (e.emprestimo.tranches ?? [e.emprestimo]).map((t) => ({ taxa: mensalDe(t.taxaAnual), saldo: t.saldoInicial, amort: t.amortizacao, capt: t.captacao }))
  let saldoAuto = 0 // captação sugerida para o caixa mínimo, a juros próprios
  let saldoEmprestimo = e.emprestimo.saldoInicial
  let saldoCaixa = e.inicial.caixa
  let permanente = e.inicial.permanente
  let patrimonio = e.inicial.patrimonioLiquido
  let estoqueIR = l.prejuizoInicial
  let estoqueCSLL = l.baseNegativaInicial
  let lucroAno = 0, adicoesAno = 0, exclusoesAno = 0, irAno = 0, csllAno = 0

  for (let i = 0; i < n; i++) {
    const ano = e.anoInicial + Math.floor(i / 12)
    const divDeclarado = e.payoutDividendos !== undefined && i > 0
      ? e.payoutDividendos * Math.max(dre.DRE900[i - 1], 0)
      : e.dividendosDeclarados[i]
    dividendosDeclarados[i] = divDeclarado
    const mesDoAno = i % 12
    const dias = diasNoMes(ano, mesDoAno + 1)

    // 1. Receita e recebimento
    let recebidoNoMes = 0, novoCarryReceber = 0, receitaOperacional = 0
    for (const c of CANAIS) {
      const r = e.receita[c][i]
      dre[c][i] = r
      receitaOperacional += r
      const p = recebimentoComPrazo({
        receitaMes: r, receitaMesAnterior: 0, dias, diasMesAnterior: dias, prazoDias: e.prazosRecebimento[c],
      })
      recebidoNoMes += p.noMes
      novoCarryReceber += p.proximoMes
      if (c === 'DRE111') balanco.numerarioTransito[i] = p.proximoMes // RN-FC-02: cobrança manual ainda não creditada
    }
    recebidoNoMes += carryReceber
    dre.DRE120[i] = e.receita.DRE120[i]
    dre.DRE110[i] = receitaOperacional
    dre.DRE100[i] = receitaOperacional + dre.DRE120[i]

    // 2. Tributos sobre a receita (a construção fica fora da base, RN-TRI-05)
    for (const t of TRIBUTOS_RECEITA) {
      dre[t][i] = receitaOperacional * (e.aliquotasReceita[t]?.[i] ?? 0)
      dre.DRE130[i] += dre[t][i]
    }

    // 3. Custos e pagamentos a fornecedores
    let custosPagos = 0, custoConstrucaoPago = 0, totalCustos = 0
    const novoCarryCusto: Partial<Record<CodigoCusto, number>> = {}
    for (const c of CODIGOS_CUSTO) {
      const custo = e.custos[c]?.[i] ?? 0
      const fracao = e.pagamentoCustoNoMes[c] ?? 1
      dre[c][i] = custo
      totalCustos += custo
      const proprio = e.pagoEspecifico?.[c]
      const pago = proprio ? proprio[i] : fracao * custo + (carryCusto[c] ?? 0)
      novoCarryCusto[c] = proprio ? 0 : (1 - fracao) * custo
      if (c === 'DRE231') custoConstrucaoPago = pago
      else custosPagos += pago
    }
    if (i === 0) custosPagos += e.inicial.fornecedores // fornecedores da abertura pagos no 1º mês
    dre.DRE210[i] = soma(CODIGOS_CUSTO.slice(0, 6).map((c) => dre[c][i]))
    dre.DRE220[i] = soma(CODIGOS_CUSTO.slice(6, 11).map((c) => dre[c][i]))
    dre.DRE230[i] = dre.DRE231[i]
    dre.DRE200[i] = dre.DRE210[i] + dre.DRE220[i] + dre.DRE230[i]

    // 4. Depreciação e amortização
    dre.DRE301[i] = e.depreciacao[i]
    dre.DRE300[i] = dre.DRE301[i]
    dre.DRE400[i] = dre.DRE100[i] - dre.DRE130[i] - dre.DRE200[i] - dre.DRE300[i]
    dre.DRE910[i] = dre.DRE400[i] + dre.DRE300[i]
    const receitaLiquida = dre.DRE100[i] - dre.DRE130[i]
    margemEbitda[i] = Math.abs(receitaLiquida) < 1e-12 ? null : dre.DRE910[i] / receitaLiquida

    // 5. Juros dos contratos vigentes (sobre o saldo do mês anterior)
    dre.DRE601[i] = tr.reduce((a, t) => a + t.saldo * t.taxa, 0) + saldoAuto * taxaMensal
    dre.DRE605[i] = e.outrasDespesasFinanceiras[i]

    // 6. Receita financeira sobre o saldo final do mês anterior (RN-RFI-03)
    const recFin = rf.realizado?.[i] ?? Math.max(saldoCaixa, 0) * rf.percentualAplicado * rf.cdiMensal[i] * rf.percentualCDI
    dre.DRE501[i] = recFin
    dre.DRE500[i] = recFin
    dre.DRE610[i] = recFin * rf.aliquotaPIS
    dre.DRE611[i] = recFin * rf.aliquotaCOFINS
    dre.DRE600[i] = dre.DRE601[i] + dre.DRE605[i] + dre.DRE610[i] + dre.DRE611[i]
    dre.DRE700[i] = dre.DRE500[i] - dre.DRE600[i]
    dre.DRE800[i] = e.naoOperacional[i]
    dre.DRE810[i] = dre.DRE400[i] + dre.DRE700[i] + dre.DRE800[i]

    // 7. IR e CSLL acumulados no ano; a despesa do mês é a diferença (RN-LAL-06)
    lucroAno += dre.DRE810[i]; adicoesAno += l.adicoes[i]; exclusoesAno += l.exclusoes[i]
    const ap = apurarLalur({
      lucroAcumulado: lucroAno, adicoes: adicoesAno, exclusoes: exclusoesAno, mesesNoAno: mesDoAno + 1,
      prejuizoAnterior: estoqueIR, baseNegativaAnterior: estoqueCSLL, jaReconhecidoNoAno: irAno + csllAno,
      aliquotaIR: l.aliquotaIR, aliquotaAdicional: l.aliquotaAdicional,
      limiteAdicionalMensal: l.limiteAdicionalMensal, aliquotaCSLL: l.aliquotaCSLL,
    })
    const irAcum = ap.ir + ap.adicional
    dre.DRE823[i] = irAcum - irAno
    dre.DRE821[i] = ap.csll - csllAno
    irAno = irAcum; csllAno = ap.csll
    if (mesDoAno === 11) {
      // RN-LAL-07: na virada do ano, o saldo usado sai e o prejuízo do ano entra
      const novoPrejuizo = Math.max(0, -ap.lucroAjustado)
      estoqueIR = Math.max(0, estoqueIR - ap.compensacao) + novoPrejuizo
      estoqueCSLL = Math.max(0, estoqueCSLL - ap.compensacaoCSLL) + novoPrejuizo
      lucroAno = adicoesAno = exclusoesAno = irAno = csllAno = 0
    }
    dre.DRE900[i] = dre.DRE810[i] - dre.DRE821[i] - dre.DRE823[i]

    // 8. Fluxo: tributos e IR no mês seguinte, dividendos, amortização e captação
    const apurado = dre.DRE130[i] + dre.DRE610[i] + dre.DRE611[i]
    const irDespesa = dre.DRE821[i] + dre.DRE823[i]
    const irPago = Math.max(irPagarAnterior, 0)
    const amortPorContrato = tr.map((t) => Math.min(t.amort[i], t.saldo))
    const amortizacao = amortPorContrato.reduce((a, b) => a + b, 0)
    const captacaoManual = tr.reduce((a, t) => a + t.capt[i], 0)
    const geracaoAntes =
      recebidoNoMes + recFin + e.naoOperacional[i] - apuradoAnterior - custosPagos - custoConstrucaoPago -
      e.capex[i] - dre.DRE601[i] - dre.DRE605[i] - irPago - amortizacao + captacaoManual - dividendosPagarAnterior
    const saldoAntes = saldoCaixa + geracaoAntes
    const alerta = saldoAntes < e.caixaMinimo - 1e-9
    const captacaoAuto = alerta ? e.caixaMinimo - saldoAntes : 0
    alertasCaixaMinimo[i] = alerta
    captacaoAutomatica[i] = captacaoAuto
    // Com sobra de caixa acima do mínimo, a captação sugerida anterior é paga (juros já correram sobre o saldo do mês anterior).
    const quitaAuto = (e.quitarCaptacaoComSobra ?? true) && !alerta && saldoAuto > 0 && saldoAntes > e.caixaMinimo
      ? Math.min(saldoAuto, saldoAntes - e.caixaMinimo) : 0

    const f = fluxo
    f.saldoInicial[i] = saldoCaixa
    f.recebimentos[i] = recebidoNoMes
    f.receitaFinanceira[i] = recFin
    f.naoOperacional[i] = e.naoOperacional[i]
    f.tributosPagos[i] = apuradoAnterior
    f.custosPagos[i] = custosPagos
    f.custoConstrucao[i] = custoConstrucaoPago
    f.investimentos[i] = e.capex[i]
    f.juros[i] = dre.DRE601[i]
    f.outrasDespesasFinanceiras[i] = dre.DRE605[i]
    f.impostoRendaPago[i] = irPago
    f.amortizacao[i] = amortizacao + quitaAuto
    f.captacao[i] = captacaoManual + captacaoAuto
    f.dividendosPagos[i] = dividendosPagarAnterior
    f.geracaoDeCaixa[i] = geracaoAntes + captacaoAuto - quitaAuto
    f.saldoFinal[i] = saldoCaixa + f.geracaoDeCaixa[i]

    // 9. Balanço do mês
    permanente = permanente + e.capex[i] + dre.DRE120[i] - dre.DRE301[i]
    tr.forEach((t, k) => { t.saldo += t.capt[i] - amortPorContrato[k] })
    saldoAuto += captacaoAuto - quitaAuto
    saldoEmprestimo = tr.reduce((a, t) => a + t.saldo, 0) + saldoAuto
    patrimonio = patrimonio + dre.DRE900[i] - divDeclarado
    const fornecedores = fornecedoresAnterior + totalCustos - custosPagos - custoConstrucaoPago
    const irPagar = irPagarAnterior + irDespesa - irPago
    const b = balanco
    b.disponivel[i] = f.saldoFinal[i]
    b.aplicacoes[i] = 0
    b.contasReceber[i] = novoCarryReceber - b.numerarioTransito[i]
    b.permanente[i] = permanente
    b.ativoTotal[i] = b.disponivel[i] + b.aplicacoes[i] + b.numerarioTransito[i] + b.contasReceber[i] + b.permanente[i]
    b.fornecedores[i] = fornecedores
    b.tributos[i] = apurado
    b.impostoRendaAPagar[i] = irPagar
    b.dividendosAPagar[i] = divDeclarado
    b.emprestimos[i] = saldoEmprestimo
    b.patrimonioLiquido[i] = patrimonio
    b.passivoTotal[i] = fornecedores + apurado + irPagar + divDeclarado + saldoEmprestimo + patrimonio
    check[i] = b.ativoTotal[i] - b.passivoTotal[i]

    // Passa os saldos ao mês seguinte
    carryReceber = novoCarryReceber
    carryCusto = novoCarryCusto
    fornecedoresAnterior = fornecedores
    apuradoAnterior = apurado
    irPagarAnterior = irPagar
    dividendosPagarAnterior = divDeclarado
    saldoCaixa = f.saldoFinal[i]
  }

  return { dre, margemEbitda, fluxo, balanco, check, alertasCaixaMinimo, captacaoAutomatica, dividendosDeclarados }
}
