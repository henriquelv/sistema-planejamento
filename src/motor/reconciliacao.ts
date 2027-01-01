import type { Plano } from '../dominio/plano'
import { PARAM } from './parametros'

export interface Conferencia { nome: string; setores: [string, string]; bate: boolean; frase: string; /** Maior diferença do período, em R$ mil. */ maior: number; mes: number; /** Quantos meses foram conferidos. */ meses: number }

/** Confere se dois módulos contam a mesma história, mês a mês (MD-10). */
export function reconciliar(plano: Plano): Conferencia[] {
  const { dre, fluxo, balanco } = plano.resultado, ini = plano.premissas.inicial, meses = Array.from({ length: plano.meses }, (_, i) => i)
  const ant = (s: number[], i: number, i0: number) => (i ? s[i - 1] : i0)
  const detalhe = (f: (d: Plano['detalheCustos'][number]) => boolean) => { const c = plano.detalheCustos.filter(f); return (i: number) => c.reduce((t, d) => t + d.valores[i], 0) }
  const folha = detalhe((d) => d.rubrica === 'DRE211'), custos = detalhe(() => true)
  const receber = (i: number) => (i < 0 ? ini.contasReceber : balanco.contasReceber[i] + balanco.numerarioTransito[i])
  const divida0 = balanco.emprestimos[0] - fluxo.captacao[0] + fluxo.amortizacao[0]
  const casos: [string, [string, string], (i: number) => number][] = [
    ['Receita das praças e da DRE', ['Comercial', 'Controladoria'], (i) => plano.receitaPraca.reduce((t, s) => t + s[i], 0) - dre.DRE111[i] - dre.DRE112[i]],
    ['Folha por centro de custo e da DRE', ['Pessoas', 'Controladoria'], (i) => folha(i) - dre.DRE211[i]],
    ['Contas de custo e DRE', ['Suprimentos', 'Controladoria'], (i) => custos(i) - dre.DRE200[i]],
    ['Receita, recebimento e valor a receber', ['Comercial', 'Financeiro'], (i) => receber(i - 1) + dre.DRE100[i] - fluxo.recebimentos[i] - receber(i)],
    ['Obras, depreciação e ativo', ['Obras', 'Controladoria'], (i) => ant(balanco.permanente, i, ini.permanente) + plano.entrada.capex[i] + dre.DRE120[i] - dre.DRE301[i] - balanco.permanente[i]],
    ['Contratos de dívida e balanço', ['Financeiro', 'Controladoria'], (i) => ant(balanco.emprestimos, i, divida0) + fluxo.captacao[i] - fluxo.amortizacao[i] - balanco.emprestimos[i]],
    ['Ativo e passivo', ['Controladoria', 'Controladoria'], (i) => plano.resultado.check[i]],
  ]
  return casos.map(([nome, setores, dif]) => {
    const ds = meses.map((i) => Math.abs(dif(i))), maior = Math.max(...ds), mes = ds.indexOf(maior), ruins = ds.filter((d) => !(d < PARAM.toleranciaReconciliacao)).length
    return { nome, setores, bate: ruins === 0, maior, mes, meses: meses.length, frase: ruins === 0 ? `Bate nos ${meses.length} meses.` : `Não bate em ${ruins} de ${meses.length} meses.` }
  })
}
