import type { Plano } from '../dominio/plano'

export interface Marco { t: number; rot: string; /** Nome que cabe em cima de um gráfico. */ curto: string; alerta?: boolean }

const anoDe = (am: string) => Number(am.slice(0, 4)) + (Number(am.slice(5, 7)) - 1) / 12

/** Marcos reais da concessão, calculados das premissas: nada digitado à mão. */
export function marcosDaConcessao(plano: Plano): Marco[] {
  const pr = plano.premissas
  const a0 = pr.anoInicial
  const anos = Math.floor(plano.meses / 12)
  const m: Marco[] = []
  const cbs = pr.vigencias.DRE134.find((v) => v.aliquota > 0)
  if (cbs) m.push({ t: anoDe(cbs.inicio), rot: 'CBS passa a ser cobrada', curto: 'CBS' })
  const iss0 = pr.vigencias.DRE133.find((v) => v.aliquota === 0)
  if (iss0) m.push({ t: anoDe(iss0.inicio), rot: 'ISS deixa de existir', curto: 'Fim do ISS' })
  for (const c of pr.contratos) m.push({ t: a0 + ((c.inicio ?? 0) + c.prazoMeses - 1) / 12, rot: `Quitação do ${c.nome.toLowerCase()}`, curto: 'Quitação', alerta: true })
  for (const i of pr.investimentos.filter((x) => x.classe.startsWith('Ampliação'))) m.push({ t: anoDe(i.entradaOperacao), rot: `${i.classe} entra em operação`, curto: 'Ampliação' })
  m.push({ t: anoDe(pr.fimConcessao) + 1 / 12 - 0.001, rot: 'Fim da concessão', curto: 'Fim da concessão', alerta: true })
  return m.filter((x) => x.t >= a0 && x.t <= a0 + anos).sort((x, y) => x.t - y.t)
}

/** Linhas verticais para gráficos anuais, com o que acontece em cada ano. */
export function marcasAnuais(plano: Plano) {
  const a0 = plano.premissas.anoInicial
  const anos = Math.floor(plano.meses / 12)
  const m = marcosDaConcessao(plano)
  return m.map((x) => ({ indice: Math.min(anos - 1, Math.floor(x.t) - a0), rotulo: x.curto, concessao: true }))
}
