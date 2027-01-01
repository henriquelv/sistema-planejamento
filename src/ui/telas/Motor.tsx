import { useEffect, useMemo, useState } from 'react'
import { sintese, reconciliar, type AnaliseHistorico, type Relacao } from '../../motor/motor'
import { indicador, INDICADORES } from '../../motor/hipoteses'
import { CHOQUE, ENTRADAS, RESULTADOS, type Elo, type IdEntrada } from '../../motor/regras'
import { reais } from '../alertas'
import { Grafico, COR } from '../charts'
import { Cascata, type Etapa } from '../cascata'
import { Colunas3D } from '../Colunas3D'
import { Aviso, Cabecalho, Cartao, Chip, Icone, Seletor, useVisao } from '../comp'
import { fmt, fmtPct, mesCurto, semQuebra } from '../format'
import { useAlto, useLargura } from '../largura'
import { useApp } from '../store'

const r2 = (v: number) => v.toFixed(2).replace('.', ',').replace('-', '−')
const sinal = (v: number, dec = 1) => (Math.abs(v) < 0.0005 ? 'não muda' : `${v > 0 ? '+' : '−'}${fmtPct(Math.abs(v), dec)}`)
/** Mudança de um resultado; sem base (zero antes do choque), mostra em reais. */
const mudanca = (e: Elo) => (e.diferenca === 0 ? 'não muda' : e.variacao === null ? reais(e.diferenca) : sinal(e.variacao))
type Resposta = { elos: Elo[]; analise: AnaliseHistorico }

export function TelaMotor() {
  const { plano, versao, irPara, usuario } = useApp(), p = versao.premissas, anos = Math.floor(p.meses / 12)
  const [ano, setAno] = useState(0), i = Math.min(ano, anos - 1)
  const [visao, abas] = useVisao('motor', [['regras', 'Regras'], ['historico', 'Histórico'], ['conferencias', 'Conferências'], ['dados', 'Dados']])
  const [res, setRes] = useState<{ de: unknown; ano: number; r: Resposta } | null>(null), [erro, setErro] = useState('')
  useEffect(() => {
    const w = new Worker(new URL('../../motor/motor.worker.ts', import.meta.url), { type: 'module' })
    w.onmessage = (ev: MessageEvent<Resposta | { erro: string }>) => { if ('erro' in ev.data) setErro(ev.data.erro); else { setErro(''); setRes({ de: p, ano: i, r: ev.data }) } }
    w.onerror = () => setErro('O motor parou. Recarregue a tela para tentar de novo.')
    w.postMessage({ premissas: p, ano: i })
    return () => w.terminate()
  }, [p, i])
  const r = res?.de === p ? res.r : null, conf = useMemo(() => reconciliar(plano), [plano]), fora = conf.filter((c) => !c.bate).length
  const manchete = { regras: undefined, historico: r ? sintese(r.analise) : undefined, conferencias: fora ? `${fora} de ${conf.length} conferências não batem.` : `As ${conf.length} conferências entre setores batem em todos os ${plano.meses} meses.`, dados: r ? (r.analise.problemas.length ? `${r.analise.problemas.length} ${r.analise.problemas.length === 1 ? 'problema encontrado' : 'problemas encontrados'} nos dados do histórico.` : 'Nenhum problema encontrado nos dados do histórico.') : undefined }[visao]
  return (
    <>
      <Cabecalho titulo="Motor de dados" abas={abas} destaque={manchete}
        texto="O motor liga os setores de dois jeitos. Nas regras, muda uma premissa em 10%, recalcula o plano inteiro e mede o que mexeu. No histórico, procura relações entre indicadores de setores diferentes e só aprova a que se repete em meses que não foram usados na busca."
        acoes={visao === 'regras' && <label className="campo-inline">Ano <Seletor value={i} onChange={(e) => setAno(Number(e.target.value))}>{Array.from({ length: anos }, (_, k) => <option key={k} value={k}>{p.anoInicial + k}</option>)}</Seletor></label>} />
      {erro && <Aviso tom="neg">{erro}</Aviso>}
      {(visao === 'historico' || visao === 'dados') && r?.analise.exemplo && (
        <div className="faixa-msg"><Icone n="alerta" /><div><b>Histórico de exemplo, com números fictícios.</b> As relações abaixo mostram como o motor trabalha, não o que acontece na concessão.</div>
          {usuario.perfil === 'controladoria' && <button className="btn" onClick={() => irPara('importacao')}><Icone n="importar" tam={16} />Importar o histórico real</button>}</div>)}
      {visao === 'conferencias' ? <Conferencias conf={conf} /> : !r ? (!erro && <div className="card"><div className="esqueleto" style={{ height: 460 }} role="status" aria-label="Calculando as relações" /></div>)
        : visao === 'regras' ? <Regras elos={r.elos} ano={p.anoInicial + res!.ano} /> : visao === 'historico' ? <Historico a={r.analise} /> : <Dados a={r.analise} />}
    </>)
}

function Regras({ elos, ano }: { elos: Elo[]; ano: number }) {
  const [de, setDe] = useState<IdEntrada>('trafego'), [para, setPara] = useState('ebitda'), [modo, setModo] = useState<'3d' | 'cascata' | 'quadro'>(() => (innerWidth < 700 ? 'quadro' : '3d'))
  const { caixa, L } = useLargura(), ent = ENTRADAS.find((e) => e.id === de)!, saida = RESULTADOS.find((x) => x.id === para)!, elo = (e: string, s: string) => elos.find((x) => x.entrada === e && x.resultado === s)!
  const meus = RESULTADOS.map((s) => elo(de, s.id)), maior = Math.max(0.0001, ...meus.map((e) => Math.abs(e.variacao ?? 0))), H = useAlto(416, 270), alt = H / 8, x0 = 214, x1 = L - 264, idx = ENTRADAS.indexOf(ent), largo = L > 640
  const atual = elo(de, para), acima = Math.max(...elos.map((e) => Math.abs(e.variacao ?? 0)), 0.0001)
  const y = (k: number) => alt * k + alt / 2, d = (s: string) => elo(de, s).diferenca
  // Os degraus são diferenças entre totais do próprio plano, por isso a cascata sempre fecha.
  const etapas: Etapa[] = [{ rotulo: 'Receita', valor: d('receita') }, { rotulo: 'Tributos', valor: -d('tributos') }, { rotulo: 'Custos', valor: d('ebitda') - d('receita') + d('tributos') }, { rotulo: 'EBITDA', valor: d('ebitda'), total: true },
    { rotulo: 'Depreciação e juros', valor: d('financeiro') - d('ebitda') }, { rotulo: 'IR e CSLL', valor: d('liquido') - d('financeiro') }, { rotulo: 'Resultado líquido', valor: d('liquido'), total: true }]
  const dados = ENTRADAS.flatMap((e, l) => RESULTADOS.map((s, c) => { const x = elo(e.id, s.id); return { linha: l, coluna: c, valor: x.variacao ?? 0, nome: `${e.nome} em ${s.nome}: ${mudanca(x)}` } }))
  return (
    <div className="motor-g">
      <Cartao titulo={`Se ${ent.nome.toLowerCase()} subir ${CHOQUE * 100}%`} sub="Toque numa premissa à esquerda. A espessura do traço é o tamanho da mudança em cada resultado; traço laranja é queda.">
        <div ref={caixa} className="teia" style={largo ? { height: H, ['--alt' as string]: `${alt}px` } : undefined}>
          <div className="teia-e" role="group" aria-label="Premissas">{ENTRADAS.map((e) => <button key={e.id} aria-pressed={e.id === de} onClick={() => setDe(e.id)}><b>{e.nome}</b><small>{e.setor}</small></button>)}</div>
          {largo && <svg width={L} height={H} aria-hidden="true">{meus.map((e, k) => e.diferenca !== 0 && <path key={e.resultado} className={`${e.diferenca < 0 ? 'cai' : ''} ${e.resultado === para ? 'foco' : ''}`} strokeWidth={2 + (Math.abs(e.variacao ?? 0) / maior) * 20} d={`M${x0} ${y(idx)}C${(x0 + x1) / 2} ${y(idx)} ${(x0 + x1) / 2} ${y(k)} ${x1} ${y(k)}`} />)}</svg>}
          <div className="teia-s" role="group" aria-label="Resultados">{meus.map((e, k) => <button key={e.resultado} aria-pressed={e.resultado === para} className={e.diferenca === 0 ? 'parado' : ''} onClick={() => setPara(e.resultado)}><span>{RESULTADOS[k].nome}</span><b className="num">{mudanca(e)}</b></button>)}</div>
        </div>
      </Cartao>
      <div className="motor-d">
        <section className="card motor-frase" aria-live="polite">
          <span>{ent.nome} e {saida.nome}, {ano}</span>
          <b className="num">{atual.diferenca === 0 ? 'Não muda' : semQuebra(`${atual.diferenca > 0 ? '+' : '−'}${reais(Math.abs(atual.diferenca))}`)}</b>
          <p>{atual.diferenca === 0 ? `Nenhuma regra liga ${ent.nome.toLowerCase()} a ${saida.nome}.` : saida.explica}</p>
        </section>
        <Cartao titulo={modo === 'cascata' ? `Quanto muda em reais, ${ano}` : 'Todas as regras'} sub={modo === 'cascata' ? 'Diferença entre o plano com a premissa 10% maior e o plano atual, linha por linha até o resultado.' : `Cada premissa sobe ${CHOQUE * 100}% e o plano inteiro é recalculado. Azul é alta e laranja é queda. No 3D sobem só as colunas da premissa e do resultado escolhidos; no quadro, a cor mais forte é a mudança maior.`}
          acoes={<div className="abas" role="group" aria-label="Como ver as regras">{([['3d', '3D'], ['cascata', 'Cascata'], ['quadro', 'Quadro']] as const).map(([id, n]) => <button key={id} aria-pressed={modo === id} onClick={() => setModo(id)}>{n}</button>)}</div>}>
          {modo === '3d' && <Colunas3D titulo="Efeito de cada premissa em cada resultado, em colunas. Os mesmos valores estão na visão Quadro." linhas={ENTRADAS.map((e) => e.nome)} colunas={RESULTADOS.map((x) => x.nome)} dados={dados} sel={[idx, RESULTADOS.indexOf(saida)]} aoEscolher={(l, c) => { setDe(ENTRADAS[l].id); setPara(RESULTADOS[c].id) }} />}
          {modo === 'cascata' && <Cascata titulo={`Efeito de ${ent.nome} no resultado de ${ano}`} etapas={etapas} altura={300} cheia={430} />}
          {modo === 'quadro' && <div className="rolagem livre"><table className="matriz" aria-label="Efeito de cada premissa em cada resultado">
            <thead><tr><th />{RESULTADOS.map((s) => <th key={s.id} scope="col">{s.nome}</th>)}</tr></thead>
            <tbody>{ENTRADAS.map((e) => <tr key={e.id}><th scope="row">{e.nome}</th>{RESULTADOS.map((s) => { const c = elo(e.id, s.id), v = c.variacao ?? 0, f = Math.sqrt(Math.abs(v) / acima); return (
              <td key={s.id}><button aria-pressed={e.id === de && s.id === para} aria-label={`${e.nome} em ${s.nome}: ${mudanca(c)}`} data-forte={(v > 0 && f > 0.55) || undefined} style={{ background: c.diferenca === 0 ? undefined : `color-mix(in srgb, var(${v < 0 ? '--queda' : '--dest'}) ${Math.round(v < 0 ? 8 + f * 40 : f > 0.55 ? 76 + f * 24 : 8 + f * 62)}%, var(--sup))` }} onClick={() => { setDe(e.id); setPara(s.id) }}>{c.diferenca === 0 || (c.variacao !== null && Math.abs(v) < 0.0005) ? '·' : c.variacao === null ? 'R$' : `${v > 0 ? '+' : '−'}${fmt(Math.abs(v) * 100, Math.abs(v) < 0.0995 ? 1 : 0)}`}</button></td>) })}</tr>)}</tbody>
          </table></div>}
        </Cartao>
      </div>
    </div>)
}

const ESTADO = { aprovada: ['ok', 'Confirmada'], reprovada: ['fechar', 'Não confirmada'], insuficiente: ['alerta', 'Faltam dados'] } as const

function Historico({ a }: { a: AnaliseHistorico }) {
  const [sel, setSel] = useState(0), r = a.relacoes[sel] ?? a.relacoes[0], [ai, mi] = a.historico.inicio.split('-').map(Number), prev = r.previsao
  const de = indicador(r.hipotese.de), para = indicador(r.hipotese.para)
  return (
    <div className="motor-h">
      <Cartao titulo="Relações entre setores" sub="O número é a correlação (r): perto de 1 ou −1 a ligação é forte; perto de 0 não há ligação. As que não se confirmam ficam na lista para mostrar que foram testadas.">
        <ul className="relacoes">{a.relacoes.map((x, k) => (
          <li key={k}><button aria-pressed={k === sel} className={x.estado} onClick={() => setSel(k)}><Icone n={ESTADO[x.estado][0]} tam={20} /><span><b>{indicador(x.hipotese.de).nome} e {indicador(x.hipotese.para).nome.toLowerCase()}</b><small>{indicador(x.hipotese.de).setor} e {indicador(x.hipotese.para).setor} · {x.estado === 'reprovada' ? x.motivoEstado : ESTADO[x.estado][1]}</small></span><b className="num">{x.treino ? r2(x.treino.r) : 'sem r'}</b></button></li>))}</ul>
      </Cartao>
      <div className="motor-d">
        <Cartao titulo={`${de.nome} e ${para.nome.toLowerCase()}`} acoes={<Chip tom={r.estado === 'aprovada' ? 'ok' : r.estado === 'insuficiente' ? 'alerta' : undefined}><Icone n={ESTADO[r.estado][0]} tam={14} /> {ESTADO[r.estado][1]}</Chip>}>
          <p className="motor-r">{r.frase}</p>
          <p className="muted">{r.motivoEstado} {r.hipotese.motivo}</p>
          {r.pontos.length > 0 && <Dispersao r={r} />}
        </Cartao>
        {prev && <Cartao titulo={`Previsão de ${para.nome.toLowerCase()} com 3 meses de antecedência`} sub={`Erro médio de ${fmtPct(prev.erroCruzada)} usando ${de.nome.toLowerCase()}, contra ${fmtPct(Math.min(prev.erroBase, prev.erroSozinha))} sem usar. ${prev.venceu ? 'A melhora se repete nos testes de sorte.' : 'A diferença não passa nos testes de sorte: não vale trocar a previsão.'}`}
          acoes={<Chip tom={prev.venceu ? 'ok' : undefined}>{prev.venceu ? 'Melhora a previsão' : 'Não melhora a previsão'}</Chip>}>
          <Grafico titulo={`Previsão de ${para.nome}`} altura={180} zeroBase={false} rotulos={prev.meses.map((m) => mesCurto(m + mi - 1, ai))} formatar={(n) => fmt(n)} nomesNoFim
            series={[{ nome: 'Real', cor: 'var(--texto)', valores: prev.real }, { nome: 'Com a relação', cor: COR.dest, valores: prev.cruzada }, { nome: 'Sem a relação', cor: COR.ocre, valores: prev.base, tracejado: true }]} />
        </Cartao>}
        <p className="muted peq">Associação não é prova de causa: duas séries podem andar juntas por um motivo que não está aqui.</p>
      </div>
    </div>)
}

/** Cada ponto é um mês: variação de um indicador contra a do outro, na defasagem escolhida. */
function Dispersao({ r }: { r: Relacao }) {
  const { caixa, L } = useLargura(), H = 236, m = { e: 58, d: 14, t: 12, b: 42 }, [ativo, setAtivo] = useState<number | null>(null)
  const faixa = (k: 0 | 1) => { const v = r.pontos.map((q) => q[k]), a = Math.min(0, ...v), b = Math.max(0, ...v), f = (b - a) * 0.06 || 0.01; return [a - f, b + f] }
  const [xa, xb] = faixa(0), [ya, yb] = faixa(1), x = (v: number) => m.e + ((v - xa) / (xb - xa)) * (L - m.e - m.d), y = (v: number) => m.t + ((yb - v) / (yb - ya)) * (H - m.t - m.b)
  const de = indicador(r.hipotese.de).nome, para = indicador(r.hipotese.para).nome
  return (
    <div ref={caixa} className="disp">
      <svg className="graf" width={L} height={H} role="img" aria-label={`${r.pontos.length} meses: variação anual de ${de} contra ${para}`} onPointerLeave={() => setAtivo(null)}>
        <line className="eixo" x1={m.e} x2={L - m.d} y1={y(0)} y2={y(0)} /><line className="eixo" x1={x(0)} x2={x(0)} y1={m.t} y2={H - m.b} />
        {[xa, xb].map((v, k) => <text key={k} x={x(v)} y={H - m.b + 16} textAnchor={k ? 'end' : 'start'}>{sinal(v, 0)}</text>)}{[ya, yb].map((v, k) => <text key={k} x={m.e - 8} y={y(v) + (k ? 10 : 0)} textAnchor="end">{sinal(v, 0)}</text>)}
        <text x={(L + m.e) / 2} y={H - 6} textAnchor="middle">{de}, variação em 12 meses{r.defasagem ? ` (${r.defasagem} ${r.defasagem === 1 ? 'mês' : 'meses'} antes)` : ''}</text>
        <text x={14} y={(H - m.b) / 2} textAnchor="middle" transform={`rotate(-90 14 ${(H - m.b) / 2})`}>{para}</text>
        {r.pontos.map(([a, b], k) => <circle key={k} cx={x(a)} cy={y(b)} r={ativo === k ? 8 : 5.5} className={r.estado} onPointerEnter={() => setAtivo(k)} />)}
      </svg>
      {ativo !== null && r.pontos[ativo] && <div className="dica num" style={{ left: Math.min(Math.max(x(r.pontos[ativo][0]), 100), L - 100), top: Math.max(0, y(r.pontos[ativo][1]) - 66) }}><div>{de}: {sinal(r.pontos[ativo][0])}</div><div>{para}: {sinal(r.pontos[ativo][1])}</div></div>}
    </div>)
}

function Conferencias({ conf }: { conf: ReturnType<typeof reconciliar> }) {
  return (
    <Cartao titulo="Dois setores, o mesmo número" sub="O motor compara, mês a mês, valores que nascem em módulos diferentes e deveriam ser iguais.">
      <ul className="conf">{conf.map((c) => (
        <li key={c.nome} className={c.bate ? '' : 'neg'}><span className="conf-s">{c.setores[0]}</span><i aria-hidden="true"><Icone n={c.bate ? 'ok' : 'fechar'} tam={24} /></i><span className="conf-s">{c.setores[1]}</span><div><b>{c.nome}</b><span className="muted">{c.frase}</span></div></li>))}</ul>
    </Cartao>)
}

function Dados({ a }: { a: AnaliseHistorico }) {
  const [ai, mi] = a.historico.inicio.split('-').map(Number)
  return (
    <div className="motor-h">
      <Cartao titulo="Problemas encontrados" sub="O motor não corrige nada sozinho: tira das contas o mês com problema e avisa.">
        {a.problemas.length ? <ul className="lista">{a.problemas.map((q, k) => <li key={k}><Icone n="alerta" tam={20} /><div><b>{q.frase}</b>{q.meses.length > 0 && <p className="muted peq">{q.meses.slice(0, 6).map((m) => mesCurto(m + mi - 1, ai)).join(', ')}{q.meses.length > 6 ? ` e mais ${q.meses.length - 6}` : ''}</p>}</div></li>)}</ul>
          : <p className="muted">Todas as séries passaram nas conferências.</p>}
      </Cartao>
      <Cartao titulo="O que há em cada mês" sub="Cada quadro é um mês. Cheio: valor usado nas contas. Vazado: sem valor ou fora das contas.">
        <ul className="cobertura">{INDICADORES.map((ind) => { const s = a.historico.series[ind.id], bons = s?.filter((v) => v != null).length ?? 0; return (
          <li key={ind.id}><span><b>{ind.nome}</b><small>{ind.setor} · {ind.unidade}</small></span><div role="img" aria-label={`${bons} de ${a.meses} meses`}>{Array.from({ length: a.meses }, (_, k) => <i key={k} className={s?.[k] != null ? 'tem' : ''} />)}</div><b className="num">{bons}</b></li>) })}</ul>
        <div className="cob-eixo muted peq"><span>{mesCurto(mi - 1, ai)}</span><span>{mesCurto(mi - 2 + a.meses, ai)}</span></div>
      </Cartao>
    </div>)
}
