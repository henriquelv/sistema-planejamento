import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Icone } from './icones'
import { acharTermo } from './glossario'
import { semQuebra } from './format'

export { Icone } from './icones'
export { Seletor } from './Seletor'

/** Explicação guardada num botão: a tela fica com os dados e o texto aparece para quem pede. */
export function Info({ sobre, termoDe = sobre, children }: { sobre: string; /** Rótulo em que procurar o termo técnico, quando o botão não pode repetir o nome do campo. */ termoDe?: string; children: ReactNode }) {
  const termo = acharTermo(termoDe)
  const id = 'info' + useId().replace(/[^a-zA-Z0-9]/g, ''), ancora = { '--ancora': `--a${id}` } as React.CSSProperties
  return (
    <>
      <button type="button" className="info-btn nao-imprimir" style={ancora} popoverTarget={id} aria-label={`Sobre ${sobre}`} title={`Sobre ${sobre}`}><Icone n="info" tam={18} /></button>
      <span id={id} popover="auto" className="termo-pop" style={ancora} role="dialog" aria-label={`Sobre ${sobre}`} onClick={(e) => e.preventDefault()}><span>{children}</span>{termo && <span><b>{termo.termo}</b>: {termo.explicacao}</span>}</span>
    </>
  )
}

/** Subtítulo curto (unidade, período) fica à vista; frase que só explica vai para o botão de informação. */
function dividir(sub: ReactNode): [ReactNode, ReactNode] {
  if (typeof sub !== 'string') return [sub, null]
  const unidade = /^((?:Valores em )?R\$(?: mil| milhões)?(?: por \w+)?)[.,] (.+)$/s.exec(sub)
  return unidade ? [unidade[1], unidade[2][0].toUpperCase() + unidade[2].slice(1)] : sub.length > 34 ? [null, sub] : [sub, null]
}

const ultimaVisao = new Map<string, string>()
/** Divide uma tela longa em visões. Devolve a visão aberta e as abas, que vão na linha do título. */
export function useVisao<T extends string>(tela: string, visoes: readonly (readonly [T, string])[]): [T, ReactNode, (v: T) => void] {
  const guardada = ultimaVisao.get(tela) as T | undefined
  const [sel, setSel] = useState<T>(guardada ?? visoes[0][0]), atual = visoes.some(([id]) => id === sel) ? sel : visoes[0][0]
  const abrir = (v: T) => { ultimaVisao.set(tela, v); setSel(v) }
  // No celular as abas rolam: a escolhida fica sempre no meio, inteira.
  const centro = (el: HTMLDivElement | null) => { const b = el?.querySelector<HTMLElement>('[aria-pressed="true"]'); if (el && b) el.scrollLeft = b.offsetLeft - el.offsetLeft - (el.clientWidth - b.offsetWidth) / 2 }
  return [atual, <div key="visoes" ref={centro} className="abas visoes nao-imprimir" role="group" aria-label="Partes desta tela">{visoes.map(([id, nome]) => <button key={id} type="button" aria-pressed={id === atual} onClick={() => abrir(id)}>{nome}</button>)}</div>, abrir]
}

export function Chip({ tom, children }: { tom?: 'ok' | 'alerta' | 'neg'; children: ReactNode }) {
  return <span className={`chip ${tom ?? ''}`}>{children}</span>
}

export function Cartao({ titulo, sub, acoes, children, className = '' }: { titulo?: ReactNode; sub?: ReactNode; acoes?: ReactNode; children: ReactNode; className?: string }) {
  const [curto, longo] = dividir(sub)
  return (
    <section className={`card ${className}`}>
      {(titulo || acoes) && (
        <header>
          <div>{titulo && <div className="titulo-linha"><h3>{titulo}</h3>{typeof titulo === 'string' && !longo && <Termo texto={titulo} soBotao />}{longo && <Info sobre={typeof titulo === 'string' ? titulo : 'este quadro'}>{longo}</Info>}{curto && typeof sub === 'string' && <p className="unid">{curto}</p>}</div>}{curto && typeof sub !== 'string' && <p>{curto}</p>}</div>
          {acoes && <div className="linha-h">{acoes}</div>}
        </header>
      )}
      {children}
    </section>
  )
}

export function Kpi({ rotulo, valor, unidade, variacao, contexto, destaque, positivoBom = true }: {
  rotulo: string; valor: string; unidade?: string; variacao?: number | null; contexto?: string; destaque?: boolean; positivoBom?: boolean
}) {
  const tem = variacao !== undefined && variacao !== null
  const bom = !tem ? true : positivoBom ? variacao >= 0 : variacao <= 0
  return (
    <div className={`card kpi ${destaque ? 'destaque' : ''}`}>
      <div className="rot">{rotulo}<Termo texto={rotulo} soBotao /></div>
      <div className="val num">{valor}{unidade && <small>{unidade}</small>}</div>
      <div className="linha-kpi">
        {tem && Math.abs(variacao) >= 0.0005
          ? <span className={`var ${bom ? 'pos' : 'neg'}`}>{variacao >= 0 ? '+' : '−'}{Math.abs(variacao * 100).toFixed(1).replace('.', ',')}% no ano</span>
          : tem ? <span className="var">sem variação</span> : null}
        {contexto && <span className="ctx">{contexto}</span>}
      </div>
    </div>
  )
}

export function Cabecalho({ titulo, texto, acoes, destaque, abas }: { titulo: string; texto?: ReactNode; acoes?: ReactNode; destaque?: string; abas?: ReactNode }) {
  return (
    <div className="tit">
      <div className="tit-nome"><h1>{titulo}</h1>{texto ? <Info sobre={titulo}>{texto}</Info> : <Termo texto={titulo} soBotao />}</div>
      {abas}
      {acoes && <div className="tit-acoes nao-imprimir">{acoes}</div>}
      {destaque && <p className="manchete">{semQuebra(destaque)}</p>}
    </div>
  )
}

/** Cabeçalho das telas de trabalho: título, situação e os números que resumem a tela, em uma linha. */
export function Titulo({ titulo, situacao, fatos = [], acoes, abas }: { titulo: string; abas?: ReactNode; situacao?: ReactNode; fatos?: { r: string; v: ReactNode; /** Comparação logo abaixo do número. */ d?: string }[]; acoes?: ReactNode }) {
  return (
    <div className="tit">
      <div className="tit-nome"><h1>{titulo}</h1><Termo texto={titulo} soBotao />{situacao}</div>
      {abas}
      <dl className="tit-fatos">{fatos.map((f) => <div key={f.r}><dt>{f.r}<Termo texto={f.r} soBotao /></dt><dd>{f.v}</dd>{f.d && <dd className="fato-d">{f.d}</dd>}</div>)}</dl>
      {acoes && <div className="tit-acoes nao-imprimir">{acoes}</div>}
    </div>
  )
}

export function Aviso({ tom, children }: { tom?: 'ok' | 'neg'; children: ReactNode }) {
  return <div className={`aviso ${tom ?? ''}`} role={tom === 'neg' ? 'alert' : 'status'}><Icone n={tom === 'ok' ? 'ok' : 'alerta'} />{<div>{children}</div>}</div>
}

export function Vazio({ titulo, texto }: { titulo: string; texto?: string }) {
  return <div className="vazio"><b>{titulo}</b>{texto && <span>{texto}</span>}</div>
}

export function Gaveta({ aberta, aoFechar, titulo, folha, children }: { aberta: boolean; aoFechar: () => void; titulo: string; /** Desce do topo na largura toda (menu do celular). */ folha?: boolean; children: ReactNode }) {
  const fechar = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!aberta) return
    const anterior = document.activeElement as HTMLElement | null
    fechar.current?.focus()
    document.documentElement.style.overflow = 'hidden'
    document.documentElement.style.scrollbarGutter = 'auto'
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') aoFechar() }
    window.addEventListener('keydown', tecla)
    return () => { window.removeEventListener('keydown', tecla); document.documentElement.style.overflow = ''; document.documentElement.style.scrollbarGutter = ''; anterior?.focus?.() }
  }, [aberta, aoFechar])
  if (!aberta) return null
  return (
    <>
      <button type="button" className="scrim" aria-label="Fechar" tabIndex={-1} onClick={aoFechar} />
      <aside className={`gaveta ${folha ? 'folha' : ''}`} role="dialog" aria-modal="true" aria-label={titulo}>
        <div className="gaveta-topo">
          <h2>{titulo}</h2>
          <button ref={fechar} className="btn peq" onClick={aoFechar} aria-label="Fechar"><Icone n="fechar" /></button>
        </div>
        {children}
      </aside>
    </>
  )
}

/** Texto com o primeiro termo técnico explicado: um botão ao lado abre o significado em palavras simples (US-03). */
export function Termo({ texto, soBotao }: { texto: string; /** Só o botão: para ficar fora de títulos e rótulos, sem mudar o nome deles para o leitor de tela. */ soBotao?: boolean }) {
  const id = 'termo' + useId().replace(/[^a-zA-Z0-9]/g, '')
  const t = acharTermo(texto)
  if (!t) return soBotao ? null : <>{texto}</>
  return (
    <>
      {!soBotao && <>{t.antes}{t.termo}</>}
      <button type="button" className="termo-btn" style={{ '--ancora': `--a${id}` } as React.CSSProperties} popoverTarget={id} aria-label={`O que é ${t.termo}?`} title={`O que é ${t.termo}?`}><Icone n="info" tam={16} /></button>
      {/* Dentro de um <label>, um toque no texto focaria o campo: só os botões seguem o comportamento normal. */}
      <span id={id} popover="auto" className="termo-pop" style={{ '--ancora': `--a${id}` } as React.CSSProperties} role="dialog" aria-label={`O que é ${t.termo}`} onClick={(e) => { if (!(e.target as HTMLElement).closest('button')) e.preventDefault() }}>
        <b>{t.termo}</b><span>{t.explicacao}</span>
        <button type="button" className="btn" popoverTarget={id} popoverTargetAction="hide">Entendi</button>
      </span>
      {!soBotao && t.depois}
    </>
  )
}
