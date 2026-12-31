import { describe, expect, it } from 'vitest'
import { crc32, gerarXlsx } from './xlsx'
import { lerXlsx, linhasParaTexto } from './lerXlsx'

const enc = new TextEncoder()

/** Zip com compressão deflate, como o Excel grava de verdade. */
async function zipDeflate(arquivos: [string, string][]): Promise<Uint8Array> {
  const u16 = (v: number) => [v & 255, (v >>> 8) & 255]
  const u32 = (v: number) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]
  const partes: Uint8Array[] = [], central: Uint8Array[] = []
  let pos = 0
  for (const [nome, conteudo] of arquivos) {
    const bruto = enc.encode(conteudo)
    const cs = new Blob([bruto as BlobPart]).stream().pipeThrough(new CompressionStream('deflate-raw'))
    const comp = new Uint8Array(await new Response(cs).arrayBuffer())
    const n = enc.encode(nome), crc = crc32(bruto)
    const local = Uint8Array.from([...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(8), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(comp.length), ...u32(bruto.length), ...u16(n.length), ...u16(0)])
    partes.push(local, n, comp)
    central.push(Uint8Array.from([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(8), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(comp.length), ...u32(bruto.length), ...u16(n.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(pos)]), n)
    pos += local.length + n.length + comp.length
  }
  const tc = central.reduce((a, b) => a + b.length, 0)
  const fim = Uint8Array.from([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(arquivos.length), ...u16(arquivos.length), ...u32(tc), ...u32(pos), ...u16(0)])
  const todos = [...partes, ...central, fim]
  const saida = new Uint8Array(todos.reduce((a, b) => a + b.length, 0))
  let o = 0
  for (const t of todos) { saida.set(t, o); o += t.length }
  return saida
}

describe('Leitura de .xlsx (importação)', () => {
  it('lê de volta o que o próprio sistema exporta', async () => {
    const bytes = gerarXlsx([{ nome: 'Dados', linhas: [['conta', 'mes', 'valor'], ['3.2.01', '2026-01', 510.5], ['Texto & <tag>', 'x', 1]] }])
    expect(await lerXlsx(bytes)).toEqual([['conta', 'mes', 'valor'], ['3.2.01', '2026-01', '510.5'], ['Texto & <tag>', 'x', '1']])
  })

  it('lê um arquivo no formato do Excel: compactado, textos em tabela compartilhada e células vazias no meio', async () => {
    const bytes = await zipDeflate([
      ['[Content_Types].xml', '<Types/>'],
      ['xl/sharedStrings.xml', '<sst><si><t>conta</t></si><si><t>valor</t></si><si><r><t>3.2.</t></r><r><t>01 &amp; cia</t></r></si></sst>'],
      ['xl/worksheets/sheet1.xml', '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row><row r="2"><c r="A2" t="s"><v>2</v></c><c r="C2"><v>1234.5</v></c></row></sheetData></worksheet>'],
    ])
    expect(await lerXlsx(bytes)).toEqual([['conta', '', 'valor'], ['3.2.01 & cia', '', '1234.5']])
  })

  it('usa a primeira planilha, mesmo que existam outras', async () => {
    const bytes = await zipDeflate([
      ['xl/worksheets/sheet2.xml', '<worksheet><sheetData><row r="1"><c r="A1"><v>2</v></c></row></sheetData></worksheet>'],
      ['xl/worksheets/sheet1.xml', '<worksheet><sheetData><row r="1"><c r="A1"><v>1</v></c></row></sheetData></worksheet>'],
    ])
    expect(await lerXlsx(bytes)).toEqual([['1']])
  })

  it('recusa arquivo que não é zip, zip sem planilha e entrada vazia', async () => {
    await expect(lerXlsx(enc.encode('conta;mes;valor'))).rejects.toThrow(/xlsx|zip/i)
    await expect(lerXlsx(new Uint8Array())).rejects.toThrow()
    const semPlanilha = await zipDeflate([['xl/workbook.xml', '<workbook/>']])
    await expect(lerXlsx(semPlanilha)).rejects.toThrow(/planilha/i)
  })

  it('converte as linhas em texto com ponto e vírgula, pronto para a validação da importação', () => {
    expect(linhasParaTexto([['a', 'b'], ['1', '2,5']])).toBe('a;b\n1;2,5')
    expect(linhasParaTexto([['1.5']])).toBe('1,5') // número vindo do Excel usa ponto; o validador lê vírgula
  })
})
