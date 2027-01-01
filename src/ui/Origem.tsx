import type { ReactNode } from 'react'
import { BALANCO, DRE, FLUXO } from './relatorio'
import { useApp } from './store'

const LINHAS = new Map([...DRE, ...FLUXO, ...BALANCO].map((l) => [l.cod, l]))

/** Número que mostra de onde veio: um toque abre fórmula, premissas e detalhe da linha naquele ano. */
export function Origem({ cod, ano, nome, children }: { cod: string; ano: number; nome: string; children: ReactNode }) {
  const { abrirRastro } = useApp()
  return <button type="button" className="origem" aria-label={`${nome}: ver a origem`} title="Ver a origem deste número" onClick={() => abrirRastro({ linha: LINHAS.get(cod)!, mes: null, ano })}>{children}</button>
}
