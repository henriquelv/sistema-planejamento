// Cenários lado a lado e faixas de risco: as duas partem da versão aberta e nunca a alteram.
import { useEffect, useMemo, useRef, useState } from 'react'
import { ALAVANCAS, aplicarCenario, NEUTRO, type Cenario } from '../../dominio/cenario'
import { calcularPlano } from '../../dominio/plano'
import { INCERTEZA_INICIAL, type Incerteza, type ResultadoRisco } from '../../dominio/risco'
import { reais } from '../alertas'
import { CampoNum } from '../campos'
import { Grafico } from '../charts'
import { Aviso, Cabecalho, Cartao, Icone, Seletor, useVisao } from '../comp'
import { fmtCompacto, fmtPct, semQuebra } from '../format'
import { Leque } from '../Leque'
import { resumoAnual } from '../pontes'
import { useApp } from '../store'

interface Guardado { id: string; nome: string; c: Cenario }
const CORES = ['var(--texto2)', 'var(--dest)', 'var(--ocre)', 'var(--c4)'], MAX = 3
const curto = (n: number) => { const c = fmtCompacto(n); return `${c.v} ${c.u}` }
const ler = (chave: string): Guardado[] => {
  try { const x = JSON.parse(localStorage.getItem(chave) ?? '[]') as Guardado[]; return Array.isArray(x) ? x.filter((g) => g && typeof g.nome === 'string' && g.c).slice(0, MAX).map((g) => ({ ...g, c: { ...NEUTRO, ...g.c } })) : [] } catch { return [] }
}
const PARTIDAS: { nome: string; texto: string; c: Partial<Cenario> }[] = [
  { nome: 'Tráfego 10% menor', texto: 'E se passarem menos veículos?', c: { trafego: -0.1 } },
  { nome: 'Tarifa 2 pontos maior', texto: 'E se o reajuste anual vier acima do previsto?', c: { tarifa: 0.02 } },
  { nome: 'Obras 20% mais caras', texto: 'E se os investimentos custarem mais?', c: { capex: 0.2 } },
]
const METR = [['ebitda', 'EBITDA'], ['receita', 'Receita'], ['liquido', 'Resultado líquido'], ['caixa', 'Caixa em dezembro']] as const

export function TelaCenarios() {
  const { usuario } = useApp()
  return <Cenarios key={usuario.id} /> // cada pessoa tem os seus: troca de usuário começa do zero
}
function Cenarios() {
  const { versao, usuario } = useApp(), p = versao.premissas, chave = `rotta.cenarios.v1.${usuario.id}`
  const [lista, setLista] = useState<Guardado[]>(() => ler(chave)), [ano, setAno] = useState(0), [sel, setSel] = useState(''), aberto = lista.some((g) => g.id === sel) ? sel : lista[0]?.id, [m, setM] = useState<(typeof METR)[number][0]>('ebitda')
  const gravar = (l: Guardado[]) => { setLista(l); localStorage.setItem(chave, JSON.stringify(l)) }
  const mudar = (id: string, x: Partial<Guardado>) => gravar(lista.map((g) => (g.id === id ? { ...g, ...x } : g)))
  const meses = Math.min(p.meses, 120), anos = Math.floor(meses / 12), i = Math.min(ano, anos - 1), a0 = p.anoInicial
  const colunas = useMemo(() => [{ id: 'base', nome: 'Plano', c: NEUTRO }, ...lista].map((g) => { try { const pl = calcularPlano({ ...aplicarCenario(p, g.c), meses }); return { ...g, r: resumoAnual(pl), capt: pl.resultado.captacaoAutomatica.reduce((a, b) => a + b, 0) } } catch { return { ...g, r: null, capt: 0 } } }), [lista, p, meses])
  const iguais = colunas.slice(1).filter((g) => g.r && colunas[0].r && g.r[m].every((v, k) => Math.abs(v - colunas[0].r![m][k]) < 0.5)).map((g) => g.nome || 'Sem nome')
  type Coluna = (typeof colunas)[number]
  const criar = (nome = `Cenário ${[...'ABC'].find((l) => !lista.some((g) => g.nome === `Cenário ${l}`))}`, c: Partial<Cenario> = {}) => { const id = `c${Date.now()}`; gravar([...lista, { id, nome, c: { ...NEUTRO, ...c } }]); setSel(id) }, base = colunas[0]
  const linhasRes = [...METR.map(([id, rot]) => ({ rot, v: (g: Coluna) => g.r?.[id][i] ?? null, custo: false })), { rot: `Captação em ${anos} ${anos === 1 ? 'ano' : 'anos'}`, v: (g: Coluna) => (g.r ? g.capt : null), custo: true }]
  // Uma escala só para a tabela inteira: barras de linhas diferentes podem ser comparadas.
  const maiorDif = Math.max(1e-9, ...linhasRes.flatMap((l) => { const b0 = l.v(base); return b0 ? colunas.slice(1).map((g) => Math.abs((l.v(g) ?? b0) / b0 - 1)) : [] }))
  return (
    <>
      <Cabecalho titulo="Cenários" texto="Monte até três cenários e veja todos lado a lado com o plano. São seus: ficam neste navegador e não alteram nenhuma versão."
        acoes={<><label className="campo-inline">Ano <Seletor className="sel" value={i} onChange={(e) => setAno(Number(e.target.value))}>{Array.from({ length: anos }, (_, k) => <option key={k} value={k}>{a0 + k}</option>)}</Seletor></label><button className="btn prim" onClick={() => criar()} disabled={lista.length >= MAX}><Icone n="mais" tam={15} />Novo cenário</button></>} />
      {lista.length === 0 ? <Cartao><div className="partidas"><h2>Comece por uma pergunta</h2><ul>{PARTIDAS.map((x) => <li key={x.nome}><button onClick={() => criar(x.nome, x.c)}><b>{x.nome}</b><span>{x.texto}</span><em>Criar este cenário<Icone n="seta" tam={15} /></em></button></li>)}</ul></div></Cartao> : <>
        <Cartao titulo="O que muda em cada cenário" sub="Mude um valor e o plano inteiro recalcula. Zero mantém a premissa do plano.">
          {lista.length > 1 && <div className="abas cen-abas" role="group" aria-label="Cenário em edição">{lista.map((g) => <button key={g.id} aria-pressed={g.id === aberto} onClick={() => setSel(g.id)}>{g.nome || 'Sem nome'}</button>)}</div>}
          <div className="cen">{lista.map((g, k) => (
            <section key={g.id} aria-label={g.nome} className={g.id === aberto ? 'aberto' : ''}>
              <header><i style={{ background: CORES[k + 1] }} /><input aria-label="Nome do cenário" value={g.nome} maxLength={30} onChange={(e) => mudar(g.id, { nome: e.target.value })} /><button className="btn peq fantasma" aria-label={`Excluir ${g.nome}`} onClick={() => gravar(lista.filter((x) => x.id !== g.id))}><Icone n="fechar" tam={15} /></button></header>
              <div className="cen-campos">{ALAVANCAS.map((a) => <CampoNum key={a.id} rotulo={a.rotulo} valor={g.c[a.id]} escala={100} dec={a.dec || 1} sufixo={a.pontos ? 'pontos' : '%'} min={a.min} max={a.max} onChange={(v) => mudar(g.id, { c: { ...g.c, [a.id]: v } })} />)}</div>
            </section>))}</div>
        </Cartao>
        <Cartao titulo={`O que acontece em ${a0 + i}`} sub="Valores em R$. Abaixo de cada um, a diferença para o plano.">
          <div className="rolagem livre"><table className="tab cen-res" aria-label="Resultado dos cenários">
            <thead><tr><th>Resultado</th>{colunas.map((g, k) => <th key={g.id}><i style={{ background: CORES[k] }} />{g.nome || 'Sem nome'}</th>)}</tr></thead>
            <tbody>{linhasRes.map((l) => (
              <tr key={l.rot}><th scope="row">{l.rot}</th>{colunas.map((g, k) => { const v = l.v(g), b0 = l.v(base) ?? 0, d = (v ?? 0) - b0; return <td key={g.id}>{v === null ? 'não fecha' : <><b>{curto(v)}</b>{k > 0 && <span className={`var ${Math.abs(d) < 0.5 ? '' : d > 0 !== l.custo ? 'pos' : 'neg'}`}>{Math.abs(d) < 0.5 ? 'igual' : `${d > 0 ? '+' : '−'}${b0 ? fmtPct(Math.abs(d / b0)) : curto(Math.abs(d))}`}</span>}{k > 0 && b0 !== 0 && <i className={`cen-dif ${d < 0 ? 'menos' : ''} ${d > 0 !== l.custo ? 'pos' : 'neg'}`} aria-hidden="true"><i style={{ width: `${(Math.abs(d / b0) / maiorDif) * 50}%` }} /></i>}</>}</td> })}</tr>))}</tbody>
          </table></div>
          {colunas.some((g) => !g.r) && <Aviso tom="neg">Um dos cenários não fecha um cálculo. Reduza as mudanças.</Aviso>}
        </Cartao>
        <Cartao titulo={`${METR.find((x) => x[0] === m)![1]} ano a ano`} sub={iguais.length ? `${iguais.join(' e ')} ${iguais.length === 1 ? 'está igual' : 'estão iguais'} ao plano: ${iguais.length === 1 ? 'a linha fica' : 'as linhas ficam'} por baixo da tracejada.` : 'Plano e cenários no mesmo gráfico.'} acoes={<div className="abas" role="group" aria-label="Indicador">{METR.map(([id, rot]) => <button key={id} aria-pressed={m === id} onClick={() => setM(id)}>{rot}</button>)}</div>}>
          <Grafico titulo="Comparação dos cenários" altura={280} rotulos={Array.from({ length: anos }, (_, k) => String(a0 + k))} formatar={curto} series={colunas.flatMap((g, k) => (g.r ? [{ nome: g.nome || `Cenário ${k}`, cor: CORES[k], valores: g.r[m], tracejado: k === 0 }] : []))} nomesNoFim />
        </Cartao></>}
    </>)
}

const RODADAS = 400, MET_R = [['ebitda', 'EBITDA'], ['liquido', 'Resultado líquido'], ['caixa', 'Caixa em dezembro']] as const

export function TelaRisco() {
  const [vis, abas] = useVisao('risco', [['faixa', 'Faixa de resultados'], ['captar', 'Chance de captar']])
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
      <Cabecalho abas={abas} titulo="Faixas de risco" destaque={r ? `Em 9 de cada 10 rodadas, o EBITDA de ${a0} fica entre ${reais(r.ebitda[0].p[0])} e ${reais(r.ebitda[0].p[4])}.` : undefined}
        texto={`O plano é uma linha só, mas tráfego, tarifa e custos variam. O sistema sorteia essas premissas, recalcula o plano ${RODADAS} vezes e mostra a faixa em que cada resultado cai.`}
        acoes={<button className="btn prim" onClick={rodar} disabled={rodando}>{rodando ? `Calculando ${feitas} de ${RODADAS}` : 'Simular de novo'}</button>} />
      {erro && <Aviso tom="neg">{erro}</Aviso>}
      {rodando && <progress className="prog" max={RODADAS} value={feitas} aria-label="Andamento da simulação" />}
      {velho && !rodando && <Aviso>Você mudou a incerteza. Clique em Simular de novo para atualizar os números.</Aviso>}
      {vis === 'faixa' && <div className="risco">
        <Cartao titulo={`${MET_R.find((x) => x[0] === m)![1]}, ${a0} a ${a0 + anos - 1}`} sub="Quanto mais larga a faixa, menos certo é o resultado." acoes={<div className="abas" role="group" aria-label="Indicador">{MET_R.map(([id, rot]) => <button key={id} aria-pressed={m === id} onClick={() => setM(id)}>{rot}</button>)}</div>}>
          {r ? <Leque faixas={r[m]} anoInicial={a0} titulo="Faixa de resultados" /> : <div className="esqueleto" style={{ height: 'max(300px, 100vh - 298px)' }} aria-hidden="true" />}
        </Cartao>
        <Cartao titulo="Quanto cada premissa pode variar" sub="Para mais ou para menos, em dois de cada três casos."><div className="risco-campos">{ALAVANCAS.map((a) => <CampoNum key={a.id} rotulo={a.rotulo} valor={inc[a.id] ?? 0} escala={100} dec={1} min={0} max={a.pontos ? 0.1 : 0.4} sufixo={a.pontos ? 'pontos' : '%'} onChange={(v) => setInc({ ...inc, [a.id]: v })} />)}</div>
          <p className="muted peq" style={{ marginTop: 14 }}>Valores de partida, ainda sem calibrar com o histórico da concessão. As premissas variam de forma independente.</p></Cartao>
      </div>}
      {vis === 'captar' && <Cartao titulo="Chance de precisar captar" sub={r ? `Parte das rodadas em que o caixa não fica acima do mínimo sem empréstimo novo. O ano mais apertado é ${a0 + pior}.` : 'Parte das rodadas em que falta caixa.'}>
        {r ? <><ol className="chances">{r.chanceCaptar.map((c, i) => <li key={i}><b>{fmtPct(c, 0)}</b><div aria-hidden="true"><i style={{ height: `${c < 0.005 ? 0 : Math.max(1.5, c * 100)}%` }} /></div><span>{a0 + i}</span></li>)}</ol>
          <p className="chance-frase">No plano, a captação soma <b>{semQuebra(reais(r.captacaoBase))}</b> em {anos} anos. Para cobrir 95% das rodadas, seriam <b>{semQuebra(reais(capAlta))}</b>.</p></> : <div className="esqueleto" style={{ height: 190 }} aria-hidden="true" />}
      </Cartao>}
    </>)
}
