import { describe, expect, it } from 'vitest'
import { armazemMemoria, carregarEstado, estadoValido, gravarComPausa } from './armazem'
import { estadoInicial } from './inicial'

const padrao = () => estadoInicial(new Date('2027-03-10T10:00:00'))
const outro = () => ({ ...padrao(), versoes: padrao().versoes.slice(0, 1) })

describe('Armazenamento do estado', () => {
  it('usa o que está guardado no armazém, antes de qualquer outra fonte', async () => {
    const guardado = outro()
    const e = await carregarEstado(armazemMemoria(guardado), () => padrao(), padrao)
    expect(e.versoes).toHaveLength(1)
  })
  it('sem nada no armazém, migra o estado antigo do localStorage e grava no armazém', async () => {
    const a = armazemMemoria()
    const e = await carregarEstado(a, () => outro(), padrao)
    expect(e.versoes).toHaveLength(1)
    expect((await a.ler())?.versoes).toHaveLength(1)
  })
  it('sem nenhuma fonte, começa com os dados de demonstração', async () => {
    const e = await carregarEstado(armazemMemoria(), () => null, padrao)
    expect(e.versoes).toHaveLength(3)
  })
  it('dado corrompido no armazém não derruba o aplicativo: cai para o padrão', async () => {
    const quebrado = armazemMemoria({ versoes: 'x' } as never)
    const e = await carregarEstado(quebrado, () => null, padrao)
    expect(e.versoes).toHaveLength(3)
  })
  it('armazém que falha (modo privado, cota cheia) também cai para o padrão', async () => {
    const falho = { ler: async () => { throw new Error('indisponível') }, gravar: async () => { throw new Error('indisponível') } }
    const e = await carregarEstado(falho, () => null, padrao)
    expect(e.versoes).toHaveLength(3)
  })
  it('valida a forma mínima do estado', () => {
    expect(estadoValido(padrao())).toBe(true)
    expect(estadoValido(null)).toBe(false)
    expect(estadoValido({ versoes: [] })).toBe(false)
    expect(estadoValido({ versoes: [{}], calendario: { inicio: 'a', fim: 'b' } })).toBe(false)
  })
  it('grava com pausa: várias alterações seguidas viram uma só gravação, com o último estado', async () => {
    let gravacoes = 0
    let ultimo: unknown = null
    const a = { ler: async () => null, gravar: async (e: unknown) => { gravacoes++; ultimo = e } }
    const g = gravarComPausa(a as never, 20)
    const e1 = padrao(), e2 = outro()
    g.agendar(e1); g.agendar(e1); g.agendar(e2)
    await new Promise((r) => setTimeout(r, 80))
    expect(gravacoes).toBe(1)
    expect((ultimo as { versoes: unknown[] }).versoes).toHaveLength(1)
  })
  it('descarregar força a gravação pendente na hora', async () => {
    let gravacoes = 0
    const a = { ler: async () => null, gravar: async () => { gravacoes++ } }
    const g = gravarComPausa(a as never, 10_000)
    g.agendar(padrao())
    await g.descarregar()
    expect(gravacoes).toBe(1)
  })
})
