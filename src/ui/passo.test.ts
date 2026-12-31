import { describe, expect, it } from 'vitest'
import { aplicarPasso, passoPadrao } from './passo'
import { acharTermo } from './glossario'

describe('US-04 botões − e +', () => {
  it('o passo acompanha a ordem de grandeza e nunca é menor que a última casa', () => {
    expect(passoPadrao(9.5, 2)).toBeCloseTo(0.1)
    expect(passoPadrao(18000, 0)).toBe(1000)
    expect(passoPadrao(868, 0)).toBe(10)
    expect(passoPadrao(4.5, 0)).toBe(1) // 4,5% exibido sem casas anda de 1 em 1
    expect(passoPadrao(0, 0)).toBe(1)
    expect(passoPadrao(0, 2)).toBeCloseTo(0.1)
    expect(passoPadrao(0.03, 2)).toBeCloseTo(0.01)
  })
  it('arredonda na casa exibida e não passa dos limites', () => {
    expect(aplicarPasso(0.2, 0.1, 2)).toBe(0.3)
    expect(aplicarPasso(9.95, 0.1, 2, 0, 10)).toBe(10)
    expect(aplicarPasso(0.05, -0.1, 2, 0)).toBe(0)
    expect(aplicarPasso(5, 1, 0, 0, 5)).toBe(5)
  })
})

describe('US-03 termos explicados', () => {
  it('acha o termo mais longo primeiro e respeita o limite da palavra', () => {
    expect(acharTermo('Margem EBITDA')?.termo).toBe('Margem EBITDA')
    expect(acharTermo('EBITDA em 2027')).toMatchObject({ antes: '', termo: 'EBITDA', depois: ' em 2027' })
    expect(acharTermo('CC · Conta')?.termo).toBe('CC')
    expect(acharTermo('Receita 2027')).toBeNull()
    expect(acharTermo('ACCESS')).toBeNull() // CC dentro de outra palavra não conta
    expect(acharTermo('Ebitda')).toBeNull() // sigla só em maiúsculas
  })
})
