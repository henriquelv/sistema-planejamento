// Cenários lado a lado e faixas de risco: as duas partem da versão aberta e nunca a alteram.
import { useEffect, useMemo, useRef, useState } from 'react'
import { ALAVANCAS, aplicarCenario, NEUTRO, type Cenario } from '../../dominio/cenario'
import { calcularPlano } from '../../dominio/plano'
import { INCERTEZA_INICIAL, type Incerteza, type ResultadoRisco } from '../../dominio/risco'
import { reais } from '../alertas'
import { CampoNum } from '../campos'
import { Grafico } from '../charts'
import { Aviso, Cabecalho, Cartao, Icone, Vazio } from '../comp'
import { fmtCompacto, fmtPct } from '../format'
import { Leque } from '../Leque'
import { resumoAnual } from '../pontes'
import { useApp } from '../store'

interface Guardado { id: string; nome: string; c: Cenario }
const CORES = ['var(--ardosia)', 'var(--dest)', 'var(--ocre)', 'var(--c4)'], MAX = 3
const curto = (n: number) => { const c = fmtCompacto(n); return `${c.v} ${c.u}` }
const ler = (chave: string): Guardado[] => {
  try { const x = JSON.parse(localStorage.getItem(chave) ?? '[]') as Guardado[]; return Array.isArray(x) ? x.filter((g) => g && typeof g.nome === 'string' && g.c).slice(0, MAX).map((g) => ({ ...g, c: { ...NEUTRO, ...g.c } })) : [] } catch { return [] }
}
const METR = [['ebitda', 'EBITDA'], ['receita', 'Receita'], ['liquido', 'Resultado líquido'], ['caixa', 'Caixa em dezembro']] as const

export function TelaCenarios() {
  const { usuario } = useApp()
  return <Cenarios key={usuario.id} /> // cada pessoa tem os seus: troca de usuário começa do zero
}
function Cenarios() {
  const { versao, usuario } = useApp(), p = versao.premissas, chave = `rotta.cenarios.v1.${usuario.id}`
  const [lista, setLista] = useState<Guardado[]>(() => ler(chave)), [ano, setAno] = useState(0), [m, setM] = useState<(typeof METR)[number][0]>('ebitda')
  const gravar = (l: Guardado[]) => { setLista(l); localStorage.setItem(chave, JSON.stringify(l)) }
  const mudar = (id: string, x: Partial<Guardado>) => gravar(lista.map((g) => (g.id === id ? { ...g, ...x } : g)))
  const meses = Math.min(p.meses, 120), anos = Math.floor(meses / 12), i = Math.min(ano, anos - 1), a0 = p.anoInicial
  const colunas = useMemo(() => [{ id: 'base', nome: 'Plano', c: NEUTRO }, ...lista].map((g) => { try { const pl = calcularPlano({ ...aplicarCenario(p, g.c), meses }); return { ...g, r: resumoAnual(pl), capt: pl.resultado.captacaoAutomatica.reduce((a, b) => a + b, 0) } } catch { return { ...g, r: null, capt: 0 } } }), [lista, p, meses])
  const criar = () => gravar([...lista, { id: `c${Date.now()}`, nome: `Cenário ${'ABC'[lista.length]}`, c: { ...NEUTRO } }]), base = colunas[0]
  return (
    <>
      <Cabecalho titulo="Cenários" texto="Monte até três cenários e veja todos lado a lado com o plano. São seus: ficam neste navegador e não alteram nenhuma versão."
        acoes={<><label className="campo-inline">Ano <select className="sel" value={i} onChange={(e) => setAno(Number(e.target.value))}>{Array.from({ length: anos }, (_, k) => <option key={k} value={k}>{a0 + k}</option>)}</select></label><button className="btn prim" onClick={criar} disabled={lista.length >= MAX}><Icone n="mais" tam={15} />Novo cenário</button></>} />
      {lista.length === 0 ? <Cartao><Vazio titulo="Nenhum cenário ainda" texto="Crie o primeiro e mude o tráfego, a tarifa ou o custo das obras." /></Cartao> : <>
        <Cartao titulo={`Lado a lado, ${a0 + i}`} sub="Mude um valor e o plano inteiro recalcula. Zero mantém a premissa do plano.">
          <div className="cen" style={{ '--n': colunas.length } as React.CSSProperties}>
            {colunas.map((g, k) => (
              <section key={g.id} aria-label={g.nome}>
                <header><i style={{ background: CORES[k] }} />{k === 0 ? <h3>Plano</h3> : <input aria-label="Nome do cenário" value={g.nome} maxLength={30} onChange={(e) => mudar(g.id, { nome: e.target.value })} />}{k > 0 && <button className="btn peq fantasma" aria-label={`Excluir ${g.nome}`} onClick={() => gravar(lista.filter((x) => x.id !== g.id))}><Icone n="fechar" tam={15} /></button>}</header>
                {g.r ? <dl>{METR.map(([id, rot]) => { const v = g.r![id][i], b = base.r?.[id][i] ?? 0, d = v - b; return <div key={id}><dt>{rot}</dt><dd>{reais(v)}</dd><span className="var">{k === 0 ? ' ' : Math.abs(d) < 0.5 ? 'igual ao plano' : `${d > 0 ? '+' : '−'}${reais(Math.abs(d))}${b ? ` (${d > 0 ? '+' : '−'}${fmtPct(Math.abs(d / b))})` : ''}`}</span></div> })}
                  <div><dt>Captação em {anos} anos</dt><dd>{reais(g.capt)}</dd><span className="var">{k === 0 ? ' ' : Math.abs(g.capt - base.capt) < 0.5 ? 'igual ao plano' : `${g.capt > base.capt ? '+' : '−'}${reais(Math.abs(g.capt - base.capt))}`}</span></div></dl> : <Aviso tom="neg">Este cenário não fecha um cálculo. Reduza as mudanças.</Aviso>}
                {k === 0 ? <p className="muted peq">Premissas da versão {versao.nome}.</p> : <div className="cen-campos">{ALAVANCAS.map((a) => <CampoNum key={a.id} rotulo={a.rotulo} valor={g.c[a.id]} escala={100} dec={a.dec || 1} sufixo={a.pontos ? 'pontos' : '%'} min={a.min} max={a.max} onChange={(v) => mudar(g.id, { c: { ...g.c, [a.id]: v } })} />)}</div>}
              </section>))}
          </div>
        </Cartao>
        <Cartao titulo={`${METR.find((x) => x[0] === m)![1]} ano a ano`} sub="Plano e cenários no mesmo gráfico." acoes={<div className="abas" role="group" aria-label="Indicador">{METR.map(([id, rot]) => <button key={id} aria-pressed={m === id} onClick={() => setM(id)}>{rot}</button>)}</div>}>
          <Grafico titulo="Comparação dos cenários" altura={280} rotulos={Array.from({ length: anos }, (_, k) => String(a0 + k))} formatar={curto} series={colunas.flatMap((g, k) => (g.r ? [{ nome: g.nome || `Cenário ${k}`, cor: CORES[k], valores: g.r[m], tracejado: k === 0 }] : []))} />
        </Cartao></>}
    </>)
}

const RODADAS = 400, MET_R = [['ebitda', 'EBITDA'], ['liquido', 'Resultado líquido'], ['caixa', 'Caixa em dezembro']] as const

export function TelaRisco() {
  const { versao } = useApp(), p = versao.premissas, anos = Math.min(10, Math.floor(p.meses / 12))
  const [inc, setInc] = useState<Incerteza>(INCERTEZA_INICIAL), [feitas, setFeitas] = useState(0), [res, setRes] = useState<{ r: ResultadoRisco; de: unknown; inc: Incerteza } | null>(null), [erro, setErro] = useState(''), [m, setM] = useState<(typeof MET_R)[number][0]>('ebitda')
  const w = useRef<Worker | null>(null), rodando = feitas > 0 && !erro
  const parar = () => { w.current?.terminate(); w.current = null; setFeitas(0) }
  const rodar = () => {
    parar(); setErro(''); setFeitas(1)
    const novo = new Worker(new URL('../../dominio/risco.worker.ts', import.meta.url), { type: 'module' }), pedido = inc
    w.current = novo
    novo.onmessage = (ev: MessageEvent<{ feitas?: number; resultado?: ResultadoRisco; erro?: string }>) => {
      if (ev.data.feitas) setFeitas(ev.data.feitas)
      if (ev.data.erro) { parar(); setErro(ev.data.erro) }
      if (ev.data.resultado) { setRes({ r: ev.data.resultado, de: p, inc: pedido }); parar() }
    }
    novo.onerror = () => { parar(); setErro('A simulação parou. Tente de novo.') }
    novo.postMessage({ premissas: p, incerteza: inc, rodadas: RODADAS, anos })
  }
  // Roda uma vez ao abrir, para a tela já nascer com resposta; depois só quando a pessoa pede.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { rodar(); return () => { w.current?.terminate() } }, [p])
  const r = res?.de === p ? res.r : null, velho = !!r && res!.inc !== inc, a0 = p.anoInicial
  const pior = r ? r.chanceCaptar.reduce((k, v, i) => (v > r.chanceCaptar[k] ? i : k), 0) : 0, capAlta = r ? r.captacao[Math.floor((r.captacao.length - 1) * 0.95)] : 0
  return (
    <>
      <Cabecalho titulo="Faixas de risco" destaque={r ? `Em 9 de cada 10 rodadas, o EBITDA de ${a0} fica entre ${reais(r.ebitda[0].p[0])} e ${reais(r.ebitda[0].p[4])}.` : undefined}
        texto={`O plano é uma linha só, mas tráfego, tarifa e custos variam. O sistema sorteia essas premissas, recalcula o plano ${RODADAS} vezes e mostra a faixa em que cada resultado cai.`}
        acoes={<button className="btn prim" onClick={rodar} disabled={rodando}>{rodando ? `Calculando ${feitas} de ${RODADAS}` : 'Simular de novo'}</button>} />
      {erro && <Aviso tom="neg">{erro}</Aviso>}
      {rodando && <progress className="prog" max={RODADAS} value={feitas} aria-label="Andamento da simulação" />}
      {velho && !rodando && <Aviso>Você mudou a incerteza. Clique em Simular de novo para atualizar os números.</Aviso>}
      <div className="risco">
        <Cartao titulo={`${MET_R.find((x) => x[0] === m)![1]}, ${a0} a ${a0 + anos - 1}`} sub="Quanto mais larga a faixa, menos certo é o resultado." acoes={<div className="abas" role="group" aria-label="Indicador">{MET_R.map(([id, rot]) => <button key={id} aria-pressed={m === id} onClick={() => setM(id)}>{rot}</button>)}</div>}>
          {r ? <Leque faixas={r[m]} anoInicial={a0} titulo="Faixa de resultados" /> : <div className="esqueleto" style={{ height: 552 }} aria-hidden="true" />}
        </Cartao>
        <Cartao titulo="Quanto cada premissa pode variar" sub="Para mais ou para menos, em dois de cada três casos."><div className="risco-campos">{ALAVANCAS.map((a) => <CampoNum key={a.id} rotulo={a.rotulo} valor={inc[a.id] ?? 0} escala={100} dec={1} min={0} max={a.pontos ? 0.1 : 0.4} sufixo={a.pontos ? 'pontos' : '%'} onChange={(v) => setInc({ ...inc, [a.id]: v })} />)}</div>
          <p className="muted peq" style={{ marginTop: 14 }}>Valores de partida, ainda sem calibrar com o histórico da concessão. As premissas variam de forma independente.</p></Cartao>
      </div>
      <Cartao titulo="Chance de precisar captar" sub={r ? `Parte das rodadas em que o caixa não fica acima do mínimo sem empréstimo novo. O ano mais apertado é ${a0 + pior}.` : 'Parte das rodadas em que falta caixa.'}>
        {r ? <><ol className="chances">{r.chanceCaptar.map((c, i) => <li key={i}><b>{fmtPct(c, 0)}</b><div aria-hidden="true"><i style={{ height: `${Math.max(1.5, c * 100)}%` }} /></div><span>{a0 + i}</span></li>)}</ol>
          <p className="chance-frase">No plano, a captação soma <b>{reais(r.captacaoBase)}</b> em {anos} anos. Para cobrir 95% das rodadas, seriam <b>{reais(capAlta)}</b>.</p></> : <div className="esqueleto" style={{ height: 190 }} aria-hidden="true" />}
      </Cartao>
    </>)
}
