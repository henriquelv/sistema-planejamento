// Cenários: mexe em poucas alavancas numa cópia das premissas. Base do simulador, da sensibilidade e da busca de meta (RF-24 e RF-42).
import { calcularPlano } from './plano'
import type { ChaveAno, Premissas } from './premissas'

export type Alavanca = 'trafego' | 'tarifa' | 'cdi' | 'dissidio' | 'opex' | 'capex'
/** Variação de cada alavanca: tráfego e Capex em proporção (0,1 = 10% a mais); as outras em pontos somados ao índice. */
export type Cenario = Record<Alavanca, number>
export type Metrica = 'DRE100' | 'DRE910' | 'DRE900' | 'saldoFinal'
export const NEUTRO: Cenario = { trafego: 0, tarifa: 0, cdi: 0, dissidio: 0, opex: 0, capex: 0 }

/** `passo` é a mudança testada na sensibilidade; `min` e `max` limitam a busca de meta. */
export const ALAVANCAS: { id: Alavanca; rotulo: string; passo: number; min: number; max: number; dec: number; pontos: boolean }[] = [
  { id: 'trafego', rotulo: 'Tráfego', passo: 0.05, min: -0.5, max: 1, dec: 0, pontos: false },
  { id: 'tarifa', rotulo: 'Reajuste anual da tarifa', passo: 0.01, min: -0.1, max: 0.3, dec: 0, pontos: true },
  { id: 'opex', rotulo: 'Inflação da operação', passo: 0.01, min: -0.3, max: 0.3, dec: 0, pontos: true },
  { id: 'dissidio', rotulo: 'Dissídio', passo: 0.01, min: -0.3, max: 0.3, dec: 0, pontos: true },
  { id: 'cdi', rotulo: 'CDI por mês', passo: 0.001, min: -0.02, max: 0.02, dec: 1, pontos: true },
  { id: 'capex', rotulo: 'Custo dos investimentos', passo: 0.1, min: -0.9, max: 2, dec: 0, pontos: false },
]

export function aplicarCenario(p: Premissas, c: Cenario): Premissas {
  const x = structuredClone(p)
  // A premissa própria de um ano anda junto com o índice geral.
  const desloca = (chave: ChaveAno, d: number) => { const s = x.porAno?.[chave]; if (s) x.porAno![chave] = s.map((v) => (v === null ? null : v + d)) }
  x.pracas.forEach((pr) => { pr.vdm *= 1 + c.trafego })
  x.indiceTarifa += c.tarifa; desloca('indiceTarifa', c.tarifa)
  x.cdiMensal += c.cdi; desloca('cdiMensal', c.cdi)
  x.folha.sindicatos.forEach((s) => { s.percentual += c.dissidio; desloca(`dissidio:${s.id}`, c.dissidio) })
  x.opex.forEach((l) => { l.indice += c.opex; if (l.indiceAno2 !== undefined) l.indiceAno2 += c.opex })
  x.investimentos.forEach((i) => { i.valor *= 1 + c.capex; i.cronograma = i.cronograma.map((d) => ({ ...d, valor: d.valor * (1 + c.capex) })) })
  return x
}

/** Valor da métrica num ano do plano. Só calcula até aquele ano: os meses seguintes não mudam os anteriores. */
export function valorDaMetrica(p: Premissas, m: Metrica, ano: number): number {
  const r = calcularPlano({ ...p, meses: (ano + 1) * 12 }).resultado
  return m === 'saldoFinal' ? r.fluxo.saldoFinal[ano * 12 + 11] : r.dre[m].slice(ano * 12).reduce((a, b) => a + b, 0)
}

const comUma = (a: Alavanca, v: number): Cenario => ({ ...NEUTRO, [a]: v })

/** Efeito de cada alavanca, para mais e para menos, da mais forte para a mais fraca. */
export function sensibilidade(p: Premissas, m: Metrica, ano: number) {
  const base = valorDaMetrica(p, m, ano)
  return ALAVANCAS.map((a) => ({
    ...a, mais: valorDaMetrica(aplicarCenario(p, comUma(a.id, a.passo)), m, ano) - base, menos: valorDaMetrica(aplicarCenario(p, comUma(a.id, -a.passo)), m, ano) - base,
  })).sort((x, y) => Math.max(Math.abs(y.mais), Math.abs(y.menos)) - Math.max(Math.abs(x.mais), Math.abs(x.menos)))
}

/** Quanto a alavanca precisa mudar para a métrica chegar ao alvo. Fora do alcance, devolve o ponto mais próximo. */
export function buscarMeta(p: Premissas, a: Alavanca, m: Metrica, ano: number, alvo: number): { atingida: boolean; valor: number; resultado: number } {
  const { min, max } = ALAVANCAS.find((x) => x.id === a)!
  const f = (v: number) => valorDaMetrica(aplicarCenario(p, comUma(a, v)), m, ano)
  const base = f(0), fMin = f(min), fMax = f(max)
  // Procura do lado mais perto da premissa atual que cruza o alvo.
  const lado = [[max, fMax], [min, fMin]].find(([, y]) => (base - alvo) * (y - alvo) <= 0)
  if (!lado) { const [valor, resultado] = [[0, base], [max, fMax], [min, fMin]].reduce((x, y) => (Math.abs(y[1] - alvo) < Math.abs(x[1] - alvo) ? y : x)); return { atingida: false, valor, resultado } }
  let dentro = 0, fora = lado[0], fDentro = base
  for (let i = 0; i < 40; i++) { // limite: 40 cortes ao meio
    const meio = (dentro + fora) / 2, y = f(meio)
    if (Math.abs(y - alvo) < 0.4) return { atingida: true, valor: meio, resultado: y }
    if ((fDentro - alvo) * (y - alvo) <= 0) fora = meio
    else { dentro = meio; fDentro = y }
  }
  return { atingida: Math.abs(fDentro - alvo) < 1, valor: dentro, resultado: fDentro }
}
