// Formatos que as contas de análise devolvem, sem depender de nenhuma tela.
import type { RegraAlerta } from '../gestao/gestao'

export type Tela =
  | 'painel' | 'premissas' | 'receita' | 'folha' | 'opex' | 'capex' | 'divida'
  | 'dre' | 'fluxo' | 'balanco' | 'consolidacao'
  | 'orcadoreal' | 'forecast' | 'mapa' | 'simulador' | 'indicadores' | 'analise' | 'metas' | 'apresentacao'
  | 'versoes' | 'importacao' | 'auditoria'
  | 'assistente' | 'acompanhamento' | 'cenarios' | 'risco' | 'motor' | 'usuarios'

export interface No { id: string; rotulo: string; valor: string; unidade: string; /** Infinita quando o valor sai de zero na comparação com a origem. */ variacao: number | null; serie: number[]; /** Posição do ano em análise na série. */ foco?: number; tela?: Tela; col: number; lin: number; para?: string; saida?: boolean; resultado?: boolean; /** Papel na conta: +, −, × ou =. */ sinal?: string; /** Título do trecho, só na lista do celular. */ grupo?: string }

export interface Etapa { rotulo: string; valor: number; /** Barra que parte do zero (saldo ou subtotal); as demais flutuam sobre o acumulado. */ total?: boolean; /** Linha do relatório que explica a barra. */ cod?: string }

/** Limites de partida, até a Controladoria cadastrar os do contrato. A tela avisa que são exemplos. */
export const ALERTAS_EXEMPLO: RegraAlerta[] = [
  { id: 'ex1', nome: 'Margem da operação', metrica: 'margem', sinal: 'abaixo', limite: 0.45 },
  { id: 'ex2', nome: 'Folga para pagar a dívida', metrica: 'cobertura', sinal: 'abaixo', limite: 2 },
  { id: 'ex3', nome: 'Tamanho da dívida', metrica: 'dividaEbitda', sinal: 'acima', limite: 3 },
]
