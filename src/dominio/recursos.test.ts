import { describe, expect, it } from 'vitest'
import { TOLERANCIA_CHECK } from '../engine/mensal'
import { diferencasPremissas } from './diferencas'
import { gerarBackup, lerBackup } from './backup'
import { premissasDemo } from './demo'
import { estadoInicial } from './inicial'
import { calcularPlano } from './plano'

const soma = (xs: number[]) => xs.reduce((a, b) => a + b, 0)

describe('Praça com entrada e saída (RN-LP-06, eventos do longo prazo)', () => {
  const p = premissasDemo()
  const nova = { id: 'P9', nome: 'Praça 9 - Nova', municipio: 'Mogi Mirim', vdm: 6000, issAliquota: 0.03 }

  it('uma praça nova só gera receita a partir do mês de entrada, e o Check segue zero', () => {
    const base = calcularPlano({ ...p, meses: 48 })
    const com = calcularPlano({ ...p, meses: 48, pracas: [...p.pracas, { ...nova, inicio: '2029-01' }] })
    const rb = base.resultado.dre.DRE100, rc = com.resultado.dre.DRE100
    for (let i = 0; i < 24; i++) expect(rc[i]).toBeCloseTo(rb[i], 6) // 2027 e 2028: igual
    expect(rc[24]).toBeGreaterThan(rb[24]) // jan/2029: entrou
    expect(com.resultado.check.every((c) => Math.abs(c) < TOLERANCIA_CHECK)).toBe(true)
  })

  it('uma praça encerrada deixa de gerar receita depois do mês de saída (inclusive o mês de saída)', () => {
    const sem = calcularPlano({ ...p, meses: 36 })
    const com = calcularPlano({ ...p, meses: 36, pracas: [...p.pracas, { ...nova, inicio: '2027-01', fim: '2027-12' }] })
    expect(com.resultado.dre.DRE100[11]).toBeGreaterThan(sem.resultado.dre.DRE100[11]) // dez/2027 ainda conta
    expect(com.resultado.dre.DRE100[12]).toBeCloseTo(sem.resultado.dre.DRE100[12], 6) // jan/2028 já não
  })

  it('sem início nem fim, a praça vale o horizonte todo, como antes', () => {
    const a = calcularPlano({ ...p, meses: 12 })
    const b = calcularPlano({ ...p, meses: 12, pracas: p.pracas.map((x) => ({ ...x })) })
    expect(soma(a.resultado.dre.DRE100)).toBeCloseTo(soma(b.resultado.dre.DRE100), 6)
  })

  it('recusa período invertido (saída antes da entrada) e datas malformadas', () => {
    expect(() => calcularPlano({ ...p, meses: 12, pracas: [{ ...nova, inicio: '2028-05', fim: '2028-01' }] })).toThrow(/anterior|antes/i)
    expect(() => calcularPlano({ ...p, meses: 12, pracas: [{ ...nova, inicio: '05/2028' }] })).toThrow()
  })
})

describe('O que mudou entre duas versões', () => {
  const a = premissasDemo()
  it('versões iguais não têm diferença', () => {
    expect(diferencasPremissas(a, structuredClone(a))).toEqual([])
  })
  it('mostra o valor anterior e o novo em português', () => {
    const b = structuredClone(a)
    b.tarifaLeve = 10.5
    b.folha.encargos = 0.4
    const d = diferencasPremissas(a, b)
    expect(d).toHaveLength(2)
    expect(d.find((x) => x.rotulo.includes('Tarifa leve'))).toMatchObject({ antes: '9,50', depois: '10,50' })
    expect(d.find((x) => x.rotulo.includes('Encargos'))).toMatchObject({ antes: '34%', depois: '40%' })
  })
  it('mostra o ano sem separador de milhar e não repete o nome do grupo', () => {
    const b = structuredClone(a)
    b.anoInicial = 2026
    b.pracas[0].vdm += 10
    const d = diferencasPremissas(a, b)
    expect(d.find((x) => x.rotulo === 'Primeiro ano')).toMatchObject({ antes: '2027', depois: '2026' })
    expect(d.some((x) => /Praça Praça/.test(x.rotulo))).toBe(false)
  })
  it('enxerga item adicionado e removido em lista', () => {
    const b = structuredClone(a)
    b.investimentos.pop()
    b.pracas.push({ id: 'PX', nome: 'Praça X', municipio: 'Itapira', vdm: 1000, issAliquota: 0.05 })
    const d = diferencasPremissas(a, b)
    expect(d.some((x) => x.antes !== '-' && x.depois === '-')).toBe(true) // removido
    expect(d.some((x) => x.antes === '-' && x.depois !== '-')).toBe(true) // adicionado
  })
  it('compara a mudança por conteúdo de campo, sem depender de ordem de chaves', () => {
    const b = JSON.parse(JSON.stringify(a))
    const c = { ...b, indiceTarifa: a.indiceTarifa } // mesma coisa, só outra construção
    expect(diferencasPremissas(a, c)).toEqual([])
  })
})

describe('Backup e restauração (RNF-08)', () => {
  const estado = estadoInicial(new Date('2027-03-10T10:00:00'))
  it('o backup restaura exatamente o mesmo estado', () => {
    const t = gerarBackup(estado, '2027-03-10T10:00:00')
    expect(lerBackup(t).estado).toEqual(estado)
    expect(lerBackup(t).geradoEm).toBe('2027-03-10T10:00:00')
  })
  it('recusa arquivo que não é JSON, que não é backup e que é de outra versão do formato', () => {
    expect(() => lerBackup('isto não é json')).toThrow(/JSON|arquivo/i)
    expect(() => lerBackup(JSON.stringify({ qualquer: 'coisa' }))).toThrow(/backup/i)
    expect(() => lerBackup(JSON.stringify({ formato: 'rotta-planejamento', versaoFormato: 99, estado }))).toThrow(/vers/i)
  })
  it('recusa backup cujo estado está corrompido, sem aplicar nada', () => {
    const t = JSON.stringify({ formato: 'rotta-planejamento', versaoFormato: 1, geradoEm: 'x', estado: { versoes: 'x' } })
    expect(() => lerBackup(t)).toThrow(/inv[aá]lid|corromp/i)
  })
  it('recusa versão com ano que não é número ou sem nome: o texto iria para a tela', () => {
    for (const estrago of [(e: typeof estado) => { (e.versoes[0] as { ano: unknown }).ano = '<img src=x>' }, (e: typeof estado) => { (e.versoes[0] as { nome: unknown }).nome = 1 }, (e: typeof estado) => { (e.versoes[0].premissas as { anoInicial: unknown }).anoInicial = '<b>' }]) {
      const ruim = structuredClone(estado)
      estrago(ruim)
      expect(() => lerBackup(gerarBackup(ruim, 'x'))).toThrow(/inv[aá]lid|corromp/i)
    }
  })
  it('um backup que o cálculo não aceita também é recusado antes de restaurar', () => {
    const ruim = structuredClone(estado)
    ruim.versoes[0].premissas.meses = 999
    expect(() => lerBackup(gerarBackup(ruim, 'x'))).toThrow(/cálculo|360/i)
  })
})
