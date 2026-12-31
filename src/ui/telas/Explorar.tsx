// Telas para explorar os números: análise livre, sensibilidade e busca de meta.
import { useDeferredValue, useMemo, useState } from 'react'
import { DIMENSOES, fatosDe, pivotar, rotuloDe, type Dimensao, type Fato, type Medida } from '../../dominio/analise'
import { ALAVANCAS, buscarMeta, sensibilidade, valorDaMetrica, type Metrica } from '../../dominio/cenario'
import { premissasServicos } from '../../dominio/demo'
import { calcularPlano } from '../../dominio/plano'
import { preverIntegrado } from '../../dominio/projecao'
import { baixarXlsx } from '../../exportar/baixar'
import { pode } from '../../gestao/gestao'
import { CampoNum } from '../campos'
import { Aviso, Cabecalho, Cartao, Icone } from '../comp'
import { BarrasDeitadas, Tornado } from '../Desenhos'
import { fmt, fmtCompacto, fmtPct } from '../format'
import { dinheiro } from '../pontes'
import { DRE } from '../relatorio'
import { useApp } from '../store'

const NOME_DIM: Record<Dimensao, string> = { versao: 'Versão', empresa: 'Empresa', ano: 'Ano', trimestre: 'Trimestre', mes: 'Mês', rubrica: 'Rubrica', conta: 'Conta', cc: 'Centro de custo', praca: 'Praça', canal: 'Canal' }
const PRONTAS: { rotulo: string; medida: Medida; linhas: Dimensao[]; coluna: Dimensao | null; umAno: boolean }[] = [
  { rotulo: 'Custo por centro de custo e trimestre', medida: 'custo', linhas: ['cc'], coluna: 'trimestre', umAno: true },
  { rotulo: 'Contas de cada rubrica', medida: 'custo', linhas: ['rubrica', 'conta'], coluna: null, umAno: true },
  { rotulo: 'Receita por praça e canal', medida: 'receita', linhas: ['praca'], coluna: 'canal', umAno: true },
  { rotulo: 'Receita por praça, ano a ano', medida: 'receita', linhas: ['praca'], coluna: 'ano', umAno: false },
]
const rubrica = (f: Fato): Fato => (f.rubrica ? { ...f, rubrica: DRE.find((l) => l.cod === f.rubrica)?.rotulo ?? f.rubrica } : f)

export function TelaAnalise() {
  const { plano, real, mesCorte, estado, versao, usuario, ccs } = useApp()
  const macro = pode(usuario.perfil, 'consultarDemonstrativos'), a0 = plano.premissas.anoInicial
  const [medida0, setMedida] = useState<Medida>('custo')
  const medida: Medida = macro ? medida0 : 'custo'
  const [linhas0, setLinhas] = useState<Dimensao[]>(['cc'])
  const [coluna0, setColuna] = useState<Dimensao | null>('trimestre')
  const [filtros, setFiltros] = useState<Partial<Record<Dimensao, string>>>({ ano: String(a0) })
  const [bases, setBases] = useState<string[]>([])
  const [servicos, setServicos] = useState(false)
  const dims = DIMENSOES[medida], linhas = linhas0.filter((d) => dims.includes(d))
  const linhasOk = linhas.length ? linhas : [dims[0]]

  // Somar duas versões não quer dizer nada: com mais de uma, a versão vai para as colunas.
  const outras = bases.filter((b) => b !== versao.id), variasBases = outras.length > 0
  const coluna = variasBases && !linhasOk.includes('versao') ? 'versao' : coluna0 && dims.includes(coluna0) && !linhasOk.includes(coluna0) ? coluna0 : null
  const comReal = outras.includes('real')
  const fatos = useMemo(() => {
    const ate = comReal ? mesCorte : undefined, op = { medida, ccs, ate, empresa: plano.premissas.nome }
    const r = fatosDe(plano, { ...op, versao: versao.nome })
    for (const b of outras) {
      if (b === 'real') r.push(...fatosDe(real, { ...op, versao: 'Realizado' }))
      else if (b === 'previsao') r.push(...fatosDe(preverIntegrado(plano, real, mesCorte, plano.premissas.revisaoPrevisao), { ...op, versao: 'Previsão' }))
      else { const v = estado.versoes.find((x) => x.id === b); if (v) r.push(...fatosDe(calcularPlano(v.premissas), { ...op, versao: v.nome })) }
    }
    if (servicos && macro) { const s = premissasServicos(); r.push(...fatosDe(calcularPlano({ ...s, anoInicial: a0, meses: plano.meses }), { medida, ate, versao: versao.nome, empresa: s.nome })) }
    return r.map(rubrica)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plano, real, medida, bases, servicos, macro, estado.versoes, versao.id])
  const filtraveis = dims.filter((d) => d !== 'versao' && d !== 'mes' && d !== 'trimestre' && (d !== 'empresa' || servicos))
  const opcoes = useMemo(() => Object.fromEntries(filtraveis.map((d) => [d, [...new Set(fatos.map((f) => rotuloDe(f, d)))].sort((x, y) => x.localeCompare(y, 'pt-BR', { numeric: true }))])) as Partial<Record<Dimensao, string[]>>,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fatos, medida, servicos])
  // Filtro que não existe nos dados atuais (por exemplo depois de trocar a medida) deixa de valer.
  const validos = Object.fromEntries(Object.entries(filtros).filter(([d, v]) => opcoes[d as Dimensao]?.includes(v!))) as Partial<Record<Dimensao, string>>
  const t = pivotar(fatos, { linhas: linhasOk, coluna, filtros: validos })
  const trocarLinha = (i: number, d: string) => setLinhas(d ? Object.assign([...linhasOk], { [i]: d as Dimensao }).filter((x: Dimensao, k: number, a: Dimensao[]) => a.indexOf(x) === k) : linhasOk.slice(0, i))
  const selDim = (rot: string, v: string, mudar: (d: string) => void, vazio: string | null, tirar: Dimensao[]) => (
    <label className="ferr-campo"><span>{rot}</span><select className="sel" value={v} onChange={(e) => mudar(e.target.value)}>{vazio !== null && <option value="">{vazio}</option>}{dims.filter((d) => !tirar.includes(d)).map((d) => <option key={d} value={d}>{NOME_DIM[d]}</option>)}</select></label>)
  const base = (id: string, nome: string) => <label key={id} className="base"><input type="checkbox" checked={bases.includes(id)} onChange={(e) => setBases(e.target.checked ? [...bases, id] : bases.filter((b) => b !== id))} />{nome}</label>
  const exportar = () => baixarXlsx('analise.xlsx', [{ nome: 'Análise', linhas: [
    [...linhasOk.map((d) => NOME_DIM[d]), ...(coluna ? t.colunas : []), ...(variasBases ? [] : ['Total'])], ...t.linhas.map((l) => [...l.chaves, ...(coluna ? l.valores : []), ...(variasBases ? [] : [l.total])]),
  ] }])
  const muitas = t.linhas.length > 400, mostra = t.linhas.slice(0, 400)
  const ref = variasBases ? t.totais[0] : t.total
  return (
    <>
      <Cabecalho titulo="Análise livre" destaque={t.linhas.length ? `${medida === 'custo' ? 'Custos' : 'Receita'} de R$ ${fmtCompacto(ref).v} ${fmtCompacto(ref).u}${variasBases ? ` em ${versao.nome}` : ''}; a maior parte é ${t.linhas[0].chaves.join(', ')}.` : undefined}
        texto="Monte a sua própria tabela: escolha o que ver nas linhas, nas colunas e o que filtrar. O gráfico acompanha." acoes={<button className="btn" onClick={exportar} disabled={!t.linhas.length}><Icone n="baixar" tam={15} />Excel (.xlsx)</button>} />
      <div className="prontas"><span className="muted">Comece por:</span>{PRONTAS.filter((x) => macro || x.medida === 'custo').map((x) => <button key={x.rotulo} className="btn peq" onClick={() => { setMedida(x.medida); setLinhas(x.linhas); setColuna(x.coluna); setFiltros(x.umAno ? { ano: String(a0) } : {}); setBases([]); setServicos(false) }}>{x.rotulo}</button>)}</div>
      <Cartao titulo="Montar a tabela">
        <div className="montar">
          {macro && <label className="ferr-campo"><span>Medida</span><select className="sel" value={medida} onChange={(e) => setMedida(e.target.value as Medida)}><option value="custo">Custos</option><option value="receita">Receita</option></select></label>}
          {selDim('Linhas', linhasOk[0], (d) => trocarLinha(0, d), null, [])}
          {selDim('e dentro delas', linhasOk[1] ?? '', (d) => trocarLinha(1, d), 'Nada', [linhasOk[0]])}
          {variasBases && !linhasOk.includes('versao') ? <span className="ferr-campo"><span>Colunas</span><b>Versão</b></span> : selDim('Colunas', coluna ?? '', (d) => setColuna((d || null) as Dimensao | null), 'Só o total', linhasOk)}
        </div>
        <div className="montar">{filtraveis.map((d) => <label key={d} className="ferr-campo"><span>{NOME_DIM[d]}</span><select className="sel" value={validos[d] ?? ''} onChange={(e) => setFiltros({ ...filtros, [d]: e.target.value || undefined })}><option value="">Todos</option>{opcoes[d]!.map((o) => <option key={o}>{o}</option>)}</select></label>)}</div>
        <div className="montar" role="group" aria-label="Comparar com"><span className="muted">Comparar com</span>{base('real', 'Realizado')}{macro && base('previsao', 'Previsão')}{estado.versoes.filter((v) => v.id !== versao.id).map((v) => base(v.id, v.nome))}
          {macro && <label className="base"><input type="checkbox" checked={servicos} onChange={(e) => setServicos(e.target.checked)} />Incluir a Rota Serviços</label>}</div>
        {comReal && <p className="muted peq">Com o realizado na comparação, entram só os meses que já aconteceram, em todas as versões.</p>}
        {servicos && <p className="muted peq">As duas empresas aparecem antes das eliminações entre elas; o valor consolidado está em Consolidação.</p>}
      </Cartao>
      {!t.linhas.length ? <Aviso>Nenhum valor com estes filtros. Volte um filtro para "Todos".</Aviso> : (
        <>
          <Cartao titulo={`${medida === 'custo' ? 'Custos' : 'Receita'} por ${linhasOk.map((d) => NOME_DIM[d].toLowerCase()).join(' e ')}`} sub={t.linhas.length > 12 ? `As 12 primeiras de ${t.linhas.length} linhas.` : undefined}>
            {variasBases ? <BarrasDeitadas titulo="Comparação entre versões" colunas={[]} linhas={mostra.slice(0, 6).flatMap((l) => t.colunas.map((c, i) => ({ rotulo: `${l.chaves.join(', ')}, ${c}`, valores: [l.valores[i]], total: l.valores[i] })))} />
              : <BarrasDeitadas titulo="Total por linha" colunas={coluna ? t.colunas : []} linhas={mostra.slice(0, 12).map((l) => ({ rotulo: l.chaves.join(', '), valores: l.valores, total: l.total }))} />}
          </Cartao>
          <Cartao titulo="Tabela" sub={`R$ mil.${muitas ? ` Mostrando 400 de ${t.linhas.length} linhas; o Excel leva todas.` : ''}`}>
            <div className="rolagem livre"><table className="tab analise">
              <thead><tr><th>{linhasOk.map((d) => NOME_DIM[d]).join(' e ')}</th>{coluna && t.colunas.map((c) => <th key={c}>{c}</th>)}{variasBases ? t.colunas.length === 2 && <th>Variação</th> : <><th className="ano">Total</th><th>Peso</th></>}</tr></thead>
              <tbody>{mostra.map((l) => <tr key={l.chaves.join('|')}><td>{l.chaves[0]}{l.chaves[1] !== undefined && <div className="muted peq">{l.chaves[1]}</div>}</td>{coluna && l.valores.map((v, i) => <td key={i}>{fmt(v)}</td>)}
                {variasBases ? t.colunas.length === 2 && <td>{l.valores[0] ? fmtPct(l.valores[1] / l.valores[0] - 1) : '-'}</td> : <><td className="ano">{fmt(l.total)}</td><td>{fmtPct(l.total / (t.total || 1))}</td></>}</tr>)}
                <tr className="tot"><td>Total</td>{coluna && t.totais.map((v, i) => <td key={i}>{fmt(v)}</td>)}{variasBases ? t.colunas.length === 2 && <td>{t.totais[0] ? fmtPct(t.totais[1] / t.totais[0] - 1) : '-'}</td> : <><td className="ano">{fmt(t.total)}</td><td>100%</td></>}</tr></tbody></table></div>
          </Cartao>
        </>)}
    </>
  )
}

const METRICAS: { id: Metrica; rot: string; com: string }[] = [{ id: 'DRE910', rot: 'EBITDA', com: 'o EBITDA' }, { id: 'DRE900', rot: 'Resultado líquido', com: 'o resultado líquido' }, { id: 'saldoFinal', rot: 'Caixa em dezembro', com: 'o caixa em dezembro' }, { id: 'DRE100', rot: 'Receita', com: 'a receita' }]
export const passoTexto = (a: { passo: number; dec: number; pontos: boolean }) => (a.pontos ? `${fmt(a.passo * 100, a.dec)} ponto` : fmtPct(a.passo, a.dec))
const reais = (n: number) => { const d = dinheiro(n); return `R$ ${d.v} ${d.u.replace('R$ ', '')}` }

export function TelaMetas() {
  const { plano, irPara, usuario } = useApp()
  const p = plano.premissas, a0 = p.anoInicial, anos = Math.min(10, Math.floor(plano.meses / 12))
  const [m, setM] = useState<Metrica>('DRE910')
  const [ano, setAno] = useState(Math.min(1, anos - 1))
  const [alvo, setAlvo] = useState<number | null>(null)
  const [busca, setBusca] = useState<{ chave: string; r: (ReturnType<typeof buscarMeta> & { id: string })[] } | null>(null)
  const q = useDeferredValue(useMemo(() => ({ p, m, ano }), [p, m, ano]))
  const base = useMemo(() => valorDaMetrica(q.p, q.m, q.ano), [q])
  const sens = useMemo(() => sensibilidade(q.p, q.m, q.ano), [q])
  const { rot: nome, com } = METRICAS.find((x) => x.id === m)!, alvoV = alvo ?? Math.round((base + Math.abs(base) * 0.05) / 100) * 100
  const chave = `${m}:${ano}:${alvoV}:${base}`, achado = busca?.chave === chave ? busca.r : null
  const forte = sens[0], naoMexe = sens.filter((s) => Math.max(Math.abs(s.mais), Math.abs(s.menos)) < 0.5)
  const muda = (id: string, v: number) => { const a = ALAVANCAS.find((x) => x.id === id)!, s = v >= 0 ? '+' : '−', d = Math.max(a.dec, 1) + (a.id === 'cdi' ? 1 : 0); return a.pontos ? `${s}${fmt(Math.abs(v) * 100, d)} pontos` : `${s}${fmtPct(Math.abs(v), d)}` }
  const atual = (id: string, v: number) => id === 'tarifa' ? `de ${fmtPct(p.indiceTarifa, 2)} para ${fmtPct(p.indiceTarifa + v, 2)} ao ano` : id === 'cdi' ? `de ${fmtPct(p.cdiMensal, 2)} para ${fmtPct(p.cdiMensal + v, 2)} ao mês` : id === 'trafego' ? 'em todas as praças' : id === 'capex' ? 'em todas as obras' : id === 'opex' ? 'sobre o índice de cada conta' : 'sobre o de cada sindicato'
  return (
    <>
      <Cabecalho titulo="Sensibilidade e metas" destaque={`${forte.rotulo} é o que mais mexe com ${com} de ${a0 + ano}: ${passoTexto(forte)} muda ${reais(Math.max(Math.abs(forte.mais), Math.abs(forte.menos)))}.`}
        texto="Veja qual premissa pesa mais e quanto ela precisa mudar para chegar a uma meta. Nada aqui altera a versão."
        acoes={<label className="campo-inline">Ano <select className="sel" value={ano} onChange={(e) => { setAno(Number(e.target.value)); setAlvo(null) }}>{Array.from({ length: anos }, (_, i) => <option key={i} value={i}>{a0 + i}</option>)}</select></label>} />
      <div className="abas" role="group" aria-label="Resultado em análise">{METRICAS.map((x) => <button key={x.id} aria-pressed={m === x.id} onClick={() => { setM(x.id); setAlvo(null) }}>{x.rot}</button>)}</div>
      <Cartao titulo={`O que mais mexe com ${com}, ${a0 + ano}`} sub={`Cada barra muda uma premissa por vez, desde o início do plano, e recalcula tudo. Hoje: ${reais(base)}.`}>
        <Tornado titulo={`Efeito de cada premissa em ${nome}`} itens={sens.filter((s) => !naoMexe.includes(s)).map((s) => ({ rotulo: s.rotulo, passo: passoTexto(s), mais: s.mais, menos: s.menos }))} />
        {naoMexe.length > 0 && <p className="muted peq" style={{ marginTop: 10 }}>{naoMexe.map((s) => s.rotulo).join(' e ')}: sem efeito sobre {com} neste ano.</p>}
      </Cartao>
      <Cartao titulo="Buscar uma meta" sub={`Diga aonde ${com} deve chegar em ${a0 + ano}. O sistema encontra quanto cada premissa precisaria mudar, sozinha.`}>
        <form className="meta-form" onSubmit={(e) => { e.preventDefault(); setBusca({ chave, r: ALAVANCAS.map((a) => ({ id: a.id, ...buscarMeta(p, a.id, m, ano, alvoV) })) }) }}>
          <CampoNum rotulo={`Meta de ${nome}`} sufixo="R$ mil" valor={alvoV} dec={0} onChange={setAlvo} ajuda={`${alvoV >= base ? '+' : '−'}${reais(Math.abs(alvoV - base))} sobre o plano atual`} />
          <button className="btn prim" type="submit">Buscar</button>
        </form>
        {achado && <ul className="metas" aria-label="Caminhos para a meta">{achado.map((r) => ({ ...r, a: ALAVANCAS.find((x) => x.id === r.id)! })).sort((x, y) => Number(y.atingida) - Number(x.atingida)).map((r) => (
          <li key={r.id} className={r.atingida ? '' : 'nao'}><span>{r.a.rotulo}</span>{r.atingida ? <><b>{muda(r.id, r.valor)}</b><small>{atual(r.id, r.valor)}</small></> : <><b>Não chega lá</b><small>{Math.abs(r.resultado - base) < 0.5 ? 'não muda este resultado' : `no limite testado, ${reais(r.resultado)}`}</small></>}</li>))}</ul>}
        {achado && usuario.perfil !== 'conselho' && <button className="btn" style={{ marginTop: 14 }} onClick={() => irPara('simulador')}>Combinar premissas no Simulador</button>}
      </Cartao>
    </>
  )
}
