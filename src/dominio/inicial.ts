import { criarEstado, type Estado } from '../gestao/gestao'
import { premissasDemo } from './demo'

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Estado de demonstração. O calendário de planejamento cobre o mês atual e o seguinte, para a demo nunca nascer travada. */
export function estadoInicial(hoje: Date): Estado {
  const inicio = new Date(hoje.getFullYear(), hoje.getMonth(), 1)
  const fim = new Date(hoje.getFullYear(), hoje.getMonth() + 2, 0)
  const e = criarEstado({ inicio: iso(inicio), fim: iso(fim) })
  const base = premissasDemo()
  return {
    ...e,
    versoes: [
      { id: 'v1', nome: 'Orçamento 2027', tipo: 'orcamento', ano: 2027, situacao: 'Aberta', oficial: false, premissas: base },
      { id: 'v0', nome: 'Orçamento 2026', tipo: 'orcamento', ano: 2026, situacao: 'Aprovada', oficial: true, premissas: (() => { const p = premissasDemo(); return { ...p, anoInicial: 2026, meses: 36, tarifaLeve: 9.1, pracas: p.pracas.map((x) => ({ ...x, vdm: Math.round(x.vdm * 0.95) })) } })() },
      { id: 'v2', nome: 'Previsão 2027, corte em junho', tipo: 'forecast', ano: 2027, situacao: 'Em aprovação da Gerência', oficial: false, premissas: { ...premissasDemo(), meses: 24 } },
    ],
  }
}
