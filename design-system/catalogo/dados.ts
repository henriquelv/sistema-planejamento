// Os números do catálogo saem do motor, com a concessão fictícia. Nada é digitado à mão.
import { premissasDemo } from '../../src/dominio/demo'
import { calcularPlano, gerarRealizado, type Plano } from '../../src/dominio/plano'
import { preverIntegrado } from '../../src/dominio/projecao'
import { anosDe } from '../../src/engine/longoprazo'
import { NOME_CC } from '../../src/dominio/usuarios'
import { ALERTAS_EXEMPLO } from '../../src/analise/tipos'
import { DRE, PARTES } from '../../src/analise/relatorio'
import type { Degrau } from '../graficos'

export const CORTE = 6 // meses realizados na demonstração
/** Desvio que pede justificativa: 5% sobre o orçado (resposta 20 de docs/duvidas.md). */
export const LIMITE_DESVIO = 0.05
export const premissas = premissasDemo()
export const plano = calcularPlano(premissas), real = gerarRealizado(premissas, 24, CORTE), previsto = preverIntegrado(plano, real, CORTE)
export const ccs = Object.keys(NOME_CC)
export const regras = ALERTAS_EXEMPLO
export const ano0 = premissas.anoInicial

export const ate = (p: Plano, cod: string, de = 0, fim = CORTE) => p.resultado.dre[cod].slice(de, fim).reduce((a, b) => a + b, 0)
export const OPEX = ['DRE212', 'DRE213', 'DRE214', 'DRE215', 'DRE216']
export const opexDe = (p: Plano, fim = CORTE) => OPEX.reduce((t, c) => t + ate(p, c, 0, fim), 0)
export const nomeDe = (cod: string) => DRE.find((l) => l.cod === cod)?.rotulo ?? cod
export const serieAno = (cod: string) => anosDe(plano.resultado.dre[cod], 'soma')
export const folhasDe = (cod: string): string[] => (PARTES[cod] ? PARTES[cod].flatMap((c) => folhasDe(c.replace('-', ''))) : [cod])

/** Abre um degrau da ponte do EBITDA nas linhas que o formam. Custo que sobe tira resultado, por isso o sinal. */
export function abrirDegrau(rotulo: string): Degrau[] | null {
  const mapa: Record<string, [string[], 1 | -1]> = { Receita: [['DRE111', 'DRE112', 'DRE113'], 1], Tributos: [folhasDe('DRE130'), -1], Opex: [OPEX, -1], 'Custos contratuais': [folhasDe('DRE220'), -1] }
  const m = mapa[rotulo]
  if (!m) return null
  const [cods, sinal] = m, soma = (p: Plano) => cods.reduce((t, c) => t + ate(p, c), 0)
  const partes = cods.map((c) => ({ rotulo: nomeDe(c).replace(/^Pedágio, (.)/, (_, l: string) => l.toUpperCase()), valor: ate(real, c) - ate(plano, c) })).filter((x) => Math.abs(x.valor) > 0.05)
  return [{ rotulo: 'Orçado', valor: soma(plano), total: true }, ...partes.map((x) => ({ ...x, ajuda: x.valor * sinal > 0 })), { rotulo: 'Realizado', valor: soma(real), total: true }]
}
