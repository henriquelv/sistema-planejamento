import { expect, test } from 'vitest'
import { pontoVencido } from './premissas'

test('voltar ao original só vale enquanto ninguém mais registrou nada', () => {
  const meu = { usuario: 'u1' }, outro = { usuario: 'u2' }
  expect(pontoVencido([outro, meu, meu], 1, 'u1')).toBe(false)
  expect(pontoVencido([meu, outro], 1, 'u1')).toBe(true)
  expect(pontoVencido([meu], 3, 'u1')).toBe(true) // histórico trocado por uma cópia restaurada
})
