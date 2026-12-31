// Concessão fictícia usada na demonstração. Nenhum número aqui vem de cliente real.
// Valores monetários em R$ mil, exceto tarifa e salários (R$). Alíquotas da reforma tributária
// são ilustrativas e neutras em relação ao regime atual: confirmar com a área fiscal (seção 4.3).
import type { Investimento } from '../engine/capex'
import type { Vigencia } from '../engine/tributos'
import type { LinhaOpex, Premissas } from './premissas'

const ate = (inicio: string, fim: string, aliquota: number): Vigencia => ({ inicio, fim, aliquota })

function vigenciasDemo(): Premissas['vigencias'] {
  return {
    DRE131: [ate('2026-01', '2026-12', 0.0065), { inicio: '2027-01', aliquota: 0 }],
    DRE132: [ate('2026-01', '2026-12', 0.03), { inicio: '2027-01', aliquota: 0 }],
    // Fator sobre as alíquotas municipais de ISS: cai 10 pontos por ano de 2029 a 2032 e some em 2033.
    DRE133: [
      ate('2026-01', '2028-12', 1), ate('2029-01', '2029-12', 0.9), ate('2030-01', '2030-12', 0.8),
      ate('2031-01', '2031-12', 0.7), ate('2032-01', '2032-12', 0.6), { inicio: '2033-01', aliquota: 0 },
    ],
    DRE134: [ate('2026-01', '2026-12', 0), { inicio: '2027-01', aliquota: 0.0365 }],
    DRE135: [
      ate('2026-01', '2026-12', 0), ate('2027-01', '2028-12', 0.001), ate('2029-01', '2029-12', 0.003),
      ate('2030-01', '2030-12', 0.006), ate('2031-01', '2031-12', 0.009), ate('2032-01', '2032-12', 0.012),
      { inicio: '2033-01', aliquota: 0.03 },
    ],
    DRE136: [{ inicio: '2026-01', aliquota: 0 }],
  }
}

function investimentosDemo(): Investimento[] {
  const lista: Investimento[] = [{
    classe: 'Ampliação (terceira faixa)', valor: 24000, taxaAnual: 0.04, entradaOperacao: '2029-06',
    cronograma: [
      { mes: '2027-07', valor: 4000 }, { mes: '2027-10', valor: 4000 }, { mes: '2028-01', valor: 4000 },
      { mes: '2028-04', valor: 4000 }, { mes: '2028-07', valor: 4000 }, { mes: '2028-10', valor: 4000 },
    ],
  }]
  for (let a = 2027; a <= 2055; a++) {
    const v = 1800 * Math.pow(1.04, a - 2027)
    lista.push({
      classe: `Demais melhoramentos ${a}`, valor: v, taxaAnual: 0.05, entradaOperacao: `${a}-12`,
      cronograma: [3, 6, 9, 12].map((m) => ({ mes: `${a}-${String(m).padStart(2, '0')}`, valor: v / 4 })),
    })
  }
  return lista
}

const opex = (id: string, cc: string, conta: string, nome: string, rubrica: LinhaOpex['rubrica'], media: number, indice: number, extra: Partial<LinhaOpex> = {}): LinhaOpex =>
  ({ id, cc, conta, nome, rubrica, realizadoNoPeriodo: media * 9, mesesDoPeriodo: 9, indice, ...extra })

export function premissasDemo(): Premissas {
  return {
    nome: 'Concessionária Rodovia Mogiana',
    anoInicial: 2027, meses: 360,
    tarifaLeve: 9.5, multiplicadorPesado: 2.5, participacaoPesado: 0.2,
    indiceTarifa: 0.04, mesReajuste: 7,
    pracas: [
      { id: 'P1', nome: 'Praça 1 - Mogi Mirim', municipio: 'Mogi Mirim', vdm: 18000, issAliquota: 0.03 },
      { id: 'P2', nome: 'Praça 2 - Mogi Guaçu', municipio: 'Mogi Guaçu', vdm: 12000, issAliquota: 0.025 },
      { id: 'P3', nome: 'Praça 3 - Itapira', municipio: 'Itapira', vdm: 8000, issAliquota: 0.05 },
    ],
    crescimentoVegetativo: 0.02,
    sazonalidade: [1.02, 0.94, 0.97, 0.99, 0.98, 0.97, 1.08, 1.04, 0.99, 1.0, 0.98, 1.06],
    participacaoManual: 0.4, descontoAVI: 0.05,
    prazos: { manual: 3, avi: 25, acessoria: 15 },
    receitaAcessoriaMensal: 300, indiceAcessoria: 0.04,
    ajustesVdm: [],
    vigencias: vigenciasDemo(),
    folha: {
      sindicatos: [
        { id: 'S1', nome: 'Sindicato dos Rodoviários', mesDataBase: 5, percentual: 0.04 },
        { id: 'S2', nome: 'Sindicato dos Administrativos', mesDataBase: 9, percentual: 0.06 },
      ],
      linhas: [
        { cc: '1100', funcao: 'Arrecadador', nivel: 'Pleno', sindicato: 'S1', quantidade: 150, salario: 3600, beneficios: 900 },
        { cc: '1100', funcao: 'Supervisor de praça', nivel: 'Sênior', sindicato: 'S1', quantidade: 18, salario: 6200, beneficios: 1200 },
        { cc: '2100', funcao: 'Técnico de manutenção', nivel: 'Pleno', sindicato: 'S1', quantidade: 90, salario: 4300, beneficios: 1000 },
        { cc: '2100', funcao: 'Engenheiro', nivel: 'Sênior', sindicato: 'S2', quantidade: 12, salario: 13500, beneficios: 1800 },
        { cc: '3100', funcao: 'Operador de CCO', nivel: 'Pleno', sindicato: 'S1', quantidade: 40, salario: 4100, beneficios: 1000 },
        { cc: '4100', funcao: 'Analista administrativo', nivel: 'Pleno', sindicato: 'S2', quantidade: 55, salario: 6800, beneficios: 1400 },
        { cc: '4100', funcao: 'Gerente', nivel: 'Sênior', sindicato: 'S2', quantidade: 9, salario: 17500, beneficios: 2400 },
      ],
      encargos: 0.34, provisaoFeriasDecimo: 0.12, mesesPagamento: [6, 12], crescimentoQuantidade: 0.005,
    },
    opex: [
      opex('O1', '2100', '3.2.01', 'Serviços de roçada e conservação', 'DRE212', 520, 0.045),
      opex('O2', '3100', '3.2.02', 'Serviços de atendimento ao usuário', 'DRE212', 310, 0.045),
      opex('O3', '4100', '3.2.03', 'Consultorias e auditorias', 'DRE212', 140, 0.05),
      opex('O4', '4100', '3.2.04', 'Serviços da Rotta Serviços', 'DRE212', 400, 0, { intercompany: true }),
      opex('O5', '2100', '3.3.01', 'Materiais de sinalização', 'DRE213', 260, 0.04),
      opex('O6', '2100', '3.3.02', 'Combustíveis e veículos', 'DRE213', 190, 0.05),
      opex('O7', '2100', '3.4.01', 'Manutenção de pavimento', 'DRE214', 620, 0.05),
      opex('O8', '2100', '3.4.02', 'Manutenção de equipamentos', 'DRE214', 280, 0.045),
      opex('O9', '4100', '3.5.01', 'Energia elétrica', 'DRE215', 210, 0.06),
      opex('O10', '4100', '3.5.02', 'Aluguéis', 'DRE215', 120, 0.048),
      opex('O11', '4100', '3.5.03', 'Telecomunicações e tecnologia', 'DRE215', 170, 0.04),
      opex('O12', '4100', '3.6.01', 'Gastos gerais', 'DRE216', 300, 0.04),
      opex('O13', '1100', '3.7.01', 'Verba de fiscalização', 'DRE221', 0, 0, { regra: { tipo: 'percentualReceita', pct: 0.005 } }),
      opex('O14', '1100', '3.7.02', 'Outorga fixa', 'DRE222', 400, 0.04),
      opex('O15', '1100', '3.7.03', 'Outorga variável', 'DRE223', 0, 0, { regra: { tipo: 'percentualReceita', pct: 0.03 } }),
      opex('O16', '3100', '3.7.04', 'Polícia Rodoviária', 'DRE224', 150, 0.04),
      opex('O17', '4100', '3.7.05', 'Seguros e garantias', 'DRE225', 130, 0.045),
    ],
    pagamentoNoMes: { DRE212: 0.5, DRE213: 0.5, DRE214: 0.3, DRE215: 0.7, DRE216: 1, DRE222: 0, DRE223: 0, DRE221: 0 },
    depreciacaoExistente: 400,
    investimentos: investimentosDemo(),
    fimConcessao: '2056-12',
    contratos: [{ id: 'C1', nome: 'Financiamento de longo prazo', principal: 80000, taxaAnual: 0.11, prazoMeses: 216, carenciaMeses: 0, sistema: 'SAC' }],
    dividendoMensal: 1800, payoutDividendos: 0.9,
    outrasDespesasFinanceirasMensal: 15,
    cdiMensal: 0.009, percentualCDI: 1, percentualAplicado: 0.95,
    aliquotaPIS: 0.0065, aliquotaCOFINS: 0.04,
    lalur: { aliquotaIR: 0.15, aliquotaAdicional: 0.1, limiteAdicionalMensal: 20, aliquotaCSLL: 0.09, prejuizoInicial: 0, baseNegativaInicial: 0 },
    caixaMinimo: 5000,
    indicadores: [
      { id: 'I1', nome: 'Receita líquida', formula: 'DRE100 - DRE130', formato: 'moeda' },
      { id: 'I2', nome: 'Custos sobre a receita', formula: 'DRE200 / DRE100', formato: 'pct' },
      { id: 'I3', nome: 'Geração de caixa sobre a receita', formula: 'geracaoDeCaixa / DRE100', formato: 'pct' },
    ],
    inicial: { caixa: 12000, contasReceber: 1800, permanente: 150000, fornecedores: 900, tributosAPagar: 700, impostoRendaAPagar: 300, dividendosAPagar: 0 },
  }
}

/** Controlada que presta serviços à concessionária: gera o intercompany a eliminar na consolidação. */
export function premissasServicos(): Premissas {
  const base = premissasDemo()
  return {
    ...base,
    nome: 'Rotta Serviços Ltda',
    pracas: [], ajustesVdm: [],
    receitaAcessoriaMensal: 250, receitaIntercompanyMensal: 400, indiceAcessoria: 0.04,
    folha: {
      ...base.folha,
      linhas: [
        { cc: '5100', funcao: 'Técnico', nivel: 'Pleno', sindicato: 'S1', quantidade: 45, salario: 4000, beneficios: 900 },
        { cc: '5100', funcao: 'Coordenador', nivel: 'Sênior', sindicato: 'S2', quantidade: 4, salario: 11000, beneficios: 1500 },
      ],
    },
    opex: [opex('S1', '5100', '3.5.01', 'Despesas administrativas', 'DRE215', 60, 0.04), opex('S2', '5100', '3.3.01', 'Materiais', 'DRE213', 40, 0.04)],
    pagamentoNoMes: { DRE213: 1, DRE215: 1 },
    depreciacaoExistente: 20, investimentos: [], contratos: [],
    dividendoMensal: 0, payoutDividendos: undefined, outrasDespesasFinanceirasMensal: 0, caixaMinimo: 0,
    inicial: { caixa: 3000, contasReceber: 300, permanente: 4000, fornecedores: 100, tributosAPagar: 50, impostoRendaAPagar: 0, dividendosAPagar: 0 },
  }
}

/** Coligada fictícia, reconhecida por equivalência patrimonial (RN-CON-06): só o resultado líquido entra. */
export const COLIGADA_DEMO = { nome: 'Coligada Serra Verde (demonstração)', participacao: 0.3, resultadoLiquidoMensal: 120 }
