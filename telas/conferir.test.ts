import { describe, expect, it } from 'vitest'
import { estadoInicial } from '../src/dominio/inicial'
import { reconciliar } from '../src/motor/reconciliacao'
import { acessosDe } from './acessos'
import { contasDe } from './contas'
import { ladosDasConferencias } from './dados'
import { diferencaTexto, numerosDasVersoes } from './versoes'

const e = estadoInicial(new Date(2027, 0, 1))

describe('Versões, Dados e Acessos', () => {
  it('os dois lados de cada conferência contam a mesma diferença que o motor', () => {
    const { plano } = contasDe(e.versoes[0].premissas), lados = ladosDasConferencias(plano), conf = reconciliar(plano)
    expect(lados).toHaveLength(conf.length)
    lados.forEach(([a, b], i) => { if (conf[i].bate) expect(Math.abs(a - b)).toBeLessThan(1) })
  })
  it('a diferença é contra a versão aprovada, no mesmo ano', () => {
    const n = numerosDasVersoes(e.versoes, (v) => contasDe(v.premissas))
    const base = e.versoes.findIndex((v) => v.oficial)
    expect(n[base].dif).toBeNull()
    expect(n[0].ano).toBe(2027)
    expect(n[0].dif).toHaveLength(3)
    expect(n[0].valores.every(Number.isFinite)).toBe(true)
  })
  it('diferença de premissa só existe entre dois números', () => {
    expect(diferencaTexto('9,10', '9,50')).toBe('+0,4')
    expect(diferencaTexto('5%', '4,5%')).toBe('−0,5 ponto')
    expect(diferencaTexto('existe', '-')).toBe('')
  })
  it('a grade de acesso segue as permissões', () => {
    // Painel, Resultado, Custos, Premissas, Aprovar, Acessos
    expect(acessosDe('areas')).toEqual([false, false, true, true, false, false])
    expect(acessosDe('gerencia')).toEqual([true, true, true, true, true, false])
    expect(acessosDe('administrador')).toEqual([false, false, false, false, false, true])
  })
})
