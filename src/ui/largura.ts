import { useEffect, useRef, useState } from 'react'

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
