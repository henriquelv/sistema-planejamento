// Junta tudo num contrato só: o motor calcula e escreve as frases; a tela apenas desenha.
import type { Plano } from '../dominio/plano'
import { historicoExemplo } from './exemplo'
import { conferirQualidade, type Historico, type Problema } from './qualidade'
import { medirRelacoes, type Relacao } from './relacoes'
import { reconciliar, type Conferencia } from './reconciliacao'

export interface AnaliseHistorico { exemplo: boolean; historico: Historico; meses: number; problemas: Problema[]; relacoes: Relacao[] }
export function analisarHistorico(p: Plano['premissas']): AnaliseHistorico {
  const exemplo = !p.historico, historico = p.historico ?? historicoExemplo(p), { limpo, problemas } = conferirQualidade(historico), peso = { aprovada: 0, reprovada: 1, insuficiente: 2 }
  const relacoes = medirRelacoes(limpo).sort((a, b) => peso[a.estado] - peso[b.estado] || Math.abs(b.treino?.r ?? 0) - Math.abs(a.treino?.r ?? 0))
  return { exemplo, historico: limpo, meses: Math.max(0, ...Object.values(historico.series).map((s) => s.length)), problemas, relacoes }
}
export type { Conferencia, Relacao }
export { reconciliar }

/** A tela em uma frase (MD-11). */
export function sintese(a: AnaliseHistorico): string {
  const ok = a.relacoes.filter((r) => r.estado === 'aprovada').length, falta = a.relacoes.filter((r) => r.estado === 'insuficiente').length, total = a.relacoes.length, prev = a.relacoes.filter((r) => r.previsao?.venceu).length
  if (falta === total) return `Ainda não há histórico suficiente para medir relações: ${a.relacoes[0].motivoEstado}`
  return `${ok} de ${total} relações se confirmam no histórico${prev ? ` e ${prev} ${prev === 1 ? 'melhora' : 'melhoram'} a previsão de 3 meses` : ' e nenhuma melhora a previsão de 3 meses'}.`
}
