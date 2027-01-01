import { diasNoMes } from '../engine/index'
import type { Premissas } from '../dominio/premissas'
import { sorteador } from './estatistica'
import type { Historico } from './qualidade'

/**
 * Histórico FICTÍCIO de 5 anos, só para mostrar o motor funcionando até a carga do histórico real (MD-13).
 * Algumas relações existem de propósito, outras não (tarifa e tráfego, tráfego e energia), e há dois defeitos de coleta.
 */
export function historicoExemplo(p: Premissas): Historico {
  const rnd = sorteador(7), normal = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd()), ruido = (d: number) => 1 + normal() * d
  const n = 60, folga = 3, a0 = p.anoInicial - 5, meses = Array.from({ length: n + folga }, (_, i) => i - folga)
  const vdm = p.pracas.reduce((t, x) => t + x.vdm, 0), equipe = p.folha.linhas.reduce((t, l) => t + l.quantidade, 0), tMedia = 1 + p.participacaoPesado * (p.multiplicadorPesado - 1)
  let choque = 0, quadro = 1
  const base = meses.map((t) => { choque = choque * 0.88 + normal() * 0.022; quadro = Math.max(0.85, Math.min(1.1, quadro + normal() * 0.012)); return { t, m: (t + 12) % 12, sobe: choque, quadro, infl: 1.045 ** ((t - n) / 12) } })
  const relativo = base.map((b) => (1 + p.crescimentoVegetativo) ** ((b.t - n) / 12) * p.sazonalidade[b.m] * (1 + b.sobe))
  const tarifa = base.map((b) => Math.round(p.tarifaLeve * (1 + p.indiceTarifa) ** (Math.floor((b.t - (p.mesReajuste - 1)) / 12) - 4) * 100) / 100)
  const receita = base.map((b, i) => (vdm * relativo[i] * diasNoMes(a0 + Math.floor(b.t / 12), b.m + 1) * tarifa[i] * tMedia * ruido(0.006)) / 1000)
  const chamados = base.map((_, i) => relativo[i] ** 1.3 * ruido(0.025))
  const pista = base.map((b, i) => relativo[Math.max(0, i - 3)] ** 1.6 * b.infl * ruido(0.03))
  const compras = base.map((b, i) => 480 * (pista[i] / b.infl) ** 0.8 * b.infl * ruido(0.05))
  const s = (f: (i: number) => number, casas = 0) => base.slice(folga).map((_, k) => Number(f(k + folga).toFixed(casas))) as (number | null)[]
  const series: Historico['series'] = {
    trafego: s((i) => vdm * relativo[i]), receita: s((i) => receita[i], 1), tarifa: s((i) => tarifa[i], 2),
    recebido: s((i) => (0.35 * receita[i] + 0.65 * receita[i - 1]) * ruido(0.006), 1),
    atendimentos: s((i) => 4200 * chamados[i]), horasExtras: s((i) => 3100 * chamados[i] ** 1.4 * base[i].quadro ** -1.6 * ruido(0.04)), combustivel: s((i) => 190 * chamados[i] * base[i].infl * ruido(0.03), 1),
    pavimento: s((i) => 620 * pista[i], 1), compras: s((i) => compras[i], 1), pagamentos: s((i) => (0.85 * compras[i - 2] + 0.15 * compras[i - 1]) * 1.9 * ruido(0.03), 1),
    efetivo: s((i) => equipe * base[i].quadro), energia: s((i) => 210 * base[i].infl * ruido(0.05), 1),
  }
  series.atendimentos![17] = null; series.atendimentos![18] = null
  series.energia![40] = series.energia![40]! * 100
  return { inicio: `${a0}-01`, series }
}
