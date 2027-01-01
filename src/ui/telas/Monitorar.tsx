// Acompanhamento (o que merece atenção e limites) e Assistente (perguntas em português).
import { useEffect, useMemo, useRef, useState } from 'react'
import { salvarAlertas, pode, type MetricaAlerta, type RegraAlerta } from '../../gestao/gestao'
import { acompanhar, avaliarAlertas, formatarMetrica, METRICAS, type Achado, type Avaliacao } from '../alertas'
import { mostrar, responder, sugestoesDoPlano, SUGESTOES_AREA, type ContextoAssistente } from '../assistente'
import { CampoNum } from '../campos'
import { Cascata } from '../cascata'
import { COR, Grafico } from '../charts'
import { Aviso, Cabecalho, Cartao, Icone, Vazio, Seletor, useVisao } from '../comp'
import { mesCurto, semQuebra } from '../format'
import { ALERTAS_EXEMPLO, NAV, useApp, type Tela } from '../store'

export function ListaAchados({ achados, irPara }: { achados: Achado[]; irPara: (t: Tela) => void }) {
  const { usuario, plano } = useApp(), grave = plano.resultado.dre.DRE100.slice(0, 12).reduce((t, v) => t + v, 0) * 0.01, max = Math.max(...achados.map((a) => a.impacto), 1)
  return (
    <ul className="achados">{achados.map((a) => {
      const abre = NAV.find((n) => n.id === a.tela)?.acesso(usuario.perfil), alto = a.tom !== 'bom' && a.impacto >= grave, miolo = <>
        <span className={`ach-ic ${a.tom} ${alto ? 'alto' : ''}`}><Icone n={a.tom === 'bom' ? 'ok' : alto ? 'alerta' : 'info'} tam={17} /><span className="sr">{a.tom === 'bom' ? 'Favorável' : alto ? 'Efeito alto' : 'Efeito menor'}</span></span>
        <span className="ach-t"><b>{semQuebra(a.titulo)}</b><span>{semQuebra(a.texto)}</span><i style={{ width: `${Math.max(2, (a.impacto / max) * 100)}%` }} className={alto ? 'alto' : a.tom} aria-hidden="true" /></span></>
      return <li key={a.titulo}>{abre ? <button type="button" onClick={() => irPara(a.tela)}>{miolo}<Icone n="chevR" tam={16} /></button> : <div>{miolo}</div>}</li>
    })}</ul>)
}

function FaixaAnos({ a, a0 }: { a: Avaliacao; a0: number }) {
  return <div className="al-anos" role="img" aria-label={a.fora.length ? `Fora do limite em ${a.fora.map((i) => a0 + i).join(', ')}` : 'Dentro do limite em todos os anos'}>{a.serie.map((v, i) => <i key={i} className={a.fora.includes(i) ? 'fora' : v === null ? 'nulo' : ''} title={`${a0 + i}: ${formatarMetrica(a.regra.metrica, v)}`} />)}</div>
}

export function TelaAcompanhamento() {
  const [vis, abas] = useVisao('acompanhamento', [['atencao', 'O que merece atenção'], ['limites', 'Limites']])
  const { plano, real, mesCorte, usuario, ccs, estado, agir, irPara } = useApp()
  const macro = pode(usuario.perfil, 'consultarDemonstrativos'), edita = pode(usuario.perfil, 'cadastrarPremissas'), a0 = plano.premissas.anoInicial
  const regras = estado.alertas ?? ALERTAS_EXEMPLO
  const achados = useMemo(() => acompanhar(plano, real, mesCorte, { macro, ccs }), [plano, real, mesCorte, macro, ccs])
  const av = useMemo(() => (macro ? avaliarAlertas(plano, regras) : []), [plano, regras, macro])
  const [novo, setNovo] = useState<Omit<RegraAlerta, 'id'>>({ nome: '', metrica: 'margem', sinal: 'abaixo', limite: 0.4 })
  const fora = av.filter((x) => x.fora.length), f = METRICAS[novo.metrica].formato
  const trocarMetrica = (m: MetricaAlerta) => { const k = METRICAS[m].formato; setNovo({ ...novo, metrica: m, sinal: m === 'dividaEbitda' || m === 'captacao' ? 'acima' : 'abaixo', limite: k === 'pct' ? 0.4 : k === 'vezes' ? 2 : m === 'captacao' ? 0 : 5000 }) }
  const atencao = achados.filter((x) => x.tom === 'atencao').length, favor = achados.length - atencao
  return (
    <>
      <Cabecalho abas={macro && abas} titulo="Acompanhamento" destaque={`${atencao} ${atencao === 1 ? 'ponto pede' : 'pontos pedem'} atenção${favor ? ` e ${favor} ${favor === 1 ? 'é favorável' : 'são favoráveis'}` : ''} até ${mesCurto(mesCorte - 1, a0)}${macro ? `. ${fora.length} de ${av.length} limites ${fora.length === 1 ? 'é descumprido' : 'são descumpridos'} em algum ano` : ''}.`}
        texto="O sistema compara orçado, realizado e horizonte sozinho e põe na frente o que tem maior efeito em reais. Realizado simulado nesta demonstração." />
      <div className="grade">
        {(!macro || vis === 'atencao') && <Cartao titulo="O que merece atenção" sub="Do maior efeito ao menor. Clique para abrir a tela que explica.">{achados.length ? <ListaAchados achados={achados} irPara={irPara} /> : <Vazio titulo="Tudo dentro do plano" texto="Nenhuma diferença relevante entre orçado e realizado." />}</Cartao>}
        {macro && vis === 'limites' && <div className="acomp-d"><Cartao titulo="Limites em todos os anos" sub={`Cada quadrado é um ano, de ${a0} a ${a0 + Math.floor(plano.meses / 12) - 1}. Cheio: fora do limite.${av.some((x) => x.serie.includes(null)) ? ' Só contorno: sem dívida no ano.' : ''}`}>
          {!estado.alertas && <Aviso>Os limites abaixo são exemplos. Troque pelos do contrato de dívida e da política da empresa.</Aviso>}
          {av.length === 0 ? <Vazio titulo="Nenhum limite cadastrado" texto="Crie o primeiro no formulário abaixo." /> : <ul className="limites">{av.map((a) => (
            <li key={a.regra.id}>
              <div className="lim-t"><span><b>{a.regra.nome}</b><span className="muted">{METRICAS[a.regra.metrica].rotulo} {a.regra.sinal} de {formatarMetrica(a.regra.metrica, a.regra.limite)}</span></span>
                <span className={`chip ${a.fora.length ? 'neg' : 'ok'}`}>{a.fora.length ? `${a.fora.length} ${a.fora.length === 1 ? 'ano fora' : 'anos fora'}` : 'dentro'}</span>
                {edita && <button className="btn peq fantasma" aria-label={`Excluir o limite ${a.regra.nome}`} onClick={() => agir((e, agora) => salvarAlertas(e, regras.filter((r) => r.id !== a.regra.id), usuario, { agora, descricao: `excluiu ${a.regra.nome}` }), 'Limite excluído.')}><Icone n="fechar" tam={15} /></button>}</div>
              <FaixaAnos a={a} a0={a0} />
              {a.pior && <span className="muted peq">Pior ano: {a0 + a.pior.ano}, com {formatarMetrica(a.regra.metrica, a.pior.valor)}.{a.fora.length ? ` Primeiro fora: ${a0 + a.fora[0]}.` : ''}</span>}
            </li>))}</ul>}
        </Cartao>
      {edita && <Cartao titulo="Novo limite" sub="Vale para todas as versões. O sistema confere sempre que o plano muda.">
        <form className="forma forma-limite" onSubmit={(e) => { e.preventDefault(); if (agir((s, agora) => salvarAlertas(s, [...regras, { ...novo, nome: novo.nome.trim(), id: `al${Date.now()}` }], usuario, { agora, descricao: `criou ${novo.nome.trim()}: ${METRICAS[novo.metrica].rotulo} ${novo.sinal} de ${formatarMetrica(novo.metrica, novo.limite)}` }), 'Limite criado.')) setNovo({ ...novo, nome: '' }) }}>
          <label className="campo"><span className="rotulo">Nome</span><input value={novo.nome} placeholder="Ex.: Cobertura mínima do contrato" onChange={(e) => setNovo({ ...novo, nome: e.target.value })} /></label>
          <label className="campo"><span className="rotulo">Indicador</span><Seletor value={novo.metrica} onChange={(e) => trocarMetrica(e.target.value as MetricaAlerta)}>{(Object.keys(METRICAS) as MetricaAlerta[]).map((m) => <option key={m} value={m}>{METRICAS[m].rotulo}</option>)}</Seletor></label>
          <label className="campo"><span className="rotulo">Avisar quando ficar</span><Seletor value={novo.sinal} onChange={(e) => setNovo({ ...novo, sinal: e.target.value as RegraAlerta['sinal'] })}><option value="abaixo">abaixo de</option><option value="acima">acima de</option></Seletor></label>
          <CampoNum key={novo.metrica} rotulo="Valor" valor={novo.limite} escala={f === 'pct' ? 100 : 1} dec={f === 'moeda' ? 0 : f === 'pct' ? 1 : 2} sufixo={f === 'pct' ? '%' : f === 'vezes' ? 'vezes' : 'R$ mil'} onChange={(v) => setNovo({ ...novo, limite: v })} />
          <button className="btn prim" disabled={!novo.nome.trim()}>Criar limite</button>
        </form>
        <p className="muted peq" style={{ marginTop: 10 }}>{METRICAS[novo.metrica].como}</p>
      </Cartao>}
        </div>}
      </div>
    </>)
}

function Conversa({ pergunta, ctx, nova }: { pergunta: string; ctx: ContextoAssistente; nova: (q: string) => void }) {
  const { irPara } = useApp()
  const r = useMemo(() => responder(pergunta, ctx), [pergunta, ctx]), tela = ctx.telas.find((t) => t.id === r.tela), g = r.grafico
  return (
    <article className="fala">
      <h2>{pergunta}</h2>
      <div className="fala-r">
        <p className="fala-t">{semQuebra(r.texto)}</p>
        {g && <Grafico titulo={g.nome} tipo="barras" altura={190} rotulos={g.rotulos} foco={g.foco} formatar={(n) => mostrar(n, g.formato).replace('R$ ', '')} series={[{ nome: g.nome, cor: COR.dest, valores: g.valores }]} />}
        {r.etapas && <Cascata titulo={pergunta} etapas={r.etapas} altura={210} aproximar />}
        {r.tabela && <div className="fala-tab"><table><thead><tr>{r.tabela.cab.map((c) => <th key={c}>{c}</th>)}</tr></thead><tbody>{r.tabela.linhas.map((l, i) => <tr key={i}>{l.map((v, k) => (k === 0 ? <th key={k} scope="row">{v}</th> : <td key={k} data-r={r.tabela!.cab[k]}>{v}</td>))}</tr>)}</tbody></table></div>}
        {r.como && <p className="muted peq">{semQuebra(r.como)}</p>}
        <div className="linha-h">{tela && <button className="btn" onClick={() => irPara(tela.id)}>Abrir {tela.rotulo}<Icone n="seta" tam={15} /></button>}{r.sugestoes.filter((s) => s !== pergunta).slice(0, r.naoEntendi ? 6 : 2).map((s) => <button key={s} className="chip-btn" onClick={() => nova(s)}>{s}</button>)}</div>
      </div>
    </article>)
}

export function TelaAssistente() {
  const { plano, real, mesCorte, usuario, ccs, estado, versao, perguntas, perguntar } = useApp()
  const macro = pode(usuario.perfil, 'consultarDemonstrativos'), [q, setQ] = useState(''), fim = useRef<HTMLDivElement>(null)
  const ctx = useMemo<ContextoAssistente>(() => ({ plano, real, mesCorte, macro, ccs, alertas: estado.alertas ?? ALERTAS_EXEMPLO, telas: NAV.filter((n) => n.acesso(usuario.perfil)).map((n) => ({ id: n.id, rotulo: n.rotulo })) }), [plano, real, mesCorte, macro, ccs, estado.alertas, usuario.perfil])
  useEffect(() => { if (perguntas.length) fim.current?.lastElementChild?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }, [perguntas.length])
  const enviar = (t: string) => { if (t.trim()) { perguntar(t.trim()); setQ('') } }
  const campo = (
    <form className="perg" onSubmit={(e) => { e.preventDefault(); enviar(q) }}>
      <Icone n="busca" tam={20} /><input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Sua pergunta" placeholder="Pergunte sobre o plano" maxLength={200} autoComplete="off" /><button className="btn prim" disabled={!q.trim()}>Perguntar</button>
    </form>)
  return (
    <>
      <Cabecalho titulo="Assistente" texto={<>Respostas calculadas na hora com os números da versão <b>{versao.nome}</b>. Nada sai deste computador, e cada perfil só recebe o que pode ver.</>} />
      {perguntas.length === 0 && <section className="perg-inicio"><h2>O que você quer saber?</h2>{campo}<ul>{(macro ? sugestoesDoPlano(plano) : SUGESTOES_AREA).map((s) => <li key={s}><button onClick={() => enviar(s)}>{s}<Icone n="seta" tam={16} /></button></li>)}</ul></section>}
      <div className={perguntas.length ? 'conversa' : ''}><div><div className="falas" ref={fim} aria-live="polite">{perguntas.map((x) => <Conversa key={x.id} pergunta={x.texto} ctx={ctx} nova={enviar} />)}</div>
        {perguntas.length > 0 && <div className="perg-pe">{campo}</div>}</div>
      {perguntas.length > 0 && <aside className="outras"><h3>Outras perguntas</h3><ul>{(macro ? sugestoesDoPlano(plano) : SUGESTOES_AREA).filter((s) => !perguntas.some((x) => x.texto === s)).map((s) => <li key={s}><button onClick={() => enviar(s)}>{s}</button></li>)}</ul></aside>}</div>
    </>)
}
