// Premissas editáveis do plano. Tudo que a Controladoria pode querer mudar fica aqui
// (RF-01, RF-40); o motor nunca guarda alíquota, índice ou prazo fixo no código.
import type { CodigoCusto } from '../engine/mensal'
import type { Investimento } from '../engine/capex'
import type { Vigencia } from '../engine/tributos'
import type { Historico } from '../motor/qualidade'

export interface Praca {
  id: string; nome: string; municipio: string; vdm: number; issAliquota: number
  /** Mês de entrada e de saída (AAAA-MM, inclusive). Sem eles, a praça vale o horizonte todo (RN-LP-06). */
  inicio?: string; fim?: string
}
export interface Sindicato { id: string; nome: string; mesDataBase: number; percentual: number }
export interface LinhaFolha {
  cc: string; funcao: string; nivel: string; sindicato: string
  quantidade: number; salario: number; beneficios: number
  /** Quantitativo importado de cada mês do 1º ano (RN-FOL-03); dezembro é a base dos anos seguintes. */
  quantidadeMes?: number[]
}
export interface LinhaOpex {
  id: string; cc: string; conta: string; nome: string; rubrica: CodigoCusto
  /** Realizado do período-base e quantos meses ele cobre (RN-OPX-01 e 02). */
  realizadoNoPeriodo: number; mesesDoPeriodo: number; indice: number
  /** Conta de exceção com regra própria (RN-OPX-04). */
  regra?: { tipo: 'percentualReceita'; pct: number }
  /** Índice só do 2º ano (RN-OPX-09); do 3º em diante volta a valer `indice`. */
  indiceAno2?: number
  /** OBZ ou digitação por mês, do 1º ao 24º mês (RN-OPX-06 e 09). */
  manual?: (number | null | undefined)[]
  justificativa?: string
  intercompany?: boolean
}
export interface Contrato {
  id: string; nome: string; principal: number; taxaAnual: number
  prazoMeses: number; carenciaMeses: number; sistema: 'SAC' | 'PRICE'
  /** Mês do plano em que o contrato é contratado (0 = já existe no início). Novo contrato entra como captação. */
  inicio?: number
}
export interface AjusteVdm { praca: string; mes: number; fator: number; motivo: string; autor: string }

/** RN-BAL-03: passa dívida do longo para o curto prazo (negativo: o contrário) a partir do mês. O total da dívida não muda. */
export interface AjustePrazo { id: string; mes: string; valor: number; motivo: string; autor: string }

/** Premissas que podem ter valor próprio em um ano (RN-FOL-07, RN-LP-04). */
export type ChaveAno = 'indiceTarifa' | 'crescimentoVegetativo' | 'cdiMensal' | 'crescimentoQuadro' | 'encargos' | `dissidio:${string}`

export interface Indicador { id: string; nome: string; formula: string; formato: 'moeda' | 'pct' | 'numero' }

export type CodigoTributo = 'DRE131' | 'DRE132' | 'DRE133' | 'DRE134' | 'DRE135' | 'DRE136'

export interface Premissas {
  nome: string
  anoInicial: number
  meses: number
  // Receita
  tarifaLeve: number; multiplicadorPesado: number; participacaoPesado: number
  indiceTarifa: number; mesReajuste: number
  pracas: Praca[]; crescimentoVegetativo: number; sazonalidade: number[]
  participacaoManual: number; descontoAVI: number
  prazos: { manual: number; avi: number; acessoria: number }
  receitaAcessoriaMensal: number; indiceAcessoria: number
  receitaIntercompanyMensal?: number
  ajustesVdm: AjusteVdm[]
  // Tributos: para o ISS, a alíquota da vigência é um fator (1 = alíquotas municipais atuais).
  vigencias: Record<CodigoTributo, Vigencia[]>
  // Custos
  folha: {
    sindicatos: Sindicato[]; linhas: LinhaFolha[]; encargos: number
    provisaoFeriasDecimo: number; mesesPagamento: number[]; crescimentoQuantidade: number
  }
  opex: LinhaOpex[]
  pagamentoNoMes: Partial<Record<CodigoCusto, number>>
  /** Parte paga no mês do custo e em cada um dos três seguintes; soma 100% (RN-FC-05). Substitui pagamentoNoMes na rubrica. */
  pagamentoFracionado?: Partial<Record<CodigoCusto, number[]>>
  ajustesPrazo?: AjustePrazo[]
  /** Valor próprio de cada ano do plano, pela posição (0 = 1º ano). Vazio usa o valor padrão. */
  porAno?: Partial<Record<ChaveAno, (number | null)[]>>
  // Capex, dívida e caixa
  depreciacaoExistente: number
  investimentos: Investimento[]
  fimConcessao: string
  contratos: Contrato[]
  dividendoMensal: number
  /** Percentual do lucro líquido do mês anterior distribuído (RN-FC-09). Sem valor, vale dividendoMensal. */
  payoutDividendos?: number
  outrasDespesasFinanceirasMensal: number
  cdiMensal: number; percentualCDI: number; percentualAplicado: number
  aliquotaPIS: number; aliquotaCOFINS: number
  lalur: { aliquotaIR: number; aliquotaAdicional: number; limiteAdicionalMensal: number; aliquotaCSLL: number; prejuizoInicial: number; baseNegativaInicial: number }
  caixaMinimo: number
  /** Quita a captação sugerida com a sobra de caixa. Padrão: sim. Confirmar a política com a Tesouraria. */
  quitarCaptacaoComSobra?: boolean
  /** Realizado importado do ano, por linha ou conta e mês (RF-02, RF-18). Mês vazio segue o realizado de demonstração. */
  realizado?: Record<string, (number | null)[]>
  /** Receita real do ano anterior por praça, para comparar com o plano (RF-02). `mes` vai de 0 a 11. */
  receitaReal?: { praca: string; mes: number; valor: number }[]
  /** Histórico mensal dos indicadores de cada setor, antes do plano (MD-13). Sem ele, o motor de dados usa um exemplo. */
  historico?: Historico
  /** Revisão da previsão, em R$ mil por mês: pedagio, acessoria, capex ou código da rubrica de custo (RN-FOR-05). */
  revisaoPrevisao?: Record<string, (number | null)[]>
  /** Indicadores criados pela Controladoria, sem novo desenvolvimento (RF-34, RF-40). */
  indicadores?: Indicador[]
  /** Desvio sobre a média que exige justificativa no Opex (RN-OPX-08). Só a Controladoria altera. */
  limiteDesvioOpex?: number
  inicial: { caixa: number; contasReceber: number; permanente: number; fornecedores: number; tributosAPagar: number; impostoRendaAPagar: number; dividendosAPagar: number }
}
