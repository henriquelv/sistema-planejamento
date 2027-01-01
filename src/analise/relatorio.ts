// Estrutura dos relatórios (DRE, Fluxo, Balanço) e como cada linha vira total anual (seção 4.17).
import { anosDe } from '../engine/longoprazo'
import type { Plano } from '../dominio/plano'

export type Fonte = 'dre' | 'fluxo' | 'balanco'
export type TipoAnual = 'soma' | 'primeiro' | 'ultimo' | 'pct'
export interface LinhaRel {
  cod: string; rotulo: string; nivel: 0 | 1 | 2; total?: boolean; grupo?: string // grupo: título de seção exibido acima da linha
  fonte: Fonte; anual: TipoAnual; sinal?: 1 | -1
}
const d = (cod: string, rotulo: string, nivel: 0 | 1 | 2 = 1, total = false): LinhaRel => ({ cod, rotulo, nivel, total, fonte: 'dre', anual: 'soma' })
const f = (cod: string, rotulo: string, nivel: 0 | 1 | 2 = 1, total = false, sinal: 1 | -1 = 1, anual: TipoAnual = 'soma'): LinhaRel => ({ cod, rotulo, nivel, total, fonte: 'fluxo', anual, sinal })
const b = (cod: string, rotulo: string, nivel: 0 | 1 | 2 = 1, total = false): LinhaRel => ({ cod, rotulo, nivel, total, fonte: 'balanco', anual: 'ultimo' })

export const DRE: LinhaRel[] = [
  d('DRE100', 'Receita', 0, true), d('DRE110', 'Receitas operacionais'), d('DRE111', 'Pedágio, cobrança manual', 2), d('DRE112', 'Pedágio, AVI e outros', 2),
  d('DRE113', 'Receitas acessórias', 2), d('DRE120', 'Receita de construção'),
  d('DRE130', 'Tributos sobre a receita', 0, true), d('DRE131', 'PIS', 2), d('DRE132', 'COFINS', 2), d('DRE133', 'ISS', 2),
  d('DRE134', 'CBS', 2), d('DRE135', 'IBS', 2), d('DRE136', 'ICMS', 2),
  d('DRE200', 'Custos', 0, true), d('DRE210', 'Custos operacionais'), d('DRE211', 'Mão de obra', 2), d('DRE212', 'Serviços de terceiros', 2),
  d('DRE213', 'Materiais, equipamentos e veículos', 2), d('DRE214', 'Manutenção', 2), d('DRE215', 'Despesas operacionais', 2), d('DRE216', 'Gastos gerais', 2),
  d('DRE220', 'Custos contratuais'), d('DRE221', 'Verba de fiscalização', 2), d('DRE222', 'Outorga fixa', 2), d('DRE223', 'Outorga variável', 2),
  d('DRE224', 'Polícia Rodoviária', 2), d('DRE225', 'Seguros e garantias', 2), d('DRE230', 'Custos de construção'),
  d('DRE300', 'Depreciação e amortização', 0, true),
  d('DRE400', 'Resultado operacional', 0, true),
  d('DRE500', 'Receitas financeiras', 0, true), d('DRE501', 'Rendimento do caixa', 2),
  d('DRE600', 'Despesas financeiras', 0, true), d('DRE601', 'Juros dos financiamentos', 2), d('DRE605', 'Taxas, comissões e outros', 2),
  d('DRE610', 'PIS sobre receita financeira', 2), d('DRE611', 'COFINS sobre receita financeira', 2),
  d('DRE700', 'Resultado financeiro', 0, true), d('DRE800', 'Receitas e despesas não operacionais'),
  d('DRE810', 'Resultado antes do IR e CSLL', 0, true), d('DRE821', 'Contribuição social corrente', 2), d('DRE823', 'Imposto de renda corrente', 2),
  d('DRE900', 'Resultado líquido', 0, true), { ...d('DRE910', 'EBITDA', 0, true), grupo: 'Indicadores da operação' },
  { cod: 'DRE920', rotulo: 'Margem EBITDA', nivel: 1, fonte: 'dre', anual: 'pct' },
]

export const FLUXO: LinhaRel[] = [
  f('saldoInicial', 'Saldo inicial', 0, true, 1, 'primeiro'),
  f('recebimentos', 'Recebimentos de clientes'), f('receitaFinanceira', 'Receita financeira'), f('naoOperacional', 'Não operacionais'),
  f('tributosPagos', 'Tributos pagos', 1, false, -1), f('custosPagos', 'Custos pagos', 1, false, -1), f('custoConstrucao', 'Custo de construção', 1, false, -1),
  f('investimentos', 'Investimentos (Capex)', 1, false, -1), f('juros', 'Juros pagos', 1, false, -1), f('outrasDespesasFinanceiras', 'Outras despesas financeiras', 1, false, -1),
  f('impostoRendaPago', 'IR e CSLL pagos', 1, false, -1), f('amortizacao', 'Amortização de financiamentos', 1, false, -1),
  f('captacao', 'Captação de empréstimos'), f('dividendosPagos', 'Dividendos pagos', 1, false, -1),
  f('geracaoDeCaixa', 'Geração de caixa', 0, true), f('saldoFinal', 'Saldo final', 0, true, 1, 'ultimo'),
]

export const BALANCO: LinhaRel[] = [
  { ...b('disponivel', 'Disponível'), grupo: 'Ativo' }, b('aplicacoes', 'Aplicações financeiras'), b('numerarioTransito', 'Numerário em trânsito'), b('contasReceber', 'Contas a receber'), b('permanente', 'Permanente'),
  b('ativoTotal', 'Total do ativo', 0, true),
  { ...b('fornecedores', 'Fornecedores'), grupo: 'Passivo e patrimônio líquido' }, b('tributos', 'Tributos'), b('impostoRendaAPagar', 'IR e CSLL a pagar'), b('dividendosAPagar', 'Dividendos a pagar'),
  b('emprestimos', 'Empréstimos'), b('emprestimosCurto', 'Empréstimos, curto prazo', 2), b('emprestimosLongo', 'Empréstimos, longo prazo', 2), b('patrimonioLiquido', 'Patrimônio líquido'), b('passivoTotal', 'Total do passivo', 0, true),
  { cod: 'check', rotulo: 'Conferência (ativo menos passivo)', nivel: 0, fonte: 'balanco', anual: 'ultimo' },
]

export function serieMensal(plano: Plano, l: LinhaRel): number[] {
  const r = plano.resultado
  if (l.cod === 'check') return r.check
  if (l.cod === 'DRE920') return r.margemEbitda.map((m) => (m === null ? NaN : m))
  const base = l.fonte === 'dre' ? r.dre[l.cod] : l.fonte === 'fluxo' ? r.fluxo[l.cod] : r.balanco[l.cod]
  if (!base) return new Array(plano.meses).fill(0)
  return l.sinal === -1 ? base.map((v) => -v) : base
}

export function serieAnual(plano: Plano, l: LinhaRel): number[] {
  if (l.anual === 'pct') {
    const eb = anosDe(plano.resultado.dre.DRE910, 'soma')
    const rl = anosDe(plano.resultado.dre.DRE100, 'soma').map((v, i) => v - anosDe(plano.resultado.dre.DRE130, 'soma')[i])
    return eb.map((v, i) => (Math.abs(rl[i]) < 1e-12 ? NaN : v / rl[i]))
  }
  return anosDe(serieMensal(plano, l), l.anual)
}

/** Linhas que formam cada total; "-" à frente quer dizer que a linha é descontada. As do Fluxo já vêm com o próprio sinal. */
export const PARTES: Record<string, string[]> = {
  DRE100: ['DRE110', 'DRE120'], DRE110: ['DRE111', 'DRE112', 'DRE113'], DRE130: ['DRE131', 'DRE132', 'DRE133', 'DRE134', 'DRE135', 'DRE136'],
  DRE200: ['DRE210', 'DRE220', 'DRE230'], DRE210: ['DRE211', 'DRE212', 'DRE213', 'DRE214', 'DRE215', 'DRE216'], DRE220: ['DRE221', 'DRE222', 'DRE223', 'DRE224', 'DRE225'],
  DRE910: ['DRE100', '-DRE130', '-DRE200'], DRE400: ['DRE910', '-DRE300'], DRE600: ['DRE601', 'DRE605', 'DRE610', 'DRE611'], DRE700: ['DRE500', '-DRE600'],
  DRE810: ['DRE400', 'DRE700', 'DRE800'], DRE900: ['DRE910', '-DRE300', 'DRE700', 'DRE800', '-DRE821', '-DRE823'],
  saldoFinal: ['saldoInicial', 'recebimentos', 'receitaFinanceira', 'naoOperacional', 'tributosPagos', 'custosPagos', 'custoConstrucao', 'investimentos', 'juros', 'outrasDespesasFinanceiras', 'impostoRendaPago', 'amortizacao', 'captacao', 'dividendosPagos'],
  geracaoDeCaixa: ['recebimentos', 'receitaFinanceira', 'naoOperacional', 'tributosPagos', 'custosPagos', 'custoConstrucao', 'investimentos', 'juros', 'outrasDespesasFinanceiras', 'impostoRendaPago', 'amortizacao', 'captacao', 'dividendosPagos'],
  ativoTotal: ['disponivel', 'aplicacoes', 'numerarioTransito', 'contasReceber', 'permanente'], passivoTotal: ['fornecedores', 'tributos', 'impostoRendaAPagar', 'dividendosAPagar', 'emprestimos', 'patrimonioLiquido'],
}
const TODAS = [...DRE, ...FLUXO, ...BALANCO]
/** Partes de um total num mês ou num ano, sem as que valem zero. */
export function partesDe(plano: Plano, cod: string, mes: number | null, ano: number): { linha: LinhaRel; valor: number }[] {
  return (PARTES[cod] ?? []).map((c) => {
    const linha = TODAS.find((l) => l.cod === c.replace('-', ''))!, v = mes !== null ? serieMensal(plano, linha)[mes] : serieAnual(plano, linha)[ano]
    return { linha, valor: c[0] === '-' ? -v : v }
  }).filter((x) => Math.abs(x.valor) > 0.05)
}

export interface Explicacao { formula: string; premissas: string[]; origem: string }
export const EXPLICACOES: Record<string, Explicacao> = {
  DRE111: { formula: 'VDM x (1 + crescimento) x sazonalidade x dias do mês x participação x tarifa x (1 - desconto), somado por praça e categoria, canal manual', premissas: ['VDM por praça', 'Crescimento vegetativo', 'Sazonalidade', 'Tarifa e reajuste', 'Participação da cobrança manual'], origem: 'RN-REC-01 a 04, RN-REC-09' },
  DRE112: { formula: 'Mesma fórmula da receita, no canal automático (AVI), com o desconto do canal', premissas: ['VDM por praça', 'Desconto AVI', 'Tarifa e reajuste'], origem: 'RN-REC-02, RN-REC-09' },
  DRE113: { formula: 'Receita acessória informada, corrigida pelo índice, mais receitas entre empresas', premissas: ['Receita acessória mensal', 'Índice'], origem: 'RN-REC-10' },
  DRE130: { formula: 'Soma dos tributos sobre a receita operacional (a receita de construção fica fora da base)', premissas: ['Vigência de cada alíquota'], origem: 'RN-TRI-01 a 05' },
  DRE133: { formula: 'Receita de cada praça x alíquota de ISS do município x fator da vigência (reforma tributária)', premissas: ['ISS por município', 'Fator de vigência'], origem: 'RN-TRI-03 e 04' },
  DRE211: { formula: 'Quantidade x salário x (1 + dissídio do sindicato vigente) x (1 + encargos) + benefícios, por CC, função e nível', premissas: ['Quantitativos', 'Salários', 'Dissídio e data-base', 'Encargos', 'Provisão de férias e 13º'], origem: 'RN-FOL-01 a 09' },
  DRE212: { formula: 'Média do realizado do período-base por conta e CC, corrigida pelo índice da conta; OBZ ou digitação prevalecem', premissas: ['Realizado do período', 'Índice da conta', 'OBZ'], origem: 'RN-OPX-01 a 06' },
  DRE213: { formula: 'Média do realizado por conta e CC, corrigida pelo índice da conta', premissas: ['Realizado do período', 'Índice da conta'], origem: 'RN-OPX-01 a 03' },
  DRE214: { formula: 'Média do realizado por conta e CC, corrigida pelo índice da conta', premissas: ['Realizado do período', 'Índice da conta'], origem: 'RN-OPX-01 a 03' },
  DRE215: { formula: 'Média do realizado por conta e CC, corrigida pelo índice da conta', premissas: ['Realizado do período', 'Índice da conta'], origem: 'RN-OPX-01 a 03' },
  DRE216: { formula: 'Média do realizado por conta e CC, corrigida pelo índice da conta', premissas: ['Realizado do período', 'Índice da conta'], origem: 'RN-OPX-01 a 03' },
  DRE221: { formula: 'Percentual da receita (conta de exceção, regra própria)', premissas: ['Percentual da receita'], origem: 'RN-OPX-04' },
  DRE223: { formula: 'Percentual da receita (conta de exceção, regra própria)', premissas: ['Percentual da receita'], origem: 'RN-OPX-04' },
  DRE300: { formula: 'Bens existentes (simulação importada) mais depreciação linear dos investimentos, a partir do mês seguinte à entrada em operação, limitada ao custo e ao fim da concessão', premissas: ['Depreciação dos bens existentes', 'Taxa de cada investimento', 'Fim da concessão'], origem: 'RN-DEP-01 a 06' },
  DRE400: { formula: 'Receita - tributos - custos - depreciação e amortização', premissas: [], origem: 'RN-DRE-02' },
  DRE501: { formula: 'Saldo final de caixa do mês anterior x % aplicado x CDI do mês x % do CDI (sem cálculo circular)', premissas: ['CDI', '% do CDI', '% aplicado'], origem: 'RN-RFI-01 e 03' },
  DRE601: { formula: 'Saldo devedor do mês anterior x taxa mensal equivalente da taxa anual', premissas: ['Contratos', 'Taxa anual'], origem: 'RN-FIN-02, 03 e 07' },
  DRE700: { formula: 'Receitas financeiras - despesas financeiras', premissas: [], origem: 'RN-DRE-03' },
  DRE810: { formula: 'Resultado operacional + resultado financeiro + não operacionais', premissas: [], origem: 'RN-DRE-04' },
  DRE821: { formula: 'CSLL acumulada no ano menos a já reconhecida; base com compensação limitada a 30% do lucro ajustado', premissas: ['Alíquota da CSLL', 'Base negativa'], origem: 'RN-LAL-02 a 06' },
  DRE823: { formula: 'IR (15%) e adicional acumulados no ano menos o já reconhecido; compensação limitada a 30% do lucro ajustado', premissas: ['Alíquotas de IR', 'Prejuízo fiscal'], origem: 'RN-LAL-02 a 06' },
  DRE900: { formula: 'Resultado antes do IR - IR e CSLL', premissas: [], origem: 'RN-DRE-05' },
  DRE910: { formula: 'Receita - tributos - custos. É o mesmo que o resultado operacional + depreciação e amortização', premissas: [], origem: 'RN-DRE-06' },
  DRE920: { formula: 'EBITDA / receita líquida; no ano, recalculada sobre os totais do ano', premissas: [], origem: 'RN-DRE-07, RN-LP' },
  recebimentos: { formula: 'Receita rateada pelos dias conforme o prazo D+N do canal, mais o que sobrou do mês anterior', premissas: ['Prazo de recebimento por canal'], origem: 'RN-FC-01' },
  tributosPagos: { formula: 'Tributos apurados no mês anterior (inclui os da receita financeira)', premissas: [], origem: 'RN-FC-03' },
  custosPagos: { formula: 'Custos conforme a parte paga no mês e nos três meses seguintes, por rubrica; férias e 13º nos meses parametrizados', premissas: ['Prazo de pagamento por rubrica', 'Meses de pagamento de férias e 13º'], origem: 'RN-FC-04 e 05, RN-FOL-08' },
  juros: { formula: 'Mesmo valor da despesa de juros na DRE', premissas: ['Contratos'], origem: 'RN-FC-06' },
  amortizacao: { formula: 'Parcela de principal do cronograma de cada contrato (SAC ou Price)', premissas: ['Contratos'], origem: 'RN-FIN-03 e 07' },
  captacao: { formula: 'Captação digitada mais a sugerida para manter o caixa mínimo', premissas: ['Caixa mínimo'], origem: 'RN-FIN-05 e 06' },
  dividendosPagos: { formula: 'Dividendos declarados no mês anterior (payout sobre o lucro líquido do mês anterior)', premissas: ['Payout'], origem: 'RN-FC-09' },
  geracaoDeCaixa: { formula: 'Soma de todos os recebimentos e pagamentos do mês', premissas: [], origem: 'RN-FC-10' },
  saldoFinal: { formula: 'Saldo inicial + geração de caixa; é o saldo inicial do mês seguinte', premissas: [], origem: 'RN-FC-07 e 10' },
  numerarioTransito: { formula: 'Receita da cobrança manual do mês que só é creditada no mês seguinte, conforme o prazo D+N do canal', premissas: ['Prazo de recebimento manual'], origem: 'RN-FC-02' },
  emprestimosCurto: { formula: 'Principal dos contratos que vence nos 12 meses seguintes, mais a captação sugerida em aberto e os ajustes entre curto e longo prazo', premissas: ['Contratos', 'Ajustes de prazo'], origem: 'RN-BAL-03' },
  emprestimosLongo: { formula: 'Empréstimos menos a parte de curto prazo', premissas: ['Contratos', 'Ajustes de prazo'], origem: 'RN-BAL-03' },
  ativoTotal: { formula: 'Disponível + aplicações + numerário em trânsito + contas a receber + permanente', premissas: [], origem: 'RN-BAL-01' },
  passivoTotal: { formula: 'Fornecedores + tributos + IR a pagar + dividendos a pagar + empréstimos + patrimônio líquido', premissas: [], origem: 'RN-BAL-01' },
  check: { formula: 'Total do ativo menos total do passivo; esperado zero em todos os meses', premissas: [], origem: 'RN-BAL-05 e 06' },
  // Somas e saldos: a conta está em engine/mensal.ts. Sem código de regra próprio, a origem fica vazia.
  DRE100: { formula: 'Receitas operacionais + receita de construção', premissas: [], origem: '' },
  DRE110: { formula: 'Pedágio manual + pedágio automático e outros + receitas acessórias', premissas: [], origem: '' },
  DRE120: { formula: 'Receita de construção do mês, fora da base dos tributos', premissas: [], origem: 'RN-TRI-05' },
  DRE131: { formula: 'Receita operacional x alíquota vigente no mês (a receita de construção fica fora da base)', premissas: ['Vigência da alíquota'], origem: 'RN-TRI-01 a 05' },
  DRE132: { formula: 'Receita operacional x alíquota vigente no mês (a receita de construção fica fora da base)', premissas: ['Vigência da alíquota'], origem: 'RN-TRI-01 a 05' },
  DRE134: { formula: 'Receita operacional x alíquota vigente no mês (a receita de construção fica fora da base)', premissas: ['Vigência da alíquota'], origem: 'RN-TRI-01 a 05' },
  DRE135: { formula: 'Receita operacional x alíquota vigente no mês (a receita de construção fica fora da base)', premissas: ['Vigência da alíquota'], origem: 'RN-TRI-01 a 05' },
  DRE136: { formula: 'Receita operacional x alíquota vigente no mês (a receita de construção fica fora da base)', premissas: ['Vigência da alíquota'], origem: 'RN-TRI-01 a 05' },
  DRE200: { formula: 'Custos operacionais + custos contratuais + custos de construção', premissas: [], origem: '' },
  DRE210: { formula: 'Mão de obra + serviços de terceiros + materiais + manutenção + despesas operacionais + gastos gerais', premissas: [], origem: '' },
  DRE220: { formula: 'Verba de fiscalização + outorgas + Polícia Rodoviária + seguros e garantias', premissas: [], origem: '' },
  DRE222: { formula: 'Média do realizado por conta e CC, corrigida pelo índice da conta', premissas: ['Realizado do período', 'Índice da conta'], origem: 'RN-OPX-01 a 03' },
  DRE224: { formula: 'Média do realizado por conta e CC, corrigida pelo índice da conta', premissas: ['Realizado do período', 'Índice da conta'], origem: 'RN-OPX-01 a 03' },
  DRE225: { formula: 'Média do realizado por conta e CC, corrigida pelo índice da conta', premissas: ['Realizado do período', 'Índice da conta'], origem: 'RN-OPX-01 a 03' },
  DRE230: { formula: 'Custo de construção do mês', premissas: [], origem: '' },
  DRE500: { formula: 'Rendimento do caixa aplicado', premissas: ['CDI', '% do CDI', '% aplicado'], origem: 'RN-RFI-01 e 03' },
  DRE600: { formula: 'Juros dos financiamentos + taxas e comissões + PIS e COFINS sobre a receita financeira', premissas: [], origem: '' },
  DRE605: { formula: 'Valor mensal informado nas premissas', premissas: ['Outras despesas financeiras por mês'], origem: '' },
  DRE610: { formula: 'Receita financeira x alíquota de PIS', premissas: ['Alíquota de PIS sobre receita financeira'], origem: '' },
  DRE611: { formula: 'Receita financeira x alíquota de COFINS', premissas: ['Alíquota de COFINS sobre receita financeira'], origem: '' },
  DRE800: { formula: 'Receitas menos despesas fora da operação', premissas: [], origem: '' },
  saldoInicial: { formula: 'Saldo final do mês anterior; no primeiro mês, o caixa da abertura', premissas: ['Caixa de abertura'], origem: 'RN-FC-07 e 10' },
  receitaFinanceira: { formula: 'Mesmo valor do rendimento do caixa na DRE', premissas: [], origem: 'RN-RFI-01 e 03' },
  naoOperacional: { formula: 'Mesmo valor da linha na DRE', premissas: [], origem: '' },
  custoConstrucao: { formula: 'Custo de construção pago no mês', premissas: [], origem: '' },
  investimentos: { formula: 'Parcela do cronograma de cada obra no mês', premissas: ['Cronograma das obras'], origem: '' },
  outrasDespesasFinanceiras: { formula: 'Mesmo valor das taxas e comissões na DRE', premissas: ['Outras despesas financeiras por mês'], origem: '' },
  impostoRendaPago: { formula: 'IR e CSLL a pagar do mês anterior', premissas: [], origem: '' },
  disponivel: { formula: 'Saldo final de caixa do mês', premissas: [], origem: '' },
  aplicacoes: { formula: 'Zero: o caixa aplicado já está no disponível', premissas: [], origem: '' },
  contasReceber: { formula: 'Receita do mês que só é recebida no mês seguinte, menos o numerário em trânsito', premissas: ['Prazo de recebimento por canal'], origem: '' },
  permanente: { formula: 'Saldo do mês anterior + investimentos + receita de construção - depreciação', premissas: [], origem: '' },
  fornecedores: { formula: 'Saldo do mês anterior + custos do mês - custos pagos', premissas: ['Prazo de pagamento por rubrica'], origem: '' },
  tributos: { formula: 'Tributos sobre a receita + PIS e COFINS da receita financeira do mês, pagos no mês seguinte', premissas: [], origem: '' },
  impostoRendaAPagar: { formula: 'Saldo do mês anterior + IR e CSLL do mês - IR e CSLL pagos', premissas: [], origem: '' },
  dividendosAPagar: { formula: 'Dividendos declarados no mês, pagos no mês seguinte', premissas: ['Payout'], origem: '' },
  emprestimos: { formula: 'Saldo dos contratos + captação sugerida em aberto', premissas: ['Contratos', 'Caixa mínimo'], origem: '' },
  patrimonioLiquido: { formula: 'Saldo do mês anterior + resultado líquido - dividendos declarados', premissas: [], origem: '' },
}
