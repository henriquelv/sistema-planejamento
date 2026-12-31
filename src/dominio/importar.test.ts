import { describe, expect, it } from 'vitest'
import { aplicarCarga, validarCarga } from './importar'
import { premissasDemo } from './demo'
import { calcularPlano } from './plano'

const p = { ...premissasDemo(), meses: 36 }
const carga = (l: Parameters<typeof validarCarga>[0], t: string) => { const r = validarCarga(l, t, p); return { r, np: aplicarCarga(l, r, p, 9) } }

describe('Cargas por arquivo', () => {
  it('RF-07: realizado de Opex continua dividindo pelos meses do período', () => {
    const { r, np } = carga('opex', 'conta;mes;valor\n3.2.01;2026-01;900\n9.9.9;2026-01;1\n3.2.01;2026-13;1')
    expect(r.aceitas).toHaveLength(1); expect(r.rejeitadas.map((x) => x.linha)).toEqual([3, 4])
    expect(np.opex.find((l) => l.conta === '3.2.01')).toMatchObject({ realizadoNoPeriodo: 900, mesesDoPeriodo: 9 })
  })
  it('RF-09: Opex planejado entra no mês certo, até o 2º ano, e desvio alto sem justificativa é rejeitado', () => {
    const { r, np } = carga('opexPlanejado', '3.2.01;2027-03;550\n3.2.01;2028-02;600\n3.2.01;2027-04;9000\n3.2.01;2027-05;9000;Contrato emergencial\n3.2.01;2029-01;500\n3.7.03;2027-01;10')
    expect(r.aceitas).toHaveLength(3)
    expect(r.rejeitadas.map((x) => x.motivo).join()).toMatch(/justificativa.*2027 e 2028.*regra/s)
    const l = np.opex.find((x) => x.conta === '3.2.01')!
    expect([l.manual![2], l.manual![13], l.manual![4]]).toEqual([550, 600, 9000])
    expect(l.justificativa).toBe('Contrato emergencial')
    expect(calcularPlano(np).detalheCustos.find((d) => d.conta === '3.2.01')!.valores[13]).toBe(600)
  })
  it('RF-12: folha atualiza a função existente, cadastra a nova e exige sindicato conhecido', () => {
    const { r, np } = carga('folha', '1100;Arrecadador;Pleno;S1;140;3700;950\n2100;Topógrafo;Pleno;Sindicato dos Administrativos;2;7000;1200\n1100;X;Y;S9;1;1;1\n8888;X;Y;S1;1;1;1')
    expect(r.rejeitadas).toHaveLength(2)
    expect(np.folha.linhas).toHaveLength(p.folha.linhas.length + 1)
    expect(np.folha.linhas[0]).toMatchObject({ quantidade: 140, salario: 3700, beneficios: 950 })
    expect(np.folha.linhas.at(-1)).toMatchObject({ funcao: 'Topógrafo', sindicato: 'S2' })
  })
  it('RN-FOL-03: quantitativo por mês; mês sem carga mantém a quantidade do cadastro', () => {
    const { np } = carga('quadro', '1100;Arrecadador;Pleno;2027-06;120')
    expect(np.folha.linhas[0].quantidadeMes).toEqual([150, 150, 150, 150, 150, 120, 150, 150, 150, 150, 150, 150])
  })
  it('RF-19: contratos entram pelo nome e o plano calcula', () => {
    const { r, np } = carga('contratos', 'Financiamento de longo prazo;75000;10,5;200;0;SAC\nDebênture 2028;20000;12;60;12;PRICE;2028-03\nRuim;100;10;12;12;SAC')
    expect(r.rejeitadas[0].motivo).toMatch(/carência/)
    expect(np.contratos).toHaveLength(2)
    expect(np.contratos[0]).toMatchObject({ principal: 75000, taxaAnual: 0.105, id: 'C1' })
    expect(np.contratos[1]).toMatchObject({ inicio: 14, sistema: 'PRICE' })
    expect(calcularPlano(np).resultado.check.every((c) => Math.abs(c) < 1e-6)).toBe(true)
  })
  it('RF-22: o histórico do LALUR soma prejuízos e compensações e recusa saldo negativo', () => {
    const { np } = carga('lalur', 'IR;2024;500\nIR;2025;-120\nCSLL;2024;300')
    expect(np.lalur).toMatchObject({ prejuizoInicial: 380, baseNegativaInicial: 300 })
    const r = validarCarga('lalur', 'IR;2024;100\nIR;2025;-200', p)
    expect(r.rejeitadas).toHaveLength(1); expect(aplicarCarga('lalur', r, p, 9).lalur.prejuizoInicial).toBe(100)
  })
  it('RF-02 e RF-18: realizado por linha e receita real do ano anterior por praça', () => {
    const { r, np } = carga('realizado', 'DRE111;2027-01;6000\nDRE501;2027-02;80\n3.4.01;2027-01;700\nDRE910;2027-01;1\nDRE111;2027-09;1')
    expect(r.aceitas).toHaveLength(3)
    expect(np.realizado).toMatchObject({ DRE111: [6000], DRE501: [null, 80], '3.4.01': [700] })
    const h = carga('receitaReal', 'P1;2026-01;4000\nPraça 2 - Mogi Guaçu;2026-01;2500\nP1;2025-01;1')
    expect(h.r.rejeitadas).toHaveLength(1)
    expect(h.np.receitaReal).toEqual([{ praca: 'P1', mes: 0, valor: 4000 }, { praca: 'P2', mes: 0, valor: 2500 }])
  })
  it('aplicar a mesma carga duas vezes dá o mesmo resultado e não altera a origem', () => {
    const copia = structuredClone(p), t = 'Debênture 2028;20000;12;60;12;PRICE;2028-03'
    const um = carga('contratos', t).np, dois = aplicarCarga('contratos', validarCarga('contratos', t, um), um, 9)
    expect(dois).toEqual(um); expect(p).toEqual(copia)
  })
})
