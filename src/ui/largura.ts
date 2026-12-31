import { useEffect, useRef, useState } from 'react'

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
