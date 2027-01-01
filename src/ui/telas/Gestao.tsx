import { Cascata } from '../cascata'
import { ponteEbitda } from '../pontes'
import { useMemo, useState } from 'react'
import { Aviso, Cabecalho, Cartao, Chip, Gaveta, Icone, Seletor, useVisao } from '../comp'
import { Deslizar } from '../Deslizar'
import { Origem } from '../Origem'
import { reais } from '../alertas'
import { dataHora, fmt, fmtCompacto, fmtPct } from '../format'
import { COR, Grafico } from '../charts'
import { anosDe } from '../../engine/longoprazo'
import { calcularPlano } from '../../dominio/plano'
import { diferencasPremissas } from '../../dominio/diferencas'
import { aplicarCarga, LAYOUTS, somarPorChave, validarCarga, type Carga, type Layout } from '../../dominio/importar'
import { gerarBackup, lerBackup } from '../../dominio/backup'
import { lerXlsx, linhasParaTexto } from '../../exportar/lerXlsx'
import { baixarBlob } from '../../exportar/baixar'
import type { Estado } from '../../gestao/gestao'
import { variacao } from '../../engine/forecast'
import { useApp } from '../store'
import { ACOES, alterarPremissas, aprovar, avancar, definirCalendario, definirOficial, novaVersaoDe, pode, reprovar, type Acao, type Perfil, type Situacao, type Versao } from '../../gestao/gestao'
import { NOME_PERFIL } from '../../dominio/usuarios'
import { NAV } from '../store'
import { TOLERANCIA_CHECK } from '../../engine/mensal'

export const FLUXO_ORC: Situacao[] = ['Em preparação', 'Aberta', 'Em consolidação', 'Em aprovação da Gerência', 'Em demonstrativos', 'Em aprovação da Diretoria', 'Em aprovação do Conselho', 'Aprovada']
export const FLUXO_FC: Situacao[] = ['Em preparação', 'Aberta', 'Em consolidação', 'Em aprovação da Gerência', 'Em aprovação da Diretoria', 'Aprovada']
const TIPO: Record<Versao['tipo'], string> = { orcamento: 'Orçamento', forecast: 'Previsão', longoPrazo: 'Longo prazo' }
const MODULOS = ['Premissas', 'Receita', 'Folha', 'Opex', 'Capex', 'Empréstimos']

/** As etapas da aprovação, iguais na Visão geral e em Versões. */
export function Etapas({ versao }: { versao: Versao }) {
  const etapas = versao.tipo === 'orcamento' ? FLUXO_ORC : FLUXO_FC, etapa = etapas.indexOf(versao.situacao)
  return <ol>{etapas.map((e, i) => <li key={e} className={i < etapa ? 'feita' : i === etapa ? 'atual' : ''} aria-current={i === etapa ? 'step' : undefined}><span>{i < etapa ? <Icone n="ok" tam={13} /> : i + 1}</span><em title={e}>{e.replace(/^Em (aprovação d[ao] )?/, '').replace(/^./, (c) => c.toUpperCase())}</em></li>)}</ol>
}

/** Com o que comparar uma versão: a oficial aprovada; sem ela, qualquer outra. */
const referencia = (versoes: Versao[], v: Versao) => versoes.find((x) => x.oficial && x.id !== v.id) ?? versoes.find((x) => x.id === v.origemId) ?? versoes.find((x) => x.id !== v.id)

/** Para quem decide: o que levou o EBITDA da última aprovada ao desta versão e quais premissas mudaram. */
function DesdeAUltima({ base, aoComparar }: { base: Versao; aoComparar: () => void }) {
  const { plano, versao } = useApp()
  const antes = useMemo(() => { try { return calcularPlano(base.premissas) } catch { return null } }, [base]), d = useMemo(() => diferencasPremissas(base.premissas, versao.premissas), [base, versao])
  if (!antes) return null
  const nome = (v: Versao) => v.nome.split(',')[0]
  return (
    <div className="desde">
      <Cartao titulo={`O que muda no EBITDA desde ${base.nome}`} sub={`Primeiro ano de cada plano. ${base.nome} é a última versão aprovada como oficial.`}>
        <Cascata titulo={`EBITDA de ${base.nome} a ${versao.nome}`} altura={290} cheia={590} aproximar aoAbrir={aoComparar} etapas={ponteEbitda(antes, plano, 0, 12, nome(base), nome(versao))} /></Cartao>
      <Cartao titulo="Premissas que mudaram" acoes={d.length > 0 && <button className="btn peq" onClick={aoComparar}>{d.length > 6 ? `Ver as ${d.length}` : 'Comparar'}</button>}>
        {d.length === 0 ? <p className="muted">Nenhuma premissa mudou.</p> : <ul className="mudou">{d.slice(0, 6).map((x, i) => <li key={i}><span>{x.rotulo}</span><s>{x.antes}</s><b>{x.depois}</b></li>)}</ul>}</Cartao>
    </div>)
}

export function TelaVersoes() {
  const { estado, versao, trocarVersao, usuario, usuarios, agir, plano } = useApp()
  const [vis, abas, abrirVisao] = useVisao('versoes', [['aprovar', 'Aprovação'], ...(pode(usuario.perfil, 'consultarDemonstrativos') ? [['comparar', 'Comparar'] as const] : []), ['calendario', 'Prazo e histórico']]), ref = referencia(estado.versoes, versao)
  const [rep, setRep] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [mods, setMods] = useState<string[]>([])
  const [cal, setCal] = useState(estado.calendario)
  const checkZero = plano.resultado.check.every((c) => Math.abs(c) < TOLERANCIA_CHECK)
  const etapas = versao.tipo === 'orcamento' ? FLUXO_ORC : FLUXO_FC
  const sit = versao.situacao
  const nivelPerfil: Partial<Record<Situacao, Perfil>> = { 'Em aprovação da Gerência': 'gerencia', 'Em aprovação da Diretoria': 'diretoria', 'Em aprovação do Conselho': 'conselho' }
  const meuNivel = nivelPerfil[sit] === usuario.perfil
  const historico = estado.aprovacoes.filter((a) => a.versaoId === versao.id)
  const aprova = () => agir((e, agora) => aprovar(e, versao.id, usuario, { agora }), 'Aprovado.')
  const quadroHistorico = (
      <Cartao titulo="Histórico de aprovações" className={historico.length === 0 ? 'compacto' : ''}>
        {historico.length === 0 ? <p className="muted peq">Nenhuma decisão registrada nesta versão.</p> : (
          <ul className="lista">{[...historico].reverse().map((a, i) => (
            <li key={i}><Icone n={a.decisao === 'aprovou' ? 'ok' : 'alerta'} /><div><b>{a.nivel}: {a.decisao}</b> <span className="muted peq">em {dataHora(a.em)}</span>{a.motivo && <p>{a.motivo}</p>}</div></li>))}</ul>)}
      </Cartao>)
  const fecharRep = () => { setRep(false); setMotivo(''); setMods([]) }
  return (
    <>
      <Cabecalho abas={abas} titulo="Versões e aprovações" texto="O orçamento passa por Gerência, Diretoria e Conselho; a previsão (forecast), por Gerência e Diretoria. A versão aprovada fica congelada: qualquer alteração parte de uma nova versão." />
      {vis === 'aprovar' && <>
      <div className="grade g3">
        {estado.versoes.map((v) => (
          <button key={v.id} className="card versao-card" style={{ textAlign: 'left', cursor: 'pointer', borderColor: v.id === versao.id ? 'var(--dest)' : undefined, outline: v.id === versao.id ? '1px solid var(--dest)' : undefined }} onClick={() => trocarVersao(v.id)} aria-pressed={v.id === versao.id}>
            <div className="linha-h" style={{ justifyContent: 'space-between' }}><b>{v.nome}</b></div>
            <div className="muted peq" style={{ margin: '6px 0 10px' }}>{TIPO[v.tipo]} · referente a {v.ano}{v.origemId ? ` · parte da versão ${estado.versoes.find((x) => x.id === v.origemId)?.nome ?? v.origemId}` : ''}</div>
            <Chip tom={v.situacao === 'Aprovada' ? 'ok' : undefined}>{v.situacao}{v.oficial ? ' · oficial' : ''}</Chip>
          </button>))}
      </div>

      <Cartao titulo={versao.nome}>
        <div className="etapa-mobile"><b>Etapa {Math.max(1, etapas.indexOf(sit) + 1)} de {etapas.length}: {sit}</b><div className="barra-etapa"><i style={{ width: `${((etapas.indexOf(sit) + 1) / etapas.length) * 100}%` }} /></div></div>
        <div className="processo etapas-v"><Etapas versao={versao} /></div>
        {pode(usuario.perfil, 'consultarDemonstrativos') && <dl className="tit-fatos em-decisao">{([['DRE100', 'Receita bruta'], ['DRE910', 'EBITDA'], ['DRE900', 'Resultado líquido'], ['saldoFinal', 'Caixa em dezembro']] as const).map(([cod, r]) => <div key={cod}><dt>{r}, {plano.premissas.anoInicial}</dt><dd><Origem cod={cod} ano={0} nome={r}>{reais(cod === 'saldoFinal' ? plano.resultado.fluxo.saldoFinal[11] : plano.resultado.dre[cod].slice(0, 12).reduce((t, v) => t + v, 0))}</Origem></dd></div>)}</dl>}
        <div className="sep" style={{ margin: '16px 0' }} />
        <div className="linha-h">
          {sit === 'Em preparação' && <button className="btn prim" onClick={() => agir((e, agora) => avancar(e, versao.id, usuario, 'liberar', { agora, checkZero }), 'Ambiente liberado às áreas.')}>Liberar às áreas</button>}
          {sit === 'Aberta' && <button className="btn prim" onClick={() => agir((e, agora) => avancar(e, versao.id, usuario, 'liberarParaControladoria', { agora, checkZero }), 'Liberado à Controladoria.')}>Liberar à Controladoria</button>}
          {(sit === 'Em consolidação' || (sit === 'Em demonstrativos' && versao.tipo === 'orcamento')) && (
            <button className="btn prim" onClick={() => agir((e, agora) => avancar(e, versao.id, usuario, 'enviarParaAprovacao', { agora, checkZero }), 'Enviado para aprovação.')}>Enviar para aprovação</button>)}
          {nivelPerfil[sit] && !meuNivel && <p className="vez"><Icone n="usuario" tam={20} /><span>Aguardando <b>{usuarios.filter((u) => u.perfil === nivelPerfil[sit] && !u.inativo).map((u) => u.nome).join(' ou ')}</b>, {NOME_PERFIL[nivelPerfil[sit]!]}. Até a decisão, ninguém edita esta versão.</span></p>}
          {meuNivel && <>
            <Deslizar texto="Deslize para aprovar" aoConfirmar={aprova} />
            <button className="btn prim" onClick={aprova}><Icone n="ok" tam={16} />Aprovar</button>
            <button className="btn perigo" onClick={() => setRep(true)}>Reprovar</button></>}
          {sit === 'Aprovada' && <>
            <button className="btn" onClick={() => agir((e, agora) => novaVersaoDe(e, versao.id, `v${Date.now() % 100000}`, `${versao.nome} (revisão)`, usuario, { agora }), 'Nova versão criada, em preparação.')}>Nova versão a partir desta</button>
            {versao.tipo === 'orcamento' && !versao.oficial && <button className="btn" onClick={() => agir((e, agora) => definirOficial(e, versao.id, usuario, { agora }), 'Versão definida como oficial.')}>Tornar oficial</button>}</>}
          {!checkZero && <Chip tom="neg">Balanço não fecha: não pode ser enviada</Chip>}
        </div>
        {versao.modulosReabertos?.length ? <p style={{ marginTop: 8 }}>Módulos reabertos: {versao.modulosReabertos.map((m) => <Chip key={m} tom="alerta">{m}</Chip>)}</p> : null}
      </Cartao>

      {ref && pode(usuario.perfil, 'consultarDemonstrativos') && <DesdeAUltima base={ref} aoComparar={() => abrirVisao('comparar')} />}
      {historico.length > 0 && quadroHistorico}
      </>}
      {vis === 'calendario' && <div className="desde">
      <Cartao titulo="Calendário de planejamento" sub="Só aceita lançamentos entre as duas datas.">
        <div className="linha-h" style={{ alignItems: 'flex-end' }}>
          <label className="campo"><span className="rotulo" style={{ minHeight: 0 }}>Início</span><input type="date" value={cal.inicio} onChange={(e) => setCal({ ...cal, inicio: e.target.value })} /></label>
          <label className="campo"><span className="rotulo" style={{ minHeight: 0 }}>Fim</span><input type="date" value={cal.fim} onChange={(e) => setCal({ ...cal, fim: e.target.value })} /></label>
          <button className="btn" disabled={cal.inicio === estado.calendario.inicio && cal.fim === estado.calendario.fim}
            onClick={() => agir((e, agora) => definirCalendario(e, usuario, cal, { agora }), 'Calendário atualizado.')}>Aplicar</button>
          {cal.inicio === estado.calendario.inicio && cal.fim === estado.calendario.fim && <span className="muted peq" style={{ alignSelf: 'flex-end', lineHeight: '40px' }}>Altere uma das datas para aplicar.</span>}
        </div>
      </Cartao>
      {quadroHistorico}
      </div>}
      {vis === 'comparar' && <>
      <CompararVersoes />
      </>}
      <Gaveta aberta={rep} aoFechar={fecharRep} titulo="Reprovar versão">
        <p>Toda reprovação exige o motivo. {sit === 'Em aprovação da Gerência' ? 'A Gerência reabre apenas os módulos indicados.' : 'A versão volta à Gerência, que revalida antes de um novo envio.'}</p>
        <label className="campo">Motivo<textarea rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} /></label>
        {sit === 'Em aprovação da Gerência' && (
          <fieldset style={{ border: 0, padding: 0 }}><legend className="muted peq" style={{ marginBottom: 6 }}>Módulos a reabrir</legend>
            <div className="linha-h">{MODULOS.map((m) => <label key={m} className="chip" style={{ cursor: 'pointer' }}><input type="checkbox" checked={mods.includes(m)} onChange={(e) => setMods(e.target.checked ? [...mods, m] : mods.filter((x) => x !== m))} /> {m}</label>)}</div></fieldset>)}
        <button className="btn perigo" onClick={() => { if (agir((e, agora) => reprovar(e, versao.id, usuario, { agora, motivo, modulosReabertos: mods }), 'Versão reprovada, motivo registrado.')) fecharRep() }}>Confirmar reprovação</button>
      </Gaveta>
    </>
  )
}

function OQueMudou({ a, b }: { a: { nome: string; premissas: import('../../dominio/premissas').Premissas }; b: { nome: string; premissas: import('../../dominio/premissas').Premissas } }) {
  const d = diferencasPremissas(a.premissas, b.premissas)
  return (
    <div style={{ marginTop: 18 }}>
      <h3 style={{ fontSize: 15, marginBottom: 8 }}>O que mudou entre A e B</h3>
      {d.length === 0 ? <p className="muted">As premissas das duas versões são iguais.</p> : (
        <div className="rolagem livre"><table className="tab"><thead><tr><th>Premissa</th><th>Em A</th><th>Em B</th></tr></thead>
          <tbody>{d.slice(0, 40).map((x, i) => <tr key={i}><th scope="row">{x.rotulo}</th><td>{x.antes}</td><td>{x.depois}</td></tr>)}</tbody></table></div>)}
      {d.length > 40 && <p className="muted peq" style={{ marginTop: 6 }}>E mais {d.length - 40} diferenças.</p>}
    </div>
  )
}

function CompararVersoes() {
  const { estado, versao } = useApp()
  const [a, setA] = useState(versao.id)
  const [b, setB] = useState(referencia(estado.versoes, versao)?.id ?? versao.id)
  const [ano, setAno] = useState(0)
  const va = estado.versoes.find((v) => v.id === a), vb = estado.versoes.find((v) => v.id === b)
  const r = useMemo(() => {
    if (!va || !vb) return null
    try { return { A: calcularPlano(va.premissas), B: calcularPlano(vb.premissas) } } catch { return null }
  }, [va, vb])
  const n = r ? Math.min(Math.floor(r.A.meses / 12), Math.floor(r.B.meses / 12)) : 0
  const sum = (p: NonNullable<typeof r>['A'], cod: string, t: 'soma' | 'ultimo', fonte: 'dre' | 'fluxo' = 'dre') => anosDe(fonte === 'dre' ? p.resultado.dre[cod] : p.resultado.fluxo[cod], t)
  const metr = [{ rot: 'Receita', cod: 'DRE100', t: 'soma' as const, f: 'dre' as const }, { rot: 'EBITDA', cod: 'DRE910', t: 'soma' as const, f: 'dre' as const }, { rot: 'Resultado líquido', cod: 'DRE900', t: 'soma' as const, f: 'dre' as const }, { rot: 'Saldo final de caixa', cod: 'saldoFinal', t: 'ultimo' as const, f: 'fluxo' as const }]
  return (
    <Cartao titulo="Comparar versões lado a lado" sub="Mesmos anos do plano em duas versões. A diferença aparece sem cor: comparar versões mostra quanto mudou, não se é bom ou ruim.">
      <div className="forma" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
        <label className="campo"><span className="rotulo">Versão A</span><Seletor value={a} onChange={(e) => setA(e.target.value)}>{estado.versoes.map((v) => <option key={v.id} value={v.id}>{v.nome}</option>)}</Seletor></label>
        <label className="campo"><span className="rotulo">Versão B</span><Seletor value={b} onChange={(e) => setB(e.target.value)}>{estado.versoes.map((v) => <option key={v.id} value={v.id}>{v.nome}</option>)}</Seletor></label>
        {r && <label className="campo"><span className="rotulo">Ano do plano</span><Seletor value={Math.min(ano, n - 1)} onChange={(e) => setAno(Number(e.target.value))}>{Array.from({ length: n }, (_, i) => <option key={i} value={i}>Ano {i + 1} (A: {r.A.premissas.anoInicial + i}, B: {r.B.premissas.anoInicial + i})</option>)}</Seletor></label>}
      </div>
      {!r ? <p className="muted" style={{ marginTop: 12 }}>Não foi possível calcular uma das versões.</p> : (
        <>
          <div className="rolagem livre so-desktop" style={{ marginTop: 14 }}><table className="tab">
            <thead><tr><th>Indicador (R$ mil)</th><th>A: {va!.nome}</th><th>B: {vb!.nome}</th><th>A contra B</th></tr></thead>
            <tbody>{metr.map((m) => {
              const x = sum(r.A, m.cod, m.t, m.f)[Math.min(ano, n - 1)], y = sum(r.B, m.cod, m.t, m.f)[Math.min(ano, n - 1)]
              const v = variacao(x, y), igual = Math.abs(v.absoluta) < 0.5
              return <tr key={m.cod}><th scope="row">{m.rot}</th><td>{fmt(x)}</td><td>{fmt(y)}</td><td><span className="var">{igual ? 'sem diferença' : `${v.absoluta > 0 ? '+' : '−'}${fmt(Math.abs(v.absoluta))} (${v.absoluta > 0 ? '+' : '−'}${fmtPct(Math.abs(v.percentual ?? 0))})`}</span></td></tr>
            })}</tbody></table></div>
          <ul className="lista so-mobile" style={{ marginTop: 14 }}>{metr.map((m) => {
            const x = sum(r.A, m.cod, m.t, m.f)[Math.min(ano, n - 1)], y = sum(r.B, m.cod, m.t, m.f)[Math.min(ano, n - 1)]
            const v = variacao(x, y), igual = Math.abs(v.absoluta) < 0.5
            return (
              <li key={m.cod} style={{ flexDirection: 'column', gap: 2, paddingBottom: 10, borderBottom: '1px solid var(--linha)' }}>
                <b>{m.rot}</b>
                <span className="muted num">A: R$ {fmt(x)} mil · B: R$ {fmt(y)} mil</span>
                <span className="var">{igual ? 'sem diferença entre as versões' : `A ${v.absoluta > 0 ? 'acima' : 'abaixo'} de B em ${fmtCompacto(Math.abs(v.absoluta)).v} ${fmtCompacto(Math.abs(v.absoluta)).u} (${v.absoluta > 0 ? '+' : '−'}${fmtPct(Math.abs(v.percentual ?? 0))})`}</span>
              </li>)
          })}</ul>
          <div className="sep" style={{ margin: '24px 0' }} />
          <h3>De B para A: o que muda o EBITDA</h3>
          <Cascata titulo="EBITDA da versão B à versão A" etapas={ponteEbitda(r.B, r.A, Math.min(ano, n - 1) * 12, Math.min(ano, n - 1) * 12 + 12, `B: ${vb!.nome}`, `A: ${va!.nome}`)} altura={220} aproximar />
          <div className="sep" style={{ margin: '24px 0' }} />
          <OQueMudou a={va!} b={vb!} />
          <div className="sep" style={{ margin: '24px 0' }} />
          <div>
            <h3 style={{ margin: '0 0 4px' }}>EBITDA por ano nas duas versões</h3>
            <p className="muted peq" style={{ margin: '0 0 8px' }}>{n} {n === 1 ? 'ano' : 'anos'}: o período que as duas versões têm em comum.</p>
            <Grafico titulo="EBITDA por ano nas duas versões" tipo="barras" altura={200} rotulos={Array.from({ length: n }, (_, i) => `Ano ${i + 1}`)} formatar={(k) => fmtCompacto(k).v + ' ' + fmtCompacto(k).u}
              series={[{ nome: `A: ${va!.nome}`, cor: COR.dest, valores: sum(r.A, 'DRE910', 'soma').slice(0, n) }, { nome: `B: ${vb!.nome}`, cor: COR.ardosia, valores: sum(r.B, 'DRE910', 'soma').slice(0, n) }]} />
          </div>
        </>)}
    </Cartao>
  )
}

const GRUPOS_CARGA = [...new Set(Object.values(LAYOUTS).map((l) => l.grupo))]

export function TelaImportacao() {
  const { versao, usuario, agir, avisar } = useApp()
  const p = versao.premissas
  const [layout, setLayout] = useState<Layout>('opex')
  const [txt, setTxt] = useState('')
  const [meses, setMeses] = useState('9')
  const [res, setRes] = useState<Carga | null>(null)
  const [nomeArq, setNomeArq] = useState('')
  const escolher = (l: Layout) => { setLayout(l); setTxt(''); setRes(null); setNomeArq('') }
  const nMeses = Number(meses), mesesOk = Number.isInteger(nMeses) && nMeses >= 1 && nMeses <= 12
  const aplicar = (r: Carga) => {
    if (layout === 'opex' && !mesesOk) { avisar('recusa', 'Informe o número de meses do período, de 1 a 12.'); return }
    agir((e, agora) => alterarPremissas(e, versao.id, usuario, {
      agora, premissas: aplicarCarga(layout, r, p, nMeses), descricao: `Importação: ${LAYOUTS[layout].rotulo}`,
      anterior: '', novo: `${r.aceitas.length} registros, total ${fmt(r.aceitas.reduce((a, b) => a + b.valor, 0), 2)}; ${r.rejeitadas.length} rejeitados`,
    }), `Importação concluída: ${r.aceitas.length} registro(s) aplicados, ${r.rejeitadas.length} rejeitado(s).`)
  }
  const total = res ? res.aceitas.reduce((a, b) => a + b.valor, 0) : 0
  const L = LAYOUTS[layout]
  return (
    <>
      <Cabecalho titulo="Importações" texto="Toda carga valida conta, centro de custo e período, rejeita registros sem de/para e informa o total importado para conferir com a origem." />
      <Aviso><div><b>A conexão agendada com o Protheus ainda não foi configurada.</b> Por enquanto a carga é feita por arquivo, CSV com ponto e vírgula ou planilha do Excel (.xlsx); o mesmo validador receberá os dados do Protheus.</div></Aviso>
      <div className="cargas" role="group" aria-label="Tipo de carga">{GRUPOS_CARGA.map((g) => <div key={g}><b>{g}</b>{(Object.keys(LAYOUTS) as Layout[]).filter((l) => LAYOUTS[l].grupo === g).map((l) => <button key={l} aria-pressed={layout === l} onClick={() => escolher(l)}>{LAYOUTS[l].rotulo}</button>)}</div>)}</div>
      <Cartao titulo={L.rotulo} sub={`Formato: ${L.formato}, um registro por linha, separados por ponto e vírgula. ${L.sub}`}>
        <div className="importa">
        <div>
        <div className="forma" style={{ gridTemplateColumns: '1fr', marginBottom: 12 }}>
          <div className="campo"><span className="rotulo">Arquivo</span>
            <label className="arquivo"><span className="btn" role="button">Escolher arquivo (CSV ou Excel)</span><span className="muted peq">{nomeArq || 'Nenhum arquivo escolhido'}</span>
              <input type="file" accept=".csv,.txt,.xlsx" onChange={async (e) => {
                const f = e.target.files?.[0]
                if (!f) return
                try {
                  const bytes = new Uint8Array(await f.arrayBuffer())
                  const ehZip = bytes[0] === 0x50 && bytes[1] === 0x4b // assinatura "PK": vale pelo conteúdo, não pelo nome do arquivo
                  setTxt(ehZip ? linhasParaTexto(await lerXlsx(bytes)) : new TextDecoder().decode(bytes))
                  setNomeArq(f.name); setRes(null)
                } catch (err) { avisar('recusa', `Não foi possível ler ${f.name}: ${(err as Error).message}`) }
              }} /></label></div>
          <label className="campo"><span className="rotulo">Conteúdo</span><textarea rows={9} placeholder={`Cole aqui, por exemplo:\n${L.exemplo.split('\n').slice(0, 3).join('\n')}`} value={txt} onChange={(e) => { setTxt(e.target.value); setRes(null) }} style={{ fontFamily: 'ui-monospace, Consolas, monospace' }} /></label>
          {layout === 'opex' && <label className="campo campo-meses"><span className="rotulo">Meses do período-base</span><input value={meses} onChange={(e) => setMeses(e.target.value)} className={`num ${mesesOk ? '' : 'invalido'}`} /><small>A média divide por este número, mesmo com mês sem lançamento.</small></label>}
        </div>
        <div className="linha-h">
          <button className={res ? 'btn' : 'btn prim'} onClick={() => setRes(validarCarga(layout, txt, p))} disabled={!txt.trim()}>Validar</button>
          {!txt.trim() && <span className="muted peq motivo">Escolha um arquivo ou cole o conteúdo para validar.</span>}
          {res && <button className="btn prim" onClick={() => aplicar(res)} disabled={!pode(usuario.perfil, 'cadastrarPremissas') || res.aceitas.length === 0}>Importar registros válidos</button>}
        </div>
        </div>
        <div className="importa-lado">
        {!res && <><h3 style={{ marginBottom: 8 }}>Como o arquivo deve ficar</h3>
          <p className="muted peq" style={{ marginBottom: 8 }}>Toque em Validar para ver aqui o que será aceito e o que será rejeitado, com o motivo.</p>
          <pre className="exemplo-arq">{L.exemplo.split('\n').slice(0, 6).join('\n')}</pre>
          <button className="btn peq" style={{ marginTop: 10 }} onClick={() => { setTxt(L.exemplo); setRes(null) }}>Usar este exemplo no conteúdo</button>
          <p className="muted peq" style={{ marginTop: 8 }}>O exemplo traz de propósito linhas que o validador recusa, como conta sem de/para ou mês inexistente, para mostrar o motivo de cada recusa.</p></>}
        {res && (
          <div className="importa-res">
            <div><h3 style={{ marginBottom: 8 }}>Aceitos: {res.aceitas.length}</h3><p className="muted peq" style={{ marginBottom: 8 }}>Total para conferir com a origem: <b className="num">{fmt(total, 2)}</b></p>
              <ul className="lista">{[...somarPorChave(res)].map(([c, t]) => <li key={c}><Icone n="ok" /><span>{c}: {fmt(t, 2)}</span></li>)}</ul></div>
            <div><h3 style={{ marginBottom: 8 }}>Rejeitados: {res.rejeitadas.length}</h3>
              <ul className="lista">{res.rejeitadas.map((r) => <li key={r.linha}><Icone n="alerta" /><div><span className="muted peq">linha {r.linha}: {r.texto}</span><p>{r.motivo}</p></div></li>)}</ul></div>
          </div>)}
        </div>
        </div>
      </Cartao>
    </>
  )
}

const ROTULO_ACAO: Record<Acao, string> = {
  abrirPlanejamento: 'Abrir e encerrar planejamento', cadastrarPremissas: 'Cadastrar premissas e de/para', lancar: 'Lançar Receita, Folha, Opex e Capex',
  justificar: 'Justificar linhas e variações', elaborarDemonstrativos: 'Elaborar demonstrativos', aprovar: 'Aprovar ou reprovar',
  consultarDemonstrativos: 'Consultar demonstrativos', gerirUsuarios: 'Gerir usuários e perfis',
}
const PERFIS: Perfil[] = ['controladoria', 'areas', 'gerencia', 'diretoria', 'conselho', 'administrador']

export function TelaAuditoria() {
  const [vis, abas] = useVisao('auditoria', [['registro', 'Alterações'], ['perfis', 'Perfis e usuários'], ['backup', 'Backup']])
  const { estado, usuarios, restaurarBackup, avisar, agora } = useApp()
  const [pendente, setPendente] = useState<{ estado: Estado; geradoEm: string; nome: string } | null>(null)
  const [q, setQ] = useState('')
  const reg = [...estado.auditoria].reverse().filter((r) => !q || JSON.stringify(r).toLowerCase().includes(q.toLowerCase())).slice(0, 200)
  const nome = (id: string) => usuarios.find((u) => u.id === id)?.nome ?? id
  return (
    <>
      <Cabecalho abas={abas} titulo="Auditoria e acessos" texto="Toda alteração de valor, premissa, aprovação e acesso fica registrada com usuário, data e hora, valor anterior e valor novo. Um usuário só vê o que é seu." />
      {vis === 'perfis' && <>
      <Cartao titulo="Perfis e permissões" sub="Quem elabora um valor não pode aprová-lo.">
        <ul className="lista so-mobile perm-cartoes">{PERFIS.map((p) => (
          <li key={p}><div><b>{NOME_PERFIL[p]}</b><p className="muted peq">Pode: {ACOES.filter((a) => pode(p, a)).map((a) => ROTULO_ACAO[a].toLowerCase()).join('; ') || 'só consultar'}.</p></div></li>))}</ul>
        <div className="rolagem livre so-desktop"><table className="tab"><thead><tr><th>Ação</th>{PERFIS.map((p) => <th key={p} style={{ textAlign: 'center' }}>{NOME_PERFIL[p]}</th>)}</tr></thead>
          <tbody>{ACOES.map((a) => <tr key={a}><td>{ROTULO_ACAO[a]}</td>{PERFIS.map((p) => <td key={p} style={{ textAlign: 'center' }}>{pode(p, a) ? <span className="perm-sim"><Icone n="ok" tam={18} /><span className="sr">permitido</span></span> : <span className="muted"><span aria-hidden>–</span><span className="sr">não permitido</span></span>}</td>)}</tr>)}</tbody></table></div>
      </Cartao>
      <Cartao titulo="Usuários">
        <p className="dica-rolagem">Role ou deslize a tabela para o lado para ver todas as colunas.</p>
        <div className="rolagem livre"><table className="tab"><thead><tr><th>Usuário</th><th style={{ textAlign: 'left' }}>Perfil</th><th style={{ textAlign: 'left' }}>Centros de custo</th><th style={{ textAlign: 'left' }}>Módulos</th></tr></thead>
          <tbody>{usuarios.map((u) => <tr key={u.id}><td>{u.nome}</td><td style={{ textAlign: 'left' }}>{NOME_PERFIL[u.perfil]}</td><td style={{ textAlign: 'left' }}>{u.ccs.length ? u.ccs.join(', ') : u.perfil === 'administrador' ? 'nenhum' : 'todos'}</td>
            <td style={{ textAlign: 'left' }}>{NAV.filter((n) => n.acesso(u.perfil)).length} de {NAV.length}</td></tr>)}</tbody></table></div>
      </Cartao>
      </>}
      {vis === 'backup' && <>
      <Cartao titulo="Backup e restauração" sub="Guarda todas as versões, premissas, aprovações e a auditoria em um arquivo. Restaurar substitui tudo o que está guardado agora.">
        <div className="linha-h">
          <button className="btn" onClick={() => baixarBlob(`planejamento-backup-${agora().slice(0, 10)}.json`, new Blob([gerarBackup(estado, agora())], { type: 'application/json' }))}>Baixar backup</button>
          <label className="arquivo"><span className="btn perigo-contorno" role="button"><Icone n="alerta" tam={15} />Restaurar de um arquivo</span>
            <input type="file" accept=".json" onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              try { const r = lerBackup(await f.text()); setPendente({ ...r, nome: f.name }) } catch (err) { setPendente(null); avisar('recusa', (err as Error).message) }
            }} /></label>
          <span className="muted peq" style={{ display: 'block', marginTop: 4 }}>Substitui tudo o que está guardado neste navegador.</span>
        </div>
        {pendente && (
          <div className="aviso" style={{ flexDirection: 'column', marginTop: 14 }} role="alert">
            <b>Substituir os dados atuais por este backup?</b>
            <p>{pendente.nome}: {pendente.estado.versoes.length} versões, gerado em {pendente.geradoEm ? dataHora(pendente.geradoEm) : 'data desconhecida'}. O que está guardado agora será perdido (baixe um backup antes, se precisar).</p>
            <div className="linha-h">
              <button className="btn perigo" onClick={() => { restaurarBackup(pendente.estado); setPendente(null) }}>Substituir pelos dados do backup</button>
              <button className="btn" onClick={() => setPendente(null)}>Cancelar</button>
            </div>
          </div>)}
      </Cartao>
      </>}
      {vis === 'registro' && <>
      <Cartao titulo="Registro de alterações" acoes={estado.auditoria.length === 0 ? undefined : <label className="campo"><span className="sr">Filtrar</span><input placeholder="Filtrar o registro" value={q} onChange={(e) => setQ(e.target.value)} /></label>}>
        {reg.length === 0 ? <p className="muted">Nenhuma alteração registrada ainda. Edite uma premissa, lance um valor ou aprove uma versão e volte aqui.</p> : (
          <div className="rolagem livre"><table className="tab"><thead><tr><th>Quando</th><th style={{ textAlign: 'left' }}>Quem</th><th style={{ textAlign: 'left' }}>Registro</th><th style={{ textAlign: 'left' }}>Antes</th><th style={{ textAlign: 'left' }}>Depois</th></tr></thead>
            <tbody>{reg.map((r, i) => <tr key={i}><td style={{ textAlign: 'left' }}>{dataHora(r.em)}</td><td style={{ textAlign: 'left' }}>{nome(r.usuario)}</td><td style={{ textAlign: 'left' }}>{r.registro}</td><td style={{ textAlign: 'left' }}>{r.anterior}</td><td style={{ textAlign: 'left' }}>{r.novo}</td></tr>)}</tbody></table></div>)}
      </Cartao>
      </>}
    </>
  )
}
