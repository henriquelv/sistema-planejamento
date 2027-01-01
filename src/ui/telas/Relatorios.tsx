import { reparteDaReceita } from '../pontes'
import { Fragment, useMemo, useRef, useState } from 'react'
import { Aviso, Cabecalho, Cartao, Gaveta, Icone, Seletor, useVisao } from '../comp'
import { fmt, fmtCompacto, fmtPct, mesCurto, mesLongo } from '../format'
import { baixarXlsx } from '../../exportar/baixar'
import { COR, Grafico } from '../charts'
import { anosDe } from '../../engine/longoprazo'
import { BALANCO, DRE, EXPLICACOES, FLUXO, partesDe, serieAnual, serieMensal, type LinhaRel } from '../relatorio'
import { NAV, useApp, type Rastro, type Tela } from '../store'
import { reais } from '../alertas'
import { CampoNum, useEditor } from '../campos'
import { marcasAnuais } from '../marcos'
import { Composicao, MapaCalor, Reparte } from '../Desenhos'
import { Cascata, type Etapa } from '../cascata'
import { comentar, comentariosVisiveis } from '../../gestao/gestao'
import { NOME_CC } from '../../dominio/usuarios'
import type { Plano } from '../../dominio/plano'
import { TOLERANCIA_CHECK } from '../../engine/mensal'

const valorTxt = (l: LinhaRel, v: number) => (l.anual === 'pct' ? fmtPct(v) : l.cod === 'check' ? fmt(v, 2) : fmt(v))

interface Col { tipo: 'mes' | 'ano'; i: number }

export function Tabela({ linhas, plano, onCelula, esconderZeros = true, nomeArquivo = 'relatorio' }: { linhas: LinhaRel[]; plano: Plano; onCelula?: (l: LinhaRel, c: Col) => void; esconderZeros?: boolean; nomeArquivo?: string }) {
  const anos = Math.floor(plano.meses / 12)
  const [abertos, setAbertos] = useState<Set<number>>(new Set([0, 1]))
  const [foco, setFoco] = useState<[number, number]>([0, 0])
  const corpo = useRef<HTMLTableSectionElement>(null)
  const dados = useMemo(() => linhas.map((l) => ({ l, m: serieMensal(plano, l), a: serieAnual(plano, l) }))
    .filter(({ l, m }) => !esconderZeros || l.total || l.cod === 'check' || m.some((v) => Math.abs(v) > 1e-9)), [linhas, plano, esconderZeros])
  const colunas = useMemo(() => {
    const cs: Col[] = []
    for (let a = 0; a < anos; a++) {
      cs.push({ tipo: 'ano', i: a }) // o total do ano vem primeiro: nunca fica fora da tela
      if (abertos.has(a)) for (let k = 0; k < 12; k++) cs.push({ tipo: 'mes', i: a * 12 + k })
    }
    return cs
  }, [anos, abertos])
  const alternar = (a: number) => setAbertos((s) => { const n = new Set(s); if (n.has(a)) n.delete(a); else n.add(a); return n })
  const irPara = (r: number, c: number) => {
    const rr = Math.min(Math.max(r, 0), dados.length - 1), cc = Math.min(Math.max(c, 0), colunas.length - 1)
    setFoco([rr, cc])
    requestAnimationFrame(() => (corpo.current?.querySelector(`[data-rc="${rr}-${cc}"]`) as HTMLElement | null)?.focus())
  }
  const teclado = (e: React.KeyboardEvent, r: number, c: number, l: LinhaRel, col: Col) => {
    const mapa: Record<string, [number, number]> = { ArrowRight: [r, c + 1], ArrowLeft: [r, c - 1], ArrowDown: [r + 1, c], ArrowUp: [r - 1, c], Home: [r, 0], End: [r, colunas.length - 1] }
    if (mapa[e.key]) { e.preventDefault(); irPara(...mapa[e.key]) } else if (e.key === 'Enter') { e.preventDefault(); onCelula?.(l, col) } // sem isso o Enter acionaria o botão Fechar, que recebe o foco ao abrir
  }
  const exportar = () => baixarXlsx(`${nomeArquivo}.xlsx`, [{
    nome: nomeArquivo,
    linhas: [
      ['R$ mil', ...Array.from({ length: plano.meses }, (_, i) => mesCurto(i, plano.premissas.anoInicial)), ...Array.from({ length: anos }, (_, a) => String(plano.premissas.anoInicial + a))],
      ...dados.map(({ l, m, a }) => [l.rotulo, ...m, ...a]),
    ],
  }])

  return (
    <>
      <div className="linha-h nao-imprimir" style={{ marginBottom: 10 }}>
        <span className="muted peq">Anos abertos mês a mês</span>
        <div className="abas" role="group" aria-label="Anos abertos mês a mês">
          <button aria-pressed={abertos.size === anos} onClick={() => setAbertos(new Set(Array.from({ length: anos }, (_, i) => i)))}>Todos</button>
          <button aria-pressed={abertos.size === 2 && abertos.has(0) && abertos.has(1)} onClick={() => setAbertos(new Set([0, 1]))}>2 primeiros</button>
          <button aria-pressed={abertos.size === 0} onClick={() => setAbertos(new Set())}>Nenhum</button>
        </div>
        <span style={{ flex: 1 }} />
        <button className="btn peq" onClick={exportar}><Icone n="baixar" tam={15} />Excel (.xlsx)</button>
        <button className="btn peq" onClick={() => window.print()}><Icone n="imprimir" tam={15} />PDF (imprimir)</button>
      </div>
      <p className="dica-rolagem">Role ou deslize a tabela para o lado para ver os outros meses.</p>
      <div className="rolagem com-borda">
        <table className="tab" role="grid" aria-label="Relatório. Use as setas para navegar e Enter para ver a origem do número">
          <thead>
            <tr>
              <th scope="col">R$ mil</th>
              {colunas.map((c) => c.tipo === 'mes'
                ? <th key={`m${c.i}`} scope="col">{mesCurto(c.i, plano.premissas.anoInicial)}</th>
                : (
                  <th key={`a${c.i}`} scope="col" className="ano">
                    <button className="btn-ano" aria-expanded={abertos.has(c.i)} onClick={() => alternar(c.i)} title={abertos.has(c.i) ? 'Recolher os meses' : 'Mostrar os meses'}>
                      <Icone n={abertos.has(c.i) ? 'chevD' : 'chevR'} tam={14} />{plano.premissas.anoInicial + c.i}
                    </button>
                  </th>))}
            </tr>
          </thead>
          <tbody ref={corpo}>
            {dados.map(({ l, m, a }, r) => (
              <Fragment key={l.cod}>
              {l.grupo && <tr className="grupo-linha"><th scope="rowgroup" colSpan={colunas.length + 1}>{l.grupo}</th></tr>}
              <tr className={`${l.total ? 'tot' : ''} n${l.nivel}`}>
                <th scope="row" className="rot-linha" title={l.rotulo}>{l.rotulo}</th>
                {colunas.map((c, k) => {
                  const v = c.tipo === 'mes' ? m[c.i] : a[c.i]
                  const neg = l.total && l.anual !== 'pct' && v < -0.5
                  return (
                    <td key={`${c.tipo}${c.i}`} role="gridcell" data-rc={`${r}-${k}`} className={`cel ${c.tipo === 'ano' ? 'ano' : ''} ${neg ? 'negv' : ''}`}
                      tabIndex={foco[0] === r && foco[1] === k ? 0 : -1}
                      onClick={() => { setFoco([r, k]); onCelula?.(l, c) }} onFocus={() => setFoco([r, k])}
                      onKeyDown={(e) => teclado(e, r, k, l, c)}
                      aria-label={`${l.rotulo}, ${c.tipo === 'mes' ? mesLongo(c.i, plano.premissas.anoInicial) : plano.premissas.anoInicial + c.i}: ${valorTxt(l, v)}`}>
                      {valorTxt(l, v)}
                    </td>
                  )
                })}
              </tr>
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

function useTabela(linhas: LinhaRel[]) {
  const { plano, abrirRastro } = useApp()
  return { plano, props: { linhas, plano, onCelula: (l: LinhaRel, c: Col) => abrirRastro({ linha: l, mes: c.tipo === 'mes' ? c.i : null, ano: c.tipo === 'ano' ? c.i : null }) } }
}

export function TelaDRE() {
  const [vis, abas] = useVisao('dre', [['resumo', 'Cascata'], ['cem', 'De cada R$ 100'], ['tabela', 'Tabela']])
  const { props, plano } = useTabela(DRE)
  const [vista, setVista] = useState<'ano' | '30'>('ano')
  const [anoSel, setAnoSel] = useState(0)
  const dre = plano.resultado.dre
  const v = (cod: string) => anosDe(dre[cod], 'soma')[anoSel]
  const trib = -Math.abs(v('DRE130')), rec = v('DRE100'), ebitda = v('DRE910')
  // Cada degrau é a diferença entre dois totais da própria DRE, então a cascata sempre fecha no resultado líquido.
  const etapasDre: Etapa[] = [
    { rotulo: 'Receita', valor: rec, total: true, cod: 'DRE100' }, { rotulo: 'Tributos', valor: trib, cod: 'DRE130' }, { rotulo: 'Custos', valor: ebitda - rec - trib, cod: 'DRE200' },
    { rotulo: 'EBITDA', valor: ebitda, total: true, cod: 'DRE910' }, { rotulo: 'Depreciação', valor: v('DRE400') - ebitda, cod: 'DRE300' },
    { rotulo: 'Resultado financeiro', valor: v('DRE810') - v('DRE400'), cod: 'DRE700' }, { rotulo: 'IR e CSLL', valor: v('DRE900') - v('DRE810'), cod: 'DRE820' },
    { rotulo: 'Resultado líquido', valor: v('DRE900'), total: true, cod: 'DRE900' },
  ]
  return (
    <>
      <Cabecalho abas={abas} titulo="DRE" destaque={`${plano.premissas.anoInicial}: receita de R$ ${fmtCompacto(anosDe(plano.resultado.dre.DRE100, 'soma')[0]).v} ${fmtCompacto(anosDe(plano.resultado.dre.DRE100, 'soma')[0]).u}, EBITDA de R$ ${fmtCompacto(anosDe(plano.resultado.dre.DRE910, 'soma')[0]).v} ${fmtCompacto(anosDe(plano.resultado.dre.DRE910, 'soma')[0]).u} e resultado líquido de R$ ${fmtCompacto(anosDe(plano.resultado.dre.DRE900, 'soma')[0]).v} ${fmtCompacto(anosDe(plano.resultado.dre.DRE900, 'soma')[0]).u}.`} texto="Demonstração do resultado, mês a mês e por ano no mesmo relatório. Clique em qualquer valor para ver a fórmula, as premissas e a origem." />
      {vis === 'resumo' && <>
      <Cartao titulo={vista === 'ano' ? `Da receita ao resultado, ${plano.premissas.anoInicial + anoSel}` : 'Resultado por ano'}
        sub={vista === 'ano' ? 'Cada degrau mostra o que fica ou sai entre dois totais. O ano sempre vem da soma dos meses.' : 'Receita, EBITDA e resultado líquido. O ano sempre vem da soma dos meses.'}
        acoes={<><div className="abas" role="group" aria-label="Visão do gráfico"><button aria-pressed={vista === 'ano'} onClick={() => setVista('ano')}>Um ano</button><button aria-pressed={vista === '30'} onClick={() => setVista('30')}>Todos os anos</button></div>
          {vista === 'ano' && <label className="campo-inline">Ano <Seletor className="sel" value={anoSel} onChange={(e) => setAnoSel(Number(e.target.value))}>{anosDe(dre.DRE100, 'soma').map((_, i) => <option key={i} value={i}>{plano.premissas.anoInicial + i}</option>)}</Seletor></label>}</>}>
        {vista === 'ano' ? <Cascata titulo={`Da receita ao resultado líquido em ${plano.premissas.anoInicial + anoSel}`} etapas={etapasDre} cheia={310} aoAbrir={(e) => props.onCelula(DRE.find((l) => l.cod === e.cod)!, { tipo: 'ano', i: anoSel } as Col)} /> : <Grafico cheia={340} titulo="Receita, EBITDA e resultado líquido por ano" marcas={marcasAnuais(plano)} tipo="barras" altura={200} rotulos={anosDe(plano.resultado.dre.DRE100, 'soma').map((_, i) => String(plano.premissas.anoInicial + i))}
          formatar={(n) => fmtCompacto(n).v + ' ' + fmtCompacto(n).u}
          series={[{ nome: 'Receita', cor: COR.dest, valores: anosDe(plano.resultado.dre.DRE100, 'soma') }, { nome: 'EBITDA', cor: COR.ocre, valores: anosDe(plano.resultado.dre.DRE910, 'soma') }, { nome: 'Resultado líquido', cor: COR.ardosia, valores: anosDe(plano.resultado.dre.DRE900, 'soma') }]} />}
      </Cartao>
      </>}
      {vis === 'cem' && <>
      <Cartao titulo={`De cada R$ 100 arrecadados, ${plano.premissas.anoInicial + anoSel}`} sub="Para onde vai a receita e quanto sobra. A espessura da faixa é o peso de cada parte."><Reparte cheia={290} titulo={`De cada R$ 100 arrecadados em ${plano.premissas.anoInicial + anoSel}`} {...reparteDaReceita(plano, anoSel)} /></Cartao>
      </>}
      {vis === 'tabela' && <>
      <Cartao titulo={`${plano.premissas.nome}`} sub={`${plano.meses} meses, valores em R$ mil. Totais anuais somam os 12 meses; a margem é recalculada sobre os totais do ano.`}>
        <Tabela {...props} nomeArquivo="DRE" />
      </Cartao>
      </>}
    </>
  )
}
const rs = (n: number) => { const c = fmtCompacto(n); return `R$ ${c.u === 'mi' ? fmt(n / 1e3, 1) : c.v} ${c.u}` } // milhões sempre com uma casa, na mesma frase
export function TelaFluxo() {
  const [vis, abas, abrirVisao] = useVisao('fluxo', [['resumo', 'Cascata'], ['meses', 'Mapa dos meses'], ['tabela', 'Tabela']])
  const { props, plano } = useTabela(FLUXO)
  const f = plano.resultado.fluxo, ano = plano.premissas.anoInicial
  const [calor, setCalor] = useState<'saldoFinal' | 'geracaoDeCaixa'>('saldoFinal')
  const ger = anosDe(f.geracaoDeCaixa, 'soma')[0], fim = anosDe(f.saldoFinal, 'ultimo')[0]
  const ini = anosDe(f.saldoInicial, 'primeiro')[0]
  const s0 = (cod: string) => anosDe(f[cod], 'soma')[0]
  const entradas = s0('recebimentos') + s0('receitaFinanceira') + s0('naoOperacional')
  const operacao = -(s0('tributosPagos') + s0('custosPagos') + s0('impostoRendaPago'))
  const investe = -(s0('investimentos') + s0('custoConstrucao'))
  const divida = s0('captacao') - s0('juros') - s0('outrasDespesasFinanceiras') - s0('amortizacao')
  const acionistas = -s0('dividendosPagos')
  const outros = fim - ini - (entradas + operacao + investe + divida + acionistas)
  const etapasFluxo: Etapa[] = [
    { rotulo: 'Saldo inicial', valor: ini, total: true, cod: 'saldoInicial' }, { rotulo: 'Recebimentos', valor: entradas }, { rotulo: 'Custos e tributos', valor: operacao },
    { rotulo: 'Investimentos', valor: investe }, { rotulo: 'Dívida', valor: divida }, { rotulo: 'Dividendos', valor: acionistas, cod: 'dividendosPagos' },
    ...(Math.abs(outros) > 0.5 ? [{ rotulo: 'Outros', valor: outros }] : []), { rotulo: 'Saldo final', valor: fim, total: true, cod: 'saldoFinal' },
  ]
  return (
    <>
      <Cabecalho abas={abas} titulo="Fluxo de caixa" destaque={`${ano}: ${ger >= 0 ? 'o caixa gera' : 'o caixa consome'} ${rs(Math.abs(ger))} e termina em ${rs(fim)}.`} texto="Recebimentos com prazo por canal, tributos pagos no mês seguinte, dividendos antes de novas captações. Saídas aparecem com sinal negativo." />
      {vis === 'resumo' && <>
      <Cartao titulo={`De onde vem e para onde vai o caixa, ${ano}`} sub="Do saldo inicial ao final do ano. A dívida soma captações e desconta juros e amortização."><Cascata titulo={`Caixa em ${ano}`} etapas={etapasFluxo} cheia={300} aoAbrir={(e) => { const l = FLUXO.find((x) => x.cod === e.cod); if (l) props.onCelula(l, { tipo: 'ano', i: 0 } as Col); else abrirVisao('tabela') /* a barra junta várias linhas: a tabela mostra cada uma */ }} /></Cartao>
      </>}
      {vis === 'meses' && <>
      <Cartao titulo="O caixa mês a mês, em todos os anos" sub="Quanto mais escuro, mais dinheiro. Ajuda a achar os meses apertados e a época do ano em que o caixa cai."
        acoes={<div className="abas" role="group" aria-label="Medida do mapa"><button aria-pressed={calor === 'saldoFinal'} onClick={() => setCalor('saldoFinal')}>Saldo final</button><button aria-pressed={calor === 'geracaoDeCaixa'} onClick={() => setCalor('geracaoDeCaixa')}>Geração do mês</button></div>}>
        <MapaCalor titulo={calor === 'saldoFinal' ? 'Saldo final de caixa por mês e ano' : 'Geração de caixa por mês e ano'} valores={f[calor]} anoInicial={ano} marcar={(i) => plano.resultado.alertasCaixaMinimo[i]} marca="precisou captar" /></Cartao>
      </>}
      {vis === 'tabela' && <>
      <Cartao titulo="Fluxo de caixa" sub="Saldo inicial do ano é o de janeiro; saldo final do ano é o de dezembro."><Tabela {...props} nomeArquivo="Fluxo de caixa" /></Cartao>
      </>}
    </>
  )
}
export function TelaBalanco() {
  const [vis, abas] = useVisao('balanco', [['resumo', 'Tem e deve'], ['prazo', 'Curto e longo prazo'], ['tabela', 'Tabela']])
  const { props, plano } = useTabela(BALANCO)
  const [anoB, setAnoB] = useState(0)
  const parteB = (rotulo: string, cods: string[]) => ({ rotulo, partes: cods.map((c) => ({ rotulo: BALANCO.find((l) => l.cod === c)?.rotulo ?? c, valor: anosDe(plano.resultado.balanco[c], 'ultimo')[anoB] })) })
  const falhas = plano.resultado.check.filter((c) => Math.abs(c) >= TOLERANCIA_CHECK).length
  const { irPara } = useApp()
  return (
    <>
      <Cabecalho abas={abas} titulo="Balanço patrimonial" destaque={`${plano.premissas.anoInicial} fecha com ativo de ${rs(anosDe(plano.resultado.balanco.ativoTotal, 'ultimo')[0])} e patrimônio líquido de ${rs(anosDe(plano.resultado.balanco.patrimonioLiquido, 'ultimo')[0])}.`} texto="Cada saldo é o saldo inicial do balancete mais as movimentações de DRE e Fluxo. Ativo e passivo precisam bater em todos os meses." />
      {falhas === 0
        ? <Aviso tom="ok"><div className="aviso-linha"><span><b>Ativo e passivo batem em todos os {plano.meses} meses.</b> A versão pode ser enviada para aprovação.</span><button className="btn peq" onClick={() => irPara('versoes')}>Versões e aprovações</button></div></Aviso>
        : <Aviso tom="neg"><b>Ativo e passivo não batem em {falhas} {falhas === 1 ? 'mês' : 'meses'}.</b> A versão não pode ser enviada para aprovação.</Aviso>}
      {vis === 'resumo' && <>
      <Cartao titulo={`O que a empresa tem e deve, ${plano.premissas.anoInicial + anoB}`} sub="As duas barras têm o mesmo tamanho: ativo igual a passivo mais patrimônio." acoes={<label className="campo-inline">Ano <Seletor className="sel" value={anoB} onChange={(e) => setAnoB(Number(e.target.value))}>{anosDe(plano.resultado.balanco.ativoTotal, 'ultimo').map((_, i) => <option key={i} value={i}>{plano.premissas.anoInicial + i}</option>)}</Seletor></label>}>
        <Composicao barras={[parteB('Ativo', ['permanente', 'contasReceber', 'numerarioTransito', 'disponivel', 'aplicacoes']), parteB('Passivo e patrimônio', ['patrimonioLiquido', 'emprestimosLongo', 'emprestimosCurto', 'dividendosAPagar', 'fornecedores', 'impostoRendaAPagar', 'tributos'])]} /></Cartao>
      </>}
      {vis === 'prazo' && <>
      <CurtoELongoPrazo />
      </>}
      {vis === 'tabela' && <>
      <Cartao titulo="Balanço" sub="Saldos anuais são os de dezembro."><Tabela {...props} nomeArquivo="Balanço" /></Cartao>
      </>}
    </>
  )
}

/** RN-BAL-03: mostra a dívida por vencimento e deixa ajustar a divisão, sem mudar o total. */
function CurtoELongoPrazo() {
  const { plano, usuario } = useApp()
  const { podeEditar, alterar, p } = useEditor()
  const [f, setF] = useState({ mes: `${p.anoInicial}-12`, sentido: 1, valor: 0, motivo: '' })
  const b = plano.resultado.balanco, a0 = p.anoInicial, curto = anosDe(b.emprestimosCurto, 'ultimo'), longo = anosDe(b.emprestimosLongo, 'ultimo')
  const ajustes = p.ajustesPrazo ?? [], ok = f.valor > 0 && f.motivo.trim() && /^\d{4}-\d{2}$/.test(f.mes)
  return (
    <Cartao titulo="Dívida de curto e longo prazo" sub="Em dezembro de cada ano. Curto prazo é o principal que vence nos 12 meses seguintes, mais a captação sugerida em aberto.">
      <Grafico titulo="Dívida de curto e longo prazo por ano" tipo="barras" altura={200} rotulos={curto.map((_, i) => String(a0 + i))} formatar={(n) => fmtCompacto(n).v + ' ' + fmtCompacto(n).u}
        series={[{ nome: 'Longo prazo', cor: COR.dest, valores: longo }, { nome: 'Curto prazo', cor: COR.ocre, valores: curto }]} />
      {ajustes.length > 0 && <div className="rolagem livre com-borda" style={{ margin: '14px 0 0' }}><table className="tab"><thead><tr><th>Ajuste a partir de</th><th style={{ textAlign: 'left' }}>Movimento</th><th>R$ mil</th><th style={{ textAlign: 'left' }}>Motivo</th><th style={{ textAlign: 'left' }}>Autor</th><th><span className="sr">Ações</span></th></tr></thead>
        <tbody>{ajustes.map((a) => <tr key={a.id}><td>{a.mes.split('-').reverse().join('/')}</td><td style={{ textAlign: 'left' }}>{a.valor > 0 ? 'Do longo para o curto prazo' : 'Do curto para o longo prazo'}</td><td>{fmt(Math.abs(a.valor))}</td><td style={{ textAlign: 'left' }}>{a.motivo}</td><td style={{ textAlign: 'left' }}>{a.autor}</td>
          <td><button className="btn peq fantasma" disabled={!podeEditar} onClick={() => alterar('Excluir ajuste de prazo da dívida', (x) => { x.ajustesPrazo = x.ajustesPrazo!.filter((k) => k.id !== a.id) }, fmt(a.valor), '')}>Excluir</button></td></tr>)}</tbody></table></div>}
      {podeEditar && <form className="forma" style={{ marginTop: 16 }} onSubmit={(e) => {
        e.preventDefault()
        alterar('Ajuste de prazo da dívida', (x) => { x.ajustesPrazo = [...(x.ajustesPrazo ?? []), { id: `A${Date.now() % 1e7}`, mes: f.mes, valor: f.valor * f.sentido, motivo: f.motivo.trim(), autor: usuario.nome }] }, '', fmt(f.valor * f.sentido))
        setF({ ...f, valor: 0, motivo: '' })
      }}>
        <label className="campo"><span className="rotulo">Ajustar a partir de</span><input type="month" value={f.mes} min={`${a0}-01`} max={`${a0 + plano.meses / 12 - 1}-12`} onChange={(e) => setF({ ...f, mes: e.target.value })} /></label>
        <label className="campo"><span className="rotulo">Movimento</span><Seletor value={f.sentido} onChange={(e) => setF({ ...f, sentido: Number(e.target.value) })}><option value={1}>Do longo para o curto prazo</option><option value={-1}>Do curto para o longo prazo</option></Seletor></label>
        <CampoNum rotulo="Valor do ajuste" sufixo="R$ mil" valor={f.valor} dec={0} min={0} aoVivo onChange={(v) => setF({ ...f, valor: v })} />
        <label className="campo"><span className="rotulo">Motivo do ajuste</span><input value={f.motivo} onChange={(e) => setF({ ...f, motivo: e.target.value })} /></label>
        <div className="linha-h" style={{ gridColumn: '1 / -1' }}><button className="btn prim" type="submit" disabled={!ok}>Registrar ajuste</button><small className="muted">O total da dívida não muda. O ajuste para no saldo disponível.</small></div>
      </form>}
    </Cartao>
  )
}

// ----- Rastreabilidade e detalhe por CC e conta (CA-13) -----
/** Tela em que se mexe no que forma a linha. */
const ondeMuda = (cod: string): Tela => (/^DRE1[012]/.test(cod) ? 'receita' : cod === 'DRE211' ? 'folha' : /^DRE2/.test(cod) ? 'opex' : cod === 'DRE300' || cod === 'investimentos' ? 'capex' : /^DRE60[01]|juros|amortizacao|captacao|emprestimos/.test(cod) ? 'divida' : 'premissas')

export function PainelRastro() {
  const { rastro, abrirRastro, plano, usuario, versao, estado, ccs, agir, irPara } = useApp()
  const [trilha, setTrilha] = useState<Rastro[]>([])
  const [texto, setTexto] = useState('')
  const [ccSel, setCcSel] = useState('')
  if (!rastro) return null
  const { linha, mes, ano } = rastro
  const anoIni = plano.premissas.anoInicial
  const periodo = mes !== null ? mesLongo(mes, anoIni) : String(anoIni + (ano ?? 0))
  const valor = mes !== null ? serieMensal(plano, linha)[mes] : serieAnual(plano, linha)[ano ?? 0]
  const idx = mes !== null ? [mes] : Array.from({ length: 12 }, (_, k) => (ano ?? 0) * 12 + k)
  const ex = EXPLICACOES[linha.cod]
  const linhasDetalhe = plano.detalheCustos.filter((d) => d.rubrica === linha.cod && (ccs.includes(d.cc) || usuario.perfil !== 'areas'))
    .map((d) => ({ ...d, v: idx.reduce((a, i) => a + d.valores[i], 0) }))
  const somaDet = linhasDetalhe.reduce((a, d) => a + d.v, 0)
  const alvo = `${linha.cod}:${mes ?? `ano${ano}`}`
  const comentarios = comentariosVisiveis(estado, versao.id, usuario).filter((c) => c.alvo === alvo)
  const ccAlvo = ccSel || ccs[0] || ''
  const partes = partesDe(plano, linha.cod, mes, ano ?? 0), maior = Math.max(...partes.map((x) => Math.abs(x.valor)), 1)
  const fecharTudo = () => { setTrilha([]); abrirRastro(null) }, volta = trilha[trilha.length - 1], destino = NAV.find((n) => n.id === ondeMuda(linha.cod))!
  const naReceita = linha.cod === 'DRE920' ? ['DRE910', 'DRE100', 'DRE130'].map((c) => { const l = DRE.find((x) => x.cod === c)!; return mes !== null ? serieMensal(plano, l)[mes] : serieAnual(plano, l)[ano ?? 0] }) : null
  return (
    <Gaveta aberta aoFechar={fecharTudo} titulo="Origem do número">
      <div>
        {volta && <button type="button" className="btn peq rastro-volta" onClick={() => { setTrilha(trilha.slice(0, -1)); abrirRastro(volta) }}><Icone n="voltar" tam={15} />{volta.linha.rotulo}</button>}
        <div className="muted peq">{linha.rotulo} · {periodo}</div>
        {linha.anual !== 'pct' && <b className="rastro-v">{reais(valor)}</b>}
        <div className={`num ${linha.anual === 'pct' ? 'rastro-v' : 'muted'}`}>{valorTxt(linha, valor)}{linha.anual !== 'pct' && ' em R$ mil'}</div>
      </div>
      <Cartao titulo="Como foi calculado" sub={ex ? `${ex.formula}. Regra do documento: ${ex.origem}.` : undefined}>
        {partes.length > 0 && <ul className="partes">{partes.map((x, k) => (
          <li key={x.linha.cod}><button type="button" onClick={() => { setTrilha([...trilha, rastro]); abrirRastro({ linha: x.linha, mes, ano }) }}>
            <span>{x.linha.rotulo}</span><b className="num">{x.valor < 0 ? '−' : k ? '+' : ''} {reais(Math.abs(x.valor))}</b><i aria-hidden="true" className={x.valor < 0 ? 'neg' : ''} style={{ width: `${(Math.abs(x.valor) / maior) * 100}%` }} /><Icone n="chevR" tam={14} /></button></li>))}
          <li className="partes-t"><span>{linha.rotulo}</span><b className="num">= {reais(valor)}</b></li></ul>}
        {naReceita && <p className="rastro-conta"><b>{reais(naReceita[0])}</b> de EBITDA ÷ <b>{reais(naReceita[1] - naReceita[2])}</b> de receita líquida</p>}
        {!partes.length && !naReceita && <p>{ex?.formula ?? 'Soma das linhas abaixo dela, sempre calculada e sem digitação.'}</p>}
        {ex && ex.premissas.length > 0 && <p className="muted peq" style={{ marginTop: 10 }}>Premissas usadas: {ex.premissas.join(', ')}.</p>}
        {!partes.length && !naReceita && destino.acesso(usuario.perfil) && <button type="button" className="btn" style={{ marginTop: 12 }} onClick={() => { fecharTudo(); irPara(destino.id) }}><Icone n={destino.icone} tam={16} />Abrir {destino.rotulo}</button>}
      </Cartao>
      {linhasDetalhe.length > 0 && (
        <Cartao titulo="Detalhe por centro de custo e conta" sub="A soma dos detalhes é igual à linha.">
          <table className="tab"><tbody>
            {linhasDetalhe.map((d, k) => <tr key={k}><td>{d.cc} {NOME_CC[d.cc] ?? ''} · {d.nome}</td><td>{fmt(d.v)}</td></tr>)}
            <tr className="tot"><td>Soma do detalhe</td><td>{fmt(somaDet)}</td></tr>
          </tbody></table>
        </Cartao>
      )}
      <details className="card coment" open={comentarios.length > 0}><summary><Icone n="comentario" tam={17} />Comentários{comentarios.length > 0 && ` (${comentarios.length})`}</summary>
        {comentarios.length > 0 && (
          <ul className="lista">{comentarios.map((c) => <li key={c.id}><Icone n="comentario" /><div><b className="peq">{c.autor === usuario.id ? 'Você' : c.autor}</b> <span className="muted peq">em {c.em.slice(0, 10)} · CC {c.cc}</span><p>{c.texto}</p></div></li>)}</ul>
        )}
        {ccs.length > 0 && (
          <form className="forma" style={{ marginTop: 12 }} onSubmit={(e) => {
            e.preventDefault()
            agir((st, agora) => comentar(st, versao.id, usuario, { alvo, cc: ccAlvo, texto }, { agora }), 'Comentário registrado.') && setTexto('')
          }}>
            <label className="campo">Centro de custo
              <Seletor value={ccAlvo} onChange={(e) => setCcSel(e.target.value)}>{ccs.map((c) => <option key={c} value={c}>{c} · {NOME_CC[c]}</option>)}</Seletor>
            </label>
            <label className="campo" style={{ gridColumn: '1 / -1' }}>Comentário<textarea rows={2} value={texto} onChange={(e) => setTexto(e.target.value)} /></label>
            <button className="btn prim" type="submit" disabled={!texto.trim()}>Comentar</button>
          </form>
        )}
      </details>
    </Gaveta>
  )
}
