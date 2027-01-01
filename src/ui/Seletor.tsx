import { Children, Fragment, isValidElement, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Icone } from './icones'
import { semAcento } from './assistente'

interface Opcao { valor: string; nome: ReactNode; texto: string; travada: boolean; /** Só na primeira opção de cada grupo. */ grupo?: string }
const textoDe = (n: ReactNode): string => Children.toArray(n).map((x) => (isValidElement<{ children?: ReactNode }>(x) ? textoDe(x.props.children) : String(x))).join('')
function lerOpcoes(filhos: ReactNode): Opcao[] {
  return Children.toArray(filhos).flatMap((x) => {
    if (!isValidElement<{ value?: string | number; children?: ReactNode; disabled?: boolean; label?: string }>(x)) return []
    if (x.type === Fragment) return lerOpcoes(x.props.children)
    if (x.type === 'optgroup') return lerOpcoes(x.props.children).map((o, i) => (i ? o : { ...o, grupo: x.props.label }))
    const texto = textoDe(x.props.children)
    return [{ valor: String(x.props.value ?? texto), nome: x.props.children, texto, travada: !!x.props.disabled }]
  })
}

/**
 * Lista de escolha do sistema, no lugar do <select> do navegador: recebe os mesmos <option> e avisa do mesmo jeito.
 * Teclado do padrão "select-only combobox" da W3C: o foco fica no botão, as setas só andam, Enter escolhe.
 */
export function Seletor({ value, onChange, children, className = '', style, disabled, 'aria-label': rotulo }: {
  value: string | number; onChange: (e: { target: { value: string } }) => void; children: ReactNode
  className?: string; style?: CSSProperties; disabled?: boolean; 'aria-label'?: string
}) {
  const id = useId(), botao = useRef<HTMLButtonElement>(null), lista = useRef<HTMLDivElement>(null)
  const opcoes = lerOpcoes(children), atual = opcoes.findIndex((o) => o.valor === String(value))
  const [aberta, setAberta] = useState(false), [foco, setFoco] = useState(0), [lugar, setLugar] = useState<CSSProperties>({})
  const digitado = useRef({ t: '', em: 0 })
  const abrir = (i = atual) => { if (disabled) return; setFoco(Math.max(0, i)); setAberta(true) }
  const escolher = (i: number) => { const o = opcoes[i]; if (!o || o.travada) return; setAberta(false); if (i !== atual) onChange({ target: { value: o.valor } }) }

  useLayoutEffect(() => {
    if (!aberta || !botao.current || !lista.current) return
    const b = botao.current.getBoundingClientRect(), folga = 8, abaixo = innerHeight - b.bottom - folga * 2, acima = b.top - folga * 2, sobe = abaixo < 220 && acima > abaixo
    const largura = Math.min(Math.max(b.width, 180), innerWidth - folga * 2)
    lista.current.showPopover()
    setLugar({ minWidth: largura, maxHeight: Math.min(360, sobe ? acima : abaixo), left: Math.max(folga, Math.min(b.left, innerWidth - Math.max(largura, lista.current.offsetWidth) - folga)), ...(sobe ? { bottom: innerHeight - b.top + 6 } : { top: b.bottom + 6 }) })
  }, [aberta])
  useEffect(() => { if (aberta) lista.current?.querySelector('[data-foco]')?.scrollIntoView({ block: 'nearest' }) }, [aberta, foco, lugar])
  useEffect(() => {
    if (!aberta) return
    const fora = (e: Event) => { const t = e.target as Node; if (!botao.current?.contains(t) && !lista.current?.contains(t)) setAberta(false) }
    const some = () => setAberta(false), topo = botao.current?.getBoundingClientRect().top
    // Fechar uma janela dispara rolagem sem mover nada: só fecha a lista se o botão saiu do lugar.
    const rolou = (e: Event) => { if (botao.current?.getBoundingClientRect().top !== topo) fora(e) }
    addEventListener('pointerdown', fora, true); addEventListener('scroll', rolou, true); addEventListener('resize', some)
    return () => { removeEventListener('pointerdown', fora, true); removeEventListener('scroll', rolou, true); removeEventListener('resize', some) }
  }, [aberta])

  const andar = (d: number) => setFoco((f) => { for (let i = f + d; i >= 0 && i < opcoes.length; i += d) if (!opcoes[i].travada) return i; return f })
  const tecla = (e: KeyboardEvent) => {
    const k = e.key, feito = () => { e.preventDefault(); e.stopPropagation() }
    if (k.length === 1 && k !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      feito(); const d = digitado.current; d.t = e.timeStamp - d.em > 700 ? k : d.t + k; d.em = e.timeStamp
      const i = opcoes.findIndex((o) => !o.travada && semAcento(o.texto).startsWith(semAcento(d.t))); if (!aberta) abrir(i < 0 ? atual : i); else if (i >= 0) setFoco(i)
    } else if (!aberta) { if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(k)) { feito(); abrir() } }
    else if (k === 'ArrowDown') { feito(); andar(1) } else if (k === 'ArrowUp') { feito(); andar(-1) }
    else if (k === 'Home') { feito(); setFoco(0) } else if (k === 'End') { feito(); setFoco(opcoes.length - 1) }
    else if (k === 'PageDown') { feito(); setFoco((f) => Math.min(opcoes.length - 1, f + 10)) } else if (k === 'PageUp') { feito(); setFoco((f) => Math.max(0, f - 10)) }
    else if (k === 'Enter' || k === ' ') { feito(); escolher(foco) } else if (k === 'Escape') { feito(); setAberta(false) } else if (k === 'Tab') escolher(foco)
  }
  return (
    <>
      <button ref={botao} type="button" role="combobox" className={`seletor ${className}`} style={style} disabled={disabled} aria-label={rotulo} aria-haspopup="listbox" aria-expanded={aberta} aria-controls={aberta ? id : undefined}
        aria-activedescendant={aberta ? `${id}-${foco}` : undefined} data-valor={String(value)} onClick={() => (aberta ? setAberta(false) : abrir())} onKeyDown={tecla}>
        <span>{opcoes[atual]?.nome ?? ''}</span><Icone n="chevD" tam={13} />
      </button>
      {aberta && createPortal(
        <div ref={lista} id={id} role="listbox" popover="manual" className="sel-lista" style={lugar} aria-label={rotulo ?? 'Opções'}>
          {opcoes.map((o, i) => <Fragment key={o.valor}>
            {o.grupo && <b className="sel-grupo">{o.grupo}</b>}
            <div id={`${id}-${i}`} role="option" aria-selected={i === atual} aria-disabled={o.travada || undefined} data-valor={o.valor} data-foco={i === foco || undefined}
              onPointerDown={(e) => e.preventDefault()} onPointerMove={() => { if (foco !== i && !o.travada) setFoco(i) }} onClick={(e) => { e.stopPropagation(); escolher(i) }}><span>{o.nome}</span>{i === atual && <Icone n="ok" tam={16} />}</div></Fragment>)}
        </div>, document.body)}
    </>
  )
}
