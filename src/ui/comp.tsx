import { useEffect, useId, useRef, type ReactNode } from 'react'
import { acharTermo } from './glossario'

// Um único conjunto de ícones de traço de 1,5px, desenhados para o projeto.
const P: Record<string, string> = {
  painel: 'M4 13h6V4H4v9Zm0 7h6v-4H4v4Zm10 0h6v-9h-6v9Zm0-16v4h6V4h-6Z',
  premissas: 'M4 7h9M17 7h3M4 17h3M11 17h9M13 4v6M7 14v6',
  receita: 'M3 17 9 11l4 4 8-9M15 6h6v6',
  pessoas: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-6 8c0-3 2.7-5 6-5s6 2 6 5M17 11a2.5 2.5 0 1 0 0-5M21 18c0-2-1.2-3.6-3.4-4.3',
  opex: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3Zm3 5h6M9 12h6',
  capex: 'M3 20h18M6 20V9l6-5 6 5v11M10 20v-6h4v6',
  divida: 'M3 9l9-5 9 5M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18',
  dre: 'M5 4h14v16H5zM9 9h6M9 13h6M9 17h3',
  fluxo: 'M4 8h13l-3-3M20 16H7l3 3',
  balanco: 'M12 4v16M5 8h14M5 8l-2.5 6a3 3 0 0 0 5 0L5 8Zm14 0-2.5 6a3 3 0 0 0 5 0L19 8Z',
  rede: 'M12 5v4M12 9 6 14M12 9l6 5M6 14v5M18 14v5M10 5h4V3h-4v2Z',
  alvo: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-5a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0-3v0',
  tendencia: 'M3 17l5-5 4 3 8-9M14 6h6v6',
  forecast: 'M3 16h4l3-9 4 12 3-7h4',
  indicador: 'M5 20V11m5 9V5m5 15v-7m5 7V8',
  dre2: 'M4 19h16M7 16V9m5 7V4m5 12v-5',
  mapacustos: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6Zm6-2v14m6-12v14',
  estrada: 'M9 21 11 3m4 18-2-18M12 5v2m0 4v2m0 4v2',
  mapa: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  simulador: 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3',
  versoes: 'M7 4v12a3 3 0 0 0 3 3h4M7 4a2 2 0 1 0 0 .01M17 14a2 2 0 1 0 0 .01M17 14V9a3 3 0 0 0-3-3h-1',
  importar: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  escudo: 'M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6l7-3Zm-3 9 2 2 4-4',
  lua: 'M20 14A8 8 0 1 1 10 4a6.5 6.5 0 0 0 10 10Z',
  sol: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  busca: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 5 5',
  menu: 'M4 7h16M4 12h16M4 17h16',
  fechar: 'M6 6l12 12M18 6 6 18',
  ok: 'M5 12.5l4.5 4.5L19 7.5',
  alerta: 'M12 4 3 20h18L12 4Zm0 6v4m0 3v0',
  chevD: 'm6 9 6 6 6-6', chevR: 'm9 6 6 6-6 6',
  baixar: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  imprimir: 'M7 8V4h10v4M7 16H5v-6h14v6h-2M7 14h10v6H7z',
  comentario: 'M4 5h16v11H9l-5 4V5Z',
  cadeado: 'M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z',
  mais: 'M12 5v14M5 12h14',
  desfazer: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  sino: 'M6 17V11a6 6 0 1 1 12 0v6l1.5 2h-15L6 17Zm4 4h4',
  guia: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-5v-5m0-3v0',
  seta: 'M5 12h14m-5-5 5 5-5 5',
  cima: 'm6 15 6-6 6 6', baixo: 'm6 9 6 6 6-6',
  expandir: 'M4 6h16M8 12h12M8 18h12M4 11v8', recolher: 'M4 6h16M4 12h16M4 18h16', ratear: 'M12 3v6m0 0-7 5v5m7-10 7 5v5M3 19h4m10 0h4m-11 0h4M12 9v10', lateralD: 'M4 5h16v14H4zM14 5v14',
  usuario: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-8 9c0-4 3.5-6 8-6s8 2 8 6',
}

export function Icone({ n, tam = 18 }: { n: string; tam?: number }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={P[n] ?? P.painel} />
    </svg>
  )
}

export function Chip({ tom, children }: { tom?: 'ok' | 'alerta' | 'neg'; children: ReactNode }) {
  return <span className={`chip ${tom ?? ''}`}>{children}</span>
}

export function Cartao({ titulo, sub, acoes, children, className = '' }: { titulo?: ReactNode; sub?: ReactNode; acoes?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      {(titulo || acoes) && (
        <header>
          <div>{titulo && <div className="titulo-linha"><h3>{titulo}</h3>{typeof titulo === 'string' && <Termo texto={titulo} soBotao />}</div>}{sub && <p>{sub}</p>}</div>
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

export function Cabecalho({ titulo, texto, acoes, destaque }: { titulo: string; texto?: ReactNode; acoes?: ReactNode; destaque?: string }) {
  return (
    <div className="tit">
      <div className="tit-nome"><h1>{titulo}</h1><Termo texto={titulo} soBotao /></div>
      <div className="tit-texto">{destaque && <p className="manchete">{destaque.replace(/R\$ /g, 'R$\u00a0').replace(/(\d) (mi|bi|mil)\b/g, '$1\u00a0$2')}</p>}{texto && <p>{texto}</p>}</div>
      {acoes && <div className="tit-acoes nao-imprimir">{acoes}</div>}
    </div>
  )
}

/** Cabeçalho das telas de trabalho: título, situação e os números que resumem a tela, em uma linha. */
export function Titulo({ titulo, situacao, fatos = [], acoes }: { titulo: string; situacao?: ReactNode; fatos?: { r: string; v: ReactNode; /** Comparação logo abaixo do número. */ d?: string }[]; acoes?: ReactNode }) {
  return (
    <div className="tit">
      <div className="tit-nome"><h1>{titulo}</h1><Termo texto={titulo} soBotao />{situacao}</div>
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

export function Gaveta({ aberta, aoFechar, titulo, esquerda, children }: { aberta: boolean; aoFechar: () => void; titulo: string; esquerda?: boolean; children: ReactNode }) {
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
      <aside className={`gaveta ${esquerda ? 'esq' : ''}`} role="dialog" aria-modal="true" aria-label={titulo}>
        <div className="gaveta-topo">
          <h2>{titulo}</h2>
          <button ref={fechar} className="btn peq" onClick={aoFechar} aria-label="Fechar"><Icone n="fechar" /></button>
        </div>
        {children}
      </aside>
    </>
  )
}

/** Texto com o primeiro termo técnico explicado: um "?" ao lado abre o significado em palavras simples (US-03). */
export function Termo({ texto, soBotao }: { texto: string; /** Só o "?": para ficar fora de títulos e rótulos, sem mudar o nome deles para o leitor de tela. */ soBotao?: boolean }) {
  const id = 'termo' + useId().replace(/[^a-zA-Z0-9]/g, '')
  const t = acharTermo(texto)
  if (!t) return soBotao ? null : <>{texto}</>
  return (
    <>
      {!soBotao && <>{t.antes}{t.termo}</>}
      <button type="button" className="termo-btn" style={{ '--ancora': `--a${id}` } as React.CSSProperties} popoverTarget={id} aria-label={`O que é ${t.termo}?`} title={`O que é ${t.termo}?`}>?</button>
      {/* Dentro de um <label>, um toque no texto focaria o campo: só os botões seguem o comportamento normal. */}
      <span id={id} popover="auto" className="termo-pop" style={{ '--ancora': `--a${id}` } as React.CSSProperties} role="dialog" aria-label={`O que é ${t.termo}`} onClick={(e) => { if (!(e.target as HTMLElement).closest('button')) e.preventDefault() }}>
        <b>{t.termo}</b><span>{t.explicacao}</span>
        <button type="button" className="btn" popoverTarget={id} popoverTargetAction="hide">Entendi</button>
      </span>
      {!soBotao && t.depois}
    </>
  )
}
