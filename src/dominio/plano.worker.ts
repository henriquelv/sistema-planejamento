/// <reference lib="webworker" />
import { responder, type PedidoCalculo } from './calculo'

self.onmessage = (e: MessageEvent<PedidoCalculo>) => { self.postMessage(responder(e.data)) }
