// Contas por trás dos desenhos que explicam números: árvore de direcionadores e cascatas.
import type { Plano } from '../dominio/plano'
import { anosDe } from '../engine/longoprazo'
import type { No } from './tipos'
import type { Etapa } from './tipos'
import { fmt, fmtCompacto } from './format'
import type { Tela } from './tipos'

export const dinheiro = (n: number) => { const c = fmtCompacto(n); return c.u === 'mi' ? { v: fmt(n / 1e3, 1), u: 'R$ mi' } : { v: c.v, u: `R$ ${c.u}` } }
const trecho = (s: readonly number[], de: number, ate: number) => s.slice(de, ate).reduce((a, b) => a + b, 0)

/** Início da janela de `n` anos que contém o ano escolhido: perto do fim, mostra os anos anteriores em vez de encolher. */
export const janela = (ano: number, n: number, total: number) => Math.max(0, Math.min(ano, total - n))

/** Fecha a cascata: o que as etapas não explicam vira "Outros", para o último total nunca ser forçado. */
export function fechar(inicio: Etapa, etapas: Etapa[], fim: Etapa): Etapa[] {
  const resto = fim.valor - inicio.valor - etapas.reduce((t, e) => t + e.valor, 0)
  return [{ ...inicio, total: true }, ...etapas, ...(Math.abs(resto) > 0.5 ? [{ rotulo: 'Outros', valor: resto }] : []), { ...fim, total: true }]
}

/** Do EBITDA de um plano ao de outro, nos meses [de, ate): cada degrau é o efeito de uma linha. */
export function ponteEbitda(a: Plano, b: Plano, de: number, ate: number, rotA: string, rotB: string): Etapa[] {
  const dif = (cod: string) => trecho(b.resultado.dre[cod], de, ate) - trecho(a.resultado.dre[cod], de, ate)
  return fechar({ rotulo: rotA, valor: trecho(a.resultado.dre.DRE910, de, ate) }, [
    { rotulo: 'Receita', valor: dif('DRE100') }, { rotulo: 'Tributos', valor: -dif('DRE130') }, { rotulo: 'Folha', valor: -dif('DRE211') },
    { rotulo: 'Operação', valor: -(dif('DRE210') - dif('DRE211')) }, { rotulo: 'Custos contratuais', valor: -dif('DRE220') },
  ], { rotulo: rotB, valor: trecho(b.resultado.dre.DRE910, de, ate) })
}

export function resumoAnual(plano: Plano) {
  const r = plano.resultado, p = plano.premissas, a0 = p.anoInicial
  const soma = (s: number[]) => anosDe(s, 'soma'), abs = (s: number[]) => soma(s).map(Math.abs), ult = (s: number[]) => anosDe(s, 'ultimo')
  const receita = soma(r.dre.DRE100), tributos = soma(r.dre.DRE130), pessoal = soma(r.dre.DRE211), amort = abs(r.fluxo.amortizacao)
  const ebitda = soma(r.dre.DRE910), caixa = ult(r.fluxo.saldoFinal), inicial = anosDe(r.fluxo.saldoInicial, 'primeiro'), captacao = soma(r.fluxo.captacao), invest = abs(r.fluxo.investimentos), ir = abs(r.fluxo.impostoRendaPago), dividendos = abs(r.fluxo.dividendosPagos)
  const servico = abs(r.fluxo.juros).map((v, i) => v + amort[i]), divida = abs(r.fluxo.outrasDespesasFinanceiras).map((v, i) => v + servico[i])
  return {
    receita, tributos, pessoal, liquida: receita.map((v, i) => v - tributos[i]), custos: soma(r.dre.DRE200), ebitda, liquido: soma(r.dre.DRE900),
    operacao: soma(r.dre.DRE210).map((v, i) => v - pessoal[i]), contratuais: soma(r.dre.DRE220), caixa, tarifa: ult(plano.tarifaLeve),
    invest, ir, dividendos, servico, divida, inicial, captacao,
    // O que liga o EBITDA ao caixa e não tem linha própria: prazo de receber e de pagar, e rendimento do caixa.
    prazos: caixa.map((v, i) => v - inicial[i] - ebitda[i] - captacao[i] + ir[i] + invest[i] + divida[i] + dividendos[i]),
    // Praças em operação em dezembro de cada ano, com o crescimento vegetativo (sem a sazonalidade, que só redistribui entre os meses).
    vdm: receita.map((_, i) => p.pracas.filter((x) => (!x.inicio || x.inicio <= `${a0 + i}-12`) && (!x.fim || x.fim >= `${a0 + i}-12`)).reduce((t, x) => t + x.vdm, 0) * plano.fatorTrafego[i]),
  }
}

/** Nós da premissa ao caixa. Com `origem`, a variação compara com ela; sem, compara com o ano anterior. */
export function nosDoPlano(plano: Plano, ano: number, origem?: Plano): No[] {
  const s = resumoAnual(plano), o = origem && resumoAnual(origem), ini = janela(ano, 6, s.receita.length)
  const no = (id: string, rotulo: string, k: keyof typeof s, tela: Tela, col: number, lin: number, para?: string, extra?: Partial<No>): No => {
    const v = s[k], d = dinheiro(v[ano]), ref = o ? o[k][ano] : ano > 0 ? v[ano - 1] : 0
    return { id, rotulo, valor: d.v, unidade: d.u, variacao: ref ? v[ano] / ref - 1 : o && Math.abs(v[ano]) >= 0.5 ? Infinity : null, serie: v.slice(ini, ini + 6), foco: ano - ini, tela, col, lin, para, ...extra }
  }
  const saida = { saida: true, sinal: '−' }, soma = { saida: true, sinal: '+' }, fecha = { sinal: '=' }
  // Na ordem em que a conta é lida: no celular os nós viram uma lista com os sinais.
  return [
    no('trafego', 'Tráfego por dia', 'vdm', 'premissas', 0, 0.5, 'receita', { valor: fmt(s.vdm[ano]), unidade: 'veíc.', grupo: 'Receita' }),
    no('tarifa', 'Tarifa leve, dez.', 'tarifa', 'premissas', 0, 1.5, 'receita', { valor: fmt(s.tarifa[ano], 2), unidade: 'R$', sinal: '×' }),
    no('receita', 'Receita bruta', 'receita', 'receita', 1, 1, 'ebitda', fecha), no('tributos', 'Tributos', 'tributos', 'dre', 1, 3, 'ebitda', saida),
    no('pessoal', 'Folha', 'pessoal', 'folha', 0, 4, 'custos', { saida: true, grupo: 'Custos' }), no('operacao', 'Operação', 'operacao', 'opex', 0, 5, 'custos', soma), no('contratuais', 'Contratuais', 'contratuais', 'opex', 0, 6, 'custos', soma),
    no('custos', 'Custos', 'custos', 'opex', 1, 5, 'ebitda', { saida: true, ...fecha }),
    no('ebitda', 'EBITDA', 'ebitda', 'dre', 2, 3, 'caixa', { resultado: true, sinal: '=', grupo: 'Receita menos tributos e custos' }),
    no('inicial', 'Caixa no início', 'inicial', 'fluxo', 3, 0, 'caixa', { sinal: '+', grupo: 'Do EBITDA ao caixa' }), no('captacao', 'Captação', 'captacao', 'divida', 3, 1, 'caixa', { sinal: '+' }),
    no('prazos', 'Prazos e rendimentos', 'prazos', 'fluxo', 3, 2, 'caixa', { saida: s.prazos[ano] < 0, valor: dinheiro(Math.abs(s.prazos[ano])).v, sinal: s.prazos[ano] < 0 ? '−' : '+' }),
    no('ir', 'IR e CSLL pagos', 'ir', 'fluxo', 3, 4, 'caixa', saida), no('invest', 'Investimentos', 'invest', 'capex', 3, 5, 'caixa', saida), no('divida', 'Dívida paga', 'divida', 'divida', 3, 6, 'caixa', saida), no('divid', 'Dividendos', 'dividendos', 'fluxo', 3, 7, 'caixa', saida),
    no('caixa', 'Caixa em dez.', 'caixa', 'fluxo', 4, 3, undefined, { resultado: true, sinal: '=' }),
  ]
}

/** Para onde vai a receita do ano, do que sai primeiro ao que sobra. A soma das partes é sempre a receita. */
export function reparteDaReceita(plano: Plano, ano: number) {
  const v = (cod: string) => trecho(plano.resultado.dre[cod], ano * 12, ano * 12 + 12)
  const partes = [
    { rotulo: 'Tributos sobre a receita', valor: v('DRE130') }, { rotulo: 'Mão de obra', valor: v('DRE211') },
    { rotulo: 'Operação e manutenção', valor: v('DRE210') - v('DRE211') }, { rotulo: 'Obrigações do contrato', valor: v('DRE220') },
    { rotulo: 'Depreciação das obras', valor: v('DRE300') }, { rotulo: 'Resultado financeiro', valor: -v('DRE700') },
    { rotulo: 'IR e CSLL', valor: v('DRE821') + v('DRE823') }, { rotulo: 'Resultado líquido', valor: v('DRE900'), destaque: true },
  ]
  const total = v('DRE100'), resto = total - partes.reduce((t, p) => t + p.valor, 0)
  return { total: { rotulo: 'Receita', valor: total }, partes: Math.abs(resto) > 0.5 ? [...partes.slice(0, -1), { rotulo: 'Outros', valor: resto }, partes[partes.length - 1]] : partes }
}
