// Contrato entre a tela e o Web Worker de cálculo. A função `responder` é pura: o worker só a chama.
import { calcularPlano, gerarRealizado, type Plano } from './plano'
import type { Premissas } from './premissas'

export interface PedidoCalculo { id: number; premissas: Premissas; mesCorte: number }
export type RespostaCalculo =
  | { id: number; ok: true; plano: Plano; real: Plano }
  | { id: number; ok: false; erro: string }

/** Nunca lança: premissas que não fecham um cálculo voltam como erro com o motivo. */
export function responder(p: PedidoCalculo): RespostaCalculo {
  try {
    return { id: p.id, ok: true, plano: calcularPlano(p.premissas), real: gerarRealizado(p.premissas, 12, p.mesCorte) }
  } catch (e) {
    return { id: p.id, ok: false, erro: (e as Error).message }
  }
}
