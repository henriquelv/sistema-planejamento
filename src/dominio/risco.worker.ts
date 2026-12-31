import { simularRisco, type Incerteza } from './risco'
import type { Premissas } from './premissas'

self.onmessage = (ev: MessageEvent<{ premissas: Premissas; incerteza: Incerteza; rodadas: number; anos: number }>) => {
  const { premissas, incerteza, rodadas, anos } = ev.data
  try { self.postMessage({ resultado: simularRisco(premissas, incerteza, { rodadas, anos, aoAvancar: (feitas) => self.postMessage({ feitas }) }) }) }
  catch (e) { self.postMessage({ erro: (e as Error).message }) }
}
