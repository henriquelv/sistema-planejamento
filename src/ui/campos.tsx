import { useId, useRef, useState } from 'react'
import { fmt, lerNumero } from './format'
import { aplicarPasso, passoPadrao } from './passo'
import { useApp } from './store'
import { Info, Termo } from './comp'
import { alterarPremissas, pode } from '../gestao/gestao'
import type { Premissas } from '../dominio/premissas'

interface CampoProps {
  rotulo: string; valor: number
  /** Devolva false quando a alteração for recusada: o campo volta ao valor aceito. */
  onChange: (n: number) => void | boolean
  /** Multiplica na exibição (100 para percentuais). */
  escala?: number; sufixo?: string; dec?: number; min?: number; max?: number
  desabilitado?: boolean; /** Explicação fixa: fica no botão ao lado do nome. */ ajuda?: string; /** Informação que muda com o valor: fica à vista. */ nota?: string; inteiro?: boolean
  /** Anos e códigos não levam separador de milhar. */
  semMilhar?: boolean
  /** Aplica o valor enquanto se digita, depois de uma pequena pausa (o efeito aparece na hora). */
  aoVivo?: boolean
  /** Passo dos botões − e +, em unidades de exibição; sem ele, um décimo da ordem de grandeza do valor. */
  passo?: number
}

/** Campo com validação imediata: texto inválido ou fora dos limites não é aceito e mostra o motivo. */
export function CampoNum({ rotulo, valor, onChange, escala = 1, sufixo, dec = 2, min, max, desabilitado, ajuda, nota, inteiro, semMilhar, aoVivo, passo }: CampoProps) {
  const pausa = useRef<ReturnType<typeof setTimeout> | null>(null)
  const rid = 'rot' + useId().replace(/[^a-zA-Z0-9]/g, '')
  const casas = inteiro ? 0 : dec
  const exibir = (v: number) => (semMilhar ? (v * escala).toFixed(casas).replace('.', ',') : fmt(v * escala, casas))
  const un = sufixo ? ` ${sufixo}` : ''
  // Enquanto o usuário digita, vale o texto dele; fora disso, o campo mostra sempre o valor aceito.
  const [edicao, setEdicao] = useState<string | null>(null)
  const txt = edicao ?? exibir(valor)
  const conferir = (t: string): { v: number } | { erro: string } => {
    const n = lerNumero(t)
    if (n === null) return { erro: 'Digite um número válido.' }
    const v = n / escala
    if (inteiro && !Number.isInteger(v)) return { erro: 'Use um número inteiro.' }
    if (min !== undefined && v < min - 1e-12) return { erro: `O mínimo é ${fmt(min * escala, casas)}${un}.` }
    if (max !== undefined && v > max + 1e-12) return { erro: `O máximo é ${fmt(max * escala, casas)}${un}.` }
    return { v }
  }
  const verificado = edicao === null ? null : conferir(edicao)
  const erro = verificado && 'erro' in verificado ? verificado.erro : ''
  const confirmar = () => {
    if (edicao === null) return
    const r = conferir(edicao)
    if ('v' in r && Math.abs(r.v - valor) > 1e-12) onChange(r.v) // se for recusado, o campo volta ao valor aceito
    if ('v' in r) setEdicao(null)
  }
  const andar = (sinal: 1 | -1) => {
    const exibido = valor * escala
    const novo = aplicarPasso(exibido, sinal * (passo ?? passoPadrao(exibido, casas)), casas, min === undefined ? undefined : min * escala, max === undefined ? undefined : max * escala) / escala
    setEdicao(null)
    if (Math.abs(novo - valor) > 1e-12) onChange(novo)
  }
  return (
    <label className="campo">
      {rotulo && <span className="rotulo"><span><span id={rid}>{rotulo}</span>{ajuda ? <Info sobre="este campo" termoDe={rotulo}>{ajuda}</Info> : <Termo texto={rotulo} soBotao />}</span></span>}
      <span className="com-passos">
      {!desabilitado && <button type="button" className="btn passo" aria-label="Diminuir" aria-describedby={rotulo ? rid : undefined} onClick={() => andar(-1)} disabled={min !== undefined && valor <= min + 1e-12}>−</button>}
      <span className={`cx ${sufixo ? 'comun' : ''}`}>
        <input inputMode="decimal" aria-labelledby={rotulo ? rid : undefined} value={txt} disabled={desabilitado} className={`num ${erro ? 'invalido' : ''}`} aria-invalid={!!erro} style={sufixo ? { paddingRight: 14 + sufixo.length * 7 } : undefined}
          onChange={(e) => {
            const t = e.target.value
            setEdicao(t)
            if (!aoVivo) return
            if (pausa.current) clearTimeout(pausa.current)
            pausa.current = setTimeout(() => {
              const r = conferir(t)
              if ('v' in r && Math.abs(r.v - valor) > 1e-12 && onChange(r.v) === false) setEdicao(null)
            }, 350)
          }}
          onBlur={() => { if (pausa.current) clearTimeout(pausa.current); confirmar() }} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
        {sufixo && <span className="un" aria-hidden="true">{sufixo}</span>}
      </span>
      {!desabilitado && <button type="button" className="btn passo" aria-label="Aumentar" aria-describedby={rotulo ? rid : undefined} onClick={() => andar(1)} disabled={max !== undefined && valor >= max - 1e-12}>+</button>}
      </span>
      {erro ? <small style={{ color: 'var(--neg)' }} role="alert">{erro}</small> : nota ? <small>{nota}</small> : null}
    </label>
  )
}

/** Edição de premissas: passa por alterarPremissas (perfil, calendário, versão congelada, auditoria). */
export function useEditor() {
  const { versao, usuario, agir } = useApp()
  const podeEditar = pode(usuario.perfil, 'cadastrarPremissas') && versao.situacao !== 'Aprovada'
  const alterar = (descricao: string, mut: (p: Premissas) => void, anterior = '', novo = '') =>
    agir((e, agora) => {
      const p = structuredClone(versao.premissas)
      mut(p)
      return alterarPremissas(e, versao.id, usuario, { agora, premissas: p, descricao, anterior, novo })
    }, undefined, descricao)
  return { podeEditar, alterar, p: versao.premissas }
}
