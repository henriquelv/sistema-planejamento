// Acompanhamento: regras de alerta sobre os indicadores do plano e leitura automática do que merece atenção.
import type { Plano } from '../dominio/plano'
import { chaveCusto } from '../dominio/plano'
import { NOME_CC } from '../dominio/usuarios'
import { anosDe } from '../engine/longoprazo'
import type { MetricaAlerta, RegraAlerta } from '../gestao/gestao'
import { fmt, fmtPct, mesCurto } from './format'
import { dinheiro, resumoAnual } from './pontes'
import type { Tela } from './tipos'

export const reais = (n: number) => { const d = dinheiro(n); return `R$ ${d.v} ${d.u.replace('R$ ', '')}`.trim() }
const soma = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0)

export const METRICAS: Record<MetricaAlerta, { rotulo: string; formato: 'pct' | 'moeda' | 'vezes'; tela: Tela; como: string }> = {
  margem: { rotulo: 'Margem EBITDA', formato: 'pct', tela: 'dre', como: 'EBITDA dividido pela receita líquida do ano.' },
  ebitda: { rotulo: 'EBITDA do ano', formato: 'moeda', tela: 'dre', como: 'Soma dos 12 meses.' },
  liquido: { rotulo: 'Resultado líquido do ano', formato: 'moeda', tela: 'dre', como: 'Soma dos 12 meses.' },
  caixa: { rotulo: 'Menor saldo de caixa do ano', formato: 'moeda', tela: 'fluxo', como: 'O mês de menor saldo final dentro do ano.' },
  captacao: { rotulo: 'Captação sugerida no ano', formato: 'moeda', tela: 'divida', como: 'O que o plano precisa tomar para manter o caixa mínimo.' },
  dividaEbitda: { rotulo: 'Dívida líquida sobre EBITDA', formato: 'vezes', tela: 'divida', como: 'Dívida de dezembro menos o caixa, dividida pelo EBITDA do ano.' },
  cobertura: { rotulo: 'Cobertura do serviço da dívida', formato: 'vezes', tela: 'divida', como: 'EBITDA menos IR e CSLL pagos, dividido por juros e amortização do ano. O contrato de dívida pode usar outra definição.' },
}

export const formatarMetrica = (m: MetricaAlerta, v: number | null) => {
  if (v === null) return 'sem dívida'
  const f = METRICAS[m].formato
  return f === 'pct' ? fmtPct(v) : f === 'vezes' ? `${fmt(v, 2)} vezes` : reais(v)
}

/** Valor da métrica em cada ano. Nulo quando a conta não existe (por exemplo, cobertura sem dívida). */
export function serieMetrica(plano: Plano, m: MetricaAlerta): (number | null)[] {
  const s = resumoAnual(plano), r = plano.resultado
  if (m === 'margem') return s.ebitda.map((v, i) => (s.liquida[i] ? v / s.liquida[i] : null))
  if (m === 'ebitda' || m === 'liquido') return s[m]
  if (m === 'caixa') return s.receita.map((_, i) => Math.min(...r.fluxo.saldoFinal.slice(i * 12, i * 12 + 12)))
  if (m === 'captacao') return anosDe(r.captacaoAutomatica, 'soma')
  if (m === 'cobertura') return s.ebitda.map((v, i) => (s.servico[i] > 0.5 ? (v - s.ir[i]) / s.servico[i] : null))
  const divida = anosDe(r.balanco.emprestimos, 'ultimo')
  return s.ebitda.map((v, i) => (v > 0 ? (divida[i] - s.caixa[i]) / v : null))
}

export interface Avaliacao { regra: RegraAlerta; serie: (number | null)[]; fora: number[]; pior: { ano: number; valor: number } | null }

/** Confere cada regra em todos os anos. `fora` traz a posição dos anos que descumprem o limite. */
export function avaliarAlertas(plano: Plano, regras: readonly RegraAlerta[]): Avaliacao[] {
  return regras.map((regra) => {
    const serie = serieMetrica(plano, regra.metrica), descumpre = (v: number | null) => v !== null && (regra.sinal === 'abaixo' ? v < regra.limite : v > regra.limite)
    const fora = serie.flatMap((v, i) => (descumpre(v) ? [i] : []))
    const validos = serie.flatMap((v, ano) => (v === null ? [] : [{ ano, valor: v }]))
    const pior = validos.length ? validos.reduce((a, b) => ((regra.sinal === 'abaixo' ? b.valor < a.valor : b.valor > a.valor) ? b : a)) : null
    return { regra, serie, fora, pior }
  })
}

export interface Achado { tom: 'bom' | 'atencao'; titulo: string; texto: string; /** Tamanho do efeito em R$ mil: ordena a lista. */ impacto: number; tela: Tela; macro?: boolean; /** A conta de que fala, para a tela abrir direto nela. */ conta?: string }

/** Lê orçado, realizado e horizonte e devolve o que mais pesa, do maior efeito ao menor. Quem não consulta os demonstrativos recebe só os seus centros de custo. */
export function acompanhar(plano: Plano, real: Plano, mesCorte: number, op: { macro: boolean; ccs: readonly string[] }): Achado[] {
  const saida: Achado[] = [], a0 = plano.premissas.anoInicial, ate = mesCurto(mesCorte - 1, a0), ac = (s: readonly number[]) => soma(s.slice(0, mesCorte))
  const pct = (dif: number, base: number) => (base ? ` (${dif >= 0 ? '+' : '−'}${fmtPct(Math.abs(dif / base))})` : '')
  if (op.macro) {
    for (const [cod, nome, tela] of [['DRE100', 'Receita', 'receita'], ['DRE910', 'EBITDA', 'orcadoreal']] as const) {
      const o = ac(plano.resultado.dre[cod]), r = ac(real.resultado.dre[cod]), d = r - o
      if (Math.abs(d) >= 0.5) saida.push({ tom: d >= 0 ? 'bom' : 'atencao', titulo: `${nome} ${reais(Math.abs(d))} ${d >= 0 ? 'acima' : 'abaixo'} do orçado`, texto: `Até ${ate}: ${reais(r)} realizados para ${reais(o)} orçados${pct(d, o)}.`, impacto: Math.abs(d), tela, macro: true })
    }
    const capt = anosDe(plano.resultado.captacaoAutomatica, 'soma'), i = capt.findIndex((v) => v > 0.5)
    if (i >= 0) {
      const anos = capt.filter((v) => v > 0.5).length, fim = a0 + capt.findLastIndex((v) => v > 0.5), quando = anos === 1 ? `em ${fim}` : `entre ${a0 + i} e ${fim}`
      saida.push({ tom: 'atencao', titulo: `Caixa precisa de ${reais(soma(capt))} de captação ${quando}`, texto: `Para manter o caixa mínimo de ${reais(plano.premissas.caixaMinimo)}, a partir de ${a0 + i}, em ${anos} ${anos === 1 ? 'ano' : 'anos'}.`, impacto: soma(capt), tela: 'divida', macro: true })
    }
    const pracas = plano.premissas.pracas.map((p, k) => { const o = ac(plano.receitaPraca[k]), r = ac(real.receitaPraca[k] ?? []); return { nome: p.nome, o, d: r - o } }).sort((x, y) => x.d - y.d)
    const pior = pracas[0]
    if (pior && pior.d < -0.5) saida.push({ tom: 'atencao', titulo: `${pior.nome} é a praça mais distante do plano`, texto: `Receita ${reais(-pior.d)} abaixo do orçado até ${ate}${pct(pior.d, pior.o)}.`, impacto: -pior.d, tela: 'receita', macro: true })
  }
  const reaisPorConta = new Map(real.detalheCustos.map((d) => [chaveCusto(d), d.valores]))
  const contas = plano.detalheCustos.filter((d) => op.ccs.includes(d.cc)).map((d) => { const o = ac(d.valores), r = ac(reaisPorConta.get(chaveCusto(d)) ?? []); return { ...d, o, d: r - o } }).sort((x, y) => y.d - x.d)
  for (const c of contas.slice(0, 3)) if (c.d >= 0.5) saida.push({ tom: 'atencao', titulo: `${c.nome} gastou ${reais(c.d)} a mais`, texto: `${NOME_CC[c.cc] ?? c.cc}, até ${ate}, contra ${reais(c.o)} orçados${pct(c.d, c.o)}.`, impacto: c.d, tela: 'orcadoreal', conta: chaveCusto(c) })
  const eco = contas[contas.length - 1]
  if (eco && eco.d <= -0.5) saida.push({ tom: 'bom', titulo: `${eco.nome} economizou ${reais(-eco.d)}`, texto: `${NOME_CC[eco.cc] ?? eco.cc}, até ${ate}, contra ${reais(eco.o)} orçados${pct(eco.d, eco.o)}.`, impacto: -eco.d, tela: 'orcadoreal', conta: chaveCusto(eco) })
  return saida.sort((x, y) => y.impacto - x.impacto)
}
