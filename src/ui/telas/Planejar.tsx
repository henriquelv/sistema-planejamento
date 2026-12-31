import { useEffect, useMemo, useState } from 'react'
import { Aviso, Cabecalho, Cartao, Chip, Gaveta, Icone } from '../comp'
import { COR, Grafico } from '../charts'
import { CampoNum, useEditor } from '../campos'
import { anoMesLegivel, fmt, fmtCompacto, fmtPct, lerNumero, mesCurto, nomeMes } from '../format'
import { useApp } from '../store'
import { marcasAnuais } from '../marcos'
import { anosDe, ratear } from '../../engine/longoprazo'
import { exigeJustificativa } from '../../engine/opex'
import { cronogramaContrato } from '../../engine/emprestimos'
import { justificar, lancar } from '../../gestao/gestao'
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
      <header><h3>{titulo}</h3>{texto && <p>{texto}</p>}</header>
      <div>{children}</div>
    </section>
  )
}

const SECOES = [['cfg-alavancas', 'O que mais move o resultado'], ['cfg-horizonte', 'Horizonte do plano'], ['cfg-receita', 'Receita e tarifa'], ['cfg-custos', 'Folha, caixa e dívida'], ['cfg-lalur', 'IR e CSLL (LALUR)'], ['cfg-tributos', 'Tributos com vigência']]

export function TelaPremissas() {
  const { podeEditar, alterar, p } = useEditor()
  const { plano } = useApp()
  const d = !podeEditar
  // Índice lateral: marca a seção que está no topo da tela enquanto a pessoa rola.
  const [secao, setSecao] = useState(SECOES[0][0])
  useEffect(() => {
    const obs = new IntersectionObserver((es) => { const v = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]; if (v) setSecao(v.target.id) }, { rootMargin: '-90px 0px -60% 0px' })
    SECOES.forEach(([id]) => { const el = document.getElementById(id); if (el) obs.observe(el) })
    return () => obs.disconnect()
  }, [])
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
      <Cabecalho titulo="Premissas" texto="Tudo que o cálculo usa: tarifas, tráfego, índices, prazos, alíquotas e vigências. Cada alteração é validada na hora, recalcula o plano e fica registrada." />
      <AvisoEdicao />
      <div className="pagina-cfg">
        <nav className="indice-cfg" aria-label="Seções das premissas">{SECOES.map(([id, nome]) => <a key={id} href={`#${id}`} aria-current={secao === id ? 'true' : undefined}>{nome}</a>)}</nav>
        <div className="card" style={{ padding: '8px 28px' }}>
          <Secao id="cfg-alavancas" titulo="O que mais move o resultado" texto={`Mude um destes valores e veja o efeito em ${p.anoInicial} na faixa de resultados, enquanto digita.`}>
            <div style={{ display: 'grid', gap: 20 }}>
              <div className="forma forma-4">
                <CampoNum rotulo="Tarifa leve (R$)" passo={0.1} valor={p.tarifaLeve} desabilitado={d} aoVivo ajuda="Valor da passagem do veículo leve" onChange={(v) => alterar('Tarifa leve (R$)', (x) => { x.tarifaLeve = v }, fmt(p.tarifaLeve, 2), fmt(v, 2))} />
                {pc('Reajuste anual da tarifa', p.indiceTarifa, (x, v) => { x.indiceTarifa = v }, { aoVivo: true, ajuda: 'Aplicado uma vez por ano' })}
                {pc('Crescimento do tráfego por ano', p.crescimentoVegetativo, (x, v) => { x.crescimentoVegetativo = v }, { aoVivo: true, ajuda: 'Crescimento do VDM, o volume diário médio de veículos' })}
                {pc('Payout', p.payoutDividendos ?? 0, (x, v) => { x.payoutDividendos = v }, { aoVivo: true, max: 1, ajuda: 'Parte do lucro do mês anterior que é distribuída como dividendos' })}
              </div>
              <div className="faixa-efeito fixa ordem-1" aria-live="polite">
                {efeito(`Receita em ${p.anoInicial}`, agoraV.rec, base.rec)}
                {efeito(`EBITDA em ${p.anoInicial}`, agoraV.ebitda, base.ebitda)}
                {efeito('Resultado líquido', agoraV.liq, base.liq)}
                {efeito('Caixa em dezembro', agoraV.caixa, base.caixa)}
              </div>
            </div>
          </Secao>
          <Secao id="cfg-horizonte" titulo="Horizonte do plano" texto="Até 30 anos, calculados mês a mês.">
            <div className="forma">
              <CampoNum rotulo="Anos do plano" valor={p.meses / 12} inteiro min={1} max={30} desabilitado={d} sufixo="anos"
                onChange={(v) => alterar('Horizonte', (x) => { x.meses = v * 12 }, `${p.meses / 12} anos`, `${v} anos`)} />
              <CampoNum rotulo="Primeiro ano" valor={p.anoInicial} inteiro semMilhar min={2020} max={2100} desabilitado={d}
                onChange={(v) => alterar('Primeiro ano', (x) => { x.anoInicial = v }, String(p.anoInicial), String(v))} />
            </div>
          </Secao>
          <Secao id="cfg-receita" titulo="Receita e tarifa" texto="O VDM de cada praça está na tela Receita e tarifa.">
            <div className="forma">
              {nm('Fator do veículo pesado', p.multiplicadorPesado, (x, v) => { x.multiplicadorPesado = v }, { min: 1, ajuda: 'Quantas vezes a tarifa do leve o pesado paga' })}
              {pc('Participação de pesados', p.participacaoPesado, (x, v) => { x.participacaoPesado = v }, { max: 1 })}
              <label className="campo"><span className="rotulo">Mês do aniversário tarifário</span>
                <select className="sel" value={p.mesReajuste} disabled={d} onChange={(e) => { const v = Number(e.target.value); alterar('Mês do reajuste', (x) => { x.mesReajuste = v }, nomeMes(p.mesReajuste - 1), nomeMes(v - 1)) }}>{Array.from({ length: 12 }, (_, m) => <option key={m} value={m + 1}>{nomeMes(m)}</option>)}</select>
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
          </Secao>
          <Secao id="cfg-custos" titulo="Folha, caixa e dívida" texto="Encargos, provisões, rendimento do caixa e o piso de caixa.">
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
          </Secao>
          <Secao id="cfg-lalur" titulo="IR e CSLL (LALUR)" texto="Base de cálculo do lucro real, com compensação de prejuízos limitada a 30% do lucro.">
            <div className="forma">
              {pc('Alíquota de IR', p.lalur.aliquotaIR, (x, v) => { x.lalur.aliquotaIR = v }, { max: 1 })}
              {pc('Adicional de IR', p.lalur.aliquotaAdicional, (x, v) => { x.lalur.aliquotaAdicional = v }, { max: 1 })}
              {nm('Parcela mensal isenta do adicional', p.lalur.limiteAdicionalMensal, (x, v) => { x.lalur.limiteAdicionalMensal = v }, { sufixo: 'R$ mil', min: 0 })}
              {pc('Alíquota da CSLL', p.lalur.aliquotaCSLL, (x, v) => { x.lalur.aliquotaCSLL = v }, { max: 1 })}
              {nm('Prejuízo fiscal inicial, IR', p.lalur.prejuizoInicial, (x, v) => { x.lalur.prejuizoInicial = v }, { sufixo: 'R$ mil', min: 0 })}
              {nm('Base negativa inicial, CSLL', p.lalur.baseNegativaInicial, (x, v) => { x.lalur.baseNegativaInicial = v }, { sufixo: 'R$ mil', min: 0 })}
            </div>
          </Secao>
          <Secao id="cfg-tributos" titulo="Tributos com vigência" texto="O cálculo usa a alíquota vigente no mês projetado.">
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
          </Secao>
        </div>
      </div>
    </>
  )
}

export function TelaReceita() {
  const { plano, usuario } = useApp()
  const { podeEditar, alterar, p } = useEditor()
  const r = plano.resultado
  const a0 = p.anoInicial
  const [form, setForm] = useState({ praca: p.pracas[0]?.id ?? '', mes: 1, fator: '1,05', motivo: '' })
  const [np, setNp] = useState({ nome: '', municipio: '', vdm: '', iss: '3,00', inicio: '' })
  const meses12 = Array.from({ length: 12 }, (_, i) => mesCurto(i, a0))
  const porAno = anosDe(r.dre.DRE100, 'soma')
  const fatorNum = Number(form.fator.replace(',', '.'))
  const invalido = !(fatorNum > 0 && fatorNum < 3) || !form.motivo.trim() || !p.pracas.length
  return (
    <>
      <Cabecalho titulo="Receita e tarifa" destaque={`${a0}: receita de R$ ${fmtCompacto(r.dre.DRE100.slice(0, 12).reduce((x, y) => x + y, 0)).v} ${fmtCompacto(r.dre.DRE100.slice(0, 12).reduce((x, y) => x + y, 0)).u} em ${p.pracas.length} ${p.pracas.length === 1 ? 'praça' : 'praças'}, com ${fmt(p.pracas.reduce((x, y) => x + y.vdm, 0))} veículos por dia.`} texto="Receita de pedágio por praça, categoria, canal e tipo de tarifa. O VDM (volume diário médio) cresce pelo crescimento vegetativo e pela sazonalidade; a tarifa é reajustada uma vez por ano." />
      <div className="grade g2">
        <Cartao titulo={`Tarifa leve, ${a0} e ${a0 + 1}`} sub="R$ por passagem. Sobe no mês do aniversário tarifário.">
          <Grafico titulo="Tarifa leve por mês" rotulos={Array.from({ length: Math.min(24, plano.meses) }, (_, i) => mesCurto(i, a0))} altura={228} formatar={(n) => fmt(n, 2)} zeroBase={false} area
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
          <label className="campo larga-celular">Praça<select value={form.praca} onChange={(e) => setForm({ ...form, praca: e.target.value })}>{p.pracas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label>
          <label className="campo">Mês do plano<select value={form.mes} onChange={(e) => setForm({ ...form, mes: Number(e.target.value) })}>{Array.from({ length: Math.min(p.meses, 36) }, (_, i) => <option key={i} value={i + 1}>{mesCurto(i, a0)}</option>)}</select></label>
          <label className="campo">Fator sobre o VDM<input value={form.fator} onChange={(e) => setForm({ ...form, fator: e.target.value })} className={`num ${fatorNum > 0 && fatorNum < 3 ? '' : 'invalido'}`} /></label>
          <label className="campo" style={{ gridColumn: 'span 2' }}>Motivo (obrigatório)<input value={form.motivo} onChange={(e) => setForm({ ...form, motivo: e.target.value })} placeholder="Ex.: feriado prolongado" /></label>
          <div style={{ display: 'flex', alignItems: 'flex-end' }}><button className="btn prim" type="submit" disabled={invalido || !podeEditar}>Registrar ajuste</button></div>
        </form>
        {plano.ajustes.length > 0 && (
          <div className="rolagem livre" style={{ marginTop: 14 }}><table className="tab"><thead><tr><th>Praça</th><th>Mês</th><th>VDM calculado</th><th>VDM ajustado</th><th>Motivo</th><th>Autor</th></tr></thead>
            <tbody>{plano.ajustes.map((a, k) => <tr key={k}><td>{a.praca}</td><td>{mesCurto(a.mes, a0)}</td><td>{fmt(a.valorCalculado)}</td><td>{fmt(a.valorAjustado)}</td><td style={{ textAlign: 'left' }}>{a.motivo}</td><td style={{ textAlign: 'left' }}>{a.autor}</td></tr>)}</tbody></table></div>
        )}
      </Cartao>
    </>
  )
}

export function TelaFolha() {
  const { plano, ccs, usuario } = useApp()
  const { podeEditar, alterar, p } = useEditor()
  const a0 = p.anoInicial
  const verTudo = usuario.perfil !== 'areas' && usuario.perfil !== 'gerencia'
  const porCC = plano.detalheCustos.filter((d) => d.rubrica === 'DRE211' && (verTudo || ccs.includes(d.cc)))
  const total = anosDe(plano.resultado.dre.DRE211, 'soma')
  const pessoas = p.folha.linhas.filter((l) => verTudo || ccs.includes(l.cc)).reduce((a, l) => a + l.quantidade, 0)
  return (
    <>
      <Cabecalho titulo="Folha" destaque={`${a0}: folha de R$ ${fmtCompacto(total[0]).v} ${fmtCompacto(total[0]).u} para ${fmt(pessoas)} pessoas, com encargos e provisões.`} texto="Custo médio por centro de custo, função e nível, multiplicado pelo quantitativo, com dissídio de cada sindicato a partir da sua data-base. Os dados aparecem agregados, sem identificar pessoas." />
      <div className="grade g3 tira">
        <Cartao className="kpi"><div className="rot">Quadro de pessoal</div><div className="val num">{fmt(pessoas)}<small>pessoas</small></div></Cartao>
        <Cartao className="kpi"><div className="rot">Custo de folha em {a0}</div><div className="val num">R$ {fmtCompacto(total[0]).v}<small>{fmtCompacto(total[0]).u}</small></div></Cartao>
        <Cartao className="kpi"><div className="rot">Encargos e provisões</div><div className="val num">{fmtPct(p.folha.encargos, 0)}<small>+ {fmtPct(p.folha.provisaoFeriasDecimo, 0)} de férias e 13º</small></div></Cartao>
      </div>
      <Cartao titulo={`Custo por centro de custo, ${a0}`} sub="R$ mil por mês, incluindo a provisão de férias e 13º (paga nos meses parametrizados).">
        <p className="dica-rolagem">Role ou deslize a tabela para o lado para ver os outros meses.</p>
        <div className="rolagem livre"><table className="tab"><thead><tr><th>Centro de custo</th><th className="ano">Total {a0}</th>{Array.from({ length: 12 }, (_, i) => <th key={i}>{mesCurto(i, a0)}</th>)}</tr></thead>
          <tbody>{porCC.map((d) => <tr key={d.cc}><td><div>{NOME_CC[d.cc]}</div><div className="muted peq">Centro de custo {d.cc}</div></td><td className="ano">{fmt(d.valores.slice(0, 12).reduce((a, b) => a + b, 0))}</td>{d.valores.slice(0, 12).map((v, i) => <td key={i}>{fmt(v)}</td>)}</tr>)}</tbody></table></div>
      </Cartao>
      <Cartao titulo="Sindicatos e dissídio" sub="O dissídio vale a partir da data-base de cada sindicato.">
        <p className="dica-rolagem">Role ou deslize a tabela para o lado para ver todas as colunas.</p>
        <div className="rolagem livre"><table className="tab">
          <thead><tr><th>Sindicato</th><th style={{ textAlign: 'left' }}>Dissídio</th><th style={{ textAlign: 'left' }}>Mês da data-base</th><th style={{ textAlign: 'left' }}>Impacto no ano</th></tr></thead>
          <tbody>{p.folha.sindicatos.map((si, k) => {
            const quadro = p.folha.linhas.filter((l) => l.sindicato === si.id).reduce((acc, l) => acc + l.quantidade * l.salario * (1 + p.folha.encargos), 0) / 1000
            const meses = 13 - si.mesDataBase
            return (
              <tr key={si.id}><th scope="row">{si.nome}</th>
                <td style={{ width: 150 }}><CampoNum rotulo="" valor={si.percentual} escala={100} sufixo="%" min={0} max={0.5} desabilitado={!podeEditar} onChange={(v) => alterar(`Dissídio ${si.nome}`, (x) => { x.folha.sindicatos[k].percentual = v }, fmtPct(si.percentual), fmtPct(v))} /></td>
                <td style={{ width: 170, textAlign: 'left' }}><select className="sel" style={{ width: 140 }} aria-label={`Mês da data-base de ${si.nome}`} value={si.mesDataBase} disabled={!podeEditar} onChange={(e) => { const v = Number(e.target.value); alterar(`Data-base ${si.nome}`, (x) => { x.folha.sindicatos[k].mesDataBase = v }, nomeMes(si.mesDataBase - 1), nomeMes(v - 1)) }}>{Array.from({ length: 12 }, (_, m) => <option key={m} value={m + 1}>{nomeMes(m)}</option>)}</select></td>
                <td style={{ textAlign: 'left' }}>R$ {fmt(quadro * si.percentual * meses)} mil a mais em {a0}, a partir de {nomeMes(si.mesDataBase - 1)}</td></tr>)
          })}</tbody></table></div>
      </Cartao>
      <Cartao titulo="Custo de folha por ano" sub="R$ por ano, soma dos 12 meses, com encargos e provisões."><Grafico titulo="Custo de folha por ano" marcas={marcasAnuais(plano)} tipo="barras" rotulos={total.map((_, i) => String(a0 + i))} altura={200} formatar={(n) => fmtCompacto(n).v + ' ' + fmtCompacto(n).u} series={[{ nome: 'Folha', cor: COR.dest, valores: total }]} /></Cartao>
    </>
  )
}

type Pendente = { conta: string; cc: string; nome: string; valores: Record<number, number | undefined>; desvio: number }

export function TelaOpex() {
  const { plano, ccs, usuario, versao, agir } = useApp()
  const { alterar, p, podeEditar } = useEditor()
  const limite = p.limiteDesvioOpex ?? 0.2
  const a0 = p.anoInicial
  const [pend, setPend] = useState<Pendente | null>(null)
  const [texto, setTexto] = useState('')
  const [rat, setRat] = useState<{ conta: string; cc: string; nome: string } | null>(null)
  const [just, setJust] = useState<{ conta: string; cc: string; nome: string; texto: string } | null>(null)
  const visiveis = plano.detalheCustos.filter((d) => d.rubrica !== 'DRE211' && (usuario.perfil === 'controladoria' || usuario.perfil === 'diretoria' || usuario.perfil === 'conselho' || ccs.includes(d.cc)))
    .sort((a, b) => a.cc.localeCompare(b.cc) || a.conta.localeCompare(b.conta))
  const linhasPorConta = new Map(p.opex.map((l) => [l.conta, l]))
  const mediaDe = (l: Premissas['opex'][number]) => (l.realizadoNoPeriodo / l.mesesDoPeriodo) * (1 + l.indice)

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
      ln.manual = ln.manual ?? Array(12).fill(undefined)
      for (const [m, v] of Object.entries(valores)) ln.manual[Number(m)] = v
      return lancar(e, versao.id, usuario, cc, { agora, premissas: np, registro: `lancamento:${versao.id}:${conta}`, anterior: '', novo: n === 1 ? `${mesCurto(Number(Object.keys(valores)[0]), a0)}: ${fmt(Object.values(valores)[0], 2)}` : `${n} meses` })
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
  const num = (t: string) => lerNumero(t)

  return (
    <>
      <Cabecalho titulo="Opex" destaque={`${a0}: opex de R$ ${fmtCompacto(visiveis.reduce((t, d) => t + d.valores.slice(0, 12).reduce((x, y) => x + y, 0), 0)).v} ${fmtCompacto(visiveis.reduce((t, d) => t + d.valores.slice(0, 12).reduce((x, y) => x + y, 0), 0)).u} em ${visiveis.length} contas.`} texto="Média do realizado do período-base por centro de custo e conta, corrigida pelo índice de cada conta. Digite um valor, ou cole uma linha do Excel, para que ele prevaleça sobre a média."
        acoes={podeEditar
          ? <CampoNum rotulo="Desvio que exige justificativa" valor={limite} escala={100} sufixo="%" min={0} max={5} dec={0} onChange={(v) => alterar('Limite de desvio do Opex', (x) => { x.limiteDesvioOpex = v }, fmtPct(limite, 0), fmtPct(v, 0))} />
          : <div className="muted peq" style={{ maxWidth: 260 }}>Desvio acima de <b>{fmtPct(limite, 0)}</b> sobre a média exige justificativa. Valor definido pela Controladoria.</div>} />
      {pend && (
        <div className="aviso" role="alert" style={{ flexDirection: 'column' }}>
          <div className="linha-h"><Icone n="alerta" /><b>{pend.nome}: o valor desvia {fmtPct(pend.desvio, 0)} da média, acima do limite de {fmtPct(limite, 0)}.</b></div>
          <p className="muted">Seu valor foi preservado e ainda não foi lançado. Explique o motivo para lançar.</p>
          <label className="campo" style={{ width: '100%' }}>Justificativa<textarea rows={2} autoFocus value={texto} onChange={(e) => setTexto(e.target.value)} /></label>
          <div className="linha-h">
            <button className="btn prim" disabled={!texto.trim()} onClick={() => { if (lancarLote(pend.conta, pend.cc, pend.nome, pend.valores, texto) === 'ok') setPend(null) }}>Justificar e lançar</button>
            <button className="btn" onClick={() => setPend(null)}>Cancelar</button>
          </div>
        </div>
      )}
      {visiveis.length === 0 ? <Aviso>Você não tem centros de custo de Opex sob sua responsabilidade nesta versão.</Aviso> : (
        <Cartao titulo={`Orçamento de ${a0} por conta`} sub={visiveis.some((d) => linhasPorConta.get(d.conta)?.manual?.some((v) => v !== undefined && v !== null)) ? 'R$ mil por mês. Células com borda laranja foram digitadas; apague o valor para voltar à média.' : 'R$ mil por mês. Digite em um mês para trocar a média por um valor próprio.'}>
          <p className="dica-rolagem">Role ou deslize a tabela para o lado para ver e editar os meses.</p>
          <div className="rolagem com-borda"><table className="tab compacta">
            <thead><tr><th>CC · Conta</th><th className="ano">Total {a0}</th>{Array.from({ length: 12 }, (_, i) => <th key={i} className="mes">{mesCurto(i, a0)}</th>)}</tr></thead>
            <tbody>{visiveis.map((d) => {
              const l = linhasPorConta.get(d.conta)!
              const excecao = !!l.regra
              return (
                <tr key={d.conta}>
                  <td title={d.nome}><div><span style={{ whiteSpace: 'nowrap' }}>{d.cc} ·</span> {d.nome}{l.intercompany && <> <Chip>entre empresas</Chip></>}</div><div className="muted peq">{excecao ? 'exceção, valor por regra' : `índice de ${fmtPct(l.indice)} ao ano`}</div>
                    <div className="acoes-linha">
                      <button type="button" className="link-acao" onClick={() => setJust({ conta: d.conta, cc: d.cc, nome: d.nome, texto: l.justificativa ?? '' })}>{l.justificativa ? 'Justificada' : 'Justificar'}</button>
                      {!excecao && <button type="button" className="link-acao" onClick={() => setRat({ conta: d.conta, cc: d.cc, nome: d.nome })}>Ratear</button>}
                    </div></td>
                  <td className="ano">{fmt(d.valores.slice(0, 12).reduce((a, b) => a + b, 0))}</td>
                  {d.valores.slice(0, 12).map((v, i) => {
                    const dig = l.manual?.[i] !== undefined
                    const emPend = pend?.conta === d.conta && i in pend.valores
                    return (
                      <td key={i} className="mes">
                        {excecao ? fmt(v) : <input className={`cel-in num ${dig ? 'pend' : ''} ${emPend ? 'aguarda' : ''}`} defaultValue={emPend ? fmt(pend!.valores[i] ?? v) : fmt(v)} key={`${v}-${dig}-${emPend}`} aria-label={`${d.nome}, ${mesCurto(i, a0)}`}
                          onPaste={(e) => {
                            const partes = e.clipboardData.getData('text').trim().split(/[\t\r\n;]+/)
                            if (partes.length < 2) return
                            e.preventDefault()
                            const valores: Record<number, number> = {}
                            partes.forEach((t, k) => { const n = num(t); if (n !== null && n >= 0 && i + k < 12) valores[i + k] = n })
                            if (Object.keys(valores).length) tentar(d.conta, d.cc, d.nome, valores)
                          }}
                          onBlur={(e) => {
                            const t = e.target.value.trim()
                            if (t === fmt(v)) return
                            const n = t === '' ? undefined : num(t)
                            if (n === null || (n !== undefined && n < 0)) { e.target.value = fmt(v); return }
                            if (tentar(d.conta, d.cc, d.nome, { [i]: n }) !== 'ok' && !pend) e.target.value = fmt(v)
                          }} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />}
                      </td>)
                  })}
                </tr>)
            })}
            </tbody>
            <tfoot>
              <tr className="tot"><td>Total</td><td className="ano">{fmt(visiveis.reduce((t, d) => t + d.valores.slice(0, 12).reduce((x, y) => x + y, 0), 0))}</td>{Array.from({ length: 12 }, (_, m) => <td key={m}>{fmt(visiveis.reduce((t, d) => t + d.valores[m], 0))}</td>)}</tr>
            </tfoot>
          </table></div>
        </Cartao>
      )}
      <Gaveta aberta={!!just} aoFechar={() => setJust(null)} titulo={just ? `Justificativa: ${just.nome}` : 'Justificativa'}>
        {just && <form onSubmit={(e) => { e.preventDefault(); justificarLinha(just.conta, just.cc, just.texto.trim()); setJust(null) }} style={{ display: 'grid', gap: 12 }}>
          <p className="muted" style={{ margin: 0 }}>Explique por que esta linha foge da média. O texto fica registrado na auditoria com seu nome.</p>
          <label className="campo"><span className="rotulo" style={{ minHeight: 0 }}>Justificativa</span><textarea rows={5} value={just.texto} onChange={(e) => setJust({ ...just, texto: e.target.value })} /></label>
          <div className="linha-h"><button className="btn prim" type="submit" disabled={!podeEditar}>Salvar justificativa</button><button className="btn" type="button" onClick={() => setJust(null)}>Cancelar</button></div>
        </form>}
      </Gaveta>
      {rat && <RatearOpex alvo={rat} aoFechar={() => setRat(null)} aoAplicar={(valores) => { const r = tentar(rat.conta, rat.cc, rat.nome, valores); if (r === 'ok') setRat(null); else if (pend === null) { /* recusa já avisada */ } else setRat(null) }} sazonalidade={p.sazonalidade} />}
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
        <select value={modo} onChange={(e) => setModo(e.target.value as typeof modo)}>
          <option value="igual">Igual em todos os meses</option><option value="proporcional">Proporcional à sazonalidade</option><option value="peso">Por pesos que eu informo</option>
        </select></label>
      {modo === 'peso' && <label className="campo"><span className="rotulo">12 pesos separados por ponto e vírgula</span><input value={pesos} onChange={(e) => setPesos(e.target.value)} /></label>}
      {erro ? <Aviso>{erro}</Aviso> : (
        <div className="rolagem livre"><table className="tab"><tbody>{valores.map((v, i) => <tr key={i}><td>Mês {i + 1}</td><td>{fmt(v, 2)}</td></tr>)}
          <tr className="tot"><td>Total</td><td>{fmt(valores.reduce((a, b) => a + b, 0), 2)}</td></tr></tbody></table></div>)}
      <button className="btn prim" disabled={!!erro} onClick={() => aoAplicar(Object.fromEntries(valores.map((v, i) => [i, v])) as Record<number, number>)}>Aplicar aos 12 meses</button>
    </Gaveta>
  )
}

export function TelaCapex() {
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
      <Cabecalho titulo="Capex e depreciação" destaque={`${a0}: investimento de R$ ${fmtCompacto(capexAno[0]).v} ${fmtCompacto(capexAno[0]).u} e depreciação de R$ ${fmtCompacto(dep[0]).v} ${fmtCompacto(dep[0]).u}.`} texto="Cada investimento informa classe, valor, cronograma de desembolso, data de entrada em operação e taxa. A depreciação é linear a partir do mês seguinte à entrada e termina, no máximo, no fim da concessão." />
      <Cartao titulo="Investimentos e depreciação por ano" sub="Valores em R$">
          <Grafico titulo="Capex e depreciação por ano" marcas={marcasAnuais(plano)} tipo="barras" rotulos={capexAno.map((_, i) => String(a0 + i))} altura={220} formatar={(n) => fmtCompacto(n).v + ' ' + fmtCompacto(n).u}
            series={[{ nome: 'Capex', cor: COR.dest, valores: capexAno }, { nome: 'Depreciação e amortização', cor: COR.ocre, valores: dep }]} />
      </Cartao>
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
    </>
  )
}

export function TelaDivida() {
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
  return (
    <>
      <Cabecalho titulo="Dívida e caixa" destaque={`A dívida de R$ ${fmtCompacto(plano.entrada.emprestimo.saldoInicial).v} ${fmtCompacto(plano.entrada.emprestimo.saldoInicial).u} termina ${a0} em R$ ${fmtCompacto(saldo[0]).v} ${fmtCompacto(saldo[0]).u}, com R$ ${fmtCompacto(amort[0]).v} ${fmtCompacto(amort[0]).u} amortizados no ano.`} texto="Juros vão para a DRE; a amortização do principal só aparece no Fluxo e no Balanço. Quando o saldo cairia abaixo do caixa mínimo, o sistema sugere a captação e os juros dela começam no mês seguinte." />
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
          <label className="campo"><span className="rotulo">Sistema de amortização</span><select value={nc.sistema} onChange={(e) => setNc({ ...nc, sistema: e.target.value as 'SAC' | 'PRICE' })}><option value="SAC">SAC</option><option value="PRICE">Price</option></select><small>{nc.sistema === 'SAC' ? 'Principal constante: a parcela cai com o tempo.' : 'Parcela constante: juros e principal somam sempre o mesmo valor.'}</small></label>
          <label className="campo larga-celular"><span className="rotulo">Contratado em</span><select value={nc.inicio} onChange={(e) => setNc({ ...nc, inicio: Number(e.target.value) })}>{Array.from({ length: Math.min(p.meses - 1, 120) }, (_, i) => i + 1).map((i) => <option key={i} value={i}>{mesCurto(i, a0)}</option>)}</select></label>
          <div className="linha-h" style={{ gridColumn: '1 / -1' }}><button className="btn prim" type="submit" disabled={!ncOk || !podeEditar}>Adicionar contrato</button>{(!ncOk || !podeEditar) && <small className="muted">{!podeEditar ? 'Só a Controladoria cadastra contratos.' : 'Preencha nome, valor, taxa e prazos válidos (a carência é menor que o prazo).'}</small>}</div>
        </form>
      </Cartao>
    </>
  )
}
