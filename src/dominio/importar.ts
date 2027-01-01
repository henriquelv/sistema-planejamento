// Cargas por arquivo: valida linha a linha, explica cada recusa e devolve as premissas novas. Funções puras, sem tela.
import { exigeJustificativa } from '../engine/opex'
import { lerNumero } from '../analise/format'
import type { Premissas } from './premissas'
import { INDICADORES, type IdIndicador } from '../motor/hipoteses'
import { CENTROS_DE_CUSTO } from './usuarios'

export type Layout = 'realizado' | 'opex' | 'opexPlanejado' | 'trafego' | 'receitaReal' | 'folha' | 'quadro' | 'contratos' | 'depreciacao' | 'lalur' | 'historico'
export interface Aceita { chave: string; valor: number; campos: string[] }
export interface Carga { aceitas: Aceita[]; rejeitadas: { linha: number; texto: string; motivo: string }[] }

const LINHAS_REAL = { DRE111: 'Pedágio, cobrança manual', DRE112: 'Pedágio, AVI e outros', DRE113: 'Receitas acessórias', DRE501: 'Rendimento do caixa', capex: 'Investimentos' }
/** Quantos meses do 1º ano já têm realizado. */
export const MES_CORTE = 6
const MES = /^\d{4}-(0[1-9]|1[0-2])$/

export const LAYOUTS: Record<Layout, { grupo: string; rotulo: string; formato: string; exemplo: string; sub: string }> = {
  realizado: {
    grupo: 'Acompanhamento', rotulo: 'Realizado do ano por linha', formato: 'linha;mes;valor',
    sub: `Alimenta Orçado x real e Previsão. A linha é a conta de Opex, a folha por centro de custo (3.1.01/2100) ou um destes códigos: ${Object.entries(LINHAS_REAL).map(([k, v]) => `${k} (${v})`).join(', ')}.`,
    exemplo: 'linha;mes;valor\nDRE111;2027-01;5480,2\nDRE501;2027-01;102,6\n3.4.01;2027-01;655\n3.1.01/2100;2027-01;910\nDRE910;2027-01;5000',
  },
  historico: {
    grupo: 'Acompanhamento', rotulo: 'Histórico dos setores', formato: 'indicador;mes;valor',
    sub: `Alimenta o Motor de dados, com meses anteriores ao plano. São precisos 48 meses para medir uma relação. Indicadores: ${INDICADORES.map((x) => `${x.id} (${x.nome}, ${x.unidade})`).join(', ')}.`,
    exemplo: 'indicador;mes;valor\ntrafego;2026-11;37900\nreceita;2026-11;14210,5\natendimentos;2026-11;4180\nchuva;2026-11;120\ntrafego;2027-03;38000',
  },
  opex: {
    grupo: 'Opex', rotulo: 'Realizado de Opex (base)', formato: 'conta;mes;valor', sub: 'Valor por conta e mês do período-base. A média divide pelo número de meses do período.',
    exemplo: 'conta;mes;valor\n3.2.01;2026-01;510,5\n3.2.01;2026-02;498,0\n3.4.01;2026-01;640,2\n9.9.99;2026-01;100\n3.5.01;2026-13;80\n3.5.02;2026-01;abc',
  },
  opexPlanejado: {
    grupo: 'Opex', rotulo: 'Opex planejado', formato: 'conta;mes;valor;justificativa', sub: 'Valor orçado por conta e mês do 1º ou do 2º ano: prevalece sobre a média. A justificativa é obrigatória quando o desvio passa do limite.',
    exemplo: 'conta;mes;valor;justificativa\n3.2.01;2027-03;550\n3.2.01;2028-02;600\n3.4.01;2027-07;1200;Recapeamento do km 12\n3.4.01;2027-08;1200',
  },
  trafego: {
    grupo: 'Receita', rotulo: 'Tráfego real por praça', formato: 'praca;vdm', sub: 'Volume diário médio real (VDM), que passa a ser a base da projeção de receita.',
    exemplo: 'praca;vdm\nP1;18500\nP2;11800\nP9;5000\nP3;abc',
  },
  receitaReal: {
    grupo: 'Receita', rotulo: 'Receita real do ano anterior', formato: 'praca;mes;valor', sub: 'Receita de pedágio de cada praça no ano anterior ao plano, em R$ mil. Aparece em Receita e tarifa, ao lado da projeção.',
    exemplo: 'praca;mes;valor\nP1;2026-01;5120\nP1;2026-02;4610\nP2;2026-01;3380\nP9;2026-01;100',
  },
  folha: {
    grupo: 'Folha', rotulo: 'Folha real (médias)', formato: 'cc;funcao;nivel;sindicato;quantidade;salario;beneficios', sub: 'Médias por centro de custo, função e nível, sem nomes de pessoas. Atualiza a função que já existe e cadastra a nova.',
    exemplo: 'cc;funcao;nivel;sindicato;quantidade;salario;beneficios\n1100;Arrecadador;Pleno;S1;148;3650;910\n2100;Topógrafo;Pleno;S2;2;7200;1200\n9900;Auxiliar;Júnior;S1;3;2500;800',
  },
  quadro: {
    grupo: 'Folha', rotulo: 'Quantitativo por mês', formato: 'cc;funcao;nivel;mes;quantidade', sub: 'Pessoas em cada mês do 1º ano. O mês que não vier no arquivo mantém a quantidade do cadastro.',
    exemplo: 'cc;funcao;nivel;mes;quantidade\n1100;Arrecadador;Pleno;2027-01;150\n1100;Arrecadador;Pleno;2027-07;130\n1100;Piloto;Pleno;2027-01;1',
  },
  contratos: {
    grupo: 'Finanças', rotulo: 'Contratos de financiamento', formato: 'nome;saldo;taxa_anual;prazo_meses;carencia_meses;sistema;inicio', sub: 'Atualiza o contrato de mesmo nome ou cadastra um novo. Sem início, o contrato já está em curso e o saldo é o de abertura do plano.',
    exemplo: 'nome;saldo;taxa_anual;prazo_meses;carencia_meses;sistema;inicio\nFinanciamento de longo prazo;78000;11;210;0;SAC\nDebênture 2028;20000;12,5;60;12;PRICE;2028-03\nCapital de giro;1000;14;12;12;SAC',
  },
  depreciacao: {
    grupo: 'Finanças', rotulo: 'Depreciação dos bens existentes', formato: 'bem;valor_mensal', sub: 'Simulação de depreciação dos bens já contabilizados; os valores mensais somam a despesa do período.',
    exemplo: 'bem;valor_mensal\nPavimento existente;320,5\nSinalização;80\nEquipamentos;95,25\nSucata;-5',
  },
  lalur: {
    grupo: 'Finanças', rotulo: 'Histórico do LALUR', formato: 'tributo;ano;valor', sub: 'Prejuízo fiscal (IR) e base negativa (CSLL) de anos anteriores: positivo quando gerado, negativo quando compensado. O saldo passa a ser o inicial do plano.',
    exemplo: 'tributo;ano;valor\nIR;2024;850\nIR;2025;-210\nCSLL;2024;850\nCSLL;2025;-900',
  },
}

const iguais = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
const mesDoPlano = (p: Premissas, mes: string) => (Number(mes.slice(0, 4)) - p.anoInicial) * 12 + Number(mes.slice(5, 7)) - 1

/** Devolve o registro aceito ou o motivo da recusa. */
function lerRegistro(layout: Layout, c: string[], p: Premissas, saldo: Map<string, number>): Aceita | string {
  const num = (i: number) => lerNumero(c[i] ?? '')
  const mesOk = (i: number) => MES.test(c[i] ?? '')
  const erroMes = 'período inválido: use ano e mês, como 2026-03'
  switch (layout) {
    case 'realizado': {
      const [linha, mes] = c, v = num(2)
      const conta = p.opex.some((l) => l.conta === linha), folha = p.folha.linhas.some((l) => `3.1.01/${l.cc}` === linha)
      if (!conta && !folha && !(linha in LINHAS_REAL)) return 'linha sem de/para: use uma conta de Opex, 3.1.01/CC ou um dos códigos aceitos. Totais são sempre calculados'
      if (!mesOk(1)) return erroMes
      if (mesDoPlano(p, mes) < 0 || mesDoPlano(p, mes) >= MES_CORTE) return `o realizado vai de janeiro a junho de ${p.anoInicial}, o mês de corte`
      return v === null ? 'valor inválido' : { chave: linha, valor: v, campos: c }
    }
    case 'opex': {
      if (!p.opex.some((l) => l.conta === c[0])) return 'conta sem de/para: não existe no cadastro de contas do Opex'
      if (!mesOk(1)) return erroMes
      const v = num(2)
      return v === null ? 'valor inválido' : { chave: c[0], valor: v, campos: c }
    }
    case 'opexPlanejado': {
      const l = p.opex.find((x) => x.conta === c[0]), v = num(2)
      if (!l) return 'conta sem de/para: não existe no cadastro de contas do Opex'
      if (l.regra) return 'conta calculada por regra própria: não aceita valor digitado'
      if (!mesOk(1)) return erroMes
      const m = mesDoPlano(p, c[1])
      if (m < 0 || m > 23 || m >= p.meses) return `a carga aceita meses de ${p.anoInicial} e ${p.anoInicial + 1}`
      if (v === null) return 'valor inválido'
      const media = (l.realizadoNoPeriodo / l.mesesDoPeriodo) * (1 + l.indice) * (m > 11 ? 1 + (l.indiceAno2 ?? l.indice) : 1)
      if (exigeJustificativa(v, media, p.limiteDesvioOpex ?? 0.2) && !c[3] && !l.justificativa) return 'desvio acima do limite sem justificativa: escreva o motivo na 4ª coluna'
      return { chave: c[0], valor: v, campos: c }
    }
    case 'historico': {
      const ind = INDICADORES.find((x) => iguais(x.id, c[0] ?? '') || iguais(x.nome, c[0] ?? '')), v = num(2)
      if (!ind) return 'indicador desconhecido: use um dos códigos da lista'
      if (!mesOk(1)) return erroMes
      const m = mesDoPlano(p, c[1])
      if (m >= 0) return `o histórico é de antes do plano: até dezembro de ${p.anoInicial - 1}`
      if (m < -240) return 'o histórico vai até 20 anos antes do plano'
      return v === null ? 'valor inválido' : { chave: ind.id, valor: v, campos: c }
    }
    case 'trafego': {
      const praca = p.pracas.find((x) => x.id === c[0] || x.nome === c[0]), v = num(1)
      if (!praca) return 'praça sem cadastro'
      return v === null || v <= 0 ? 'o tráfego deve ser um número maior que zero' : { chave: praca.id, valor: v, campos: c }
    }
    case 'receitaReal': {
      const praca = p.pracas.find((x) => x.id === c[0] || x.nome === c[0]), v = num(2)
      if (!praca) return 'praça sem cadastro'
      if (!mesOk(1)) return erroMes
      if (Number(c[1].slice(0, 4)) !== p.anoInicial - 1) return `a carga é do ano anterior ao plano, ${p.anoInicial - 1}`
      return v === null || v < 0 ? 'valor inválido' : { chave: praca.id, valor: v, campos: c }
    }
    case 'folha': {
      const [cc, funcao, nivel, sind] = c, ns = [num(4), num(5), num(6)]
      if (!CENTROS_DE_CUSTO.some((x) => x.cc === cc)) return 'centro de custo sem cadastro'
      if (!funcao || !nivel) return 'informe a função e o nível'
      const s = p.folha.sindicatos.find((x) => iguais(x.id, sind ?? '') || iguais(x.nome, sind ?? ''))
      if (!s) return `sindicato sem cadastro: use ${p.folha.sindicatos.map((x) => x.id).join(' ou ')}`
      if (ns.some((v) => v === null || v < 0)) return 'quantidade, salário e benefícios devem ser números a partir de zero'
      return { chave: `${cc} ${funcao}, ${nivel}`, valor: ns[0]!, campos: [cc, funcao, nivel, s.id, ...ns.map(String)] }
    }
    case 'quadro': {
      const l = p.folha.linhas.find((x) => x.cc === c[0] && iguais(x.funcao, c[1] ?? '') && iguais(x.nivel, c[2] ?? '')), v = num(4)
      if (!l) return 'função sem cadastro neste centro de custo e nível: carregue antes a folha real'
      if (!mesOk(3)) return erroMes
      if (Number(c[3].slice(0, 4)) !== p.anoInicial) return `o quantitativo por mês é do 1º ano do plano, ${p.anoInicial}`
      return v === null || v < 0 ? 'quantidade inválida' : { chave: `${l.cc} ${l.funcao}, ${l.nivel}`, valor: v, campos: c }
    }
    case 'contratos': {
      const [nome, , , , , sist] = c, principal = num(1), taxa = num(2), prazo = num(3), car = num(4), sistema = (sist ?? '').toUpperCase()
      if (!nome) return 'contrato sem nome'
      if (principal === null || principal <= 0) return 'o saldo deve ser maior que zero'
      if (taxa === null || taxa < 0 || taxa > 100) return 'a taxa anual deve ir de 0 a 100, em %'
      if (prazo === null || !Number.isInteger(prazo) || prazo < 2 || prazo > 600) return 'o prazo deve ir de 2 a 600 meses'
      if (car === null || !Number.isInteger(car) || car < 0 || car >= prazo) return 'a carência deve ser menor que o prazo'
      if (sistema !== 'SAC' && sistema !== 'PRICE') return 'o sistema deve ser SAC ou PRICE'
      if (c[6] && (!mesOk(6) || mesDoPlano(p, c[6]) < 1 || mesDoPlano(p, c[6]) >= p.meses)) return 'o início deve ser um mês do plano, depois do primeiro. Para contrato em curso, deixe vazio'
      return { chave: nome, valor: principal, campos: [nome, String(principal), String(taxa / 100), String(prazo), String(car), sistema, c[6] ? String(mesDoPlano(p, c[6])) : ''] }
    }
    case 'depreciacao': {
      const v = num(1)
      if (!c[0]) return 'bem sem identificação'
      return v === null || v < 0 ? 'valor mensal inválido (não pode ser negativo)' : { chave: c[0], valor: v, campos: c }
    }
    case 'lalur': {
      const t = (c[0] ?? '').toUpperCase(), v = num(2)
      if (t !== 'IR' && t !== 'CSLL') return 'o tributo deve ser IR ou CSLL'
      if (!/^\d{4}$/.test(c[1] ?? '') || Number(c[1]) >= p.anoInicial) return `o ano deve ser anterior a ${p.anoInicial}`
      if (v === null) return 'valor inválido'
      const s = (saldo.get(t) ?? 0) + v
      if (s < -1e-9) return 'a compensação é maior que o saldo acumulado até este ano'
      saldo.set(t, s)
      return { chave: t, valor: v, campos: c }
    }
  }
}

export function validarCarga(layout: Layout, texto: string, p: Premissas): Carga {
  const r: Carga = { aceitas: [], rejeitadas: [] }, titulo = LAYOUTS[layout].formato.split(';')[0], saldo = new Map<string, number>()
  texto.split(/\r?\n/).forEach((linha, i) => {
    const c = linha.split(/[;\t]/).map((x) => x.trim())
    if (!linha.trim() || (i === 0 && iguais(c[0], titulo))) return
    const reg = lerRegistro(layout, c, p, saldo)
    if (typeof reg === 'string') r.rejeitadas.push({ linha: i + 1, texto: linha, motivo: reg }); else r.aceitas.push(reg)
  })
  return r
}

export function somarPorChave(r: Carga): Map<string, number> {
  const m = new Map<string, number>()
  r.aceitas.forEach((a) => m.set(a.chave, (m.get(a.chave) ?? 0) + a.valor))
  return m
}

/** Aplica os registros aceitos numa cópia das premissas. `mesesBase` só vale para o realizado de Opex. */
export function aplicarCarga(layout: Layout, r: Carga, p: Premissas, mesesBase: number): Premissas {
  const n = structuredClone(p), totais = somarPorChave(r)
  switch (layout) {
    case 'realizado':
      n.realizado = { ...n.realizado }
      for (const a of r.aceitas) {
        const m = mesDoPlano(p, a.campos[1]), s = n.realizado[a.chave] ?? []
        n.realizado[a.chave] = Array.from({ length: Math.max(s.length, m + 1) }, (_, i) => (i === m ? a.valor : s[i] ?? null))
      }
      break
    case 'historico': {
      const antes = p.historico, i0 = antes ? mesDoPlano(p, antes.inicio) : 0, ini = Math.min(i0, ...r.aceitas.map((a) => mesDoPlano(p, a.campos[1])))
      if (ini === 0) break
      const series: NonNullable<Premissas['historico']>['series'] = {}
      for (const [id, s] of Object.entries(antes?.series ?? {}) as [IdIndicador, (number | null)[]][]) series[id] = Array.from({ length: -ini }, (_, k) => s[k + ini - i0] ?? null)
      for (const a of r.aceitas) (series[a.chave as IdIndicador] ??= new Array<number | null>(-ini).fill(null))[mesDoPlano(p, a.campos[1]) - ini] = a.valor
      n.historico = { inicio: `${p.anoInicial + Math.floor(ini / 12)}-${String(((ini % 12) + 12) % 12 + 1).padStart(2, '0')}`, series }
      break
    }
    case 'opex': totais.forEach((t, conta) => { const l = n.opex.find((x) => x.conta === conta)!; l.realizadoNoPeriodo = t; l.mesesDoPeriodo = mesesBase }); break
    case 'opexPlanejado':
      for (const a of r.aceitas) {
        const l = n.opex.find((x) => x.conta === a.chave)!, m = mesDoPlano(p, a.campos[1])
        l.manual = Array.from({ length: 24 }, (_, i) => (i === m ? a.valor : l.manual?.[i] ?? undefined))
        if (a.campos[3]) l.justificativa = a.campos[3]
      }
      break
    case 'trafego': r.aceitas.forEach((a) => { n.pracas.find((x) => x.id === a.chave)!.vdm = a.valor }); break
    case 'receitaReal': {
      const novos = r.aceitas.map((a) => ({ praca: a.chave, mes: Number(a.campos[1].slice(5)) - 1, valor: a.valor }))
      n.receitaReal = [...(n.receitaReal ?? []).filter((x) => !novos.some((y) => y.praca === x.praca && y.mes === x.mes)), ...novos]
      break
    }
    case 'folha':
      for (const { campos: [cc, funcao, nivel, sindicato, q, s, b] } of r.aceitas) {
        const dados = { sindicato, quantidade: Number(q), salario: Number(s), beneficios: Number(b), quantidadeMes: undefined }
        const l = n.folha.linhas.find((x) => x.cc === cc && iguais(x.funcao, funcao) && iguais(x.nivel, nivel))
        if (l) Object.assign(l, dados); else n.folha.linhas.push({ cc, funcao, nivel, ...dados })
      }
      break
    case 'quadro':
      for (const a of r.aceitas) {
        const l = n.folha.linhas.find((x) => x.cc === a.campos[0] && iguais(x.funcao, a.campos[1]) && iguais(x.nivel, a.campos[2]))!, m = Number(a.campos[3].slice(5)) - 1
        l.quantidadeMes = Array.from({ length: 12 }, (_, i) => (i === m ? a.valor : l.quantidadeMes?.[i] ?? l.quantidade))
      }
      break
    case 'contratos':
      for (const { campos: [nome, pr, tx, pz, car, sistema, inicio] } of r.aceitas) {
        const dados = { nome, principal: Number(pr), taxaAnual: Number(tx), prazoMeses: Number(pz), carenciaMeses: Number(car), sistema: sistema as 'SAC' | 'PRICE', inicio: inicio ? Number(inicio) : undefined }
        const c = n.contratos.find((x) => iguais(x.nome, nome))
        if (c) Object.assign(c, dados)
        else n.contratos.push({ id: `C${n.contratos.reduce((m, x) => Math.max(m, Number(x.id.replace(/\D/g, '')) || 0), 0) + 1}`, ...dados })
      }
      break
    case 'depreciacao': n.depreciacaoExistente = [...totais.values()].reduce((a, b) => a + b, 0); break
    case 'lalur':
      if (totais.has('IR')) n.lalur.prejuizoInicial = totais.get('IR')!
      if (totais.has('CSLL')) n.lalur.baseNegativaInicial = totais.get('CSLL')!
  }
  return n
}
