import { useDeferredValue, useMemo, useState } from 'react'
import { Aviso, Cabecalho, Cartao, Chip, Gaveta, Icone, Titulo, Seletor, useVisao, Info } from '../comp'
import { Grade, type LinhaGrade } from '../Grade'
import { Arvore, type No } from '../Arvore'
import { Cascata } from '../cascata'
import { Cronograma, Tornado } from '../Desenhos'
import { sensibilidade } from '../../dominio/cenario'
import { passoTexto } from './Explorar'
import { dinheiro, fechar } from '../pontes'
import { baixarXlsx } from '../../exportar/baixar'
import { COR, Grafico } from '../charts'
import { CampoNum, useEditor } from '../campos'
import { anoMesLegivel, dataHora, fmt, fmtCompacto, fmtPct, lerNumero, mesCurto, nomeMes } from '../format'
import { useApp } from '../store'
import { PrazosDePagamento, PremissasPorAno } from '../PorAno'
import { marcasAnuais } from '../marcos'
import { anosDe, ratear } from '../../engine/longoprazo'
import { exigeJustificativa } from '../../engine/opex'
import { cronogramaContrato } from '../../engine/emprestimos'
import { Estrada3D } from '../Estrada3D'
import { justificar, lancar, pode } from '../../gestao/gestao'
import { NOME_CC } from '../../dominio/usuarios'
import type { CodigoTributo, Premissas } from '../../dominio/premissas'

const NOME_TRIBUTO: Record<CodigoTributo, string> = { DRE131: 'PIS', DRE132: 'COFINS', DRE133: 'ISS (fator sobre o município)', DRE134: 'CBS', DRE135: 'IBS', DRE136: 'ICMS' }

function AvisoEdicao() {
  const { podeEditar } = useEditor()
  const { versao } = useApp()
  if (podeEditar) return null
  return <Aviso><div><b>Somente leitura.</b> {versao.situacao === 'Aprovada' ? 'A versão aprovada está congelada; crie uma nova versão para alterar.' : 'Só a Controladoria cadastra premissas. Seu perfil pode consultar.'}</div></Aviso>
}

function Secao({ id, titulo, texto, children }: { id: string; titulo: string; texto?: string; children: React.ReactNode }) {
  return (
    <section className="secao" id={id} style={{ scrollMarginTop: 90 }}>
      <header><h3>{titulo}</h3>{texto && <Info sobre={titulo}>{texto}</Info>}</header>
      <div>{children}</div>
    </section>
  )
}

/** Quanto cada premissa mexe no EBITDA, para mostrar por onde começar. */
function QuantoPesa({ p }: { p: Premissas }) {
  const q = useDeferredValue(p), sens = useMemo(() => sensibilidade(q, 'DRE910', 0).filter((s) => Math.max(Math.abs(s.mais), Math.abs(s.menos)) >= 0.5), [q])
  return (
    <Cartao className="quanto-pesa" titulo={`Quanto cada premissa mexe no EBITDA de ${p.anoInicial}`} sub="Cada barra muda uma premissa por vez e recalcula o plano. Em Sensibilidade e metas você escolhe outro ano e outro resultado.">
      <Tornado titulo="Efeito de cada premissa no EBITDA" itens={sens.map((s) => ({ rotulo: s.rotulo, passo: passoTexto(s), mais: s.mais, menos: s.menos }))} />
    </Cartao>)
}

export function TelaPremissas() {
  const { podeEditar, alterar, p } = useEditor()
  const { plano, usuario } = useApp()
  const d = !podeEditar
  const [vis, abas] = useVisao('premissas', [['alavancas', 'O que mais pesa'], ['receita', 'Receita'], ['anos', 'Ano a ano'], ['custos', 'Folha e caixa'], ['tributos', 'Tributos']])
  const r = plano.resultado
  const ano1 = () => ({ rec: anosDe(r.dre.DRE100, 'soma')[0], ebitda: anosDe(r.dre.DRE910, 'soma')[0], liq: anosDe(r.dre.DRE900, 'soma')[0], caixa: r.fluxo.saldoFinal[11] })
  const agoraV = ano1()
  const [base] = useState(ano1) // referência: como estava quando a tela foi aberta
  const pc = (rotulo: string, get: number, set: (x: Premissas, v: number) => void, extra: object = {}) => (
    <CampoNum rotulo={rotulo} valor={get} escala={100} sufixo="%" dec={2} desabilitado={d} min={0}
      onChange={(v) => alterar(rotulo, (x) => set(x, v), fmtPct(get, 2), fmtPct(v, 2))} {...extra} />)
  const nm = (rotulo: string, get: number, set: (x: Premissas, v: number) => void, extra: object = {}) => (
    <CampoNum rotulo={rotulo} valor={get} desabilitado={d} onChange={(v) => alterar(rotulo, (x) => set(x, v), fmt(get, 2), fmt(v, 2))} {...extra} />)
  const efeito = (rot: string, agora: number, antes: number) => {
    const c = fmtCompacto(agora)
    const dif = agora - antes
    const cd = fmtCompacto(Math.abs(dif))
    return (
      <div key={rot}>
        <div className="rot">{rot}</div>
        <div className="val">R$ {c.v}<small>{c.u}</small></div>
        {Math.abs(dif) < 0.5 ? <span className="var peq">sem variação</span> : <span className={`var peq ${dif > 0 ? 'pos' : 'neg'}`}>{dif > 0 ? '+' : '−'}{cd.v} {cd.u} ({fmtPct(antes === 0 ? null : dif / Math.abs(antes))})</span>}
      </div>)
  }
  return (
    <>
      <Cabecalho abas={abas} titulo="Premissas" texto="Tudo que o cálculo usa: tarifas, tráfego, índices, prazos, alíquotas e vigências. Cada alteração é validada na hora, recalcula o plano e fica registrada." />
      <AvisoEdicao />
      {pode(usuario.perfil, 'consultarDemonstrativos') && <div className="faixa-efeito fixa ordem-1" aria-live="polite">
        {efeito(`Receita em ${p.anoInicial}`, agoraV.rec, base.rec)}
        {efeito(`EBITDA em ${p.anoInicial}`, agoraV.ebitda, base.ebitda)}
        {efeito('Resultado líquido', agoraV.liq, base.liq)}
        {efeito('Caixa em dezembro', agoraV.caixa, base.caixa)}
      </div>}
      {vis === 'alavancas' && pode(usuario.perfil, 'consultarDemonstrativos') && <QuantoPesa p={p} />}
      <div className="card secoes">
          {vis === 'alavancas' && <Secao id="cfg-alavancas" titulo="Mude e veja o efeito" texto={`Mude um destes valores e veja o efeito em ${p.anoInicial} na faixa de resultados, enquanto digita.`}>
            <div style={{ display: 'grid', gap: 20 }}>
              <div className="forma forma-4">
                <CampoNum rotulo="Tarifa leve (R$)" passo={0.1} valor={p.tarifaLeve} desabilitado={d} aoVivo ajuda="Valor da passagem do veículo leve" onChange={(v) => alterar('Tarifa leve (R$)', (x) => { x.tarifaLeve = v }, fmt(p.tarifaLeve, 2), fmt(v, 2))} />
                {pc('Reajuste anual da tarifa', p.indiceTarifa, (x, v) => { x.indiceTarifa = v }, { aoVivo: true, ajuda: 'Aplicado uma vez por ano' })}
                {pc('Crescimento do tráfego por ano', p.crescimentoVegetativo, (x, v) => { x.crescimentoVegetativo = v }, { aoVivo: true, ajuda: 'Crescimento do VDM, o volume diário médio de veículos' })}
                {pc('Payout', p.payoutDividendos ?? 0, (x, v) => { x.payoutDividendos = v }, { aoVivo: true, max: 1, ajuda: 'Parte do lucro do mês anterior que é distribuída como dividendos' })}
              </div>
            </div>
          </Secao>}
          {vis === 'alavancas' && <Secao id="cfg-horizonte" titulo="Horizonte do plano" texto="Até 30 anos, calculados mês a mês.">
            <div className="forma">
              <CampoNum rotulo="Anos do plano" valor={p.meses / 12} inteiro min={1} max={30} desabilitado={d} sufixo="anos"
                onChange={(v) => alterar('Horizonte', (x) => { x.meses = v * 12 }, `${p.meses / 12} anos`, `${v} anos`)} />
              <CampoNum rotulo="Primeiro ano" valor={p.anoInicial} inteiro semMilhar min={2020} max={2100} desabilitado={d}
                onChange={(v) => alterar('Primeiro ano', (x) => { x.anoInicial = v }, String(p.anoInicial), String(v))} />
            </div>
          </Secao>}
          {vis === 'receita' && <Secao id="cfg-receita" titulo="Receita e tarifa" texto="O VDM de cada praça está na tela Receita e tarifa.">
            <div className="forma">
              {nm('Fator do veículo pesado', p.multiplicadorPesado, (x, v) => { x.multiplicadorPesado = v }, { min: 1, ajuda: 'Quantas vezes a tarifa do leve o pesado paga' })}
              {pc('Participação de pesados', p.participacaoPesado, (x, v) => { x.participacaoPesado = v }, { max: 1 })}
              <label className="campo"><span className="rotulo">Mês do aniversário tarifário</span>
                <Seletor className="sel" value={p.mesReajuste} disabled={d} onChange={(e) => { const v = Number(e.target.value); alterar('Mês do reajuste', (x) => { x.mesReajuste = v }, nomeMes(p.mesReajuste - 1), nomeMes(v - 1)) }}>{Array.from({ length: 12 }, (_, m) => <option key={m} value={m + 1}>{nomeMes(m)}</option>)}</Seletor>
                <small>A tarifa sobe uma vez por ano, neste mês.</small></label>
              {pc('Cobrança manual (participação)', p.participacaoManual, (x, v) => { x.participacaoManual = v }, { max: 1 })}
              {pc('Desconto da cobrança AVI', p.descontoAVI, (x, v) => { x.descontoAVI = v }, { max: 1 })}
              {nm('Prazo de recebimento manual', p.prazos.manual, (x, v) => { x.prazos.manual = v }, { inteiro: true, min: 0, max: 28, sufixo: 'dias', ajuda: 'Dias entre a passagem e o dinheiro entrar (D+N)' })}
              {nm('Prazo de recebimento AVI', p.prazos.avi, (x, v) => { x.prazos.avi = v }, { inteiro: true, min: 0, max: 28, sufixo: 'dias', ajuda: 'AVI é a cobrança automática por tag do veículo' })}
              {nm('Receita acessória por mês', p.receitaAcessoriaMensal, (x, v) => { x.receitaAcessoriaMensal = v }, { min: 0, sufixo: 'R$ mil' })}
            </div>
            <h4 style={{ margin: '22px 0 10px', fontSize: 14 }}>Sazonalidade, fator por mês</h4>
            <div className="sazon">
              {p.sazonalidade.map((s, m) => (
                <CampoNum key={nomeMes(m)} rotulo={nomeMes(m)} valor={s} min={0.3} max={2} dec={2} desabilitado={d}
                  onChange={(v) => alterar(`Sazonalidade ${nomeMes(m)}`, (x) => { x.sazonalidade[m] = v }, fmt(s, 2), fmt(v, 2))} />
              ))}
            </div>
          </Secao>}
          {vis === 'anos' && <Secao id="cfg-anos" titulo="Valores próprios por ano" texto="Para quando um ano foge do padrão, como o 2º ano do orçamento. Cada ano compõe sobre o anterior.">
            <PremissasPorAno />
          </Secao>}
          {vis === 'custos' && <Secao id="cfg-custos" titulo="Folha, caixa e dívida" texto="Encargos, provisões, rendimento do caixa e o piso de caixa.">
            <div className="forma">
              {pc('Encargos sociais e trabalhistas', p.folha.encargos, (x, v) => { x.folha.encargos = v })}
              {pc('Provisão de férias e 13º', p.folha.provisaoFeriasDecimo, (x, v) => { x.folha.provisaoFeriasDecimo = v })}
              {pc('Crescimento do quadro por ano', p.folha.crescimentoQuantidade, (x, v) => { x.folha.crescimentoQuantidade = v })}
              {pc('CDI por mês', p.cdiMensal, (x, v) => { x.cdiMensal = v })}
              {pc('% do CDI', p.percentualCDI, (x, v) => { x.percentualCDI = v })}
              {pc('% do caixa aplicado', p.percentualAplicado, (x, v) => { x.percentualAplicado = v }, { max: 1 })}
              {nm('Caixa mínimo', p.caixaMinimo, (x, v) => { x.caixaMinimo = v }, { sufixo: 'R$ mil', min: 0 })}
              {nm('Outras despesas financeiras por mês', p.outrasDespesasFinanceirasMensal, (x, v) => { x.outrasDespesasFinanceirasMensal = v }, { sufixo: 'R$ mil', min: 0 })}
              <label className="campo" style={{ justifyContent: 'flex-end' }}>
                <span style={{ display: 'flex', gap: 8, alignItems: 'center', color: 'var(--texto)' }}><input type="checkbox" checked={p.quitarCaptacaoComSobra ?? true} disabled={d} onChange={(e) => alterar('Quitar captação com a sobra de caixa', (x) => { x.quitarCaptacaoComSobra = e.target.checked }, String(p.quitarCaptacaoComSobra ?? true), String(e.target.checked))} />Quitar a captação sugerida com a sobra de caixa</span>
                <small>Política a confirmar com a Tesouraria. Desligada, a captação fica em aberto até o fim.</small>
              </label>
            </div>
          </Secao>}
          {vis === 'custos' && <Secao id="cfg-pagamento" titulo="Prazo de pagamento" texto="Quanto de cada custo é pago no próprio mês e nos três seguintes. Muda o caixa e os fornecedores do Balanço, não a DRE.">
            <PrazosDePagamento />
          </Secao>}
          {vis === 'tributos' && <Secao id="cfg-lalur" titulo="IR e CSLL (LALUR)" texto="Base de cálculo do lucro real, com compensação de prejuízos limitada a 30% do lucro.">
            <div className="forma">
              {pc('Alíquota de IR', p.lalur.aliquotaIR, (x, v) => { x.lalur.aliquotaIR = v }, { max: 1 })}
              {pc('Adicional de IR', p.lalur.aliquotaAdicional, (x, v) => { x.lalur.aliquotaAdicional = v }, { max: 1 })}
              {nm('Parcela mensal isenta do adicional', p.lalur.limiteAdicionalMensal, (x, v) => { x.lalur.limiteAdicionalMensal = v }, { sufixo: 'R$ mil', min: 0 })}
              {pc('Alíquota da CSLL', p.lalur.aliquotaCSLL, (x, v) => { x.lalur.aliquotaCSLL = v }, { max: 1 })}
              {nm('Prejuízo fiscal inicial, IR', p.lalur.prejuizoInicial, (x, v) => { x.lalur.prejuizoInicial = v }, { sufixo: 'R$ mil', min: 0 })}
              {nm('Base negativa inicial, CSLL', p.lalur.baseNegativaInicial, (x, v) => { x.lalur.baseNegativaInicial = v }, { sufixo: 'R$ mil', min: 0 })}
            </div>
          </Secao>}
          {vis === 'tributos' && <Secao id="cfg-tributos" titulo="Tributos com vigência" texto="O cálculo usa a alíquota vigente no mês projetado.">
            <div style={{ marginBottom: 12 }}><Aviso><div><b>Pendente de confirmação da área fiscal.</b> O calendário e as alíquotas da reforma tributária abaixo são exemplos, neutros em relação ao regime atual.</div></Aviso></div>
            {(Object.keys(NOME_TRIBUTO) as CodigoTributo[]).map((t) => (
              <div key={t} className="tributo">
                <b>{NOME_TRIBUTO[t]}</b>
                <div className="mini">
                  {p.vigencias[t].map((v, k) => (
                    <CampoNum key={v.inicio} rotulo={`${anoMesLegivel(v.inicio)}${v.fim ? ` a ${anoMesLegivel(v.fim)}` : ' em diante'}`} valor={v.aliquota} escala={100} sufixo="%" dec={2} min={0} max={1} desabilitado={d}
                      onChange={(n) => alterar(`${NOME_TRIBUTO[t]} ${v.inicio}`, (x) => { x.vigencias[t][k].aliquota = n }, fmtPct(v.aliquota, 2), fmtPct(n, 2))} />
                  ))}
                </div>
              </div>
            ))}
          </Secao>}
      </div>
    </>
  )
}

/** Receita real do ano anterior, importada, ao lado da projeção do 1º ano. */
function ReceitaAnterior() {
  const { plano } = useApp()
  const { receitaReal = [], pracas, anoInicial: a0 } = plano.premissas
  const meses = [...new Set(receitaReal.map((x) => x.mes))].sort((x, y) => x - y)
  const real = (praca: string, m: number) => receitaReal.find((x) => x.praca === praca && x.mes === m)?.valor
  // Só compara os meses que a praça tem nos dois anos.
  const linhas = pracas.map((pr, k) => { const ms = meses.filter((m) => real(pr.id, m) !== undefined); return { nome: pr.nome, n: ms.length, antes: ms.reduce((t, m) => t + real(pr.id, m)!, 0), depois: ms.reduce((t, m) => t + plano.receitaPraca[k][m], 0), porMes: meses.map((m) => (ms.includes(m) ? plano.receitaPraca[k][m] : 0)) } }).filter((l) => l.n)
  const antes = linhas.reduce((t, l) => t + l.antes, 0), depois = linhas.reduce((t, l) => t + l.depois, 0)
  return (
    <Cartao titulo={`Receita real de ${a0 - 1} e projeção de ${a0}`} sub={`Pedágio, R$ mil, nos mesmos meses e praças: a projeção fica ${antes ? fmtPct(Math.abs(depois / antes - 1)) : '-'} ${depois >= antes ? 'acima' : 'abaixo'} do que foi arrecadado.`}>
      <Grafico titulo="Receita real do ano anterior e projeção" tipo="barras" altura={210} rotulos={meses.map((m) => mesCurto(m, a0).slice(0, 3))} series={[{ nome: `Real ${a0 - 1}`, cor: COR.ardosia, valores: meses.map((m) => receitaReal.filter((x) => x.mes === m).reduce((t, x) => t + x.valor, 0)) }, { nome: `Projeção ${a0}`, cor: COR.dest, valores: meses.map((_, i) => linhas.reduce((t, l) => t + l.porMes[i], 0)) }]} />
      <div className="rolagem livre"><table className="tab"><thead><tr><th>Praça</th><th>Meses</th><th data-tipo="real">Real {a0 - 1}</th><th data-tipo="orcado">Projeção {a0}</th><th>Variação</th></tr></thead>
        <tbody>{linhas.map((l) => <tr key={l.nome}><td>{l.nome}</td><td>{l.n}</td><td>{fmt(l.antes)}</td><td>{fmt(l.depois)}</td><td>{l.antes ? fmtPct(l.depois / l.antes - 1) : '-'}</td></tr>)}</tbody></table></div>
    </Cartao>)
}

export function TelaReceita() {
  const [anoE, setAnoE] = useState(0)
  const [vis, abas] = useVisao('receita', [['resumo', 'Resumo'], ['estrada', 'Estrada'], ['pracas', 'Praças'], ['ajustes', 'Ajustes']])
  const { plano, usuario } = useApp()
  const { podeEditar, alterar, p } = useEditor()
  const r = plano.resultado
  const a0 = p.anoInicial
  const [form, setForm] = useState({ praca: p.pracas[0]?.id ?? '', mes: 1, fator: '1,05', motivo: '' })
  const [np, setNp] = useState({ nome: '', municipio: '', vdm: '', iss: '3,00', inicio: '' })
  const { irPara } = useApp()
  const ped = anosDe(r.dre.DRE111, 'soma').map((v, i) => v + anosDe(r.dre.DRE112, 'soma')[i]), bruta = anosDe(r.dre.DRE100, 'soma'), trib = anosDe(r.dre.DRE130, 'soma')
  const pracasR = plano.premissas.pracas // as do plano calculado: `p` muda antes de o cálculo terminar
  const linsR = Math.max(3, pracasR.length + 1)
  const noR = (id: string, rotulo: string, v: number[], col: number, lin: number, para?: string, extra?: Partial<No>): No => { const d = dinheiro(v[0]); return { id, rotulo, valor: d.v, unidade: d.u, variacao: null, serie: v.slice(0, 6), col, lin, para, ...extra } }
  const nosR: No[] = [
    ...pracasR.map((x, i) => noR(x.id, x.nome, anosDe(plano.receitaPraca[i], 'soma'), 0, i, 'ped')),
    noR('ped', 'Pedágio', ped, 1, Math.max(0, (pracasR.length - 1) / 2), 'bruta'),
    noR('acess', 'Receitas acessórias', bruta.map((v, i) => v - ped[i]), 1, linsR - 1, 'bruta'),
    noR('bruta', 'Receita bruta', bruta, 2, (linsR - 1) / 2, 'liq', { resultado: true }),
    noR('trib', 'Tributos sobre a receita', trib, 2, linsR - 1 + (linsR > 3 ? 0 : 0.35), 'liq', { saida: true, tela: 'dre' }),
    noR('liq', 'Receita líquida', bruta.map((v, i) => v - trib[i]), 3, (linsR - 1) / 2, undefined, { resultado: true, tela: 'dre' }),
  ]
  const meses12 = Array.from({ length: 12 }, (_, i) => mesCurto(i, a0))
  const porAno = anosDe(r.dre.DRE100, 'soma')
  const fatorNum = Number(form.fator.replace(',', '.'))
  const invalido = !(fatorNum > 0 && fatorNum < 3) || !form.motivo.trim() || !p.pracas.length
  return (
    <>
      <Cabecalho abas={abas} titulo="Receita e tarifa" destaque={`${a0}: receita de R$ ${fmtCompacto(r.dre.DRE100.slice(0, 12).reduce((x, y) => x + y, 0)).v} ${fmtCompacto(r.dre.DRE100.slice(0, 12).reduce((x, y) => x + y, 0)).u} em ${p.pracas.length} ${p.pracas.length === 1 ? 'praça' : 'praças'}, com ${fmt(p.pracas.reduce((x, y) => x + y.vdm, 0))} veículos por dia.`} texto="Receita de pedágio por praça, categoria, canal e tipo de tarifa. O VDM (volume diário médio) cresce pelo crescimento vegetativo e pela sazonalidade; a tarifa é reajustada uma vez por ano." />
      {vis === 'resumo' && <>
      <Cartao titulo={`Da praça à receita líquida, ${a0}`} sub={`Barras: ${a0} a ${a0 + Math.min(5, bruta.length - 1)}.`}><Arvore nos={nosR} irPara={irPara} rotulosSerie={bruta.slice(0, 6).map((_, i) => String(a0 + i))} cols={4} lins={linsR} /></Cartao>
      <div className="grade g2">
        <Cartao titulo={`Tarifa leve, ${a0} e ${a0 + 1}`} sub="R$ por passagem. Sobe no mês do aniversário tarifário.">
          <Grafico titulo="Tarifa leve por mês" rotulos={Array.from({ length: Math.min(24, plano.meses) }, (_, i) => mesCurto(i, a0))} altura={228} formatar={(n) => fmt(n, 2)} zeroBase={false} area degrau
            series={[{ nome: 'Tarifa leve', cor: COR.dest, valores: plano.tarifaLeve.slice(0, 24) }]} />
        </Cartao>
        <Cartao titulo={`Receita por canal, ${a0}`} sub={`R$ mil por mês. A receita acessória, de R$ ${fmt(r.dre.DRE113.slice(0, 12).reduce((x, y) => x + y, 0) / 12)} mil por mês em média, fica fora do gráfico para não achatar a escala.`}>
          <Grafico titulo="Receita por canal" rotulos={meses12} altura={200}
            series={[
              { nome: 'Cobrança manual', cor: COR.dest, valores: r.dre.DRE111.slice(0, 12) },
              { nome: 'AVI', cor: COR.ocre, valores: r.dre.DRE112.slice(0, 12) },
            ]} />
        </Cartao>
      </div>
      {!!plano.premissas.receitaReal?.length && <ReceitaAnterior />}
      </>}
      {vis === 'estrada' && <Cartao titulo={`Quanto cada praça arrecada, ${a0 + anoE}`} sub="A altura do bloco é a receita do ano. Toque numa praça para ver os detalhes. A distância entre as praças não está em escala: o cadastro não tem o quilômetro." acoes={<label className="campo-inline">Ano <Seletor value={anoE} onChange={(e) => setAnoE(Number(e.target.value))}>{bruta.map((_, i) => <option key={i} value={i}>{a0 + i}</option>)}</Seletor></label>}>
        <Estrada3D titulo={`Receita por praça em ${a0 + anoE}`} pracas={pracasR.map((x, i) => ({ id: x.id, nome: x.nome, local: x.municipio, receita: anosDe(plano.receitaPraca[i], 'soma')[anoE], vdm: x.vdm * plano.fatorTrafego[anoE] })).filter((x) => x.receita > 0)} />
      </Cartao>}
      {vis === 'pracas' && <>
      <Cartao titulo="Praças" sub={`Receita de ${a0}: R$ ${fmtCompacto(porAno[0]).v} ${fmtCompacto(porAno[0]).u}. O ISS varia por município.`}>
        <p className="dica-rolagem">Role ou deslize a tabela para o lado para ver todas as colunas.</p>
        <div className="rolagem livre"><table className="tab"><thead><tr><th>Praça</th><th className="col-municipio" style={{ textAlign: 'left' }}>Município</th><th>VDM (veículos por dia)</th><th>ISS do município</th><th style={{ textAlign: 'left' }}>Entra em</th><th style={{ textAlign: 'left' }}>Sai em</th></tr></thead>
          <tbody>{p.pracas.map((pr, k) => (
            <tr key={pr.id}><td>{pr.nome}</td><td className="col-municipio" style={{ textAlign: 'left' }}>{pr.municipio}</td>
              <td style={{ width: 150 }}><CampoNum rotulo="" valor={pr.vdm} dec={0} min={0} desabilitado={!podeEditar} onChange={(v) => alterar(`VDM ${pr.nome}`, (x) => { x.pracas[k].vdm = v }, fmt(pr.vdm), fmt(v))} /></td>
              <td style={{ width: 130 }}><CampoNum rotulo="" valor={pr.issAliquota} escala={100} sufixo="%" min={0} max={0.1} desabilitado={!podeEditar} onChange={(v) => alterar(`ISS ${pr.municipio}`, (x) => { x.pracas[k].issAliquota = v }, fmtPct(pr.issAliquota), fmtPct(v))} /></td>
              {(['inicio', 'fim'] as const).map((campo) => (
                <td key={campo} style={{ width: 150 }}>
                  <input type="month" className="campo-mes" data-vazio={pr[campo] ? undefined : campo === 'inicio' ? 'Desde o início' : 'Até o fim'} value={pr[campo] ?? ''} disabled={!podeEditar} aria-label={`${campo === 'inicio' ? 'Entrada' : 'Saída'} da ${pr.nome}`}
                    onChange={(e) => alterar(`${campo === 'inicio' ? 'Entrada' : 'Saída'} da ${pr.nome}`, (x) => {
                      const v = e.target.value || undefined
                      const outra = x.pracas[k][campo === 'inicio' ? 'fim' : 'inicio']
                      if (v && outra && (campo === 'inicio' ? v > outra : v < outra)) throw new Error('A saída da praça não pode ser anterior à entrada.')
                      x.pracas[k][campo] = v
                    }, pr[campo] ?? '', e.target.value)} />
                </td>))}</tr>))}</tbody></table></div>
      </Cartao>
      </>}
      {vis === 'ajustes' && <>
      <Cartao titulo="Nova praça" sub="Uma praça nova entra no plano só a partir do mês de entrada e vale até o fim do plano; a saída, se houver, se ajusta na tabela acima.">
        <form className="forma" onSubmit={(e) => {
          e.preventDefault()
          alterar(`Nova praça ${np.nome}`, (x) => {
            const n = x.pracas.reduce((m, pr) => Math.max(m, Number(pr.id.replace(/\D/g, '')) || 0), 0) + 1
            x.pracas.push({ id: `P${n}`, nome: np.nome.trim(), municipio: np.municipio.trim(), vdm: lerNumero(np.vdm) ?? 0, issAliquota: (lerNumero(np.iss) ?? 0) / 100, inicio: np.inicio || undefined })
          }, '', np.nome)
          setNp({ nome: '', municipio: '', vdm: '', iss: '3,00', inicio: '' })
        }}>
          <label className="campo"><span className="rotulo">Nome</span><input value={np.nome} onChange={(e) => setNp({ ...np, nome: e.target.value })} /></label>
          <label className="campo"><span className="rotulo">Município</span><input value={np.municipio} onChange={(e) => setNp({ ...np, municipio: e.target.value })} /></label>
          <label className="campo"><span className="rotulo">VDM</span><span className="cx comun"><input className="num" style={{ paddingRight: 77 }} value={np.vdm} onChange={(e) => setNp({ ...np, vdm: e.target.value })} /><span className="un" aria-hidden="true">veíc./dia</span></span></label>
          <label className="campo"><span className="rotulo">ISS do município</span><span className="cx comun"><input style={{ paddingRight: 21 }} className="num" value={np.iss} onChange={(e) => setNp({ ...np, iss: e.target.value })} /><span className="un" aria-hidden="true">%</span></span></label>
          <label className="campo larga-celular"><span className="rotulo">Entra em</span><input type="month" className="campo-mes" data-vazio={np.inicio ? undefined : 'Desde o início'} value={np.inicio} onChange={(e) => setNp({ ...np, inicio: e.target.value })} /></label>
          <div className="linha-h" style={{ gridColumn: '1 / -1' }}><button className="btn prim" type="submit" disabled={!podeEditar || !np.nome.trim() || !np.municipio.trim() || !((lerNumero(np.vdm) ?? 0) > 0)}>Adicionar praça</button>
            {(!np.nome.trim() || !np.municipio.trim() || !((lerNumero(np.vdm) ?? 0) > 0)) && <small className="muted">Informe nome, município e um VDM maior que zero.</small>}</div>
        </form>
      </Cartao>
      <Cartao titulo="Ajuste manual do VDM" sub="Para ano bissexto, feriado prolongado e casos parecidos. Guarda valor calculado, valor ajustado, motivo e autor.">
        <form className="forma" onSubmit={(e) => {
          e.preventDefault()
          alterar('Ajuste de VDM', (x) => { x.ajustesVdm.push({ praca: form.praca, mes: form.mes - 1, fator: fatorNum, motivo: form.motivo.trim(), autor: usuario.nome }) }, '', `${form.praca} mês ${form.mes} x${fatorNum}`)
          setForm({ ...form, motivo: '' })
        }}>
          <label className="campo larga-celular">Praça<Seletor value={form.praca} onChange={(e) => setForm({ ...form, praca: e.target.value })}>{p.pracas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</Seletor></label>
          <label className="campo">Mês do plano<Seletor value={form.mes} onChange={(e) => setForm({ ...form, mes: Number(e.target.value) })}>{Array.from({ length: Math.min(p.meses, 36) }, (_, i) => <option key={i} value={i + 1}>{mesCurto(i, a0)}</option>)}</Seletor></label>
          <label className="campo">Fator sobre o VDM<input value={form.fator} onChange={(e) => setForm({ ...form, fator: e.target.value })} className={`num ${fatorNum > 0 && fatorNum < 3 ? '' : 'invalido'}`} /></label>
          <label className="campo" style={{ gridColumn: 'span 2' }}>Motivo (obrigatório)<input value={form.motivo} onChange={(e) => setForm({ ...form, motivo: e.target.value })} placeholder="Ex.: feriado prolongado" /></label>
          <div style={{ display: 'flex', alignItems: 'flex-end' }}><button className="btn prim" type="submit" disabled={invalido || !podeEditar}>Registrar ajuste</button></div>
        </form>
        {plano.ajustes.length > 0 && (
          <div className="rolagem livre" style={{ marginTop: 14 }}><table className="tab"><thead><tr><th>Praça</th><th>Mês</th><th>VDM calculado</th><th>VDM ajustado</th><th>Motivo</th><th>Autor</th></tr></thead>
            <tbody>{plano.ajustes.map((a, k) => <tr key={k}><td>{a.praca}</td><td>{mesCurto(a.mes, a0)}</td><td>{fmt(a.valorCalculado)}</td><td>{fmt(a.valorAjustado)}</td><td style={{ textAlign: 'left' }}>{a.motivo}</td><td style={{ textAlign: 'left' }}>{a.autor}</td></tr>)}</tbody></table></div>
        )}
      </Cartao>
      </>}
    </>
  )
}

export function TelaFolha() {
  const [vis, abas] = useVisao('folha', [['resumo', 'Resumo'], ['cc', 'Centros de custo'], ['sind', 'Sindicatos']])
  const { plano, ccs, usuario } = useApp()
  const { podeEditar, alterar, p } = useEditor()
  const a0 = p.anoInicial
  const verTudo = usuario.perfil !== 'areas' && usuario.perfil !== 'gerencia'
  const porCC = plano.detalheCustos.filter((d) => d.rubrica === 'DRE211' && (verTudo || ccs.includes(d.cc)))
  const total = anosDe(Array.from({ length: plano.meses }, (_, i) => porCC.reduce((t, d) => t + d.valores[i], 0)), 'soma') // só o que o perfil pode ver
  const pessoas = p.folha.linhas.filter((l) => verTudo || ccs.includes(l.cc)).reduce((a, l) => a + l.quantidade, 0)
  return (
    <>
      <Cabecalho abas={abas} titulo="Folha" destaque={`${a0}: folha de R$ ${fmtCompacto(total[0]).v} ${fmtCompacto(total[0]).u} para ${fmt(pessoas)} pessoas, com encargos e provisões.`} texto="Custo médio por centro de custo, função e nível, multiplicado pelo quantitativo, com dissídio de cada sindicato a partir da sua data-base. Os dados aparecem agregados, sem identificar pessoas. Encargos, dissídio e quadro de um ano específico ficam em Premissas, Valores próprios por ano." />
      {vis === 'resumo' && <>
      <div className="grade g3 tira">
        <Cartao className="kpi"><div className="rot">Quadro de pessoal</div><div className="val num">{fmt(pessoas)}<small>pessoas</small></div></Cartao>
        <Cartao className="kpi"><div className="rot">Custo de folha em {a0}</div><div className="val num">R$ {fmtCompacto(total[0]).v}<small>{fmtCompacto(total[0]).u}</small></div></Cartao>
        <Cartao className="kpi"><div className="rot">Encargos e provisões</div><div className="val num">{fmtPct(p.folha.encargos, 0)}<small>+ {fmtPct(p.folha.provisaoFeriasDecimo, 0)} de férias e 13º</small></div></Cartao>
      </div>
      {porCC.length > 1 && <Cartao titulo={`Quem compõe a folha, ${a0}`} sub="Cada degrau é um centro de custo, com encargos e provisões."><Cascata titulo={`Folha de ${a0} por centro de custo`} altura={230} etapas={[...porCC.map((d) => ({ rotulo: NOME_CC[d.cc], valor: d.valores.slice(0, 12).reduce((x, y) => x + y, 0) })), { rotulo: 'Folha total', valor: total[0], total: true }]} /></Cartao>}
      </>}
      {vis === 'cc' && <>
      <Cartao titulo={`Custo por centro de custo, ${a0}`} sub="R$ mil por mês, incluindo a provisão de férias e 13º (paga nos meses parametrizados).">
        <p className="dica-rolagem">Role ou deslize a tabela para o lado para ver os outros meses.</p>
        <div className="rolagem livre"><table className="tab"><thead><tr><th>Centro de custo</th><th className="ano">Total {a0}</th>{Array.from({ length: 12 }, (_, i) => <th key={i}>{mesCurto(i, a0)}</th>)}</tr></thead>
          <tbody>{porCC.map((d) => <tr key={d.cc}><td><div>{NOME_CC[d.cc]}</div><div className="muted peq">Centro de custo {d.cc}</div></td><td className="ano">{fmt(d.valores.slice(0, 12).reduce((a, b) => a + b, 0))}</td>{d.valores.slice(0, 12).map((v, i) => <td key={i}>{fmt(v)}</td>)}</tr>)}</tbody></table></div>
      </Cartao>
      </>}
      {vis === 'sind' && <>
      <Cartao titulo="Sindicatos e dissídio" sub="O dissídio vale a partir da data-base de cada sindicato.">
        <p className="dica-rolagem">Role ou deslize a tabela para o lado para ver todas as colunas.</p>
        <div className="rolagem livre"><table className="tab">
          <thead><tr><th>Sindicato</th><th style={{ textAlign: 'left' }}>Dissídio</th><th style={{ textAlign: 'left' }}>Mês da data-base</th><th style={{ textAlign: 'left' }}>Impacto no ano</th></tr></thead>
          <tbody>{p.folha.sindicatos.map((si, k) => {
            const quadro = p.folha.linhas.filter((l) => l.sindicato === si.id && (verTudo || ccs.includes(l.cc))).reduce((acc, l) => acc + l.quantidade * l.salario * (1 + p.folha.encargos), 0) / 1000
            const meses = 13 - si.mesDataBase
            return (
              <tr key={si.id}><th scope="row">{si.nome}</th>
                <td style={{ width: 150 }}><CampoNum rotulo="" valor={si.percentual} escala={100} sufixo="%" min={0} max={0.5} desabilitado={!podeEditar} onChange={(v) => alterar(`Dissídio ${si.nome}`, (x) => { x.folha.sindicatos[k].percentual = v }, fmtPct(si.percentual), fmtPct(v))} /></td>
                <td style={{ width: 170, textAlign: 'left' }}><Seletor className="sel" style={{ width: 140 }} aria-label={`Mês da data-base de ${si.nome}`} value={si.mesDataBase} disabled={!podeEditar} onChange={(e) => { const v = Number(e.target.value); alterar(`Data-base ${si.nome}`, (x) => { x.folha.sindicatos[k].mesDataBase = v }, nomeMes(si.mesDataBase - 1), nomeMes(v - 1)) }}>{Array.from({ length: 12 }, (_, m) => <option key={m} value={m + 1}>{nomeMes(m)}</option>)}</Seletor></td>
                <td style={{ textAlign: 'left' }}>R$ {fmt(quadro * si.percentual * meses)} mil a mais em {a0}, a partir de {nomeMes(si.mesDataBase - 1)}</td></tr>)
          })}</tbody></table></div>
      </Cartao>
      </>}
      {vis === 'resumo' && <>
      <Cartao titulo="Custo de folha por ano" sub="R$ por ano, soma dos 12 meses, com encargos e provisões."><Grafico titulo="Custo de folha por ano" marcas={marcasAnuais(plano)} tipo="barras" rotulos={total.map((_, i) => String(a0 + i))} altura={200} formatar={(n) => fmtCompacto(n).v + ' ' + fmtCompacto(n).u} series={[{ nome: 'Folha', cor: COR.dest, valores: total }]} /></Cartao>
      </>}
    </>
  )
}

type Pendente = { conta: string; cc: string; nome: string; valores: Record<number, number | undefined>; desvio: number }

export function TelaOpex() {
  const { plano, ccs, usuario, usuarios, versao, estado, agir } = useApp()
  const { alterar, p, podeEditar } = useEditor()
  const limite = p.limiteDesvioOpex ?? 0.2
  const a0 = p.anoInicial
  const [pend, setPend] = useState<Pendente | null>(null)
  const [texto, setTexto] = useState('')
  const [rat, setRat] = useState<{ conta: string; cc: string; nome: string } | null>(null)
  const [atual, setAtual] = useState<string | null>(null)
  const [detalhe, setDetalhe] = useState(() => window.innerWidth >= 1600)
  const [maisAcoes, setMaisAcoes] = useState(false)
  const [composicao, setComposicao] = useState(() => window.innerHeight >= 1000)
  const [recolhidos, setRecolhidos] = useState<Set<string>>(new Set())
  const [anoOpex, setAnoOpex] = useState(0)
  const nAnosOpex = Math.min(2, plano.meses / 12), ano = Math.min(anoOpex, nAnosOpex - 1), ini = ano * 12, anoTxt = a0 + ano
  const [filtroCc, setFiltroCc] = useState('todos'), [busca, setBusca] = useState('')
  const visiveis = plano.detalheCustos.filter((d) => d.rubrica !== 'DRE211' && (usuario.perfil === 'controladoria' || usuario.perfil === 'diretoria' || usuario.perfil === 'conselho' || ccs.includes(d.cc)))
    .sort((a, b) => a.cc.localeCompare(b.cc) || a.conta.localeCompare(b.conta))
  const linhasPorConta = new Map(p.opex.map((l) => [l.conta, l]))
  const mediaDe = (l: Premissas['opex'][number]) => (l.realizadoNoPeriodo / l.mesesDoPeriodo) * (1 + l.indice) * (ano ? 1 + (l.indiceAno2 ?? l.indice) : 1)

  /** Valida o desvio de todos os meses antes de gravar. Sem justificativa, não grava e devolve 'justificar'. */
  const lancarLote = (conta: string, cc: string, nome: string, valores: Record<number, number | undefined>, justificativa?: string): 'ok' | 'recusado' | 'justificar' => {
    const l = linhasPorConta.get(conta)!
    const media = mediaDe(l)
    const exige = Object.values(valores).some((v) => v !== undefined && exigeJustificativa(v, media, limite))
    const just = (justificativa ?? l.justificativa ?? '').trim()
    if (exige && !just) return 'justificar'
    const n = Object.keys(valores).length
    const ok = agir((e, agora) => {
      const np = structuredClone(versao.premissas)
      const ln = np.opex.find((x) => x.conta === conta)!
      if (justificativa?.trim()) ln.justificativa = justificativa.trim()
      ln.manual = Array.from({ length: 24 }, (_, i) => ln.manual?.[i] ?? undefined)
      for (const [m, v] of Object.entries(valores)) ln.manual[ini + Number(m)] = v
      return lancar(e, versao.id, usuario, cc, { agora, premissas: np, registro: `lancamento:${versao.id}:${conta}`, anterior: '', novo: n === 1 ? `${mesCurto(ini + Number(Object.keys(valores)[0]), a0)}: ${fmt(Object.values(valores)[0], 2)}` : `${n} meses` })
    }, n > 1 ? `${n} meses lançados em ${nome}.` : undefined)
    return ok ? 'ok' : 'recusado'
  }
  const tentar = (conta: string, cc: string, nome: string, valores: Record<number, number | undefined>): 'ok' | 'recusado' => {
    const r = lancarLote(conta, cc, nome, valores)
    if (r === 'justificar') {
      const l = linhasPorConta.get(conta)!
      const maior = Math.max(...Object.values(valores).filter((v): v is number => v !== undefined).map((v) => Math.abs(v - mediaDe(l)) / Math.max(1e-9, Math.abs(mediaDe(l)))))
      setPend({ conta, cc, nome, valores, desvio: maior }); setTexto('')
      return 'recusado'
    }
    return r
  }
  const justificarLinha = (conta: string, cc: string, t: string) =>
    agir((e, agora) => {
      const np = structuredClone(versao.premissas)
      np.opex.find((x) => x.conta === conta)!.justificativa = t
      return justificar(e, versao.id, usuario, cc, { agora, premissas: np, registro: `justificativa:${versao.id}:${conta}`, anterior: '', novo: t })
    }, 'Justificativa registrada.')
  const doAno = (v: number[]) => v.slice(ini, ini + 12)
  const soma12 = (v: number[]) => doAno(v).reduce((x, y) => x + y, 0)
  const filtradas = visiveis.filter((d) => (filtroCc === 'todos' || d.cc === filtroCc) && `${d.conta} ${d.nome}`.toLowerCase().includes(busca.toLowerCase()))
  const centros = [...new Set(visiveis.map((d) => d.cc))]
  const somar = (ds: typeof visiveis) => Array.from({ length: 12 }, (_, m) => ds.reduce((t, d) => t + d.valores[ini + m], 0)), somaMeses = (v: number[]) => v.reduce((x, y) => x + y, 0)
  const grupo = (id: string, codigo: string, nome: string, ds: typeof visiveis): LinhaGrade => { const v = somar(ds); return { id, codigo, nome, grupo: true, valores: v, total: somaMeses(v), info: ['', fmt(somaMeses(v) / 12)], dados: { 'data-cc': codigo } } }
  const linhas: LinhaGrade[] = [...new Set(filtradas.map((d) => d.cc))].flatMap((cc) => {
    const ds = filtradas.filter((d) => d.cc === cc)
    return [grupo(cc, cc, NOME_CC[cc] ?? '', ds), ...ds.map((d): LinhaGrade => {
      const l = linhasPorConta.get(d.conta)!, emPend = pend?.conta === d.conta
      return {
        id: d.conta, codigo: d.conta, nome: d.nome, pai: cc, total: soma12(d.valores), dados: { 'data-cc': cc },
        valores: doAno(d.valores).map((v, i) => (emPend && i in pend.valores ? pend.valores[i] ?? v : v)),
        info: [l.regra ? 'regra' : fmtPct(ano ? l.indiceAno2 ?? l.indice : l.indice), fmt(soma12(d.valores) / 12)],
        marca: l.justificativa ? <span className="g-marca" title={`Justificativa: ${l.justificativa}`}><Icone n="comentario" tam={13} /><span className="sr">com justificativa</span></span> : undefined,
        estado: (i) => (l.regra ? 'regra' : emPend && i in pend.valores ? 'pendente' : (l.manual?.[ini + i] ?? null) !== null ? 'alterada' : 'editavel'),
      }
    })]
  })
  const base = visiveis.reduce((t, d) => { const l = linhasPorConta.get(d.conta)!; return l.regra ? t : t + (l.realizadoNoPeriodo / l.mesesDoPeriodo) * 12 }, 0)
  const totalBase = visiveis.reduce((t, d) => (linhasPorConta.get(d.conta)!.regra ? t : t + soma12(d.valores)), 0)
  const total = visiveis.reduce((t, d) => t + soma12(d.valores), 0)
  const contratual = visiveis.filter((d) => d.rubrica.startsWith('DRE22')).reduce((t, d) => t + soma12(d.valores), 0) // na Visão geral aparecem fora do Opex
  const alteradas = visiveis.reduce((t, d) => t + (linhasPorConta.get(d.conta)!.manual?.slice(ini, ini + 12).filter((v) => v !== undefined && v !== null).length ?? 0), 0)
  const maior = visiveis.reduce<(typeof visiveis)[number] | undefined>((m, d) => (!m || soma12(d.valores) > soma12(m.valores) ? d : m), undefined)
  const escolhida = atual ?? (detalhe ? maior?.conta ?? null : null), dAtual = visiveis.find((d) => d.conta === escolhida), lAtual = dAtual && linhasPorConta.get(dAtual.conta)
  const variacao = base ? totalBase / base - 1 : 0
  const semRegra = visiveis.map((d) => ({ d, l: linhasPorConta.get(d.conta)! })).filter((x) => !x.l.regra)
  const indiceR = semRegra.reduce((t, { l }) => t + (mediaDe(l) - l.realizadoNoPeriodo / l.mesesDoPeriodo) * 12, 0)
  const etapasOpex = fechar({ rotulo: 'Base realizada em 12 meses', valor: base }, [{ rotulo: 'Correção pelos índices', valor: indiceR }, { rotulo: 'Valores alterados', valor: totalBase - base - indiceR }, { rotulo: 'Contas por regra', valor: total - totalBase }], { rotulo: `Orçado ${anoTxt}`, valor: total })
  const exportar = () => baixarXlsx('opex.xlsx', [{ nome: `Opex ${anoTxt}`, linhas: [['CC', 'Conta', 'Descrição', `Total ${anoTxt}`, ...Array.from({ length: 12 }, (_, i) => mesCurto(ini + i, a0))], ...filtradas.map((d) => [d.cc, d.conta, d.nome, soma12(d.valores), ...doAno(d.valores)])] }])

  if (visiveis.length === 0) return <><Titulo titulo="Opex" /><Aviso>Você não tem centros de custo de Opex sob sua responsabilidade nesta versão.</Aviso></>
  return (
    <>
      <Titulo titulo="Opex" fatos={[
        { r: `Total ${anoTxt}, R$ mil`, v: fmt(total), ...(contratual > 0.5 && contratual < total ? { d: `${fmt(total - contratual)} de operação e ${fmt(contratual)} de custos contratuais` } : {}) }, { r: 'Média por mês', v: fmt(total / 12) },
        { r: 'Contra a base realizada', v: `${variacao >= 0 ? '+' : '−'}${fmtPct(Math.abs(variacao))}` },
        { r: 'Meses alterados', v: alteradas }, { r: 'Contas', v: visiveis.length },
      ]} acoes={podeEditar
        ? <div className="lim-opex"><CampoNum rotulo="Desvio que exige justificativa" valor={limite} escala={100} sufixo="%" min={0} max={5} dec={0} ajuda="Compara o mês orçado com a média do realizado, já corrigida." onChange={(v) => alterar('Limite de desvio do Opex', (x) => { x.limiteDesvioOpex = v }, fmtPct(limite, 0), fmtPct(v, 0))} /></div>
        : <span className="muted peq">Desvio acima de <b>{fmtPct(limite, 0)}</b> exige justificativa. Valor definido pela Controladoria.</span>} />
      <div className={`ferr ferr-opex nao-imprimir ${maisAcoes ? 'aberta' : ''}`} role="toolbar" aria-label="Ferramentas do Opex">
        {nAnosOpex > 1 && <label className="ferr-campo"><span>Ano</span><Seletor className="sel" value={ano} onChange={(e) => { setAnoOpex(Number(e.target.value)); setPend(null) }}><option value={0}>{a0}</option><option value={1}>{a0 + 1}</option></Seletor></label>}
        <label className="ferr-campo"><span>Centro de custo</span><Seletor className="sel" value={filtroCc} onChange={(e) => setFiltroCc(e.target.value)}><option value="todos">Todos</option>{centros.map((cc) => <option key={cc} value={cc}>{cc} {NOME_CC[cc]}</option>)}</Seletor></label>
        <label className="ferr-campo"><span className="sr">Buscar conta</span><input type="search" placeholder="Buscar conta" value={busca} onChange={(e) => setBusca(e.target.value)} /></label>
        <button className="btn so-celular" aria-expanded={maisAcoes} onClick={() => setMaisAcoes(!maisAcoes)}><Icone n={maisAcoes ? 'cima' : 'baixo'} tam={14} />{maisAcoes ? 'Menos ações' : 'Mais ações'}</button>
        <i />
        <button className="ferr-b" onClick={() => setRecolhidos(recolhidos.size ? new Set() : new Set(centros))}><Icone n={recolhidos.size ? 'expandir' : 'recolher'} />{recolhidos.size ? 'Expandir tudo' : 'Recolher tudo'}</button>
        <button className="ferr-b" disabled={!lAtual || !!lAtual.regra} title={lAtual ? undefined : 'Escolha uma conta na tabela'} onClick={() => dAtual && setRat({ conta: dAtual.conta, cc: dAtual.cc, nome: dAtual.nome })}><Icone n="ratear" />Ratear</button>
        <button className="ferr-b" onClick={exportar}><Icone n="baixar" />Excel</button>
        <span className="esp" />
        <button className="ferr-b" aria-pressed={composicao} onClick={() => setComposicao(!composicao)}><Icone n="indicador" />Composição</button>
        <button className="ferr-b" aria-pressed={detalhe} onClick={() => setDetalhe(!detalhe)}><Icone n="lateralD" />Detalhes</button>
      </div>
      {pend && (
        <div className="faixa-msg" role="alert">
          <Icone n="alerta" />
          <div><b>{pend.nome}: o valor desvia {fmtPct(pend.desvio, 0)} da média, acima do limite de {fmtPct(limite, 0)}.</b> O valor digitado está guardado na célula e só entra no plano com a justificativa.</div>
          <label className="campo"><span className="sr">Justificativa</span><input autoFocus placeholder="Escreva a justificativa" value={texto} onChange={(e) => setTexto(e.target.value)} /></label>
          <button className="btn prim" disabled={!texto.trim()} onClick={() => { if (lancarLote(pend.conta, pend.cc, pend.nome, pend.valores, texto) === 'ok') setPend(null) }}>Justificar e lançar</button>
          <button className="btn" onClick={() => setPend(null)}>Cancelar</button>
        </div>
      )}
      {composicao && <section className="bloco"><header><h2>Da base realizada ao orçado, {anoTxt}</h2><span className="muted">R$</span></header><Cascata titulo={`Opex de ${anoTxt}, da base realizada ao orçado`} etapas={etapasOpex} altura={190} aproximar /></section>}
      <div className={`area ${detalhe ? 'com-detalhe' : ''}`}>
        <Grade key={ano} rotulo={`Opex de ${anoTxt} por centro de custo e conta, em R$ mil`} linhas={linhas} recolhidos={recolhidos}
          aoRecolher={(id) => setRecolhidos((r) => { const n = new Set(r); if (!n.delete(id)) n.add(id); return n })}
          cabecalhoNome="Conta, em R$ mil" cabecalhoInfo={['Índice', 'Média']} cabecalhoTotal={`Total ${anoTxt}`} tipoTotal="orcado"
          colunas={Array.from({ length: 12 }, (_, i) => ({ rotulo: mesCurto(ini + i, a0), tipo: 'orcado' }))}
          rodape={{ ...grupo('total', '', 'Total', filtradas), grupo: false }}
          selecionada={escolhida ?? undefined} aoSelecionar={setAtual}
          aoLancar={(conta, valores) => { const d = visiveis.find((x) => x.conta === conta)!; return tentar(d.conta, d.cc, d.nome, valores) === 'ok' }}
          legenda={<><span><i className="l-editavel" />Editável</span><span><i className="l-regra" />Calculado por regra</span><span><i className="l-alterada" />Alterado</span></>} />
        {detalhe && (
          <aside className="detalhe" aria-label="Detalhes da conta">
            <header><h2>{dAtual ? dAtual.nome : 'Detalhes'}</h2><button className="ferr-b" aria-label="Fechar detalhes" onClick={() => setDetalhe(false)}><Icone n="fechar" /></button></header>
            {!dAtual || !lAtual ? <p className="muted">Escolha uma conta na tabela para ver de onde vem o valor.</p> : (
              <>
                <section><h3>Origem do valor</h3>
                  <dl className="pares">
                    <div><dt>Conta</dt><dd>{dAtual.conta}</dd></div><div><dt>Centro de custo</dt><dd>{dAtual.cc} {NOME_CC[dAtual.cc]}</dd></div>
                    {lAtual.regra ? <div><dt>Cálculo</dt><dd>Regra própria da conta</dd></div> : <>
                      <div><dt>Realizado em {lAtual.mesesDoPeriodo} meses</dt><dd>{fmt(lAtual.realizadoNoPeriodo)}</dd></div>
                      <div><dt>Média do período</dt><dd>{fmt(lAtual.realizadoNoPeriodo / lAtual.mesesDoPeriodo, 1)}</dd></div>
                      <div><dt>Índice de correção</dt><dd>{fmtPct(lAtual.indice)}</dd></div>
                      <div><dt>Média corrigida</dt><dd>{fmt(mediaDe(lAtual), 1)}</dd></div></>}
                    <div className="forte"><dt>Total {anoTxt}</dt><dd>{fmt(soma12(dAtual.valores))}</dd></div>
                  </dl>
                </section>
                {!lAtual.regra && podeEditar && <section className="indices-conta"><h3>Índices da conta</h3>
                  <CampoNum rotulo="Todo ano" valor={lAtual.indice} escala={100} sufixo="%" min={-0.5} max={1} onChange={(v) => alterar(`Índice de ${dAtual.nome}`, (x) => { x.opex.find((l) => l.conta === dAtual.conta)!.indice = v }, fmtPct(lAtual.indice), fmtPct(v))} />
                  {nAnosOpex > 1 && <CampoNum rotulo={`Só em ${a0 + 1}`} valor={lAtual.indiceAno2 ?? lAtual.indice} escala={100} sufixo="%" min={-0.5} max={1} onChange={(v) => alterar(`Índice de ${dAtual.nome} em ${a0 + 1}`, (x) => { x.opex.find((l) => l.conta === dAtual.conta)!.indiceAno2 = v }, fmtPct(lAtual.indiceAno2 ?? lAtual.indice), fmtPct(v))} />}</section>}
                <section><h3>Mês a mês</h3>
                  <Grafico titulo={`${dAtual.nome} por mês`} tipo="barras" altura={130} rotulos={Array.from({ length: 12 }, (_, i) => mesCurto(i, a0).slice(0, 3))} series={[{ nome: 'Orçado', cor: COR.dest, valores: doAno(dAtual.valores) }]} /></section>
                <form id="just-conta" key={dAtual.conta + (lAtual.justificativa ?? '')} onSubmit={(e) => { e.preventDefault(); justificarLinha(dAtual.conta, dAtual.cc, String(new FormData(e.currentTarget).get('just')).trim()) }}>
                  <label className="campo"><span className="rotulo">Justificativa da conta</span><textarea name="just" rows={3} defaultValue={lAtual.justificativa ?? ''} /></label>
                </form>
                <section><h3>Histórico</h3>
                  {(() => { const h = estado.auditoria.filter((r) => r.registro.endsWith(`${versao.id}:${dAtual.conta}`)).slice(-5).reverse()
                    return h.length === 0 ? <p className="muted">Nenhuma alteração nesta versão.</p> : <ul className="hist">{h.map((r, k) => <li key={k}><b>{r.novo}</b><span>{usuarios.find((u) => u.id === r.usuario)?.nome ?? r.usuario}, {dataHora(r.em)}</span></li>)}</ul> })()}
                </section>
                <footer className="det-pe"><button className="btn prim" type="submit" form="just-conta">Salvar justificativa</button></footer>
              </>)}
          </aside>)}
      </div>
      {rat && <RatearOpex alvo={rat} aoFechar={() => setRat(null)} aoAplicar={(valores) => { tentar(rat.conta, rat.cc, rat.nome, valores); setRat(null) }} sazonalidade={p.sazonalidade} />}
    </>
  )
}

function RatearOpex({ alvo, aoFechar, aoAplicar, sazonalidade }: { alvo: { nome: string }; aoFechar: () => void; aoAplicar: (v: Record<number, number>) => void; sazonalidade: number[] }) {
  const [total, setTotal] = useState(12000)
  const [modo, setModo] = useState<'igual' | 'proporcional' | 'peso'>('igual')
  const [pesos, setPesos] = useState('1; 1; 1; 1; 1; 1; 2; 2; 1; 1; 1; 2')
  let valores: number[] = [], erro = ''
  try {
    const base = modo === 'proporcional' ? sazonalidade : modo === 'peso' ? pesos.split(/[;\s]+/).filter(Boolean).map((t) => { const n = lerNumero(t); if (n === null) throw new Error('Os pesos precisam ser números.'); return n }) : undefined
    if (modo === 'peso' && base!.length !== 12) throw new Error('Informe 12 pesos, um por mês.')
    valores = ratear(total, modo, base)
  } catch (e) { erro = (e as Error).message }
  return (
    <Gaveta aberta aoFechar={aoFechar} titulo="Ratear total anual">
      <p className="muted">{alvo.nome}. O total digitado é repartido pelos 12 meses sem mudar o valor do ano.</p>
      <CampoNum rotulo="Total do ano (R$ mil)" valor={total} dec={2} min={0} onChange={setTotal} />
      <label className="campo"><span className="rotulo">Como ratear</span>
        <Seletor value={modo} onChange={(e) => setModo(e.target.value as typeof modo)}>
          <option value="igual">Igual em todos os meses</option><option value="proporcional">Proporcional à sazonalidade</option><option value="peso">Por pesos que eu informo</option>
        </Seletor></label>
      {modo === 'peso' && <label className="campo"><span className="rotulo">12 pesos separados por ponto e vírgula</span><input value={pesos} onChange={(e) => setPesos(e.target.value)} /></label>}
      {erro ? <Aviso>{erro}</Aviso> : (
        <div className="rolagem livre"><table className="tab"><tbody>{valores.map((v, i) => <tr key={i}><td>Mês {i + 1}</td><td>{fmt(v, 2)}</td></tr>)}
          <tr className="tot"><td>Total</td><td>{fmt(valores.reduce((a, b) => a + b, 0), 2)}</td></tr></tbody></table></div>)}
      <button className="btn prim" disabled={!!erro} onClick={() => aoAplicar(Object.fromEntries(valores.map((v, i) => [i, v])) as Record<number, number>)}>Aplicar aos 12 meses</button>
    </Gaveta>
  )
}

export function TelaCapex() {
  const [vis, abas] = useVisao('capex', [['resumo', 'Resumo'], ['obras', 'Obras']])
  const { plano } = useApp()
  const { podeEditar, alterar, p } = useEditor()
  const a0 = p.anoInicial
  const capexAno = anosDe(plano.entrada.capex, 'soma'), dep = anosDe(plano.entrada.depreciacao, 'soma')
  const [form, setForm] = useState({ classe: '', valor: '', entrada: `${a0 + 1}-06`, taxa: '5,0', desembolso: `${a0}-12` })
  const [todos, setTodos] = useState(false)
  const valor = Number(form.valor.replace(',', '.'))
  const dataOk = (s: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(s)
  const ok = form.classe.trim() && valor > 0 && dataOk(form.entrada) && dataOk(form.desembolso)
  return (
    <>
      <Cabecalho abas={abas} titulo="Capex e depreciação" destaque={`${a0}: investimento de R$ ${fmtCompacto(capexAno[0]).v} ${fmtCompacto(capexAno[0]).u} e depreciação de R$ ${fmtCompacto(dep[0]).v} ${fmtCompacto(dep[0]).u}.`} texto="Cada investimento informa classe, valor, cronograma de desembolso, data de entrada em operação e taxa. A depreciação é linear a partir do mês seguinte à entrada e termina, no máximo, no fim da concessão." />
      {vis === 'resumo' && <>
      <Cartao titulo="Investimentos e depreciação por ano" sub="Valores em R$">
          <Grafico titulo="Capex e depreciação por ano" marcas={marcasAnuais(plano)} tipo="barras" rotulos={capexAno.map((_, i) => String(a0 + i))} altura={220} formatar={(n) => fmtCompacto(n).v + ' ' + fmtCompacto(n).u}
            series={[{ nome: 'Capex', cor: COR.dest, valores: capexAno }, { nome: 'Depreciação e amortização', cor: COR.ocre, valores: dep }]} />
      </Cartao>
      {p.investimentos.length > 0 && <Cartao titulo="Cronograma das obras" sub="Do primeiro desembolso à entrada em operação."><Cronograma anoInicial={a0} obras={p.investimentos.slice(0, todos ? undefined : 8).map((i) => { const ms = i.cronograma.map((c) => c.mes).sort(); return { rotulo: i.classe, valor: i.valor, inicio: ms[0] ?? i.entradaOperacao, fim: ms.at(-1) ?? i.entradaOperacao, entrada: i.entradaOperacao } })} /></Cartao>}
      </>}
      {vis === 'obras' && <>
      <Cartao titulo="Investimentos cadastrados">
        <p className="dica-rolagem">Role ou deslize a tabela para o lado para ver todas as colunas.</p>
        <div className="rolagem livre"><table className="tab"><thead><tr><th>Investimento</th><th>Valor (R$ mil)</th><th>Entrada em operação</th><th>Taxa anual</th><th>Parcelas de desembolso</th></tr></thead>
          <tbody>{p.investimentos.slice(0, todos ? undefined : 8).map((i) => <tr key={i.classe}><td>{i.classe}</td><td>{fmt(i.valor)}</td><td>{anoMesLegivel(i.entradaOperacao)}</td><td>{fmtPct(i.taxaAnual)}</td><td>{i.cronograma.length}</td></tr>)}</tbody></table></div>
        <p className="muted peq" style={{ marginTop: 8 }}>{p.investimentos.length} investimentos no total. {p.investimentos.length > 8 && <button type="button" className="btn peq" onClick={() => setTodos(!todos)}>{todos ? 'Mostrar menos' : `Mostrar todos os ${p.investimentos.length}`}</button>}</p>
        <div className="sep" style={{ margin: '16px 0' }} />
        <h3 style={{ marginBottom: 10 }}>Novo investimento</h3>
        <form className="forma" onSubmit={(e) => {
          e.preventDefault()
          alterar(`Investimento ${form.classe}`, (x) => { x.investimentos.push({ classe: form.classe.trim(), valor, taxaAnual: Number(form.taxa.replace(',', '.')) / 100, entradaOperacao: form.entrada, cronograma: [{ mes: form.desembolso, valor }] }) }, '', fmt(valor))
          setForm({ ...form, classe: '', valor: '' })
        }}>
          <label className="campo">Classe<input value={form.classe} onChange={(e) => setForm({ ...form, classe: e.target.value })} /></label>
          <label className="campo">Valor<span className="cx comun"><input style={{ paddingRight: 56 }} value={form.valor} onChange={(e) => setForm({ ...form, valor: e.target.value })} className="num" /><span className="un" aria-hidden="true">R$ mil</span></span></label>
          <label className="campo larga-celular">Desembolso<input type="month" value={form.desembolso} onChange={(e) => setForm({ ...form, desembolso: e.target.value })} className={dataOk(form.desembolso) ? '' : 'invalido'} /></label>
          <label className="campo larga-celular">Entrada em operação<input type="month" value={form.entrada} onChange={(e) => setForm({ ...form, entrada: e.target.value })} className={dataOk(form.entrada) ? '' : 'invalido'} /></label>
          <label className="campo">Taxa anual<span className="cx comun"><input style={{ paddingRight: 21 }} value={form.taxa} onChange={(e) => setForm({ ...form, taxa: e.target.value })} className="num" /><span className="un" aria-hidden="true">%</span></span></label>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', gridColumn: '1 / -1' }}><button className="btn prim" type="submit" disabled={!ok || !podeEditar}>Adicionar</button>{podeEditar && !ok && <span className="muted peq motivo">Informe a classe, um valor maior que zero e as duas datas.</span>}</div>
        </form>
      </Cartao>
      <div className="card compacto linha-h" style={{ justifyContent: 'space-between' }}>
        <div><h3 style={{ marginBottom: 4 }}>Renovação de frota</h3><p className="muted peq">Nenhum veículo cadastrado. Quando a frota for importada, o sistema aponta quais veículos passam do limite de idade ou quilometragem e sugere o investimento de renovação.</p></div>
      </div>
      </>}
    </>
  )
}

export function TelaDivida() {
  const [vis, abas] = useVisao('divida', [['resumo', 'O que muda'], ['evolucao', 'Evolução'], ['contratos', 'Contratos']])
  const { plano } = useApp()
  const { podeEditar, alterar, p } = useEditor()
  const a0 = p.anoInicial
  const r = plano.resultado
  const amort = anosDe(r.fluxo.amortizacao, 'soma'), saldo = anosDe(r.balanco.emprestimos, 'ultimo')
  const capt = anosDe(r.captacaoAutomatica, 'soma'), caixa = anosDe(r.fluxo.saldoFinal, 'ultimo')
  const anos = amort.map((_, i) => String(a0 + i))
  // O ano em que o saldo devedor mais sobe ganha uma explicação: de onde veio o dinheiro novo.
  const captTotal = anosDe(r.fluxo.captacao, 'soma')
  const subida = saldo.map((v, i) => ({ i, d: v - (i === 0 ? plano.entrada.emprestimo.saldoInicial : saldo[i - 1]) })).sort((x, y) => y.d - x.d)[0]
  const rsC = (n: number) => `R$ ${fmtCompacto(n).v} ${fmtCompacto(n).u}`
  const partes = subida ? [[captTotal[subida.i] - capt[subida.i], 'em contratos'], [capt[subida.i], 'de captação sugerida para manter o caixa mínimo']].filter(([v]) => (v as number) > 0.5).map(([v, t]) => `${rsC(v as number)} ${t}`) : []
  const notaSubida = subida && subida.d > 0.5 && partes.length ? ` Em ${a0 + subida.i} o saldo sobe ${rsC(subida.d)}: ${partes.join(' e ')}.` : ''
  const cron = useMemo(() => p.contratos.map((c) => ({ c, s: cronogramaContrato(c) })), [p.contratos])
  const [nc, setNc] = useState({ nome: '', principal: '', taxa: '12,00', prazo: '120', carencia: '0', sistema: 'SAC' as 'SAC' | 'PRICE', inicio: 12 })
  const principalNc = lerNumero(nc.principal) ?? 0, taxaNc = (lerNumero(nc.taxa) ?? -1) / 100, prazoNc = Number(nc.prazo), carNc = Number(nc.carencia)
  const ncOk = nc.nome.trim() && principalNc > 0 && taxaNc >= 0 && taxaNc <= 1 && Number.isInteger(prazoNc) && prazoNc >= 2 && Number.isInteger(carNc) && carNc >= 0 && carNc < prazoNc
  const [anoD, setAnoD] = useState(0)
  const iniD = anoD === 0 ? plano.entrada.emprestimo.saldoInicial : saldo[anoD - 1]
  const etapasDivida = fechar({ rotulo: 'Dívida no início', valor: iniD }, [{ rotulo: 'Captação em contratos', valor: captTotal[anoD] - capt[anoD] }, { rotulo: 'Captação sugerida', valor: capt[anoD] }, { rotulo: 'Amortização', valor: -Math.abs(amort[anoD]) }], { rotulo: 'Dívida em dezembro', valor: saldo[anoD] })
  return (
    <>
      <Cabecalho abas={abas} titulo="Dívida e caixa" destaque={`A dívida de R$ ${fmtCompacto(plano.entrada.emprestimo.saldoInicial).v} ${fmtCompacto(plano.entrada.emprestimo.saldoInicial).u} termina ${a0} em R$ ${fmtCompacto(saldo[0]).v} ${fmtCompacto(saldo[0]).u}, com R$ ${fmtCompacto(amort[0]).v} ${fmtCompacto(amort[0]).u} amortizados no ano.`} texto="Juros vão para a DRE; a amortização do principal só aparece no Fluxo e no Balanço. Quando o saldo cairia abaixo do caixa mínimo, o sistema sugere a captação e os juros dela começam no mês seguinte." />
      {vis === 'resumo' && <>
      <Cartao titulo={`O que muda a dívida, ${a0 + anoD}`} sub={`Juros de R$ ${dinheiro(Math.abs(anosDe(r.fluxo.juros, 'soma')[anoD])).v} ${dinheiro(1e3).u.replace('R$ ', '')} no ano saem do caixa e não mudam o saldo.`} acoes={<label className="campo-inline">Ano <Seletor className="sel" value={anoD} onChange={(e) => setAnoD(Number(e.target.value))}>{anos.map((y, i) => <option key={y} value={i}>{y}</option>)}</Seletor></label>}>
        <Cascata titulo={`Dívida em ${a0 + anoD}`} etapas={etapasDivida} altura={220} cheia={340} aproximar /></Cartao>
      </>}
      {vis === 'evolucao' && <>
      <div className="grade g2">
        <Cartao titulo="Saldo devedor" sub={`Em dezembro de cada ano. Amortização em ${p.anoInicial}: R$ ${fmtCompacto(amort[0]).v} ${fmtCompacto(amort[0]).u}.${notaSubida}`}>
          <Grafico titulo="Saldo devedor por ano" marcas={marcasAnuais(plano)} rotulos={anos} altura={220} area formatar={(n) => fmtCompacto(n).v + ' ' + fmtCompacto(n).u}
            series={[{ nome: 'Saldo devedor em dezembro', cor: COR.ocre, valores: saldo }]} />
        </Cartao>
        <Cartao titulo="Caixa no fim do ano" sub={`Captação sugerida no horizonte: R$ ${fmtCompacto(capt.reduce((a, b) => a + b, 0)).v} ${fmtCompacto(capt.reduce((a, b) => a + b, 0)).u}`}>
          <Grafico titulo="Saldo de caixa por ano" marcas={marcasAnuais(plano)} rotulos={anos} altura={220} formatar={(n) => fmtCompacto(n).v + ' ' + fmtCompacto(n).u}
            series={[{ nome: 'Saldo final de caixa', cor: COR.ardosia, valores: caixa }]} area />
        </Cartao>
      </div>
      </>}
      {vis === 'contratos' && <>
      <Cartao titulo="Contratos" sub="Juros sobre o saldo do mês anterior, pela taxa mensal equivalente.">
        {cron.map(({ c, s }, k) => (
          <div key={c.id} style={{ marginBottom: 16 }}>
            <div className="linha-h contrato-topo" style={{ marginBottom: 10 }}><h3>{c.nome}</h3><span className="contrato-chips"><Chip>{c.sistema}</Chip><Chip>{c.prazoMeses % 12 === 0 ? c.prazoMeses / 12 : fmt(c.prazoMeses / 12, 1)} anos</Chip>{(c.inicio ?? 0) > 0 ? <Chip tom="alerta">contratação em {mesCurto(c.inicio!, a0)}</Chip> : <Chip tom="ok">em curso</Chip>}</span>
              {podeEditar && <button className="btn peq perigo excluir-contrato" style={{ marginLeft: 'auto' }} onClick={() => alterar(`Excluir contrato ${c.nome}`, (x) => { x.contratos.splice(k, 1) }, fmt(c.principal), '')}>Excluir contrato</button>}</div>
            <div className="forma">
              <CampoNum rotulo="Principal" sufixo="R$ mil" valor={c.principal} dec={0} min={0} desabilitado={!podeEditar} onChange={(v) => alterar(`Principal ${c.nome}`, (x) => { x.contratos[k].principal = v }, fmt(c.principal), fmt(v))} />
              <CampoNum rotulo="Taxa anual" valor={c.taxaAnual} escala={100} sufixo="%" min={0} max={1} desabilitado={!podeEditar} onChange={(v) => alterar(`Taxa ${c.nome}`, (x) => { x.contratos[k].taxaAnual = v }, fmtPct(c.taxaAnual), fmtPct(v))} />
              <CampoNum rotulo="Prazo" sufixo="meses" valor={c.prazoMeses} inteiro min={2} max={600} desabilitado={!podeEditar} onChange={(v) => alterar(`Prazo ${c.nome}`, (x) => { x.contratos[k].prazoMeses = v; x.contratos[k].carenciaMeses = Math.min(x.contratos[k].carenciaMeses, v - 1) }, String(c.prazoMeses), String(v))} />
              <CampoNum rotulo="Carência" sufixo="meses" valor={c.carenciaMeses} inteiro min={0} max={c.prazoMeses - 1} desabilitado={!podeEditar} onChange={(v) => alterar(`Carência ${c.nome}`, (x) => { x.contratos[k].carenciaMeses = v }, String(c.carenciaMeses), String(v))} />
            </div>
            <p className="muted peq" style={{ marginTop: 8 }}>Primeira parcela: juros R$ {fmt(s.juros[0], 1)} mil e amortização R$ {fmt(s.amortizacao[0], 1)} mil.</p>
          </div>
        ))}
        {p.contratos.length === 0 && <p className="muted">Sem contratos de financiamento nesta empresa.</p>}
        <div className="sep" style={{ margin: '16px 0' }} />
        <h3 style={{ marginBottom: 10 }}>Novo contrato</h3>
        <form className="forma" onSubmit={(e) => {
          e.preventDefault()
          alterar(`Novo contrato ${nc.nome}`, (x) => { x.contratos.push({ id: `C${Date.now() % 1e7}`, nome: nc.nome.trim(), principal: principalNc, taxaAnual: taxaNc, prazoMeses: prazoNc, carenciaMeses: carNc, sistema: nc.sistema, inicio: nc.inicio }) }, '', fmt(principalNc))
          setNc({ ...nc, nome: '', principal: '' })
        }}>
          <label className="campo"><span className="rotulo">Nome do contrato</span><input value={nc.nome} onChange={(e) => setNc({ ...nc, nome: e.target.value })} /></label>
          <label className="campo"><span className="rotulo">Valor captado</span><span className="cx comun"><input className="num" style={{ paddingRight: 56 }} value={nc.principal} onChange={(e) => setNc({ ...nc, principal: e.target.value })} /><span className="un" aria-hidden="true">R$ mil</span></span></label>
          <label className="campo"><span className="rotulo">Taxa anual</span><span className="cx comun"><input style={{ paddingRight: 21 }} className="num" value={nc.taxa} onChange={(e) => setNc({ ...nc, taxa: e.target.value })} /><span className="un" aria-hidden="true">%</span></span></label>
          <label className="campo"><span className="rotulo">Prazo</span><span className="cx comun"><input className="num" style={{ paddingRight: 49 }} value={nc.prazo} onChange={(e) => setNc({ ...nc, prazo: e.target.value })} /><span className="un" aria-hidden="true">meses</span></span></label>
          <label className="campo"><span className="rotulo">Carência</span><span className="cx comun"><input className="num" style={{ paddingRight: 49 }} value={nc.carencia} onChange={(e) => setNc({ ...nc, carencia: e.target.value })} /><span className="un" aria-hidden="true">meses</span></span></label>
          <label className="campo"><span className="rotulo">Sistema de amortização</span><Seletor value={nc.sistema} onChange={(e) => setNc({ ...nc, sistema: e.target.value as 'SAC' | 'PRICE' })}><option value="SAC">SAC</option><option value="PRICE">Price</option></Seletor><small>{nc.sistema === 'SAC' ? 'Principal constante: a parcela cai com o tempo.' : 'Parcela constante: juros e principal somam sempre o mesmo valor.'}</small></label>
          <label className="campo larga-celular"><span className="rotulo">Contratado em</span><Seletor value={nc.inicio} onChange={(e) => setNc({ ...nc, inicio: Number(e.target.value) })}>{Array.from({ length: Math.min(p.meses - 1, 120) }, (_, i) => i + 1).map((i) => <option key={i} value={i}>{mesCurto(i, a0)}</option>)}</Seletor></label>
          <div className="linha-h" style={{ gridColumn: '1 / -1' }}><button className="btn prim" type="submit" disabled={!ncOk || !podeEditar}>Adicionar contrato</button>{(!ncOk || !podeEditar) && <small className="muted">{!podeEditar ? 'Só a Controladoria cadastra contratos.' : 'Preencha nome, valor, taxa e prazos válidos (a carência é menor que o prazo).'}</small>}</div>
        </form>
      </Cartao>
      </>}
    </>
  )
}
