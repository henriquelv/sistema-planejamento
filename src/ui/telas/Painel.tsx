import { useMemo, useState, type ReactNode } from 'react'
import { FLUXO_FC, FLUXO_ORC } from './Gestao'
import { Arvore, type No } from '../Arvore'
import { Aviso, Gaveta, Icone, Titulo } from '../comp'
import { COR, Grafico } from '../charts'
import { dataHora, fmt, fmtCompacto, fmtPct, mesCurto } from '../format'
import { useApp, type Tela } from '../store'
import { valorIndicador, variaveisDoAno } from './Indicadores'
import { anosDe } from '../../engine/longoprazo'
import { TOLERANCIA_CHECK } from '../../engine/mensal'
import { pode, tarefasDe } from '../../gestao/gestao'
import { marcosDaConcessao } from '../marcos'

/** `macro`: mostra números dos demonstrativos, só para quem pode consultá-los (RNF-01). */
interface Widget { id: string; rotulo: string; largura: 4 | 6 | 8 | 12; macro?: boolean }
const WIDGETS: Widget[] = [
  { id: 'processo', rotulo: 'Etapas da aprovação', largura: 12 },
  { id: 'arvore', rotulo: 'Da premissa ao caixa', largura: 12, macro: true },
  { id: 'resumo', rotulo: 'Resumo plurianual', largura: 8, macro: true },
  { id: 'situacao', rotulo: 'Situação do plano', largura: 4 },
  { id: 'marcos', rotulo: 'Marcos da concessão', largura: 4 },
  { id: 'mensal', rotulo: 'Receita e EBITDA por mês', largura: 6, macro: true },
  { id: 'caixa', rotulo: 'Caixa no fim de cada ano', largura: 6, macro: true },
]
type Config = { id: string; visivel: boolean }[]
const CHAVE = 'rotta.painel.v3'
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

const dinheiro = (n: number) => { const c = fmtCompacto(n); return c.u === 'mi' ? { v: fmt(n / 1e3, 1), u: 'R$ mi' } : { v: c.v, u: `R$ ${c.u}` } }
const reais = (n: number) => { const d = dinheiro(n); return `R$ ${d.v} ${d.u.replace('R$ ', '')}` }

export function Painel() {
  const { plano, usuario, estado, versao, agora, irPara, erroPlano, usuarios, ccs } = useApp()
  const macro = pode(usuario.perfil, 'consultarDemonstrativos')
  const liberado = (id: string) => macro || !WIDGETS.find((w) => w.id === id)!.macro
  const anos = Math.floor(plano.meses / 12), a0 = plano.premissas.anoInicial
  const [ano, setAno] = useState(0)
  const [cfg, setCfg] = useState<Config>(lerConfig)
  const [editando, setEditando] = useState(false)
  const salvar = (c: Config) => { setCfg(c); localStorage.setItem(CHAVE, JSON.stringify(c)) }
  const mover = (i: number, d: -1 | 1) => { const c = [...cfg]; const j = i + d; if (j < 0 || j >= c.length) return; [c[i], c[j]] = [c[j], c[i]]; salvar(c) }

  const r = plano.resultado, p = plano.premissas
  const soma = (s: number[]) => anosDe(s, 'soma'), ult = (s: number[]) => anosDe(s, 'ultimo')
  const receita = soma(r.dre.DRE100), tributos = soma(r.dre.DRE130), custos = soma(r.dre.DRE200), ebitda = soma(r.dre.DRE910), liquido = soma(r.dre.DRE900), caixa = ult(r.fluxo.saldoFinal)
  const pessoal = soma(r.dre.DRE211), operacao = soma(r.dre.DRE210).map((v, i) => v - pessoal[i]), contratuais = soma(r.dre.DRE220)
  const recLiq = receita.map((v, i) => v - tributos[i])
  const margem = ebitda.map((v, i) => (recLiq[i] ? v / recLiq[i] : 0))
  const pos = (s: number[]) => soma(s).map(Math.abs)
  const invest = pos(r.fluxo.investimentos), irpj = pos(r.fluxo.impostoRendaPago), divid = pos(r.fluxo.dividendosPagos)
  const servico = soma(r.fluxo.juros).map((v, i) => Math.abs(v) + Math.abs(soma(r.fluxo.amortizacao)[i]))
  // Praças em operação em dezembro de cada ano, com o crescimento vegetativo (sem a sazonalidade, que só redistribui entre os meses).
  const vdm = receita.map((_, i) => p.pracas.filter((x) => (!x.inicio || x.inicio <= `${a0 + i}-12`) && (!x.fim || x.fim >= `${a0 + i}-12`)).reduce((t, x) => t + x.vdm, 0) * Math.pow(1 + p.crescimentoVegetativo, i))
  const tarifa = ult(plano.tarifaLeve)

  const checkOk = r.check.every((c) => Math.abs(c) < TOLERANCIA_CHECK)
  const i0 = r.alertasCaixaMinimo.findIndex(Boolean), captAno = soma(r.captacaoAutomatica)
  const tarefas = tarefasDe(estado, usuario, agora())
  const dias = Math.round((Date.parse(estado.calendario.fim) - Date.parse(agora().slice(0, 10))) / 86_400_000)
  const rotAnos = Array.from({ length: anos }, (_, i) => String(a0 + i))
  const mesesAno = Array.from({ length: 12 }, (_, k) => mesCurto(ano * 12 + k, a0))
  const varsAno = useMemo(() => variaveisDoAno(plano, ano), [plano, ano])
  const ultima = [...estado.auditoria].reverse().find((x) => !x.registro.startsWith('comentario'))
  const etapas = versao.tipo === 'forecast' ? FLUXO_FC : FLUXO_ORC, etapa = etapas.indexOf(versao.situacao)

  const no = (id: string, rotulo: string, s: number[], tela: Tela, col: number, lin: number, para?: string, extra?: Partial<No>): No => {
    const d = dinheiro(s[ano])
    return { id, rotulo, valor: d.v, unidade: d.u, variacao: ano > 0 && s[ano - 1] ? s[ano] / s[ano - 1] - 1 : null, serie: s.slice(ano, ano + 6), tela, col, lin, para, ...extra }
  }
  const nos: No[] = [
    no('trafego', 'Tráfego', vdm, 'premissas', 0, 0, 'receita', { valor: fmt(vdm[ano]), unidade: 'veíc./dia' }),
    no('tarifa', 'Tarifa leve', tarifa, 'premissas', 0, 1, 'receita', { valor: fmt(tarifa[ano], 2), unidade: 'R$ em dez' }),
    no('pessoal', 'Folha', pessoal, 'folha', 0, 3, 'custos', { saida: true }),
    no('operacao', 'Opex', operacao, 'opex', 0, 4, 'custos', { saida: true }),
    no('contratuais', 'Custos contratuais', contratuais, 'opex', 0, 5, 'custos', { saida: true }),
    no('receita', 'Receita bruta', receita, 'receita', 1, 0.5, 'ebitda'),
    no('tributos', 'Tributos', tributos, 'dre', 1, 2, 'ebitda', { saida: true }),
    no('custos', 'Custos', custos, 'mapa', 1, 4, 'ebitda', { saida: true }),
    no('ebitda', 'EBITDA', ebitda, 'dre', 2, 2, 'caixa'),
    no('ir', 'IR e CSLL pagos', irpj, 'fluxo', 3, 0.5, 'caixa', { saida: true }),
    no('invest', 'Investimentos', invest, 'capex', 3, 3, 'caixa', { saida: true }),
    no('servico', 'Juros e amortização', servico, 'divida', 3, 4, 'caixa', { saida: true }),
    no('divid', 'Dividendos', divid, 'fluxo', 3, 5, 'caixa', { saida: true }),
    no('caixa', 'Caixa em dezembro', caixa, 'fluxo', 4, 2),
  ]

  const linhasResumo: { r: string; s: number[]; pct?: boolean; forte?: boolean; tela: Tela }[] = [
    { r: 'Receita bruta', s: receita, tela: 'receita' }, { r: 'Tributos sobre a receita', s: tributos.map((v) => -v), tela: 'dre' }, { r: 'Receita líquida', s: recLiq, forte: true, tela: 'dre' },
    { r: 'Custos', s: custos.map((v) => -v), tela: 'mapa' }, { r: 'EBITDA', s: ebitda, forte: true, tela: 'dre' }, { r: 'Margem EBITDA', s: margem, pct: true, tela: 'dre' },
    { r: 'Resultado líquido', s: liquido, forte: true, tela: 'dre' }, { r: 'Investimentos', s: invest.map((v) => -v), tela: 'capex' }, { r: 'Captação sugerida', s: captAno, tela: 'divida' }, { r: 'Caixa em dezembro', s: caixa, forte: true, tela: 'fluxo' },
    ...(p.indicadores ?? []).filter((x) => x.formato === 'pct').map((x) => ({ r: x.nome, s: rotAnos.map((_, i) => valorIndicador(x, i === ano ? varsAno : variaveisDoAno(plano, i)) ?? 0), pct: true, tela: 'indicadores' as Tela })),
  ]
  const nAnos = Math.min(8, anos - ano)

  const blocos: Record<string, ReactNode> = {
    processo: (
      <section className="bloco processo" aria-label="Etapas da aprovação">
        <ol>{etapas.map((e, i) => <li key={e} className={i < etapa ? 'feita' : i === etapa ? 'atual' : ''} aria-current={i === etapa ? 'step' : undefined}><span>{i < etapa ? <Icone n="ok" tam={13} /> : i + 1}</span>{e}</li>)}</ol>
        <button className={`btn ${tarefas.length ? 'prim' : ''}`} onClick={() => irPara('versoes')}>{tarefas.length ? `Resolver ${tarefas.length} ${tarefas.length === 1 ? 'pendência' : 'pendências'}` : 'Abrir aprovações'}</button>
      </section>),
    arvore: (
      <section className="bloco"><header><h2>Da premissa ao caixa, {a0 + ano}</h2><span className="muted">{ano > 0 && `Variação contra ${a0 + ano - 1}. `}Barras: {a0 + ano} a {a0 + Math.min(anos - 1, ano + 5)}. Clique para abrir a tela.</span></header>
        <Arvore nos={nos} irPara={irPara} rotulosSerie={rotAnos.slice(ano, ano + 6)} /></section>),
    resumo: (
      <section className="bloco"><header><h2>Resumo plurianual</h2><span className="muted">R$ mil</span></header>
        <div className="grade-rolagem"><table className="g g-fixa" aria-label="Resumo plurianual">
          <thead><tr><th scope="col">Linha</th>{rotAnos.slice(ano, ano + nAnos).map((y) => <th key={y} scope="col" data-tipo="orcado">{y}</th>)}</tr></thead>
          <tbody>{linhasResumo.map((l) => <tr key={l.r} className={l.forte ? 'g-forte' : ''}><th scope="row"><button type="button" className="g-link" onClick={() => irPara(l.tela)}>{l.r}</button></th>{l.s.slice(ano, ano + nAnos).map((v, i) => <td key={i} className={v < 0 && l.forte ? 'g-neg' : ''}>{l.pct ? fmtPct(v) : fmt(v)}</td>)}</tr>)}</tbody>
        </table></div></section>),
    situacao: (
      <section className="bloco"><header><h2>Situação do plano</h2></header>
        <dl className="pares situ">
          <div><dt><Icone n={checkOk ? 'ok' : 'alerta'} tam={16} />Balanço {checkOk ? 'fecha' : 'não fecha'}</dt><dd>{checkOk ? `Ativo e passivo iguais nos ${plano.meses} meses.` : 'Há meses com diferença.'}</dd></div>
          {macro && <div className={i0 < 0 ? '' : 'atencao'}><dt><Icone n={i0 < 0 ? 'ok' : 'alerta'} tam={16} />Caixa mínimo</dt><dd>{i0 < 0 ? `Sempre acima de R$ ${fmt(p.caixaMinimo)} mil` : `Captação de ${reais(captAno[Math.floor(i0 / 12)])} em ${a0 + Math.floor(i0 / 12)}`}</dd></div>}
          <div className={dias < 0 ? 'atencao' : ''}><dt><Icone n={dias < 0 ? 'alerta' : 'ok'} tam={16} />Calendário</dt><dd>{dias >= 0 ? `${dias} ${dias === 1 ? 'dia' : 'dias'}, até ${estado.calendario.fim.split('-').reverse().join('/')}` : 'Encerrado'}</dd></div>
          <div><dt><Icone n="usuario" tam={16} />Suas pendências</dt><dd>{tarefas.length || 'Nenhuma'}</dd></div>
          <div><dt><Icone n="versoes" tam={16} />Última alteração</dt><dd>{ultima ? `${usuarios.find((u) => u.id === ultima.usuario)?.nome ?? ultima.usuario}, ${dataHora(ultima.em)}` : 'Nenhuma'}</dd></div>
        </dl></section>),
    mensal: (
      <section className="bloco"><header><h2>Receita e EBITDA, {a0 + ano}</h2><span className="muted">R$ mil</span></header>
        <Grafico titulo="Receita e EBITDA por mês" tipo="barras" rotulos={mesesAno} altura={200} series={[{ nome: 'Receita', cor: COR.dest, valores: r.dre.DRE100.slice(ano * 12, ano * 12 + 12) }, { nome: 'EBITDA', cor: COR.ocre, valores: r.dre.DRE910.slice(ano * 12, ano * 12 + 12) }]} /></section>),
    caixa: (
      <section className="bloco"><header><h2>Caixa em dezembro</h2><span className="muted">R$</span></header>
        <Grafico titulo="Saldo final de caixa por ano" rotulos={rotAnos.slice(ano, ano + 10)} altura={200} formatar={(n) => `${fmtCompacto(n).v} ${fmtCompacto(n).u}`}
          series={[{ nome: 'Caixa', cor: COR.dest, valores: caixa.slice(ano, ano + 10) }, { nome: 'Mínimo', cor: COR.ardosia, valores: caixa.slice(ano, ano + 10).map(() => p.caixaMinimo), tracejado: true }]} /></section>),
    marcos: (
      <section className="bloco"><header><h2>Marcos da concessão</h2></header>
        <dl className="pares marcos">{marcosDaConcessao(plano).map((m) => <div key={m.rot} className={Math.floor(m.t) < a0 + ano ? 'passado' : ''}><dt>{Math.floor(m.t)}</dt><dd>{m.rot}</dd></div>)}</dl></section>),
  }

  return (
    <>
      <Titulo titulo="Visão geral" fatos={!macro ? [{ r: 'Custos dos seus centros de custo', v: reais(plano.detalheCustos.filter((d) => ccs.includes(d.cc)).reduce((t, d) => t + d.valores.slice(ano * 12, ano * 12 + 12).reduce((x, y) => x + y, 0), 0)) }] : [
        { r: 'Receita bruta', v: reais(receita[ano]) }, { r: 'EBITDA', v: reais(ebitda[ano]) }, { r: 'Margem EBITDA', v: fmtPct(margem[ano]) },
        { r: 'Resultado líquido', v: reais(liquido[ano]) }, { r: 'Caixa em dezembro', v: reais(caixa[ano]) },
      ]} acoes={<><label className="ferr-campo"><span>Ano</span><select className="sel" value={ano} onChange={(e) => setAno(Number(e.target.value))}>{rotAnos.map((y, i) => <option key={y} value={i}>{y}</option>)}</select></label>
        <button className="btn" onClick={() => setEditando(true)}>Personalizar</button></>} />
      {erroPlano && <Aviso tom="neg"><b>As premissas atuais não fecham um cálculo:</b> {erroPlano}. Mostrando o último resultado válido.</Aviso>}
      <div className="painel-grade">
        {cfg.filter((c) => c.visivel && liberado(c.id)).map((c) => <div key={c.id} data-id={c.id} style={{ ['--span' as string]: WIDGETS.find((x) => x.id === c.id)!.largura }} className="painel-item">{blocos[c.id]}</div>)}
      </div>
      <Gaveta aberta={editando} aoFechar={() => setEditando(false)} titulo="Personalizar painel">
        <p className="muted">Escolha o que aparece e em que ordem. Fica salvo neste navegador.</p>
        <ul className="lista">
          {cfg.map((c, i) => liberado(c.id) && (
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
