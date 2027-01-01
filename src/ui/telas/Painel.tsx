import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { FLUXO_FC, FLUXO_ORC } from './Gestao'
import { Arvore } from '../Arvore'
import { janela, nosDoPlano, resumoAnual } from '../pontes'
import { Aviso, Cabecalho, Gaveta, Icone, Termo, Seletor, useVisao } from '../comp'
import { Origem } from '../Origem'
import { Estrada } from '../Estrada'
import { acompanhar, reais } from '../alertas'
import { ListaAchados } from './Monitorar'
import { COR, Grafico } from '../charts'
import { dataHora, fmt, fmtCompacto, fmtPct, mesCurto } from '../format'
import { encaixar } from '../largura'
import { useApp, type Tela } from '../store'
import { valorIndicador, variaveisDoAno } from './Indicadores'
import { anosDe } from '../../engine/longoprazo'
import { TOLERANCIA_CHECK } from '../../engine/mensal'
import { pode, tarefasDe } from '../../gestao/gestao'
import { CHAVE_MEUS, EditorGrafico, GraficoProprio, lerMeus, novoGrafico, type GraficoMeu } from '../MeusGraficos'
import { marcasAnuais, marcosDaConcessao } from '../marcos'

/** `macro`: mostra números dos demonstrativos, só para quem pode consultá-los (RNF-01). */
type Visao = 'resumo' | 'caminho' | 'anos' | 'graficos'
interface Widget { id: string; visao: Visao; rotulo: string; largura: 4 | 6 | 8 | 12; macro?: boolean; /** Fica disponível em Personalizar, mas não abre ligado. */ opcional?: boolean }
const WIDGETS: Widget[] = [
  { id: 'processo', visao: 'resumo', rotulo: 'Etapas da aprovação', largura: 12 },
  { id: 'arvore', visao: 'caminho', rotulo: 'Da premissa ao caixa', largura: 12, macro: true },
  { id: 'resumo', visao: 'anos', rotulo: 'Resumo plurianual', largura: 12, macro: true },
  { id: 'atencao', visao: 'graficos', rotulo: 'O que merece atenção', largura: 6 },
  { id: 'situacao', visao: 'graficos', rotulo: 'Situação do plano', largura: 6 },
  { id: 'mensal', visao: 'graficos', rotulo: 'Receita e EBITDA por mês', largura: 6, macro: true },
  { id: 'caixa', visao: 'graficos', rotulo: 'Caixa no fim de cada ano', largura: 6, macro: true },
  { id: 'marcos', visao: 'graficos', rotulo: 'Marcos da concessão', largura: 4, opcional: true },
  { id: 'horizonte', visao: 'anos', rotulo: 'Horizonte de longo prazo', largura: 12, macro: true },
]
type Config = { id: string; visivel: boolean }[]
const CHAVE = 'rotta.painel.v6'
const padrao = (meus: GraficoMeu[]): Config => [...WIDGETS, ...meus].map((w) => ({ id: w.id, visivel: !('opcional' in w && w.opcional) }))
const largura = (id: string, meus: GraficoMeu[]) => WIDGETS.find((w) => w.id === id)?.largura ?? meus.find((g) => g.id === id)!.largura
function lerConfig(meus: GraficoMeu[]): Config {
  try {
    const c = JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as Config | null
    if (Array.isArray(c)) {
      const ids = new Set(c.map((x) => x.id)), todos = [...WIDGETS, ...meus]
      return [...c.filter((x) => todos.some((w) => w.id === x.id)), ...padrao(meus).filter((w) => !ids.has(w.id))]
    }
  } catch { /* configuração corrompida: usa o padrão */ }
  return padrao(meus)
}


export function Painel() {
  const { plano, usuario, estado, versao, agora, irPara, erroPlano, usuarios, ccs, real, mesCorte } = useApp()
  const macro = pode(usuario.perfil, 'consultarDemonstrativos')
  const liberado = (id: string) => macro || WIDGETS.some((w) => w.id === id && !w.macro) // gráfico próprio usa os demonstrativos
  const anos = Math.floor(plano.meses / 12), a0 = plano.premissas.anoInicial
  const [ano, setAno] = useState(0), [pag, setPag] = useState<{ ano: number; ini: number } | null>(null) // página da tabela de anos; volta ao ano escolhido quando ele muda
  const [vis, abas, abrirVisao] = useVisao<Visao>('painel', [['resumo', 'Resumo'], ...(macro ? [['caminho', 'Da premissa ao caixa'], ['anos', 'Ano a ano']] as const : []), ['graficos', 'Situação e gráficos']])
  const [cfg, setCfg] = useState<Config>(() => lerConfig(lerMeus()))
  const [meus, setMeus] = useState<GraficoMeu[]>(lerMeus)
  const [criando, setCriando] = useState<GraficoMeu | null>(null)
  const [editando, setEditando] = useState(false)
  const [recem, setRecem] = useState('') // gráfico recém-salvo: a tela vai até ele e o destaca por um instante
  useEffect(() => {
    if (!recem) return
    document.querySelector(`[data-id="${recem}"]`)?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    const t = setTimeout(() => setRecem(''), 1600)
    return () => clearTimeout(t)
  }, [recem])
  const salvar = (c: Config) => { setCfg(c); localStorage.setItem(CHAVE, JSON.stringify(c)) }
  const gravarMeus = (m: GraficoMeu[]) => { setMeus(m); localStorage.setItem(CHAVE_MEUS, JSON.stringify(m)) }
  const guardar = (g: GraficoMeu) => {
    gravarMeus(meus.some((x) => x.id === g.id) ? meus.map((x) => (x.id === g.id ? g : x)) : [...meus, g])
    if (!cfg.some((c) => c.id === g.id)) salvar([...cfg.slice(0, 2), { id: g.id, visivel: true }, ...cfg.slice(2)]) // logo abaixo da árvore, à vista
    setCriando(null); setRecem(g.id); abrirVisao('graficos')
  }
  const apagar = (id: string) => { gravarMeus(meus.filter((x) => x.id !== id)); salvar(cfg.filter((c) => c.id !== id)) }
  const mover = (i: number, d: -1 | 1) => { const c = [...cfg]; const j = i + d; if (j < 0 || j >= c.length) return; [c[i], c[j]] = [c[j], c[i]]; salvar(c) }

  const rotuloBloco = (id: string) => WIDGETS.find((w) => w.id === id)?.rotulo ?? meus.find((g) => g.id === id)?.nome ?? id

  const r = plano.resultado, p = plano.premissas
  const { receita, tributos, liquida: recLiq, custos, ebitda, liquido, caixa, invest } = useMemo(() => resumoAnual(plano), [plano])
  const margem = ebitda.map((v, i) => (recLiq[i] ? v / recLiq[i] : 0))
  const marcos = useMemo(() => marcosDaConcessao(plano), [plano])
  const proximo = marcos.find((m) => Math.floor(m.t) > a0 + ano)
  const nos = useMemo(() => nosDoPlano(plano, ano), [plano, ano])

  const checkOk = r.check.every((c) => Math.abs(c) < TOLERANCIA_CHECK)
  const i0 = r.alertasCaixaMinimo.findIndex(Boolean), captAno = anosDe(r.captacaoAutomatica, 'soma')
  const tarefas = tarefasDe(estado, usuario, agora())
  const dias = Math.round((Date.parse(estado.calendario.fim) - Date.parse(agora().slice(0, 10))) / 86_400_000)
  const rotAnos = Array.from({ length: anos }, (_, i) => String(a0 + i))
  const mesesAno = Array.from({ length: 12 }, (_, k) => mesCurto(ano * 12 + k, a0))
  const nAnos = Math.min(10, anos), ini = janela(ano, nAnos, anos), iniT = pag?.ano === ano ? pag.ini : ini, i6 = janela(ano, 6, anos)
  const varsAnos = useMemo(() => Array.from({ length: anos }, (_, i) => (i >= iniT && i < iniT + nAnos ? variaveisDoAno(plano, i) : null)), [plano, anos, iniT, nAnos])
  const ultima = [...estado.auditoria].reverse().find((x) => !x.registro.startsWith('comentario'))
  const etapas = versao.tipo === 'forecast' ? FLUXO_FC : FLUXO_ORC, etapa = etapas.indexOf(versao.situacao)

  const linhasResumo: { r: string; /** Linha do relatório que explica o número. */ cod?: string; s: number[]; pct?: boolean; forte?: boolean; tela: Tela }[] = [
    { r: 'Receita bruta', cod: 'DRE100', s: receita, tela: 'receita' }, { r: 'Tributos sobre a receita', cod: 'DRE130', s: tributos, tela: 'dre' }, { r: 'Receita líquida', s: recLiq, forte: true, tela: 'dre' },
    { r: 'Custos', cod: 'DRE200', s: custos, tela: 'mapa' }, { r: 'EBITDA', cod: 'DRE910', s: ebitda, forte: true, tela: 'dre' }, { r: 'Margem EBITDA', cod: 'DRE920', s: margem, pct: true, tela: 'dre' },
    { r: 'Resultado líquido', cod: 'DRE900', s: liquido, forte: true, tela: 'dre' }, { r: 'Investimentos', cod: 'investimentos', s: invest, tela: 'capex' }, { r: 'Captação sugerida', s: captAno, tela: 'divida' }, { r: 'Caixa em dezembro', cod: 'saldoFinal', s: caixa, forte: true, tela: 'fluxo' },
    ...(p.indicadores ?? []).filter((x) => x.nome !== 'Receita líquida').map((x) => ({ r: x.nome, s: varsAnos.map((v) => (v && valorIndicador(x, v)) ?? 0), pct: x.formato === 'pct', tela: 'indicadores' as Tela })),
  ]

  const achados = useMemo(() => acompanhar(plano, real, mesCorte, { macro, ccs }), [plano, real, mesCorte, macro, ccs])
  const custoDoAno = (i: number) => plano.detalheCustos.filter((d) => ccs.includes(d.cc)).reduce((t, d) => t + d.valores.slice(i * 12, i * 12 + 12).reduce((x, y) => x + y, 0), 0)
  /** Comparação com o ano anterior, em palavras. */
  const contra = (s: number[]) => { if (!ano) return anos > 1 ? `${a0 + 1}: ${reais(s[1])}` : ''; const a = s[ano - 1], v = a > 0 ? s[ano] / a - 1 : null; return v === null ? `${a0 + ano - 1}: ${reais(a)}` : `${v >= 0 ? '+' : '−'}${fmtPct(Math.abs(v))} sobre ${a0 + ano - 1}` }
  const custosCC = macro ? [] : Array.from({ length: anos }, (_, i) => custoDoAno(i))
  const pontos = ano ? (margem[ano] - margem[ano - 1]) * 100 : 0

  const blocos: Record<string, ReactNode> = {
    processo: (
      <section className="bloco processo" aria-label="Etapas da aprovação">
        <ol>{etapas.map((e, i) => <li key={e} className={i < etapa ? 'feita' : i === etapa ? 'atual' : ''} aria-current={i === etapa ? 'step' : undefined}><span>{i < etapa ? <Icone n="ok" tam={13} /> : i + 1}</span><em title={e}>{e.replace(/^Em (aprovação d[ao] )?/, '').replace(/^./, (c) => c.toUpperCase())}</em></li>)}</ol>
        <button className={`btn ${tarefas.length ? 'prim' : ''}`} onClick={() => irPara('versoes')}>{tarefas.length ? `Resolver ${tarefas.length} ${tarefas.length === 1 ? 'pendência' : 'pendências'}` : 'Abrir aprovações'}</button>
      </section>),
    arvore: (
      <section className="bloco"><header><h2>Da premissa ao caixa, {a0 + ano}</h2><span className="muted">{ano > 0 && `Variação contra ${a0 + ano - 1}. `}<span className="dica-barras">Barras: {a0 + i6} a {a0 + Math.min(anos - 1, i6 + 5)}. </span>Clique para abrir a tela.</span></header>
        <Arvore nos={nos} irPara={irPara} rotulosSerie={rotAnos.slice(i6, i6 + 6)} /></section>),
    resumo: (
      <section className="bloco"><header><h2>Resumo plurianual</h2><span className="muted">R$ mil</span>{anos > nAnos && <span className="pagina-anos"><button type="button" className="btn peq" disabled={iniT === 0} aria-label="Anos anteriores" onClick={() => setPag({ ano, ini: Math.max(0, iniT - nAnos) })}><Icone n="voltar" tam={15} /></button><b className="num">{a0 + iniT} a {a0 + iniT + nAnos - 1}</b><button type="button" className="btn peq" disabled={iniT + nAnos >= anos} aria-label="Próximos anos" onClick={() => setPag({ ano, ini: Math.min(anos - nAnos, iniT + nAnos) })}><Icone n="seta" tam={15} /></button></span>}</header>
        <div className="grade-rolagem"><table className="g g-fixa" aria-label="Resumo plurianual">
          <thead><tr><th scope="col">Linha</th>{rotAnos.slice(iniT, iniT + nAnos).map((y, i) => <th key={y} scope="col" className={iniT + i === ano ? 'g-ano' : ''}>{y}</th>)}</tr></thead>
          <tbody>{linhasResumo.map((l) => <tr key={l.r} className={l.forte ? 'g-forte' : ''}><th scope="row"><button type="button" className="g-link" onClick={() => irPara(l.tela)}>{l.r}</button></th>{l.s.slice(iniT, iniT + nAnos).map((v, i) => <td key={i} className={`${v < 0 && l.forte ? 'g-neg' : ''} ${iniT + i === ano ? 'g-ano' : ''}`}>{l.cod ? <Origem cod={l.cod} ano={iniT + i} nome={`${l.r} de ${a0 + iniT + i}`}>{l.pct ? fmtPct(v) : fmt(v)}</Origem> : l.pct ? fmtPct(v) : fmt(v)}</td>)}</tr>)}</tbody>
        </table></div></section>),
    atencao: (
      <section className="bloco"><header><h2>O que merece atenção</h2><span className="muted">Realizado simulado</span><button className="btn peq fantasma" onClick={() => irPara('acompanhamento')}>Ver tudo</button></header>
        {achados.length ? <ListaAchados achados={achados.slice(0, 3)} irPara={irPara} /> : <p className="muted">Nenhuma diferença relevante entre orçado e realizado.</p>}</section>),
    situacao: (
      <section className="bloco"><header><h2>Situação do plano</h2></header>
        <dl className="pares situ">
          <div><dt><Icone n={checkOk ? 'ok' : 'alerta'} tam={18} />Balanço {checkOk ? 'fecha' : 'não fecha'}</dt><dd>{checkOk ? `Ativo e passivo iguais nos ${plano.meses} meses.` : 'Há meses com diferença.'}</dd>
            <dd className="fita" aria-hidden="true">{rotAnos.map((y, i) => <i key={y} className={r.check.slice(i * 12, i * 12 + 12).every((c) => Math.abs(c) < TOLERANCIA_CHECK) ? '' : 'neg'} />)}</dd></div>
          {macro && <div className={i0 < 0 ? '' : 'atencao'}><dt><Icone n={i0 < 0 ? 'ok' : 'alerta'} tam={18} />Caixa mínimo</dt><dd>{i0 < 0 ? `Sempre acima de R$ ${fmt(p.caixaMinimo)} mil` : `Captação de ${reais(captAno.reduce((t, v) => t + v, 0))}, a primeira em ${a0 + Math.floor(i0 / 12)}`}</dd>
            {i0 >= 0 && <dd className="fita barras" role="img" aria-label={`Captação por ano: ${captAno.map((v, i) => (v > 0.5 ? `${a0 + i} ${reais(v)}` : '')).filter(Boolean).join(', ')}`}>{captAno.map((v, i) => <i key={i} style={{ height: `${Math.max(6, (v / Math.max(...captAno)) * 100)}%` }} className={v > 0.5 ? 'neg' : 'zero'} />)}</dd>}</div>}
          <div className={dias < 0 ? 'atencao' : ''}><dt><Icone n={dias < 0 ? 'alerta' : 'ok'} tam={18} />Calendário</dt><dd>{dias >= 0 ? `${dias} ${dias === 1 ? 'dia' : 'dias'}, até ${estado.calendario.fim.split('-').reverse().join('/')}` : 'Encerrado'}</dd>
            <dd className="fita tempo" aria-hidden="true"><i style={{ width: `${Math.max(0, Math.min(100, 100 - (dias / Math.max(1, (Date.parse(estado.calendario.fim) - Date.parse(estado.calendario.inicio)) / 86_400_000)) * 100))}%` }} /></dd></div>
          <div className="dupla"><div><dt>Aprovações pendentes</dt><dd><b>{tarefas.length}</b></dd></div><div><dt>Última alteração</dt><dd>{ultima ? `${usuarios.find((u) => u.id === ultima.usuario)?.nome ?? ultima.usuario}, ${dataHora(ultima.em)}` : 'Nenhuma'}</dd></div></div>
        </dl></section>),
    horizonte: (
      <section className="bloco"><header><h2>Horizonte de {anos} {anos === 1 ? 'ano' : 'anos'}</h2><span className="muted">Receita e EBITDA por ano, R$</span></header>
        <Grafico titulo="Receita e EBITDA por ano" tipo="barras" rotulos={rotAnos} altura={130} cheia={740} marcas={marcasAnuais(plano)} formatar={(n) => `${fmtCompacto(n).v} ${fmtCompacto(n).u}`} series={[{ nome: 'Receita', cor: COR.dest, valores: receita }, { nome: 'EBITDA', cor: COR.ocre, valores: ebitda }]} /></section>),
    mensal: (
      <section className="bloco"><header><h2>Receita e EBITDA, {a0 + ano}</h2><span className="muted">R$ mil</span></header>
        <Grafico titulo="Receita e EBITDA por mês" tipo="barras" rotulos={mesesAno} altura={200} series={[{ nome: 'Receita', cor: COR.dest, valores: r.dre.DRE100.slice(ano * 12, ano * 12 + 12) }, { nome: 'EBITDA', cor: COR.ocre, valores: r.dre.DRE910.slice(ano * 12, ano * 12 + 12) }]} /></section>),
    caixa: (
      <section className="bloco"><header><h2>Caixa em dezembro</h2><span className="muted">R$</span></header>
        <Grafico titulo="Saldo final de caixa por ano" rotulos={rotAnos.slice(ini, ini + 10)} marcas={anos > 1 ? [{ indice: ano - ini, rotulo: `${a0 + ano}: ${reais(caixa[ano])}` }] : []} altura={200} formatar={(n) => `${fmtCompacto(n).v} ${fmtCompacto(n).u}`}
          series={[{ nome: 'Caixa', cor: COR.dest, valores: caixa.slice(ini, ini + 10) }, { nome: 'Mínimo', cor: COR.ardosia, valores: caixa.slice(ini, ini + 10).map(() => p.caixaMinimo), tracejado: true }]} /></section>),
    marcos: (
      <section className="bloco"><header><h2>Marcos da concessão</h2></header>
        <dl className="pares marcos">{marcos.map((m) => <div key={m.rot} className={Math.floor(m.t) < a0 + ano ? 'passado' : ''}><dt>{Math.floor(m.t)}</dt><dd>{m.rot}</dd></div>)}</dl></section>),
  }

  const visiveis = cfg.filter((c) => c.visivel && liberado(c.id) && (WIDGETS.find((w) => w.id === c.id)?.visao ?? 'graficos') === vis), spans = encaixar(visiveis.map((c) => largura(c.id, meus)))
  return (
    <>
      <Cabecalho titulo="Visão geral" abas={abas} acoes={<><label className="ferr-campo"><span>Ano</span><Seletor value={ano} onChange={(e) => setAno(Number(e.target.value))}>{rotAnos.map((y, i) => <option key={y} value={i}>{y}</option>)}</Seletor></label>
            {macro && <button className="btn" onClick={() => setCriando(novoGrafico())}><Icone n="mais" tam={15} />Criar gráfico</button>}<button className="btn" onClick={() => setEditando(true)}>Personalizar</button></>} />
      {vis === 'resumo' && <header className={`heroi ${macro ? '' : 'simples'}`}>
        <p className="manchete">{!macro ? `Seus centros de custo em ${a0 + ano}.` : ebitda[ano] >= 0 ? <>Em {a0 + ano}, de cada R$ 100 de receita líquida, <b>R$ {fmt(margem[ano] * 100)}</b> sobram depois dos custos da operação.</> : <>Em {a0 + ano}, os custos da operação passam a receita líquida em <b>{reais(-ebitda[ano])}</b>.</>}</p>
        <dl className="tit-fatos">{(macro ? [
          { r: 'Receita bruta', cod: 'DRE100', v: reais(receita[ano]), d: contra(receita) }, { r: 'EBITDA', cod: 'DRE910', v: reais(ebitda[ano]), d: contra(ebitda) },
          { r: 'Margem EBITDA', cod: 'DRE920', v: fmtPct(margem[ano]), d: ano ? `${pontos >= 0 ? '+' : '−'}${fmt(Math.abs(pontos), 1)} ${Math.abs(pontos) < 2 ? 'ponto' : 'pontos'} sobre ${a0 + ano - 1}` : anos > 1 ? `${a0 + 1}: ${fmtPct(margem[1])}` : '' },
          { r: 'Resultado líquido', cod: 'DRE900', v: reais(liquido[ano]), d: contra(liquido) }, { r: 'Caixa em dezembro', cod: 'saldoFinal', v: reais(caixa[ano]), d: contra(caixa) },
        ] : [{ r: 'Custos dos seus centros de custo', cod: '', v: reais(custosCC[ano]), d: contra(custosCC) }]).map((f) => <div key={f.r}><dt>{f.r}<Termo texto={f.r} soBotao /></dt><dd>{f.cod ? <Origem cod={f.cod} ano={ano} nome={f.r}>{f.v}</Origem> : f.v}</dd><dd className="fato-d">{f.d}</dd></div>)}</dl>
        {macro && <><Estrada anoInicial={a0} receita={receita} ebitda={ebitda} marcos={marcos} ano={ano} aoMudar={setAno} />
          <div className="heroi-leg"><span><i className="rec" />Receita bruta</span><span><i className="ebi" />EBITDA</span>{proximo && <span className="dica-m">Próximo marco: <b>{Math.floor(proximo.t)}</b>, {proximo.rot}</span>}<span className="dica-e">Arraste o marcador na estrada para mudar o ano</span></div></>}
      </header>}
      {erroPlano && <Aviso tom="neg"><b>As premissas atuais não fecham um cálculo:</b> {erroPlano}. Mostrando o último resultado válido.</Aviso>}
      <div className="painel-grade">
        {visiveis.map((c, i) => <div key={c.id} data-id={c.id} style={{ ['--span' as string]: spans[i] }} className={`painel-item ${c.id === recem ? 'recem' : ''}`}>{blocos[c.id] ?? <GraficoProprio g={meus.find((g) => g.id === c.id)!} ano={ano} aoEditar={setCriando} aoApagar={apagar} />}</div>)}
      </div>
      <Gaveta aberta={editando} aoFechar={() => setEditando(false)} titulo="Personalizar painel">
        <p className="muted">Escolha o que aparece e em que ordem. Fica salvo neste navegador.</p>
        <ul className="lista">
          {cfg.map((c, i) => liberado(c.id) && (
            <li key={c.id} style={{ alignItems: 'center' }}>
              <label className="linha-h" style={{ flex: 1, cursor: 'pointer' }}><input type="checkbox" checked={c.visivel} onChange={(e) => salvar(cfg.map((x) => (x.id === c.id ? { ...x, visivel: e.target.checked } : x)))} />{rotuloBloco(c.id)}</label>
              <button className="btn peq" aria-label={`Subir ${rotuloBloco(c.id)}`} disabled={i === 0} onClick={() => mover(i, -1)}><Icone n="cima" tam={14} /></button>
              <button className="btn peq" aria-label={`Descer ${rotuloBloco(c.id)}`} disabled={i === cfg.length - 1} onClick={() => mover(i, 1)}><Icone n="baixo" tam={14} /></button>
            </li>))}
        </ul>
        <button className="btn" onClick={() => salvar(padrao(meus))}>Restaurar o padrão</button>
      </Gaveta>
      <EditorGrafico g={criando} aoFechar={() => setCriando(null)} aoGuardar={guardar} />
    </>
  )
}
