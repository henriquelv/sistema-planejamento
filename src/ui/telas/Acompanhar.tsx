import { reais } from '../alertas'
import { useDeferredValue, useMemo, useState } from 'react'
import { Aviso, Cabecalho, Cartao, Icone, Seletor, useVisao } from '../comp'
import { COR, Grafico } from '../charts'
import { CampoNum, useEditor } from '../campos'
import { Grade, type LinhaGrade } from '../Grade'
import { Arvore } from '../Arvore'
import { Cascata } from '../cascata'
import { Blocos } from '../Desenhos'
import { fechar, janela, nosDoPlano, ponteEbitda } from '../pontes'
import { fmt, fmtCompacto, fmtPct, mesCurto, nomeMes } from '../format'
import { baixarXlsx } from '../../exportar/baixar'
import { BALANCO, DRE, FLUXO, serieMensal, type LinhaRel } from '../relatorio'
import { useApp } from '../store'
import { anosDe } from '../../engine/longoprazo'
import { consolidar } from '../../engine/consolidacao'
import { variacao } from '../../engine/forecast'
import { TOLERANCIA_CHECK } from '../../engine/mensal'
import { justificar, pode, versaoDeSimulacao } from '../../gestao/gestao'
import { COLIGADA_DEMO, premissasServicos } from '../../dominio/demo'
import { calcularPlano, type Plano } from '../../dominio/plano'
import { aplicarCenario, NEUTRO } from '../../dominio/cenario'
import { preverIntegrado } from '../../dominio/projecao'
import { NOME_CC } from '../../dominio/usuarios'

const acha = (cod: string): LinhaRel => [...DRE, ...FLUXO, ...BALANCO].find((l) => l.cod === cod)!
const soma = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0)

function Var({ v, custo, limite = 0 }: { v: ReturnType<typeof variacao>; custo?: boolean; limite?: number }) {
  if (Math.abs(v.absoluta) < 0.5) return <span className="var">sem variação</span>
  const bom = custo ? v.absoluta <= 0 : v.absoluta >= 0
  const relevante = v.percentual === null || Math.abs(v.percentual) >= limite
  return <span className={`var ${relevante ? (bom ? 'pos' : 'neg') : ''}`}>{v.absoluta >= 0 ? '+' : ''}{fmt(v.absoluta)} <small>({v.percentual !== null && v.percentual > 0 ? '+' : ''}{fmtPct(v.percentual)})</small></span>
}

export function TelaOrcadoReal() {
  const { plano, real, mesCorte, ccs, usuario, versao, estado, agir } = useApp()
  const [limite, setLimite] = useState(0.05)
  const [mes, setMes] = useState(mesCorte - 1)
  const [soPendentes, setSoPendentes] = useState(true) // primeiro o que pede ação
  const [comMes, setComMes] = useState(false)
  const a0 = plano.premissas.anoInicial
  const macro = pode(usuario.perfil, 'consultarDemonstrativos')
  const linhas = ['DRE100', 'DRE130', 'DRE200', 'DRE910', 'DRE300', 'DRE400', 'DRE700', 'DRE900', 'saldoFinal', 'ativoTotal'].map(acha)
  const custo = new Set(['DRE130', 'DRE200', 'DRE300'])
  const calc = (l: LinhaRel, p: Plano) => {
    const s = serieMensal(p, l)
    return { m: s[mes], ac: l.anual === 'soma' ? soma(s.slice(0, mes + 1)) : s[mes] }
  }
  const eo = calc(acha('DRE910'), plano), er = calc(acha('DRE910'), real)
  const dEb = variacao(er.ac, eo.ac)
  const justDe = (conta: string) => [...estado.auditoria].reverse().find((r) => r.registro === `variacao:${versao.id}:${conta}`)?.novo ?? ''
  const relevancia = (d: { conta: string; valores: number[] }) => { const r = real.detalheCustos.find((x) => x.conta === d.conta); const oa = soma(d.valores.slice(0, mes + 1)); const ra = soma((r?.valores ?? []).slice(0, mes + 1)); return Math.abs(variacao(ra, oa).percentual ?? 0) }
  const desp = plano.detalheCustos.filter((d) => d.rubrica !== 'DRE211' && !d.intercompany && ccs.includes(d.cc)).sort((a, b) => relevancia(b) - relevancia(a))
  const exigem = desp.filter((d) => relevancia(d) >= limite), mostrar = soPendentes && exigem.length ? exigem : desp
  const realPorConta = new Map(real.detalheCustos.map((d) => [d.conta, d]))
  const [vis, abas, abrirVisao] = useVisao('orcadoreal', [['porque', 'Por que mudou'], ['linhas', 'Demonstrativos'], ['contas', 'Contas']])
  return (
    <>
      <Cabecalho abas={macro && abas} titulo="Orçado x real" destaque={!macro ? `Até ${mesCurto(mes, a0)}, ${exigem.length} de ${desp.length} contas suas pedem justificativa.` : Math.abs(dEb.absoluta) < 0.5 ? `Até ${mesCurto(mes, a0)}, o EBITDA acumulado está igual ao orçado.` : `Até ${mesCurto(mes, a0)}, o EBITDA acumulado ficou R$ ${fmtCompacto(Math.abs(dEb.absoluta)).v} ${fmtCompacto(Math.abs(dEb.absoluta)).u} ${dEb.absoluta < 0 ? 'abaixo' : 'acima'} do orçado (${fmtPct(dEb.percentual)}).`} texto={`Comparação do mês e do acumulado até o mês de corte (${nomeMes(mesCorte - 1)} de ${a0}). Realizado simulado nesta demonstração.`}
        acoes={<><CampoNum rotulo="Destacar variação acima de" valor={limite} escala={100} sufixo="%" dec={0} min={0} max={5} onChange={setLimite} /><label className="campo"><span className="rotulo" style={{ minHeight: 0 }}>Mês</span><Seletor value={mes} onChange={(e) => setMes(Number(e.target.value))}>{Array.from({ length: mesCorte }, (_, i) => <option key={i} value={i}>{mesCurto(i, a0)}</option>)}</Seletor></label></>} />
      {macro ? (
        <>
        {vis === 'porque' && <Cartao titulo={`Por que o EBITDA mudou, até ${mesCurto(mes, a0)}`} sub="Do orçado ao real no acumulado do ano. Cada degrau é o efeito de uma linha."><Cascata titulo={`EBITDA acumulado até ${mesCurto(mes, a0)}, do orçado ao real`} etapas={ponteEbitda(plano, real, 0, mes + 1, 'EBITDA orçado', 'EBITDA real')} altura={300} cheia={250} aproximar julgar aoAbrir={() => abrirVisao('linhas')} /></Cartao>}
        {vis === 'linhas' && <Cartao titulo="DRE, Fluxo e Balanço" sub="Variação = real menos orçado. O percentual usa o valor absoluto do orçado; sem orçado, fica vazio. R$ mil." acoes={<button className="btn peq so-celular" aria-pressed={comMes} onClick={() => setComMes(!comMes)}>{comMes ? 'Só o acumulado' : 'Mostrar o mês'}</button>}>
          <div className="rolagem livre"><table className={`tab empilha mes-acum ${comMes ? '' : 'so-acum'}`}>
            <thead><tr><th>Linha</th><th data-tipo="orcado">Orçado do mês</th><th data-tipo="real">Real do mês</th><th>Variação</th><th data-tipo="orcado">Orçado acumulado</th><th data-tipo="real">Real acumulado</th><th>Variação acumulada</th></tr></thead>
            <tbody>{linhas.map((l) => {
              const o = calc(l, plano), r = calc(l, real)
              return <tr key={l.cod} className={['DRE400', 'DRE910', 'DRE900'].includes(l.cod) ? 'tot' : ''}><td>{l.rotulo}</td><td data-r="Orçado do mês">{fmt(o.m)}</td><td data-r="Real do mês">{fmt(r.m)}</td><td data-r="Variação do mês"><Var v={variacao(r.m, o.m)} custo={custo.has(l.cod)} limite={limite} /></td>{l.anual === 'soma' ? <><td data-r="Orçado acumulado">{fmt(o.ac)}</td><td data-r="Real acumulado">{fmt(r.ac)}</td><td data-r="Variação acumulada"><Var v={variacao(r.ac, o.ac)} custo={custo.has(l.cod)} limite={limite} /></td></> : <td colSpan={3} className="muted peq nao-acum" style={{ textAlign: 'center' }}>saldo no fim do mês, não se acumula</td>}</tr>
            })}</tbody></table></div>
        </Cartao>}
        </>
      ) : <Aviso>O perfil {usuario.perfil === 'areas' ? 'de área de negócio' : usuario.perfil} não consulta os demonstrativos. Abaixo estão as despesas dos seus centros de custo.</Aviso>}
      {(!macro || vis === 'contas') && <Cartao titulo="Despesas operacionais por centro de custo e conta" sub={(() => { const exige = exigem, feitas = exige.filter((d) => justDe(d.conta)).length
        return exige.length ? `Detalhe até a conta e o CC sob sua responsabilidade. ${feitas} de ${exige.length} ${exige.length === 1 ? 'variação justificada' : 'variações justificadas'}.` : 'Detalhe até a conta e o CC sob sua responsabilidade. Nenhuma variação exige justificativa neste mês.' })() + ` Pede justificativa a conta cuja variação acumulada chega a ${fmtPct(limite, 0)}.`}
        acoes={<><button className="btn peq so-celular" aria-pressed={comMes} onClick={() => setComMes(!comMes)}>{comMes ? 'Só o acumulado' : 'Mostrar o mês'}</button>{exigem.length > 0 && <div className="abas" role="group" aria-label="Contas"><button aria-pressed={soPendentes} onClick={() => setSoPendentes(true)}>Pedem justificativa ({exigem.length})</button><button aria-pressed={!soPendentes} onClick={() => setSoPendentes(false)}>Todas ({desp.length})</button></div>}</>}>
        <div className="rolagem livre"><table className={`tab empilha ${comMes ? '' : 'so-acum'}`}>
          <thead><tr><th>CC · Conta</th><th data-tipo="orcado">Orçado do mês</th><th data-tipo="real">Real do mês</th><th>Variação</th><th>Variação acumulada</th><th className="just" style={{ textAlign: 'left' }}>Justificativa da variação</th></tr></thead>
          <tbody>{mostrar.map((d) => {
            const r = realPorConta.get(d.conta)
            const o = d.valores[mes], rv = r?.valores[mes] ?? 0
            const oa = soma(d.valores.slice(0, mes + 1)), ra = soma((r?.valores ?? []).slice(0, mes + 1))
            return (
              <tr key={d.conta}><td title={d.nome}>{d.cc} · {d.nome}</td><td data-r="Orçado do mês">{fmt(o)}</td><td data-r="Real do mês">{fmt(rv)}</td><td data-r="Variação do mês"><Var v={variacao(rv, o)} custo limite={limite} /></td><td data-r="Variação acumulada"><Var v={variacao(ra, oa)} custo limite={limite} /></td>
                <td className="just" style={{ textAlign: 'left' }}>{relevancia(d) < limite && !justDe(d.conta) ? <span className="muted peq">não exige</span> : <input className="cel-in" style={{ width: 220, textAlign: 'left', borderBottomColor: 'var(--borda-ctl)' }} defaultValue={justDe(d.conta)} placeholder="Explique a variação" aria-label={`Justificativa da variação de ${d.nome}`}
                  onBlur={(e) => { if (e.target.value !== justDe(d.conta)) agir((st, agora) => justificar(st, versao.id, usuario, d.cc, { agora, registro: `variacao:${versao.id}:${d.conta}`, novo: e.target.value }), 'Justificativa registrada.') }} />}
                  {relevancia(d) >= limite && (justDe(d.conta) ? <span className="estado-just ok"><Icone n="ok" tam={14} />justificada</span> : <span className="estado-just">pendente</span>)}</td></tr>)
          })}</tbody></table></div>
        {desp.length === 0 && <p className="muted" style={{ padding: 12 }}>Nenhuma conta nos seus centros de custo.</p>}
      </Cartao>}
    </>
  )
}

const METRICAS = [
  { id: 'DRE100', rot: 'Receita' }, { id: 'DRE910', rot: 'EBITDA' }, { id: 'DRE900', rot: 'Resultado líquido' },
  { id: 'saldoFinal', rot: 'Saldo final de caixa' }, { id: 'ativoTotal', rot: 'Total do ativo' },
]

/** Direcionadores que a Controladoria revê; o resto dos demonstrativos é recalculado. */
const linhasPrevisao = (f: Plano) => [
  { id: 'pedagio', nome: 'Receita de pedágio', pai: 'g-receita', valores: f.resultado.dre.DRE111.map((v, i) => v + f.resultado.dre.DRE112[i]) },
  { id: 'acessoria', nome: 'Receitas acessórias', pai: 'g-receita', valores: f.resultado.dre.DRE113 },
  ...[...new Set(f.detalheCustos.map((d) => d.rubrica))].sort().map((c) => ({ id: c as string, nome: acha(c).rotulo, pai: 'g-custos', valores: f.resultado.dre[c] })),
  { id: 'capex', nome: 'Desembolso das obras', pai: 'g-invest', valores: f.entrada.capex },
]
const GRUPOS_PREV = [['g-receita', 'Receita'], ['g-custos', 'Custos'], ['g-invest', 'Investimentos']] as const

export function TelaForecast() {
  const [vis, abas] = useVisao('forecast', [['grafico', 'Gráfico'], ['rever', 'Rever'], ['efeito', 'O que muda']])
  const { plano, real, mesCorte, avisar } = useApp()
  const { alterar, podeEditar } = useEditor()
  const a0 = plano.premissas.anoInicial
  const [metrica, setMetrica] = useState('DRE910')
  const [recolhidos, setRecolhidos] = useState<Set<string>>(new Set())
  const revisao = plano.premissas.revisaoPrevisao
  const { semRevisao, prev } = useMemo(() => {
    const semRevisao = preverIntegrado(plano, real, mesCorte)
    // O corte avança com o tempo: revisão de mês que já virou realizado deixa de valer.
    const viva = Object.fromEntries(Object.entries(revisao ?? {}).map(([k, s]) => [k, s.map((v, i) => (i < mesCorte ? null : v))]))
    return { semRevisao, prev: Object.values(viva).some((s) => s.some((v) => v !== null)) ? preverIntegrado(plano, real, mesCorte, viva) : semRevisao }
  }, [plano, real, mesCorte, revisao])
  const n = prev.meses, l = acha(metrica)
  const serie = (p: Plano) => serieMensal(p, l).slice(0, n)
  const tot = (s: readonly number[]) => (l.anual === 'soma' ? soma(s.slice(0, 12)) : s[11])
  const orc = serie(plano), fc = serie(prev), orcAno = tot(orc), semAno = tot(serie(semRevisao)), fcAno = tot(fc), dif = fcAno - orcAno
  const rotulos = Array.from({ length: n }, (_, i) => mesCurto(i, a0))
  const direc = linhasPrevisao(prev)
  const nRev = Object.values(revisao ?? {}).reduce((t, s) => t + s.filter((v, i) => i >= mesCorte && v !== null).length, 0)
  const lancar = (id: string, valores: Record<number, number | undefined>) => {
    const meses = Object.keys(valores).map(Number).filter((i) => i >= mesCorte)
    if (!meses.length) { avisar('recusa', 'Mês realizado não pode ser revisto na previsão.'); return false }
    const nome = direc.find((d) => d.id === id)!.nome
    return alterar(`Previsão, ${nome}`, (p) => {
      const s = Array.from({ length: 24 }, (_, i) => p.revisaoPrevisao?.[id]?.[i] ?? null)
      meses.forEach((i) => { s[i] = valores[i] ?? null })
      p.revisaoPrevisao = { ...p.revisaoPrevisao, [id]: s }
    }, '', meses.map((i) => `${rotulos[i]}: ${valores[i] === undefined ? 'volta ao orçado' : fmt(valores[i])}`).join('; '))
  }
  const linha = (id: string, nome: string, valores: number[], extra: Partial<LinhaGrade> = {}): LinhaGrade => ({ id, codigo: '', nome, valores, total: soma(valores.slice(0, 12)), ...extra })
  const linhas: LinhaGrade[] = GRUPOS_PREV.flatMap(([g, rot]) => {
    const itens = direc.filter((d) => d.pai === g)
    return [linha(g, rot, Array.from({ length: n }, (_, i) => soma(itens.map((d) => d.valores[i]))), { grupo: true }), ...itens.map((d) => linha(d.id, d.nome, d.valores, {
      pai: g, estado: podeEditar ? (i: number) => (i < mesCorte ? 'regra' : (revisao?.[d.id]?.[i] ?? null) !== null ? 'alterada' : 'editavel') : undefined,
    }))]
  })
  const resultados = ['DRE100', 'DRE130', 'DRE200', 'DRE910', 'DRE900', 'geracaoDeCaixa', 'saldoFinal', 'ativoTotal'].map(acha)
  const fecha = prev.resultado.check.every((c) => Math.abs(c) < TOLERANCIA_CHECK)
  const exportar = () => baixarXlsx('previsao.xlsx', [{ nome: 'Previsão', linhas: [
    ['Linha', `Total ${a0}`, ...rotulos.map((r, i) => `${r} ${i < mesCorte ? 'real' : 'previsão'}`)],
    ...linhas.map((x) => [x.nome, x.total, ...x.valores]), ...resultados.map((r) => { const s = serieMensal(prev, r); return [r.rotulo, r.anual === 'soma' ? soma(s.slice(0, 12)) : s[11], ...s] }),
  ] }])
  const d = fmtCompacto(Math.abs(dif))
  return (
    <>
      <Cabecalho abas={abas} titulo="Previsão" destaque={Math.abs(dif) < 0.5 ? `${l.rotulo} de ${a0}: a previsão está igual ao orçado.` : `${l.rotulo} de ${a0}: a previsão fica R$ ${d.v} ${d.u} ${dif < 0 ? 'abaixo' : 'acima'} do orçado (${fmtPct(variacao(fcAno, orcAno).percentual)}).`}
        texto={`Realizado até ${nomeMes(mesCorte - 1)} de ${a0} e projeção até ${rotulos[n - 1]}. Reveja receita, custos ou investimentos: tributos, juros, imposto de renda, caixa e balanço são recalculados juntos.`}
        acoes={<><button className="btn" disabled={!nRev || !podeEditar} onClick={() => alterar('Previsão, todas as revisões', (p) => { delete p.revisaoPrevisao }, `${nRev} meses revistos`, 'volta ao orçado')}>Descartar revisões</button><button className="btn" onClick={exportar}><Icone n="baixar" tam={15} />Excel (.xlsx)</button></>} />
      {vis === 'grafico' && <>
      <div className="abas" role="group" aria-label="Indicador">{METRICAS.map((m) => <button key={m.id} aria-pressed={metrica === m.id} onClick={() => setMetrica(m.id)}>{m.rot}</button>)}</div>
      <div className="grade g57">
        <Cartao titulo={`Do orçado à previsão, ${a0}`} sub={`${l.rotulo}${l.anual === 'soma' ? '' : ' em dezembro'}: o que já aconteceu e o que foi revisto.`}>
          <Cascata titulo={`${l.rotulo} de ${a0}, do orçado à previsão`} altura={230} aproximar etapas={fechar({ rotulo: `Orçado ${a0}`, valor: orcAno }, [{ rotulo: `Realizado até ${mesCurto(mesCorte - 1, a0)}`, valor: semAno - orcAno }, { rotulo: 'Revisão da projeção', valor: fcAno - semAno }], { rotulo: `Previsão ${a0}`, valor: fcAno })} /></Cartao>
        <Cartao titulo="Orçado e previsão" sub="R$ mil. À esquerda do corte, o realizado; à direita, a projeção.">
          <Grafico titulo={`${l.rotulo}, orçado e previsão`} rotulos={rotulos} altura={230} cheia={430} zeroBase={false} marcas={[{ indice: mesCorte - 1, rotulo: 'Corte' }]} series={[{ nome: 'Orçado', cor: COR.ardosia, valores: orc, tracejado: true }, { nome: 'Previsão', cor: COR.dest, valores: fc }]} />
        </Cartao>
      </div>
      </>}
      {vis === 'rever' && <>
      <Cartao titulo="Rever a projeção" acoes={nRev > 0 && <span className="chip alerta">{nRev} {nRev === 1 ? 'mês revisto' : 'meses revistos'}</span>} sub={podeEditar ? `Digite ou cole do Excel nos meses de previsão. Apagar a célula volta ao orçado.` : 'A Controladoria revê a projeção. R$ mil.'}>
        <Grade rotulo="Direcionadores da previsão, em R$ mil" linhas={linhas} recolhidos={recolhidos} aoRecolher={(id) => setRecolhidos((r) => { const x = new Set(r); if (!x.delete(id)) x.add(id); return x })}
          cabecalhoNome="Linha" cabecalhoTotal={`Total ${a0}`} tipoTotal="previsao" colunas={rotulos.map((r, i) => ({ rotulo: r, tipo: i < mesCorte ? 'real' : 'previsao' }))} aoLancar={lancar}
          legenda={<><span><i className="l-editavel" />Pode rever</span><span><i className="l-alterada" />Revisto</span><span><i className="l-regra" />Realizado, bloqueado</span></>} />
      </Cartao>
      </>}
      {vis === 'efeito' && <>
      <Cartao titulo="O que a previsão muda" sub="R$ mil. Os três demonstrativos com o realizado e a projeção revista." acoes={<span className={`chip ${fecha ? 'ok' : 'neg'}`}>{fecha ? 'Balanço fecha' : 'Balanço não fecha'}</span>}>
        <p className="dica-rolagem">Role ou deslize a tabela para o lado para ver os outros meses.</p>
        <div className="rolagem livre"><table className="tab">
          <thead><tr><th>Linha</th><th className="ano">Previsão {a0}</th><th data-tipo="orcado">Orçado {a0}</th><th>Variação</th>{rotulos.map((r, i) => <th key={r} data-tipo={i < mesCorte ? 'real' : 'previsao'}>{r}</th>)}</tr></thead>
          <tbody>{resultados.map((x) => {
            const s = serieMensal(prev, x), o = serieMensal(plano, x), t = (y: number[]) => (x.anual === 'soma' ? soma(y.slice(0, 12)) : y[11])
            return <tr key={x.cod} className={['DRE910', 'DRE900', 'saldoFinal'].includes(x.cod) ? 'tot' : ''}><td>{x.rotulo}</td><td className="ano">{fmt(t(s))}</td><td>{fmt(t(o))}</td><td><Var v={variacao(t(s), t(o))} custo={x.cod === 'DRE130' || x.cod === 'DRE200'} /></td>{s.map((v, i) => <td key={i} className={i === mesCorte ? 'corte' : ''}>{fmt(v)}</td>)}</tr>
          })}</tbody></table></div>
      </Cartao>
      </>}
    </>
  )
}

export function TelaMapa() {
  const [vis, abas] = useVisao('mapa', [['mapa', 'Mapa'], ['tabela', 'Tabela']])
  const { plano, ccs, usuario } = useApp()
  const a0 = plano.premissas.anoInicial
  const anos = Math.floor(plano.meses / 12)
  const [ano, setAno] = useState(0)
  const [rub, setRub] = useState('todas')
  const verTudo = usuario.perfil === 'controladoria' || usuario.perfil === 'diretoria' || usuario.perfil === 'conselho'
  const linhas = plano.detalheCustos.filter((d) => (verTudo || ccs.includes(d.cc)) && (rub === 'todas' || d.rubrica === rub))
    .map((d) => ({ ...d, mes: d.valores.slice(ano * 12, ano * 12 + 12) }))
    .sort((x, y) => soma(y.mes) - soma(x.mes)) // maior peso primeiro, como a barra sugere
  const totMes = Array.from({ length: 12 }, (_, i) => soma(linhas.map((d) => d.mes[i])))
  const total = soma(totMes)
  const maior = Math.max(1, ...linhas.map((d) => soma(d.mes)))
  const rubricas = [...new Set(plano.detalheCustos.map((d) => d.rubrica))]
  const exportar = () => baixarXlsx('mapa-de-custos.xlsx', [{ nome: 'Mapa de custos', linhas: [
    ['CC', 'Conta', 'Rubrica', ...Array.from({ length: 12 }, (_, i) => mesCurto(ano * 12 + i, a0)), 'Total'],
    ...linhas.map((d) => [d.cc, d.nome, d.rubrica, ...d.mes, soma(d.mes)]),
  ] }])
  return (
    <>
      <Cabecalho abas={abas} titulo="Mapa de custos" destaque={linhas.length ? `${a0 + ano}: custos e despesas de R$ ${fmtCompacto(total).v} ${fmtCompacto(total).u}; a maior linha é ${linhas[0].nome} de ${NOME_CC[linhas[0].cc] ?? linhas[0].cc} (${linhas[0].cc}), com ${fmtPct(soma(linhas[0].mes) / (total || 1), 0)} do total.` : undefined} texto="Custos e despesas operacionais por centro de custo e conta, mês a mês. A barra mostra o peso de cada linha no total do ano. Você só vê os centros de custo sob sua responsabilidade."
        acoes={<>
          <label className="campo-inline">Ano <Seletor className="sel" value={ano} onChange={(e) => setAno(Number(e.target.value))}>{Array.from({ length: anos }, (_, i) => <option key={i} value={i}>{a0 + i}</option>)}</Seletor></label>
          <label className="campo-inline">Rubrica <Seletor className="sel" value={rub} onChange={(e) => setRub(e.target.value)}><option value="todas">Todas</option>{rubricas.map((r) => <option key={r} value={r}>{DRE.find((l) => l.cod === r)?.rotulo ?? r}</option>)}</Seletor></label>
          <button className="btn" onClick={exportar}><Icone n="baixar" tam={15} />Excel (.xlsx)</button></>} />
      {vis === 'mapa' && <>
      {linhas.length > 0 && <Cartao titulo={`Onde está o custo, ${a0 + ano}`} sub="A largura é o peso do centro de custo; a altura, o peso da conta dentro dele. R$ mil."><Blocos titulo={`Custos de ${a0 + ano} por centro de custo e conta`} grupos={[...new Set(linhas.map((d) => d.cc))].map((cc) => ({ rotulo: `${cc} ${NOME_CC[cc] ?? ''}`, itens: linhas.filter((d) => d.cc === cc).map((d) => ({ rotulo: d.nome, valor: soma(d.mes) })) })).sort((x, y) => soma(y.itens.map((i) => i.valor)) - soma(x.itens.map((i) => i.valor)))} /></Cartao>}
      </>}
      {vis === 'tabela' && <>
      <Cartao titulo={`Custos e despesas de ${a0 + ano}`} sub={`R$ mil, do maior para o menor total do ano.${linhas.length > 5 && total ? ` As 5 maiores linhas somam ${fmtPct(soma(linhas.slice(0, 5).map((d) => soma(d.mes))) / total, 0)} do total.` : ''}`}>
      <p className="dica-rolagem">Role ou deslize a tabela para o lado para ver os outros meses.</p>
      <div className="rolagem livre"><table className="tab">
        <thead><tr><th>Conta e centro de custo</th><th className="ano">Total {a0 + ano}</th>{Array.from({ length: 12 }, (_, i) => <th key={i}>{mesCurto(ano * 12 + i, a0)}</th>)}</tr></thead>
        <tbody>
          {linhas.map((d, k) => {
            const t = soma(d.mes)
            return <tr key={k}><td title={`${d.nome}, ${d.cc} ${NOME_CC[d.cc] ?? ''}`}><div>{d.nome}</div><div className="muted peq">{d.cc} · {NOME_CC[d.cc] ?? 'centro de custo'}</div></td>
              <td className="ano" style={{ background: `linear-gradient(90deg, color-mix(in srgb, var(--dest) 28%, transparent) ${(t / maior) * 100}%, var(--dest-suave) ${(t / maior) * 100}%)` }}>{fmt(t)}<small className="peso">{total ? fmtPct(t / total, 0) : ''}</small></td>{d.mes.map((v, i) => <td key={i}>{fmt(v)}</td>)}</tr>
          })}
          <tr className="tot"><td>Total</td><td className="ano">{fmt(total)}</td>{totMes.map((v, i) => <td key={i}>{fmt(v)}</td>)}</tr>
        </tbody></table></div>
      </Cartao>
      </>}
      {linhas.length === 0 && <Aviso>Nenhuma linha visível para o seu perfil neste filtro. Centros de custo disponíveis: {ccs.map((c) => `${c} ${NOME_CC[c]}`).join(', ') || 'nenhum'}.</Aviso>}
    </>
  )
}

// As pontas da faixa usam as mesmas casas do valor mostrado.
const pctCurto = (n: number, casas: number) => `${(n * 100).toFixed(casas).replace('.', ',')}%`.replace('-', '−')

export function TelaSimulador() {
  const { plano, versao, usuario, agir, irPara } = useApp()
  const p = versao.premissas
  const a0 = p.anoInicial
  const horizonte = Math.min(p.meses, 120)
  const [s, setS] = useState({ trafego: 0, tarifa: p.indiceTarifa, cdi: p.cdiMensal, dissidio: 0, opex: 0, payout: p.payoutDividendos ?? 0 })
  const [ano, setAno] = useState(0)
  const sd = useDeferredValue(s), [vis, abas] = useVisao('simulador', [['anos', 'Resultado'], ['caminho', 'Caminho até o caixa']])
  const sim = useMemo(() => {
    const x = { ...aplicarCenario(p, { ...NEUTRO, trafego: sd.trafego, tarifa: sd.tarifa - p.indiceTarifa, cdi: sd.cdi - p.cdiMensal, dissidio: sd.dissidio, opex: sd.opex }), meses: horizonte, payoutDividendos: sd.payout }
    try { return { plano: calcularPlano(x), premissas: x, erro: null as string | null } } catch (e) { return { plano: null, premissas: x, erro: (e as Error).message } }
  }, [p, sd, horizonte])
  const mudou = s.trafego !== 0 || s.tarifa !== p.indiceTarifa || s.cdi !== p.cdiMensal || s.dissidio !== 0 || s.opex !== 0 || s.payout !== (p.payoutDividendos ?? 0)
  const anosN = Math.floor(horizonte / 12)
  const cm = (pl: Plano, cod: string, tipo: 'soma' | 'ultimo') => anosDe((cod === 'saldoFinal' ? pl.resultado.fluxo : pl.resultado.dre)[cod].slice(0, horizonte), tipo)
  const metr = [
    { rot: 'Receita', cod: 'DRE100', t: 'soma' as const }, { rot: 'EBITDA', cod: 'DRE910', t: 'soma' as const },
    { rot: 'Resultado líquido', cod: 'DRE900', t: 'soma' as const }, { rot: 'Caixa final', cod: 'saldoFinal', t: 'ultimo' as const },
  ]
  const slider = (rot: string, v: number, set: (n: number) => void, min: number, max: number, passo: number, txt: string, base: number) => (
    <label className="campo"><span className="linha-h" style={{ justifyContent: 'space-between', width: '100%' }}><span>{rot}</span><b className="num" style={{ color: 'var(--texto)' }}>{txt}</b></span>
      <span className="sl-caixa"><span className="sl-orig" title="Valor da versão de origem" style={{ left: `calc(9px + (100% - 18px) * ${(base - min) / (max - min)})` }} />
      <input type="range" className="sl" min={min} max={max} step={passo} value={v} onChange={(e) => set(Number(e.target.value))}
        style={{ '--a': `${(Math.min(v, Math.max(min, 0)) - min) / (max - min) * 100}%`, '--b': `${(Math.max(v, Math.max(min, 0)) - min) / (max - min) * 100}%` } as React.CSSProperties} /></span>
      <span className="faixa-slider"><span>{pctCurto(min, txt.match(/,(\d+)/)?.[1].length ?? 0)}</span><span>{pctCurto(max, txt.match(/,(\d+)/)?.[1].length ?? 0)}</span></span></label>)
  const delta = (n: number, o: number) => {
    const d = n - o
    if (Math.abs(d) < 0.5) return <span className="var">sem variação</span>
    const c = fmtCompacto(Math.abs(d))
    return <span className={`var ${d >= 0 ? 'pos' : 'neg'}`}>{d >= 0 ? '+' : '−'}{c.v} {c.u} ({fmtPct(variacao(n, o).percentual)})</span>
  }
  return (
    <>
      <Cabecalho abas={abas} titulo="Simulador" texto="Mude premissas numa cópia privada e veja o efeito no EBITDA, no caixa e no resultado, com as mesmas regras e a mesma ordem de cálculo. A versão de origem nunca é alterada."
        acoes={<>
          <button className="btn" disabled={!mudou} onClick={() => setS({ trafego: 0, tarifa: p.indiceTarifa, cdi: p.cdiMensal, dissidio: 0, opex: 0, payout: p.payoutDividendos ?? 0 })}>Zerar cenário</button>
          <button className="btn prim" disabled={!mudou || !pode(usuario.perfil, 'abrirPlanejamento')}
            title={!pode(usuario.perfil, 'abrirPlanejamento') ? 'Só a Controladoria cria uma versão a partir da simulação' : !mudou ? 'Altere uma premissa para criar a versão' : undefined}
            onClick={() => { if (agir((e, agora) => versaoDeSimulacao(e, versao.id, `v${Date.now() % 100000}`, `Simulação de ${versao.nome}`, usuario, { agora, premissas: { ...sim.premissas, meses: p.meses } }), 'Versão criada a partir da simulação, em preparação.')) irPara('versoes') }}>
            Transformar em versão</button></>} />
      <div className="grade g57 sim-grade">
        <Cartao titulo="Cenário" sub="Mexa em um controle para criar um cenário; a versão de origem não muda. O traço sob cada controle marca o valor de origem." acoes={<>{mudou && <span className="chip alerta">Cenário alterado</span>}<label className="campo-inline">Ano <Seletor className="sel" value={ano} onChange={(e) => setAno(Number(e.target.value))} aria-label="Ano em análise">{Array.from({ length: anosN }, (_, i) => <option key={i} value={i}>{a0 + i}</option>)}</Seletor></label></>}>
          <div className={`forma controles-sim ${vis === 'caminho' ? 'sim-c' : ''}`}>
            {slider('Tráfego', s.trafego, (n) => setS({ ...s, trafego: n }), -0.3, 0.3, 0.01, `${s.trafego > 0 ? '+' : s.trafego < 0 ? '−' : ''}${fmtPct(Math.abs(s.trafego), 0)}`, 0)}
            {slider('Reajuste anual da tarifa', s.tarifa, (n) => setS({ ...s, tarifa: n }), 0, 0.12, 0.0025, fmtPct(s.tarifa, 2), p.indiceTarifa)}
            {slider('CDI por mês', s.cdi, (n) => setS({ ...s, cdi: n }), 0.002, 0.02, 0.0005, fmtPct(s.cdi, 2), p.cdiMensal)}
            {slider('Dissídio extra', s.dissidio, (n) => setS({ ...s, dissidio: n }), -0.03, 0.08, 0.005, `${s.dissidio > 0 ? '+' : s.dissidio < 0 ? '−' : ''}${fmtPct(Math.abs(s.dissidio), 1)}`, 0)}
            {slider('Inflação extra do Opex', s.opex, (n) => setS({ ...s, opex: n }), -0.03, 0.08, 0.005, `${s.opex > 0 ? '+' : s.opex < 0 ? '−' : ''}${fmtPct(Math.abs(s.opex), 1)}`, 0)}
            {slider('Payout de dividendos', s.payout, (n) => setS({ ...s, payout: n }), 0, 1, 0.05, fmtPct(s.payout, 0), (p.payoutDividendos ?? 0))}
          </div>
        </Cartao>
        {sim.plano && <div className="sim-faixa" aria-hidden="true">{[metr[1], metr[3]].map((m) => { const o = cm(plano, m.cod, m.t)[ano], n = cm(sim.plano!, m.cod, m.t)[ano]; return <div key={m.cod}><span>{m.rot} {a0 + ano}</span><b>{reais(n)}</b>{delta(n, o)}</div> })}</div>}
        <div className="col-sim">
          {sim.erro && <Aviso tom="neg">Este cenário não fecha um cálculo: {sim.erro}</Aviso>}
          {sim.plano && vis === 'anos' && (
            <div className="grade sim-resumo">
              {metr.map((m) => {
                const o = cm(plano, m.cod, m.t)[ano], n = cm(sim.plano!, m.cod, m.t)[ano]
                return <div key={m.cod} className="card kpi"><div className="rot">{m.rot}<span className="ano-rot"> em {a0 + ano}</span></div>
                  <div className="val num">R$ {fmtCompacto(n).v}<small>{fmtCompacto(n).u}</small></div>
                  <div className="linha-kpi">{mudou ? <>{delta(n, o)}<span className="ctx">origem R$ {fmtCompacto(o).v} {fmtCompacto(o).u}</span></> : <span className="ctx">igual à origem</span>}</div></div>
              })}
            </div>)}
          {sim.plano && vis === 'caminho' && <Cartao titulo={`O caminho do cenário, ${a0 + ano}`} sub={mudou ? 'O percentual compara cada número com a versão de origem.' : 'Mexa em um controle acima: a variação aparece em cada etapa até o caixa.'}><Arvore nos={nosDoPlano(sim.plano, ano, plano)} irPara={irPara} rotulosSerie={Array.from({ length: 6 }, (_, k) => String(a0 + janela(ano, 6, anosN) + k))} /></Cartao>}
          {sim.plano && vis === 'anos' && (
            <Cartao titulo="EBITDA por ano" sub={mudou ? 'Origem em cinza e simulação em azul.' : 'Mexa em um controle acima: a simulação aparece ao lado da origem.'}>
              <Grafico titulo="EBITDA por ano, origem e simulação" tipo="barras" rotulos={Array.from({ length: anosN }, (_, i) => String(a0 + i))} altura={240} cheia={610} formatar={(n) => fmtCompacto(n).v + ' ' + fmtCompacto(n).u}
                series={[{ nome: 'Origem', cor: COR.ardosia, valores: cm(plano, 'DRE910', 'soma').slice(0, anosN) }, ...(mudou ? [{ nome: 'Simulação', cor: COR.dest, valores: cm(sim.plano, 'DRE910', 'soma') }] : [])]} />
            </Cartao>)}
        </div>
      </div>
    </>
  )
}

export function TelaConsolidacao() {
  const [vis, abas] = useVisao('consolidacao', [['resumo', 'Cascata'], ['tabela', 'Demonstração'], ['param', 'Parâmetros']])
  const { plano } = useApp()
  const a0 = plano.premissas.anoInicial
  const anos = Math.floor(plano.meses / 12)
  const [ano, setAno] = useState(0)
  const [part, setPart] = useState(0.6)
  const b = useMemo(() => calcularPlano({ ...premissasServicos(), anoInicial: a0, meses: plano.meses }), [a0, plano.meses])
  const anoSoma = (p: Plano, cod: string) => anosDe(p.resultado.dre[cod], 'soma')[ano]
  const interCusto = anosDe(plano.intercompanyCusto, 'soma')[ano]
  const interReceita = anosDe(b.intercompanyReceita, 'soma')[ano]
  const [contraparte, setContraparte] = useState<number | null>(null)
  const valorPara = contraparte ?? interReceita
  const val = (p: Plano) => ({ receita: anoSoma(p, 'DRE100'), custo: anoSoma(p, 'DRE200'), resultadoLiquido: anoSoma(p, 'DRE900') })
  const c = consolidar(
    [
      { id: plano.premissas.nome, participacao: 1, metodo: 'integral', valores: val(plano) },
      { id: b.premissas.nome, participacao: part, metodo: 'integral', valores: val(b) },
      { id: COLIGADA_DEMO.nome, participacao: COLIGADA_DEMO.participacao, metodo: 'equivalencia', valores: { resultadoLiquido: COLIGADA_DEMO.resultadoLiquidoMensal * 12 } },
    ],
    [{ de: plano.premissas.nome, para: b.premissas.nome, contaDe: 'custo', contaPara: 'receita', valorDe: interCusto, valorPara }],
  )
  const checksOk = [plano, b].every((p) => p.resultado.check.every((x) => Math.abs(x) < 1e-6))
  const vA = val(plano), vB = val(b)
  const linhas: [string, number, number, number, number][] = [
    ['Receita', vA.receita, vB.receita, -interReceita, c.valores.receita],
    ['Custos', vA.custo, vB.custo, -interCusto, c.valores.custo],
    ['Resultado líquido das controladas', vA.resultadoLiquido, vB.resultadoLiquido, 0, c.valores.resultadoLiquido],
  ]
  return (
    <>
      <Cabecalho abas={abas} titulo="Consolidação" destaque={`${a0 + ano}: resultado atribuível ao controlador de R$ ${fmtCompacto(c.valores.resultadoLiquido - c.minoritarios + c.equivalencia).v} ${fmtCompacto(c.valores.resultadoLiquido - c.minoritarios + c.equivalencia).u}, ${c.fechado ? 'com o consolidado fechado' : 'ainda com diferença entre empresas'}.`} texto="Controladas entram com 100% dos valores e a parte dos demais sócios vai para participação de minoritários. A coligada entra por equivalência patrimonial. As operações entre empresas são eliminadas. Regras propostas, a validar pela Controladoria: ainda falta definir quais empresas entram, com que participação e por qual método." />
      {!checksOk && <Aviso tom="neg"><b>O consolidado só usa versões em que o Balanço fecha (ativo igual ao passivo) em cada empresa.</b></Aviso>}
      {c.fechado ? <Aviso tom="ok"><b>Consolidado fechado:</b> as duas pontas da operação entre empresas coincidem.</Aviso>
        : <Aviso tom="neg"><b>Fechamento impedido.</b> Diferença de R$ {fmt(c.diferencas[0].diferenca, 2)} mil entre as duas pontas da operação entre {c.diferencas[0].de} e {c.diferencas[0].para}.</Aviso>}
      {vis === 'param' && <>
      <Cartao titulo="Parâmetros do fechamento">
      <div className="param-cons">
        <div>
          <p className="muted" style={{ margin: '0 0 12px' }}>Mude a participação ou o valor reconhecido pela contraparte. O resultado e a tabela abaixo mudam na hora.</p>
          <div className="muted peq">Resultado atribuível ao controlador em {a0 + ano}</div>
          <div className="num" style={{ fontSize: 26, fontWeight: 600, letterSpacing: '-.02em' }}>R$ {fmtCompacto(c.valores.resultadoLiquido - c.minoritarios + c.equivalencia).v} {fmtCompacto(c.valores.resultadoLiquido - c.minoritarios + c.equivalencia).u}</div>
        </div>
        <div className="grade g2">
        <CampoNum rotulo="Participação na Rota Serviços" valor={part} escala={100} sufixo="%" min={0} max={1} dec={0} onChange={setPart} />
        <CampoNum rotulo="Valor reconhecido pela contraparte" sufixo="R$ mil" valor={valorPara} dec={0} min={0} onChange={setContraparte} nota={`Para o fechamento, deve ser ${fmt(interCusto)}`} />
        </div>
      </div>
      </Cartao>
      </>}
      {vis === 'resumo' && <>
      <Cartao titulo={`Das empresas ao controlador, ${a0 + ano}`} sub="Resultado líquido: soma das controladas, menos a parte dos outros sócios, mais a coligada.">
        <Cascata titulo={`Resultado consolidado de ${a0 + ano}`} altura={230} cheia={360} etapas={[...fechar({ rotulo: 'Concessionária', valor: vA.resultadoLiquido }, [{ rotulo: 'Rota Serviços', valor: vB.resultadoLiquido }], { rotulo: 'Consolidado', valor: c.valores.resultadoLiquido }), { rotulo: 'Minoritários', valor: -c.minoritarios }, { rotulo: 'Coligada', valor: c.equivalencia }, { rotulo: 'Do controlador', valor: c.valores.resultadoLiquido - c.minoritarios + c.equivalencia, total: true }]} /></Cartao>
      </>}
      {vis === 'tabela' && <>
      <Cartao titulo={`Demonstração consolidada de ${a0 + ano}`} sub="R$ mil. O consolidado vem logo depois do nome; as colunas seguintes mostram cada empresa e as eliminações." acoes={<label className="campo-inline">Ano <Seletor className="sel" value={ano} onChange={(e) => { setAno(Number(e.target.value)); setContraparte(null) }}>{Array.from({ length: anos }, (_, i) => <option key={i} value={i}>{a0 + i}</option>)}</Seletor></label>}>
        <p className="dica-rolagem">Role ou deslize a tabela para o lado para ver cada empresa.</p>
        <div className="rolagem livre sem-mascara"><table className="tab">
          <thead><tr><th>Linha</th><th className="ano">Consolidado</th><th>{plano.premissas.nome}</th><th>{b.premissas.nome}</th><th>Eliminações</th></tr></thead>
          <tbody>
            {linhas.map(([n, x, y, e, t]) => <tr key={n}><td>{n}</td><td className="ano">{fmt(t)}</td><td>{fmt(x)}</td><td>{fmt(y)}</td><td>{fmt(e)}</td></tr>)}
            <tr><td>Menos: participação de minoritários</td><td className="ano">{fmt(-c.minoritarios)}</td><td /><td /><td /></tr>
            <tr><td>Mais: equivalência patrimonial ({fmtPct(COLIGADA_DEMO.participacao, 0)} da {COLIGADA_DEMO.nome.replace(/ \(.*$/, '')})</td><td className="ano">{fmt(c.equivalencia)}</td><td /><td /><td /></tr>
            <tr className="tot"><td>Resultado atribuível ao controlador</td><td className="ano">{fmt(c.valores.resultadoLiquido - c.minoritarios + c.equivalencia)}</td><td /><td /><td /></tr>
          </tbody></table></div>
      </Cartao>
      </>}
    </>
  )
}
