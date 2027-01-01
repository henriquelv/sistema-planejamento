// Apresentação para reunião: os números da versão aberta em quadros, prontos para projetar ou imprimir.
import { reais } from '../alertas'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { sensibilidade } from '../../dominio/cenario'
import { Arvore } from '../Arvore'
import { Cascata } from '../cascata'
import { COR, Grafico } from '../charts'
import { Cabecalho, Icone, Seletor } from '../comp'
import { Reparte, Tornado } from '../Desenhos'
import { Estrada } from '../Estrada'
import { fmtCompacto, fmtPct } from '../format'
import { Marca } from '../Marca'
import { marcasAnuais, marcosDaConcessao } from '../marcos'
import { janela, nosDoPlano, reparteDaReceita, resumoAnual } from '../pontes'
import { useApp } from '../store'
import { passoTexto } from './Explorar'


export function TelaApresentacao() {
  const { plano, versao, irPara } = useApp()
  const p = plano.premissas, a0 = p.anoInicial, anos = Math.floor(plano.meses / 12)
  const [ano, setAno] = useState(0)
  const [i, setI] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [cheio, setCheio] = useState(false) // ocupa a janela quando o navegador recusa a tela cheia
  const palco = useRef<HTMLDivElement>(null)
  const { receita, liquida, custos, tributos, ebitda, liquido, caixa, invest } = useMemo(() => resumoAnual(plano), [plano])
  const sens = useMemo(() => sensibilidade(p, 'DRE910', Math.min(ano, 9)), [p, ano])
  const A = a0 + ano, rotAnos = Array.from({ length: anos }, (_, k) => String(a0 + k)), compacto = (n: number) => `${fmtCompacto(n).v} ${fmtCompacto(n).u}`
  const depr = plano.resultado.dre.DRE300.slice(ano * 12, ano * 12 + 12).reduce((x, y) => x + y, 0), op = ebitda[ano] - depr
  const fin = plano.resultado.dre.DRE810.slice(ano * 12, ano * 12 + 12).reduce((x, y) => x + y, 0)
  const cresc = (s: number[]) => (ano > 0 && s[ano - 1] ? `${s[ano] >= s[ano - 1] ? '+' : '−'}${fmtPct(Math.abs(s[ano] / s[ano - 1] - 1))} sobre ${A - 1}` : '')
  const minimo = caixa.indexOf(Math.min(...caixa)), obras = p.investimentos, picoInv = invest.indexOf(Math.max(...invest)), c0 = janela(Math.max(0, minimo - 1), 10, anos), caixa10 = caixa.slice(c0, c0 + 10)

  const quadros: { titulo: string; corpo: ReactNode; capa?: boolean; estrada?: boolean }[] = [
    { titulo: versao.nome, capa: true, corpo: <><Marca altura={54} /><h2>{versao.nome}</h2><p>{p.nome}</p><p>{A}, {versao.situacao.toLowerCase()}{versao.oficial ? ', versão oficial' : ''}</p><Estrada anoInicial={a0} receita={receita} ebitda={ebitda} marcos={marcosDaConcessao(plano)} ano={ano} /></> },
    { titulo: `${A}: receita de ${reais(receita[ano])} e margem EBITDA de ${fmtPct(margem(ebitda[ano], liquida[ano]))}`, corpo: <dl className="ap-numeros">{([['EBITDA', ebitda], ['Receita bruta', receita], ['Resultado líquido', liquido], ['Investimentos', invest], ['Caixa em dezembro', caixa]] as [string, number[]][]).map(([r, s]) => <div key={r}><dt>{r}</dt><dd>{reais(s[ano])}</dd><small>{cresc(s)}</small></div>)}</dl>, estrada: true },
    { titulo: `Do tráfego ao caixa: o que forma o resultado de ${A}`, corpo: <Arvore nos={nosDoPlano(plano, ano)} irPara={irPara} rotulosSerie={rotAnos.slice(janela(ano, 6, anos), janela(ano, 6, anos) + 6)} /> },
    { titulo: `De cada R$ 100 arrecadados em ${A}, sobram R$ ${((liquido[ano] / receita[ano]) * 100).toFixed(1).replace('.', ',')}`, corpo: <Reparte titulo={`De cada R$ 100 arrecadados em ${A}`} altura={400} {...reparteDaReceita(plano, ano)} /> },
    { titulo: `O EBITDA de ${A} é ${reais(ebitda[ano])}; o resultado líquido, ${reais(liquido[ano])}`, corpo: <Cascata titulo={`Da receita ao resultado, ${A}`} altura={400} etapas={[{ rotulo: 'Receita', valor: receita[ano], total: true }, { rotulo: 'Tributos', valor: -tributos[ano] }, { rotulo: 'Custos', valor: -custos[ano] }, { rotulo: 'EBITDA', valor: ebitda[ano], total: true }, { rotulo: 'Depreciação', valor: -depr }, { rotulo: 'Resultado financeiro', valor: fin - op }, { rotulo: 'IR e CSLL', valor: liquido[ano] - fin }, { rotulo: 'Resultado líquido', valor: liquido[ano], total: true }]} /> },
    { titulo: anos > 1 ? `Em ${anos} anos, a receita vai de ${reais(receita[0])} a ${reais(receita[anos - 1])}` : `Receita e EBITDA de ${a0}`, corpo: <Grafico titulo="Receita e EBITDA por ano" tipo="barras" altura={440} rotulos={rotAnos} marcas={marcasAnuais(plano)} formatar={compacto} series={[{ nome: 'Receita', cor: COR.dest, valores: receita }, { nome: 'EBITDA', cor: COR.ocre, valores: ebitda }]} /> },
    { titulo: `O caixa mais apertado é o de ${a0 + minimo}: ${reais(caixa[minimo])} em dezembro`, corpo: <Grafico titulo="Caixa em dezembro" altura={440} rotulos={rotAnos.slice(c0, c0 + 10)} marcas={[{ indice: minimo - c0, rotulo: `${a0 + minimo}: ${reais(caixa[minimo])}` }]} area formatar={compacto} series={[{ nome: 'Caixa em dezembro', cor: COR.dest, valores: caixa10 }, { nome: 'Caixa mínimo', cor: COR.ardosia, valores: caixa10.map(() => p.caixaMinimo), tracejado: true }]} /> },
    ...(obras.length ? [{ titulo: `${obras.length} ${obras.length === 1 ? 'investimento' : 'investimentos'} somam ${reais(obras.reduce((t, o) => t + o.valor, 0))}; o maior ano é ${a0 + picoInv}`, corpo: <Grafico titulo="Investimentos por ano" tipo="barras" altura={440} rotulos={rotAnos} foco={[picoInv]} formatar={compacto} series={[{ nome: 'Investimentos', cor: COR.dest, valores: invest }]} /> }] : []),
    { titulo: `${sens[0].rotulo} é o que mais mexe com o EBITDA de ${a0 + Math.min(ano, 9)}`, corpo: <Tornado titulo="Efeito de cada premissa no EBITDA" itens={sens.filter((s) => Math.abs(s.mais) >= 0.5).map((s) => ({ rotulo: s.rotulo, passo: passoTexto(s), mais: s.mais, menos: s.menos }))} /> },
    ...(marcosDaConcessao(plano).length > 2 ? [{ titulo: 'Marcos da concessão', corpo: <ol className="caminho ap-marcos">{marcosDaConcessao(plano).map((m) => { const k = Math.min(anos - 1, Math.floor(m.t) - a0); return <li key={m.rot}><span className="cam-g"><i>{a0 + k}</i></span><b>{m.rot}</b><span>Receita de {reais(receita[k])} e EBITDA de {reais(ebitda[k])} no ano.</span></li> })}</ol> }] : []),
  ]
  const n = quadros.length, ir = (d: number) => setI((x) => Math.min(n - 1, Math.max(0, x + d)))
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('input, select, textarea, [role="dialog"]')) return
      if (e.key === 'Escape') setCheio(false)
      const d = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1, Home: -n, End: n }[e.key]
      if (d) { e.preventDefault(); ir(d) }
    }
    // Em tela cheia o quadro cresce inteiro, para ser lido do fundo da sala.
    const cheia = () => setZoom(document.fullscreenElement === palco.current ? Math.max(1, Math.min(window.innerWidth / 1240, window.innerHeight / 660)) : 1)
    window.addEventListener('keydown', tecla); document.addEventListener('fullscreenchange', cheia)
    return () => { window.removeEventListener('keydown', tecla); document.removeEventListener('fullscreenchange', cheia) }
  })
  const abrirCheia = async () => { try { await palco.current!.requestFullscreen() } catch { setCheio(true) } }
  const zoomCheio = cheio ? Math.max(1, Math.min(window.innerWidth / 1240, window.innerHeight / 660)) : zoom
  return (
    <>
      <Cabecalho titulo="Apresentação" texto="Os números da versão aberta em quadros para a reunião. Avance com as setas do teclado. Imprimir gera um PDF com todos os quadros."
        acoes={<><label className="campo-inline">Ano <Seletor className="sel" value={ano} onChange={(e) => setAno(Number(e.target.value))}>{rotAnos.map((y, k) => <option key={y} value={k}>{y}</option>)}</Seletor></label>
          <button className="btn" onClick={() => window.print()}><Icone n="imprimir" tam={15} />Imprimir ou PDF</button><button className="btn prim" onClick={() => void abrirCheia()}>Tela cheia</button></>} />
      <div className={`palco ${cheio ? 'cheio' : ''}`} ref={palco}>
        <div className="palco-quadros" style={{ zoom: zoomCheio }}>{quadros.map((q, k) => (
          <section key={k} className={`quadro ${q.capa ? 'capa' : ''}`} data-atual={k === i} aria-hidden={k !== i} inert={k !== i}>
            {q.capa ? q.corpo : <><h2>{q.titulo}</h2><div className="quadro-corpo">{q.corpo}</div>{q.estrada && <div className="ap-estrada"><Estrada anoInicial={a0} receita={receita} ebitda={ebitda} marcos={marcosDaConcessao(plano)} ano={ano} /></div>}<footer><span>{p.nome}, {versao.nome}</span><span>{k + 1}</span></footer></>}
          </section>))}</div>
        <nav className="palco-nav nao-imprimir" aria-label="Quadros">
          <button className="btn" onClick={() => ir(-1)} disabled={i === 0}>Anterior</button>
          <div>{quadros.map((q, k) => <button key={k} aria-label={`Quadro ${k + 1}: ${q.titulo}`} aria-current={k === i} onClick={() => setI(k)} />)}</div>
          <span className="num" role="status">{i + 1} de {n}</span>
          {cheio && <button className="btn" onClick={() => setCheio(false)}>Sair da tela cheia</button>}
          <button className="btn prim" onClick={() => ir(1)} disabled={i === n - 1}>Próximo</button>
        </nav>
      </div>
    </>
  )
}
const margem = (e: number, l: number) => (l ? e / l : 0)
