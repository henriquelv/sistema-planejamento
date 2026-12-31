// Previsão integrada: realizado até o corte e projeção recalculada até 24 meses, nos três demonstrativos (RN-FOR-01 a 05).
import type { CodigoCusto } from '../engine/mensal'
import { remontar, type LinhaDetalhe, type Plano } from './plano'

/** Valor revisto por mês (null = segue o orçado). Chaves: pedagio, acessoria, capex ou a rubrica de custo. */
export type Revisao = Record<string, (number | null)[]>

export function preverIntegrado(plano: Plano, real: Plano, corte: number, revisao: Revisao = {}): Plano {
  const n = Math.min(24, plano.meses)
  if (corte > real.meses || corte > n) throw new RangeError('faltam meses realizados até o corte')
  if (Object.values(revisao).some((s) => s.slice(0, corte).some((v) => (v ?? null) !== null))) throw new RangeError('mês realizado não pode ser revisto')
  const junta = (r: number[] | undefined, o: number[]) => Array.from({ length: n }, (_, i) => (i < corte && r ? r[i] : o[i]))
  const rever = (chave: string, s: number[]) => s.map((v, i) => revisao[chave]?.[i] ?? v)

  const er = real.entrada.receita, eo = plano.entrada.receita
  const m0 = junta(er.DRE111, eo.DRE111), a0 = junta(er.DRE112, eo.DRE112), x0 = junta(er.DRE113, eo.DRE113)
  const ped0 = m0.map((v, i) => v + a0[i]), fator = rever('pedagio', ped0).map((v, i) => (ped0[i] ? v / ped0[i] : 1))
  const receita = { DRE111: m0.map((v, i) => v * fator[i]), DRE112: a0.map((v, i) => v * fator[i]), DRE113: rever('acessoria', x0) }
  const deltaReceita = ped0.map((v, i) => v * (fator[i] - 1) + receita.DRE113[i] - x0[i])

  const regra = new Map(plano.premissas.opex.flatMap((l) => (l.regra ? [[l.conta, l.regra.pct] as const] : [])))
  let detalhe: LinhaDetalhe[] = plano.detalheCustos.map((d) => {
    const r = real.detalheCustos.find((x) => x.conta === d.conta && x.cc === d.cc), pct = regra.get(d.conta) ?? 0
    return { ...d, valores: junta(r?.valores, d.valores).map((v, i) => v + pct * deltaReceita[i]) }
  })
  // A revisão é da rubrica inteira: cada conta acompanha na proporção que já tinha no mês.
  for (const cod of Object.keys(revisao).filter((c) => c.startsWith('DRE')) as CodigoCusto[]) {
    const linhas = detalhe.filter((d) => d.rubrica === cod)
    const novo = Array.from({ length: n }, (_, i) => { const total = linhas.reduce((t, d) => t + d.valores[i], 0), r = revisao[cod][i] ?? null; return { total, r } })
    detalhe = detalhe.map((d) => (d.rubrica !== cod ? d : { ...d, valores: d.valores.map((v, i) => { const { total, r } = novo[i]; return r === null ? v : total ? (v * r) / total : r / linhas.length }) }))
  }
  return remontar(plano, {
    meses: n, receita, detalhe, capex: rever('capex', junta(real.entrada.capex, plano.entrada.capex)),
    receitaPraca: plano.receitaPraca.map((s, k) => junta(real.receitaPraca[k], s).map((v, i) => v * fator[i])),
    // O ISS efetivo depende do peso de cada praça na receita: nos meses realizados vale o do realizado.
    aliquotas: Object.fromEntries(Object.entries(plano.entrada.aliquotasReceita).map(([k, s]) => [k, junta(real.entrada.aliquotasReceita[k as 'DRE131'], s)])) as Plano['entrada']['aliquotasReceita'],
    rendimento: Array.from({ length: n }, (_, i) => (i < corte ? real.entrada.receitaFinanceira.realizado?.[i] ?? null : null)),
  })
}
