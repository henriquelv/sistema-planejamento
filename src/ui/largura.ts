import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

/** Colunas de cada bloco numa grade de 12: o último da linha ocupa o que sobrar, para não ficar buraco. */
export function encaixar(larguras: number[], total = 12) {
  const r = [...larguras]
  let usado = 0
  larguras.forEach((l, i) => { usado += l; if (i === r.length - 1 || usado + larguras[i + 1] > total) { r[i] += total - usado; usado = 0 } })
  return r
}

/** Largura real do contêiner, para desenhar SVG com texto sempre no tamanho certo. */
export function useLargura(minima = 260) {
  const caixa = useRef<HTMLDivElement>(null)
  const [L, setL] = useState(800)
  useEffect(() => {
    const el = caixa.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setL(Math.max(minima, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [minima])
  return { caixa, L }
}

const ouvir = (f: () => void) => { addEventListener('resize', f); return () => removeEventListener('resize', f) }
/** Altura de um desenho que é o principal da tela: o que sobra da janela depois da `reserva` (barra, título e bordas), entre `minima` e 640. */
export function useAlto(minima: number, reserva?: number) {
  const janela = useSyncExternalStore(ouvir, () => (innerWidth > 860 ? innerHeight : 0))
  return reserva === undefined ? minima : Math.max(minima, Math.min(640, janela - reserva))
}
