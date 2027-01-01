import type { Premissas } from '../dominio/premissas'
import { analisarHistorico } from './motor'
import { medirElos } from './regras'

self.onmessage = (ev: MessageEvent<{ premissas: Premissas; ano: number }>) => {
  try { self.postMessage({ elos: medirElos(ev.data.premissas, ev.data.ano), analise: analisarHistorico(ev.data.premissas) }) } catch (e) { self.postMessage({ erro: (e as Error).message }) }
}
