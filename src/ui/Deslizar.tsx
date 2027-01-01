import { useRef, useState } from 'react'
import { Icone } from './icones'

/** Deslize até o fim para confirmar; soltar antes volta ao início. Quem usa teclado ou leitor de tela tem o botão ao lado. */
export function Deslizar({ texto, aoConfirmar }: { texto: string; aoConfirmar: () => void }) {
  const trilho = useRef<HTMLDivElement>(null), inicio = useRef<number | null>(null), [x, setX] = useState(0), [solto, setSolto] = useState(true)
  const fim = () => (trilho.current?.clientWidth ?? 0) - 52
  const soltar = (confirma: boolean) => { if (inicio.current === null) return; inicio.current = null; setSolto(true); if (confirma && x >= fim() * 0.92) aoConfirmar(); setX(0) }
  return (
    <div ref={trilho} className={`deslizar ${solto ? 'solto' : ''}`} aria-hidden="true">
      <i style={{ width: x + 52 }} /><span style={{ opacity: 1 - x / Math.max(1, fim() * 0.6) }}>{texto}</span>
      <b style={{ transform: `translateX(${x}px)` }}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); inicio.current = e.clientX - x; setSolto(false) }}
        onPointerMove={(e) => { if (inicio.current !== null) setX(Math.max(0, Math.min(fim(), e.clientX - inicio.current))) }}
        onPointerUp={() => soltar(true)} onPointerCancel={() => soltar(false)}><Icone n="seta" tam={22} /></b>
    </div>)
}
