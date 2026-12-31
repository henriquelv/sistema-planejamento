// Tabelas de premissa: valores próprios por ano e prazo de pagamento por rubrica.
import { useState } from 'react'
import { useEditor } from './campos'
import { fmt, fmtPct, lerNumero } from './format'
import { DRE } from './relatorio'
import type { CodigoCusto } from '../engine/mensal'
import type { ChaveAno } from '../dominio/premissas'

const pct = (v: number) => fmt(v * 100, 2)

/** RN-FOL-07 e RN-LP-04: cada ano pode ter o seu valor; vazio usa o padrão. */
export function PremissasPorAno() {
  const { podeEditar, alterar, p } = useEditor()
  const [todos, setTodos] = useState(false)
  const total = p.meses / 12, anos = Array.from({ length: Math.max(0, (todos ? total : Math.min(total, 7)) - 1) }, (_, i) => i + 1)
  const linhas: { chave: ChaveAno; rotulo: string; padrao: number; max: number }[] = [
    { chave: 'indiceTarifa', rotulo: 'Reajuste da tarifa', padrao: p.indiceTarifa, max: 1 },
    { chave: 'crescimentoVegetativo', rotulo: 'Crescimento do tráfego', padrao: p.crescimentoVegetativo, max: 1 },
    { chave: 'crescimentoQuadro', rotulo: 'Crescimento do quadro', padrao: p.folha.crescimentoQuantidade, max: 1 },
    ...p.folha.sindicatos.map((s) => ({ chave: `dissidio:${s.id}` as ChaveAno, rotulo: `Dissídio, ${s.nome.replace('Sindicato dos ', '')}`, padrao: s.percentual, max: 0.5 })),
    { chave: 'encargos', rotulo: 'Encargos sociais', padrao: p.folha.encargos, max: 2 },
    { chave: 'cdiMensal', rotulo: 'CDI por mês', padrao: p.cdiMensal, max: 0.1 },
  ]
  const gravar = (l: (typeof linhas)[number], ano: number, el: HTMLInputElement) => {
    const atual = p.porAno?.[l.chave]?.[ano] ?? null, t = el.value.trim(), lido = t ? lerNumero(t) : null
    const v = lido === null ? null : lido / 100
    if ((t && lido === null) || (v !== null && (v < -0.5 || v > l.max))) { el.value = atual === null ? '' : pct(atual); return }
    if (v === atual) return
    const ok = alterar(`${l.rotulo} em ${p.anoInicial + ano}`, (x) => {
      const s = Array.from({ length: Math.max(ano + 1, x.porAno?.[l.chave]?.length ?? 0) }, (_, i) => x.porAno?.[l.chave]?.[i] ?? null)
      s[ano] = v
      x.porAno = { ...x.porAno, [l.chave]: s }
    }, atual === null ? 'padrão' : fmtPct(atual, 2), v === null ? 'padrão' : fmtPct(v, 2))
    if (!ok) el.value = atual === null ? '' : pct(atual)
  }
  if (total < 2) return <p className="muted">O plano tem um ano só. Aumente o horizonte para informar valores dos próximos anos.</p>
  return (
    <>
      <div className="rolagem livre com-borda"><table className="tab por-ano">
        <thead><tr><th>Em %</th><th className="ano">Padrão</th>{anos.map((a) => <th key={a}>{p.anoInicial + a}</th>)}</tr></thead>
        <tbody>{linhas.map((l) => <tr key={l.chave}><th scope="row">{l.rotulo}</th><td className="ano">{pct(l.padrao)}</td>
          {anos.map((a) => { const v = p.porAno?.[l.chave]?.[a] ?? null
            return <td key={a} className={v === null ? '' : 'proprio'}><input key={`${v}`} className="cel-in num" inputMode="decimal" disabled={!podeEditar} defaultValue={v === null ? '' : pct(v)} placeholder={pct(l.padrao)} aria-label={`${l.rotulo} em ${p.anoInicial + a}`}
              onBlur={(e) => gravar(l, a, e.currentTarget)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} /></td> })}</tr>)}</tbody>
      </table></div>
      <p className="muted peq" style={{ marginTop: 8 }}>O valor em cinza é o padrão. Digite para dar ao ano um valor próprio; apague para voltar ao padrão. {total > 7 && <button type="button" className="btn peq" onClick={() => setTodos(!todos)}>{todos ? 'Mostrar 6 anos' : `Mostrar os ${total - 1} anos`}</button>}</p>
    </>
  )
}

const PRAZOS = ['No mês', 'Em 1 mês', 'Em 2 meses', 'Em 3 meses']

/** RN-FC-04 e 05: parte paga em cada mês. Só grava quando a linha soma 100%. */
export function PrazosDePagamento() {
  const { podeEditar, alterar, p } = useEditor()
  const [rascunho, setRascunho] = useState<Partial<Record<CodigoCusto, string[]>>>({})
  const rubricas = [...new Set(p.opex.map((l) => l.rubrica))].sort()
  return (
    <div className="rolagem livre com-borda"><table className="tab por-ano">
      <thead><tr><th>Rubrica, em %</th>{PRAZOS.map((x) => <th key={x}>{x}</th>)}<th>Soma</th></tr></thead>
      <tbody>{rubricas.map((cod) => {
        const f = p.pagamentoNoMes[cod] ?? 1, atual = p.pagamentoFracionado?.[cod] ?? [f, 1 - f, 0, 0]
        const nome = DRE.find((l) => l.cod === cod)?.rotulo ?? cod
        const txt = rascunho[cod] ?? atual.map((v) => fmt(v * 100, 0)), nums = txt.map((t) => lerNumero(t || '0')), soma = nums.reduce<number>((a, b) => a + (b ?? NaN), 0)
        const ok = nums.every((n) => n !== null && n >= 0) && Math.abs(soma - 100) < 1e-6
        const confirmar = () => {
          if (!rascunho[cod] || !ok) return
          const novo = nums.map((n) => n! / 100)
          if (novo.some((v, i) => Math.abs(v - atual[i]) > 1e-9)) alterar(`Pagamento de ${nome}`, (x) => { x.pagamentoFracionado = { ...x.pagamentoFracionado, [cod]: novo } }, atual.map((v) => fmtPct(v, 0)).join(' / '), novo.map((v) => fmtPct(v, 0)).join(' / '))
          setRascunho((r) => ({ ...r, [cod]: undefined }))
        }
        return <tr key={cod}><th scope="row">{nome}</th>{txt.map((t, i) => <td key={i}><input className="cel-in num" inputMode="decimal" disabled={!podeEditar} value={t} aria-label={`${nome}, pago ${PRAZOS[i].toLowerCase()}`}
          onChange={(e) => setRascunho({ ...rascunho, [cod]: txt.map((v, k) => (k === i ? e.target.value : v)) })} onBlur={confirmar} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} /></td>)}
          <td className={ok ? '' : 'soma-erro'} role={ok ? undefined : 'alert'}>{ok ? '100%' : Number.isNaN(soma) ? 'Número inválido' : `${fmt(soma, 0)}%, ajuste para 100%`}</td></tr>
      })}</tbody>
    </table></div>
  )
}
