import { FLUXO_FC, FLUXO_ORC } from './Gestao'
import { useMemo, useState, type ReactNode } from 'react'
import { Aviso, Cartao, Gaveta, Icone, Termo } from '../comp'
import { COR, Grafico } from '../charts'
import { dataHora, fmt, fmtCompacto, fmtPct, mesCurto, nomeMes } from '../format'
import { useApp } from '../store'
import { formatarIndicador, valorIndicador, variaveisDoAno } from './Indicadores'
import { anosDe } from '../../engine/longoprazo'
import { TOLERANCIA_CHECK } from '../../engine/mensal'
import { tarefasDe } from '../../gestao/gestao'
import { marcasAnuais, marcosDaConcessao } from '../marcos'

interface Widget { id: string; rotulo: string; largura: 4 | 6 | 8 | 12 }
const WIDGETS: Widget[] = [
  { id: 'pendencias', rotulo: 'Faixa de pendências', largura: 12 },
  { id: 'tempo', rotulo: 'Linha do tempo da concessão', largura: 12 },
  { id: 'mensal', rotulo: 'Receita e EBITDA por mês', largura: 8 },
  { id: 'saude', rotulo: 'Saúde do plano', largura: 4 },
  { id: 'horizonte', rotulo: 'Horizonte de longo prazo', largura: 8 },
  { id: 'caixa', rotulo: 'Caixa no fim de cada ano', largura: 4 },
  { id: 'indicadores', rotulo: 'Seus indicadores', largura: 12 },
]
type Config = { id: string; visivel: boolean }[]
const CHAVE = 'rotta.painel.v2'
function lerConfig(): Config {
  try {
    const c = JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as Config | null
    if (Array.isArray(c)) {
      const ids = new Set(c.map((x) => x.id))
      return [...c.filter((x) => WIDGETS.some((w) => w.id === x.id)), ...WIDGETS.filter((w) => !ids.has(w.id)).map((w) => ({ id: w.id, visivel: true }))]
    }
  } catch { /* configuração corrompida: usa o padrão */ }
  return WIDGETS.map((w) => ({ id: w.id, visivel: true }))
}

const rotuloMarco = (m: { t: number; rot: string }) => `${Math.floor(m.t)}: ${m.rot}`

export function Painel() {
  const { plano, usuario, estado, versao, agora, irPara, erroPlano, usuarios } = useApp()
  const anos = Math.floor(plano.meses / 12)
  const a0 = plano.premissas.anoInicial
  const [ano, setAno] = useState(0)
  const [cfg, setCfg] = useState<Config>(lerConfig)
  const [editando, setEditando] = useState(false)
  const salvar = (c: Config) => { setCfg(c); localStorage.setItem(CHAVE, JSON.stringify(c)) }
  const mover = (i: number, d: -1 | 1) => { const c = [...cfg]; const j = i + d; if (j < 0 || j >= c.length) return; [c[i], c[j]] = [c[j], c[i]]; salvar(c) }

  const r = plano.resultado
  const soma = (s: number[]) => anosDe(s, 'soma'), ult = (s: number[]) => anosDe(s, 'ultimo')
  const receita = soma(r.dre.DRE100), ebitda = soma(r.dre.DRE910), liquido = soma(r.dre.DRE900), caixa = ult(r.fluxo.saldoFinal)
  const recLiq = receita.map((v, i) => v - soma(r.dre.DRE130)[i])
  const var_ = (s: number[]) => (ano > 0 && s[ano - 1] !== 0 ? (s[ano] - s[ano - 1]) / Math.abs(s[ano - 1]) : null)
  const rec = fmtCompacto(receita[ano]), ebi = fmtCompacto(ebitda[ano]), liq = fmtCompacto(liquido[ano])
  const checkOk = r.check.every((c) => Math.abs(c) < TOLERANCIA_CHECK)
  const alertas = r.alertasCaixaMinimo.filter(Boolean).length
  const i0 = r.alertasCaixaMinimo.findIndex(Boolean), ano0 = Math.floor(Math.max(0, i0) / 12)
  const captAno0 = r.captacaoAutomatica.slice(ano0 * 12, ano0 * 12 + 12).reduce((x, y) => x + y, 0)
  const captado = r.captacaoAutomatica.reduce((a, b) => a + b, 0)
  const tarefas = tarefasDe(estado, usuario, agora())
  const dias = Math.round((Date.parse(estado.calendario.fim) - Date.parse(agora().slice(0, 10))) / 86_400_000)
  const mesesAno = Array.from({ length: 12 }, (_, k) => mesCurto(ano * 12 + k, a0))
  const rotAnos = Array.from({ length: anos }, (_, i) => String(a0 + i))
  const varsAno = useMemo(() => variaveisDoAno(plano, ano), [plano, ano])
  const indicadores = plano.premissas.indicadores ?? []
  const ultimaAlteracao = [...estado.auditoria].reverse().find((x) => !x.registro.startsWith('comentario'))

  const marcos = marcosDaConcessao(plano)
  const proximo = marcos.find((m) => m.t >= a0 + ano)
  const marcasAno = marcasAnuais(plano)

  const blocos: Record<string, ReactNode> = {
    pendencias: tarefas.length === 0
      ? <div className="card faixa"><Icone n="ok" /><span><b>Nenhuma aprovação pendente.</b> <span className="muted">Nada aguarda o seu perfil nesta versão.</span></span><span style={{ flex: 1 }} /><button className="btn peq" onClick={() => irPara('versoes')}>Versões e aprovações</button></div>
      : <div className="card faixa" style={{ borderColor: 'var(--alerta)' }}><Icone n="alerta" /><span><b>{tarefas.length === 1 ? '1 pendência' : `${tarefas.length} pendências`}:</b> {tarefas.map((t) => t.titulo).join(' · ')}</span><span style={{ flex: 1 }} /><button className="btn peq prim" onClick={() => irPara('versoes')}>Resolver</button></div>,
    tempo: (
      <Cartao titulo="Linha do tempo da concessão" sub={`${a0} a ${a0 + anos - 1}. Os marcos saem das premissas; a tarifa é reajustada todo ano em ${nomeMes(plano.premissas.mesReajuste - 1)}.`}>
        <div className="rolagem-tempo"><div className="linha-tempo" role="img" aria-label={`Marcos da concessão: ${marcos.map(rotuloMarco).join('; ')}`}>
          <div className="eixo-t" />
          <div className="trecho" style={{ left: 0, width: `${Math.min(100, ((Number(plano.premissas.fimConcessao.slice(0, 4)) + 1 - a0) / anos) * 100)}%` }} />
          {Array.from({ length: Math.floor(anos / 5) + 1 }, (_, k) => k * 5).filter((k) => k < anos).map((k) => <span key={k} className="ano-t" style={k === 0 ? { left: 0, transform: 'none' } : { left: `${(k / anos) * 100}%` }}>{a0 + k}</span>)}
          {marcos.map((m, i) => {
            const pct = Math.min(100, Math.max(0, ((m.t - a0) / anos) * 100))
            const x = `${pct}%`
            const ponta = pct < 9 ? { transform: 'none', textAlign: 'left' as const } : pct > 91 ? { transform: 'translateX(-100%)', textAlign: 'right' as const } : {}
            return (
              <span key={m.rot}>
                <span className={`ponto ${m.alerta ? 'alerta' : ''}`} style={{ left: x }} />
                <div className={`marco ${i % 2 ? 'baixo' : 'cima'}`} style={{ left: x, ...ponta }}><b>{Math.floor(m.t)}</b><br /><span className="muted">{m.rot}</span></div>
              </span>)
          })}
        </div></div>
        <ul className="marcos-lista">{marcos.map((m) => <li key={m.rot}><span className={`ponto-lista ${m.alerta ? 'alerta' : ''}`} aria-hidden="true" /><b>{Math.floor(m.t)}</b><span>{m.rot}</span></li>)}</ul>
        <div className="legenda-tempo"><span><i />obra, mudança de regra</span><span><i className="alerta" />quitação ou fim de prazo</span></div>
      </Cartao>),
    mensal: (
      <Cartao titulo={`Receita e EBITDA mês a mês, ${a0 + ano}`} sub="Toque ou passe o mouse no gráfico para ver os valores. R$ mil.">
        <Grafico titulo="Receita e EBITDA por mês" rotulos={mesesAno} altura={270} area
          series={[{ nome: 'Receita', cor: COR.dest, valores: r.dre.DRE100.slice(ano * 12, ano * 12 + 12) }, { nome: 'EBITDA', cor: COR.ocre, valores: r.dre.DRE910.slice(ano * 12, ano * 12 + 12) }]} />
      </Cartao>),
    saude: (
      <Cartao titulo="Saúde do plano">
        <ul className="lista">
          <li><Icone n={checkOk ? 'ok' : 'alerta'} /><div><b>Balanço {checkOk ? 'fecha' : 'não fecha'}</b><p className="muted peq">{checkOk ? `Ativo e passivo iguais nos ${plano.meses} meses.` : 'Há meses com diferença entre ativo e passivo.'}</p></div></li>
          <li className={alertas === 0 ? '' : 'item-alerta'}><Icone n={alertas === 0 ? 'ok' : 'alerta'} /><div><b>{alertas === 0 ? 'Caixa mínimo respeitado' : `Captação sugerida a partir de ${plano.premissas.anoInicial + ano0}`}</b><p className="muted peq">{alertas === 0 ? `Saldo sempre acima de R$ ${fmt(plano.premissas.caixaMinimo)} mil.` : `R$ ${fmtCompacto(captAno0).v} ${fmtCompacto(captAno0).u} em ${plano.premissas.anoInicial + ano0} e R$ ${fmtCompacto(captado).v} ${fmtCompacto(captado).u} em todo o plano, para manter o caixa mínimo.`}</p></div></li>
          <li><Icone n="cadeado" /><div><b>Calendário de planejamento</b><p className="muted peq">{dias >= 0 ? `Termina em ${dias} ${dias === 1 ? 'dia' : 'dias'}, em ${estado.calendario.fim.split('-').reverse().join('/')}.` : 'Encerrado: lançamentos estão bloqueados.'}</p></div></li>
          {(() => { const f = versao.tipo === 'forecast' ? FLUXO_FC : FLUXO_ORC, i = f.indexOf(versao.situacao), prox = f[i + 1]
            return <li><Icone n="versoes" /><div><b>Etapa {i + 1} de {f.length} da aprovação</b><p className="muted peq">{prox ? `Agora: ${versao.situacao}. Próxima: ${prox}.` : `${versao.situacao}${versao.oficial ? ', versão oficial' : ''}.`}</p></div></li> })()}
          {proximo && <li><Icone n="tendencia" /><div><b>Próximo marco: {Math.floor(proximo.t)}</b><p className="muted peq">{proximo.rot}</p></div></li>}
          {ultimaAlteracao && <li><Icone n="escudo" /><div><b>Última alteração</b><p className="muted peq">{usuarios.find((u) => u.id === ultimaAlteracao.usuario)?.nome ?? ultimaAlteracao.usuario}, {dataHora(ultimaAlteracao.em)}</p></div></li>}
        </ul>
      </Cartao>),
    horizonte: (
      <Cartao titulo={`Horizonte de ${anos} ${anos === 1 ? 'ano' : 'anos'}`} sub="Receita e EBITDA por ano. O ano sempre sai da soma dos meses.">
        <Grafico titulo="Receita e EBITDA por ano" tipo="barras" rotulos={rotAnos} altura={250} marcas={marcasAno} formatar={(n) => fmtCompacto(n).v + ' ' + fmtCompacto(n).u}
          series={[{ nome: 'Receita', cor: COR.dest, valores: receita }, { nome: 'EBITDA', cor: COR.ocre, valores: ebitda }]} />
      </Cartao>),
    caixa: (
      <Cartao titulo="Caixa no fim do ano" sub={`Saldo de dezembro nos próximos ${Math.min(10, caixa.length)} anos, contra o caixa mínimo de R$ ${fmtCompacto(plano.premissas.caixaMinimo).v} ${fmtCompacto(plano.premissas.caixaMinimo).u}.`}>
        <Grafico titulo="Saldo final de caixa por ano" rotulos={rotAnos.slice(0, 10)} altura={250} area marcas={marcasAno.filter((m) => m.indice < 10)} formatar={(n) => fmtCompacto(n).v + ' ' + fmtCompacto(n).u}
          series={[{ nome: 'Saldo final', cor: COR.ardosia, valores: caixa.slice(0, 10) }, { nome: 'Caixa mínimo', cor: COR.ocre, valores: caixa.slice(0, 10).map(() => plano.premissas.caixaMinimo), tracejado: true }]} />
      </Cartao>),
    indicadores: (
      <Cartao titulo={`Seus indicadores, ${a0 + ano}`} acoes={<button className="btn peq" onClick={() => irPara('indicadores')}>Gerenciar</button>}>
        {indicadores.length === 0 ? <p className="muted">Crie indicadores por fórmula na tela Indicadores.</p> : (
          <div className="grade g3">{indicadores.map((i) => {
            const v = valorIndicador(i, varsAno)
            return <div key={i.id}><div className="muted peq">{i.nome}</div><div className="num" style={{ fontSize: 24, fontWeight: 600, letterSpacing: '-.02em', color: v !== null && v < 0 ? 'var(--neg)' : undefined }}>{formatarIndicador(i, v, false, true)}</div></div>
          })}</div>)}
      </Cartao>),
  }

  const tag = (v: number | null) => (v !== null && Math.abs(v) >= 0.0005 ? <span className="tag">{v >= 0 ? '+' : '−'}{Math.abs(v * 100).toFixed(1).replace('.', ',')}% no ano</span> : null)

  return (
    <>
      <section className="hero" aria-label="Resumo do ano">
        <div className="hero-topo">
          <div>
            <span className="eyebrow">Olá, {usuario.nome.split(' ')[0]} · {versao.nome} · {versao.situacao}</span>
            <h1 style={{ textWrap: 'balance' }}>{a0 + ano} fecha com EBITDA de R$ {ebi.v} {ebi.u} e caixa de R$ {fmtCompacto(caixa[ano]).v} {fmtCompacto(caixa[ano]).u}</h1>
            <p>{caixa[ano] >= plano.premissas.caixaMinimo ? `O caixa fica R$ ${fmtCompacto(caixa[ano] - plano.premissas.caixaMinimo).v} ${fmtCompacto(caixa[ano] - plano.premissas.caixaMinimo).u} acima do mínimo de R$ ${fmtCompacto(plano.premissas.caixaMinimo).v} ${fmtCompacto(plano.premissas.caixaMinimo).u}.` : 'O caixa fica abaixo do mínimo: veja a captação sugerida.'} Os números são calculados na hora, a partir das premissas da versão.</p>
          </div>
          <div className="hero-acoes">
            <label className="campo" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, color: 'rgba(255,255,255,.8)' }}><span>Ano em foco</span>
              <select className="sel" value={ano} onChange={(e) => setAno(Number(e.target.value))} aria-label="Ano em foco">{rotAnos.map((y, i) => <option key={y} value={i}>{y}</option>)}</select>
            </label>
            <button className="btn" onClick={() => setEditando(true)}>Personalizar painel</button>
          </div>
        </div>
        <div className="hero-kpis">
          <div className="hk"><div className="rot">Receita {a0 + ano}</div><div className="val">R$ {rec.v}<small>{rec.u}</small></div><div className="linha-kpi">{tag(var_(receita))}<span>{fmt(plano.premissas.pracas.reduce((a, x) => a + x.vdm, 0))} veículos por dia</span></div></div>
          <div className="hk"><div className="rot"><Termo texto="EBITDA" /></div><div className="val">R$ {ebi.v}<small>{ebi.u}</small></div><div className="linha-kpi">{tag(var_(ebitda))}<span>o que a operação gera antes de juros e impostos</span></div></div>
          <div className="hk"><div className="rot"><Termo texto="Margem EBITDA" /></div><div className="val">{fmtPct(recLiq[ano] ? ebitda[ano] / recLiq[ano] : null)}</div><div className="linha-kpi"><span>sobre a receita líquida de R$ {fmtCompacto(recLiq[ano]).v} {fmtCompacto(recLiq[ano]).u}</span></div></div>
          <div className="hk"><div className="rot">Resultado líquido</div><div className="val">R$ {liq.v}<small>{liq.u}</small></div><div className="linha-kpi">{tag(var_(liquido))}<span>{fmtPct(receita[ano] ? liquido[ano] / receita[ano] : null)} da receita bruta</span></div></div>
        </div>
      </section>
      {erroPlano && <Aviso tom="neg"><b>As premissas atuais não fecham um cálculo:</b> {erroPlano}. Mostrando o último resultado válido.</Aviso>}
      <div className="painel-grade">
        {cfg.filter((c) => c.visivel).map((c) => {
          const w = WIDGETS.find((x) => x.id === c.id)
          return w ? <div key={c.id} style={{ ['--span' as string]: w.largura }} className="painel-item">{blocos[c.id]}</div> : null
        })}
      </div>
      <Gaveta aberta={editando} aoFechar={() => setEditando(false)} titulo="Personalizar painel">
        <p className="muted">Escolha o que aparece e em que ordem. Fica salvo neste navegador.</p>
        <ul className="lista">
          {cfg.map((c, i) => (
            <li key={c.id} style={{ alignItems: 'center' }}>
              <label className="linha-h" style={{ flex: 1, cursor: 'pointer' }}><input type="checkbox" checked={c.visivel} onChange={(e) => salvar(cfg.map((x) => (x.id === c.id ? { ...x, visivel: e.target.checked } : x)))} />{WIDGETS.find((w) => w.id === c.id)?.rotulo ?? c.id}</label>
              <button className="btn peq" aria-label={`Subir ${c.id}`} disabled={i === 0} onClick={() => mover(i, -1)}><Icone n="cima" tam={14} /></button>
              <button className="btn peq" aria-label={`Descer ${c.id}`} disabled={i === cfg.length - 1} onClick={() => mover(i, 1)}><Icone n="baixo" tam={14} /></button>
            </li>))}
        </ul>
        <button className="btn" onClick={() => salvar(WIDGETS.map((w) => ({ id: w.id, visivel: true })))}>Restaurar o padrão</button>
      </Gaveta>
    </>
  )
}
