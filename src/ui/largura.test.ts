import { expect, test } from 'vitest'
import { encaixar } from './largura'

test('bloco sem par ocupa a linha inteira e pares continuam lado a lado', () => {
  expect(encaixar([12, 6, 6, 6, 12])).toEqual([12, 6, 6, 12, 12])
  expect(encaixar([6, 4])).toEqual([6, 6])
  expect(encaixar([8, 6, 6])).toEqual([12, 6, 6])
  expect(encaixar([])).toEqual([])
})
