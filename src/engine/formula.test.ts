import { describe, expect, it } from 'vitest'
import { avaliarFormula, variaveisDe } from './formula'
import { crc32, gerarXlsx } from '../exportar/xlsx'

describe('Fórmulas de indicadores (RF-34, RF-40)', () => {
  const v = { DRE910: 200, DRE100: 1000, DRE130: 100, X: 4 }
  it('operações e precedência', () => {
    expect(avaliarFormula('1 + 2 * 3', {})).toBe(7)
    expect(avaliarFormula('(1 + 2) * 3', {})).toBe(9)
    expect(avaliarFormula('10 - 4 - 3', {})).toBe(3)
    expect(avaliarFormula('2 * 3 / 4', {})).toBe(1.5)
    expect(avaliarFormula('-X + 10', v)).toBe(6)
    expect(avaliarFormula('1,5 * 2', {})).toBe(3) // vírgula decimal do usuário
  })
  it('margem EBITDA como indicador novo: EBITDA / (receita - tributos)', () => {
    expect(avaliarFormula('DRE910 / (DRE100 - DRE130)', v)).toBeCloseTo(200 / 900, 12)
  })
  it('divisão por zero devolve nulo, nunca infinito', () => {
    expect(avaliarFormula('DRE910 / 0', v)).toBeNull()
    expect(avaliarFormula('0 / 0', {})).toBeNull()
  })
  it('recusa variável desconhecida e sintaxe inválida', () => {
    expect(() => avaliarFormula('ZZZ + 1', v)).toThrow(/ZZZ/)
    expect(() => avaliarFormula('1 +', v)).toThrow()
    expect(() => avaliarFormula('(1 + 2', v)).toThrow()
    expect(() => avaliarFormula('1 2', v)).toThrow()
    expect(() => avaliarFormula('', v)).toThrow()
  })
  it('não executa código: chamadas, pontos e colchetes são recusados', () => {
    for (const x of ['alert(1)', 'a.b', 'X[0]', 'constructor', '1; 2', 'X ** 2', '"x"']) {
      expect(() => avaliarFormula(x, { ...v, a: 1, b: 2, alert: 1 })).toThrow()
    }
  })
  it('lista as variáveis usadas', () => {
    expect(variaveisDe('DRE910 / (DRE100 - DRE130) + DRE910').sort()).toEqual(['DRE100', 'DRE130', 'DRE910'])
  })
})

describe('Exportação .xlsx nativa (RNF-07)', () => {
  it('CRC-32 confere com o valor de referência', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926)
  })
  it('gera um arquivo zip com as partes obrigatórias do Excel', () => {
    const bytes = gerarXlsx([{ nome: 'DRE', linhas: [['Linha', 'jan/27'], ['Receita', 1234.5], ['Texto com <&> "aspas"', 'x']] }])
    expect(bytes[0]).toBe(0x50); expect(bytes[1]).toBe(0x4b) // "PK"
    const txt = new TextDecoder('latin1').decode(bytes)
    for (const parte of ['[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/worksheets/sheet1.xml']) {
      expect(txt).toContain(parte)
    }
    expect(txt).toContain('<v>1234.5</v>')
    expect(txt).toContain('Texto com &lt;&amp;&gt; &quot;aspas&quot;') // XML escapado
  })
  it('nome de planilha inválido é saneado (máximo 31 caracteres, sem : \\ / ? * [ ])', () => {
    const txt = new TextDecoder('utf-8').decode(gerarXlsx([{ nome: 'Relatório: de/custos?*[x]' + 'a'.repeat(40), linhas: [['a']] }]))
    const m = /<sheet name="([^"]*)"/.exec(txt)!
    expect(m[1].length).toBeLessThanOrEqual(31)
    expect(m[1]).not.toMatch(/[:\\/?*[\]]/)
  })
  it('valores não finitos viram células vazias, nunca texto "NaN"', () => {
    const txt = new TextDecoder('latin1').decode(gerarXlsx([{ nome: 'A', linhas: [[NaN, Infinity, 5]] }]))
    expect(txt).not.toContain('NaN'); expect(txt).not.toContain('Infinity')
  })
})
