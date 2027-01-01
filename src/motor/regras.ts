// Relações que vêm das regras do plano: muda uma entrada, recalcula tudo e mede o efeito (MD-01, MD-02).
import { calcularPlano, type Plano } from '../dominio/plano'
import type { Premissas } from '../dominio/premissas'

const soma = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0)
export const CHOQUE = 0.1

export type IdEntrada = 'trafego' | 'tarifa' | 'salarios' | 'opex' | 'obras' | 'cdi' | 'tributos' | 'prazo'
export const ENTRADAS: { id: IdEntrada; nome: string; setor: string; muda: (p: Premissas) => void }[] = [
  { id: 'trafego', nome: 'Tráfego', setor: 'Operação', muda: (p) => p.pracas.forEach((x) => { x.vdm *= 1 + CHOQUE }) },
  { id: 'tarifa', nome: 'Tarifa', setor: 'Comercial', muda: (p) => { p.tarifaLeve *= 1 + CHOQUE } },
  { id: 'salarios', nome: 'Salários e benefícios', setor: 'Pessoas', muda: (p) => p.folha.linhas.forEach((l) => { l.salario *= 1 + CHOQUE; l.beneficios *= 1 + CHOQUE }) },
  { id: 'opex', nome: 'Custos de operação', setor: 'Suprimentos', muda: (p) => p.opex.forEach((l) => { l.realizadoNoPeriodo *= 1 + CHOQUE; if (l.manual) l.manual = l.manual.map((v) => (v == null ? v : v * (1 + CHOQUE))) }) },
  { id: 'obras', nome: 'Investimentos', setor: 'Obras', muda: (p) => p.investimentos.forEach((i) => { i.valor *= 1 + CHOQUE; i.cronograma = i.cronograma.map((d) => ({ ...d, valor: d.valor * (1 + CHOQUE) })) }) },
  { id: 'cdi', nome: 'CDI', setor: 'Financeiro', muda: (p) => { p.cdiMensal *= 1 + CHOQUE; const s = p.porAno?.cdiMensal; if (s) p.porAno!.cdiMensal = s.map((v) => (v === null ? null : v * (1 + CHOQUE))) } },
  // DRE133 é um fator sobre o ISS de cada município, por isso o choque vai na alíquota da praça.
  { id: 'tributos', nome: 'Alíquotas sobre a receita', setor: 'Fiscal', muda: (p) => {
    for (const c of ['DRE131', 'DRE132', 'DRE134', 'DRE135', 'DRE136'] as const) p.vigencias[c].forEach((v) => { v.aliquota = Math.min(1, v.aliquota * (1 + CHOQUE)) })
    p.pracas.forEach((x) => { x.issAliquota *= 1 + CHOQUE })
  } },
  { id: 'prazo', nome: 'Prazo de recebimento', setor: 'Financeiro', muda: (p) => { p.prazos.manual *= 1 + CHOQUE; p.prazos.avi *= 1 + CHOQUE; p.prazos.acessoria *= 1 + CHOQUE } },
]
export const RESULTADOS: { id: string; nome: string; valor: (r: Plano['resultado'], ano: number) => number; explica: string }[] = ([
  ['receita', 'Receita bruta', 'DRE100', 'Tráfego vezes tarifa em cada praça, mais as receitas acessórias.'], ['tributos', 'Tributos', 'DRE130', 'Alíquotas de cada mês sobre a receita.'],
  ['folha', 'Folha', 'DRE211', 'Pessoas vezes salário, benefícios e encargos, com o dissídio.'], ['custos', 'Custos', 'DRE200', 'Folha, operação e obrigações do contrato, que seguem a receita.'],
  ['ebitda', 'EBITDA', 'DRE910', 'Receita menos tributos e custos.'], ['financeiro', 'Resultado antes do IR', 'DRE810', 'EBITDA menos depreciação e juros.'], ['liquido', 'Resultado líquido', 'DRE900', 'O que sobra depois do IR e da CSLL.'],
] as const).map(([id, nome, cod, explica]) => ({ id: id as string, nome: nome as string, explica: explica as string, valor: (r: Plano['resultado'], a: number) => soma(r.dre[cod].slice(a * 12, a * 12 + 12)) }))
RESULTADOS.push({ id: 'geracao', nome: 'Caixa antes da captação', explica: 'O que a operação, as obras e a dívida deixam no caixa, sem empréstimo novo.', valor: (r, a) => soma(r.fluxo.geracaoDeCaixa.slice(a * 12, a * 12 + 12)) - soma(r.fluxo.captacao.slice(a * 12, a * 12 + 12)) })

export interface Elo { entrada: IdEntrada; resultado: string; /** Diferença em R$ mil no ano. */ diferenca: number; /** Fração sobre o valor original; nula se ele for zero. */ variacao: number | null }

export function medirElos(p: Premissas, ano: number): Elo[] {
  const curto = { ...p, meses: Math.min(p.meses, (ano + 1) * 12) }, origem = calcularPlano(curto).resultado
  return ENTRADAS.flatMap((e) => {
    const x = structuredClone(curto); e.muda(x)
    const r = calcularPlano(x).resultado
    return RESULTADOS.map((s) => { const a = s.valor(origem, ano), d = s.valor(r, ano) - a, dif = Math.abs(d) < 1e-6 ? 0 : d; return { entrada: e.id, resultado: s.id, diferenca: dif, variacao: Math.abs(a) < 1e-9 ? null : dif / Math.abs(a) } })
  })
}
