// Leitor mínimo de .xlsx (primeira planilha): zip, compressão deflate e tabela de textos compartilhada.
// Serve para importar dados vindos do Excel sem biblioteca externa.

const dec = new TextDecoder('utf-8')

const u16 = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8)
const u32 = (b: Uint8Array, o: number) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0

async function inflar(dados: Uint8Array): Promise<Uint8Array> {
  const s = new Blob([dados as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return new Uint8Array(await new Response(s).arrayBuffer())
}

interface Entrada { nome: string; metodo: number; tamComp: number; offsetLocal: number }

function entradasDoZip(b: Uint8Array): Entrada[] {
  let eocd = -1
  for (let i = b.length - 22; i >= Math.max(0, b.length - 22 - 65535); i--) { if (u32(b, i) === 0x06054b50) { eocd = i; break } }
  if (eocd < 0) throw new Error('O arquivo não é um .xlsx (zip) válido.')
  const n = u16(b, eocd + 10)
  let o = u32(b, eocd + 16)
  const saida: Entrada[] = []
  for (let k = 0; k < n; k++) {
    if (u32(b, o) !== 0x02014b50) throw new Error('O arquivo não é um .xlsx (zip) válido.')
    const nl = u16(b, o + 28), el = u16(b, o + 30), cl = u16(b, o + 32)
    saida.push({ nome: dec.decode(b.subarray(o + 46, o + 46 + nl)), metodo: u16(b, o + 10), tamComp: u32(b, o + 20), offsetLocal: u32(b, o + 42) })
    o += 46 + nl + el + cl
  }
  return saida
}

async function ler(b: Uint8Array, e: Entrada): Promise<string> {
  const nl = u16(b, e.offsetLocal + 26), el = u16(b, e.offsetLocal + 28)
  const ini = e.offsetLocal + 30 + nl + el
  const bruto = b.subarray(ini, ini + e.tamComp)
  if (e.metodo === 0) return dec.decode(bruto)
  if (e.metodo === 8) return dec.decode(await inflar(bruto))
  throw new Error(`O .xlsx usa um método de compressão não suportado (${e.metodo}).`)
}

const entidades = (s: string) => s
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
const textos = (xml: string) => [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join('')
const colunaDe = (letras: string) => [...letras].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1

export async function lerXlsx(bytes: Uint8Array): Promise<string[][]> {
  if (bytes.length < 22) throw new Error('O arquivo não é um .xlsx (zip) válido.')
  const entradas = entradasDoZip(bytes)
  const planilhas = entradas.filter((e) => /^xl\/worksheets\/sheet\d+\.xml$/.test(e.nome))
    .sort((a, b) => Number(/(\d+)\.xml$/.exec(a.nome)![1]) - Number(/(\d+)\.xml$/.exec(b.nome)![1]))
  if (planilhas.length === 0) throw new Error('O arquivo não tem nenhuma planilha.')
  const ss = entradas.find((e) => e.nome === 'xl/sharedStrings.xml')
  const compartilhados = ss ? [...(await ler(bytes, ss)).matchAll(/<si[^>]*>([\s\S]*?)<\/si>/g)].map((m) => entidades(textos(m[1]))) : []
  const xml = await ler(bytes, planilhas[0])
  const linhas: string[][] = []
  for (const r of xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const linha: string[] = []
    for (const c of r[1].matchAll(/<c\s+([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const atrib = c[1], corpo = c[2] ?? ''
      const ref = /r="([A-Z]+)\d+"/.exec(atrib)
      if (!ref) continue
      const tipo = /\bt="([^"]*)"/.exec(atrib)?.[1]
      const v = /<v>([\s\S]*?)<\/v>/.exec(corpo)?.[1]
      let valor = ''
      if (tipo === 's') valor = compartilhados[Number(v)] ?? ''
      else if (tipo === 'inlineStr') valor = entidades(textos(corpo))
      else if (v !== undefined) valor = entidades(v)
      const col = colunaDe(ref[1])
      while (linha.length < col) linha.push('')
      linha[col] = valor
    }
    linhas.push(linha)
  }
  return linhas
}

/** Texto com ponto e vírgula, pronto para a validação da importação. Decimais do Excel (1.5) viram 1,5. */
export function linhasParaTexto(linhas: string[][]): string {
  return linhas.map((l) => l.map((c) => (/^-?\d+\.\d+$/.test(c) ? c.replace('.', ',') : c)).join(';')).join('\n')
}
