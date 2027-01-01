// "O que mudou": compara duas premissas e descreve cada diferença em português.
import type { Premissas } from './premissas'

export interface Diferenca { rotulo: string; antes: string; depois: string }

const ROTULOS: Record<string, string> = {
  tarifaLeve: 'Tarifa leve', multiplicadorPesado: 'Multiplicador do veículo pesado', participacaoPesado: 'Participação de pesados',
  indiceTarifa: 'Reajuste anual da tarifa', mesReajuste: 'Mês do reajuste', crescimentoVegetativo: 'Crescimento do tráfego',
  participacaoManual: 'Cobrança manual', descontoAVI: 'Desconto AVI', receitaAcessoriaMensal: 'Receita acessória mensal',
  payoutDividendos: 'Payout de dividendos', dividendoMensal: 'Dividendo mensal', caixaMinimo: 'Caixa mínimo', depreciacaoExistente: 'Depreciação dos bens existentes',
  cdiMensal: 'CDI por mês', percentualCDI: '% do CDI', percentualAplicado: '% do caixa aplicado', limiteDesvioOpex: 'Limite de desvio do Opex',
  anoInicial: 'Primeiro ano', meses: 'Meses do plano', encargos: 'Encargos', provisaoFeriasDecimo: 'Provisão de férias e 13º',
  crescimentoQuantidade: 'Crescimento do quadro', vdm: 'Veículos por dia', issAliquota: 'ISS', aliquotaIR: 'Alíquota de IR', aliquotaCSLL: 'Alíquota da CSLL',
  aliquotaAdicional: 'Adicional de IR', manual: 'Prazo manual', avi: 'Prazo AVI', acessoria: 'Prazo acessório', fimConcessao: 'Fim da concessão',
  realizadoNoPeriodo: 'Realizado do período', indice: 'Índice', principal: 'Principal', taxaAnual: 'Taxa anual', prazoMeses: 'Prazo (meses)',
  carenciaMeses: 'Carência (meses)', valor: 'Valor', inicio: 'Início', fim: 'Fim', percentual: 'Dissídio', mesDataBase: 'Mês da data-base',
  indiceAno2: 'Índice do 2º ano', pagamentoFracionado: 'Prazo de pagamento', porAno: 'Por ano', quantidadeMes: 'Quantitativo por mês', crescimentoQuadro: 'Crescimento do quadro',
  quantidade: 'Quantidade', salario: 'Salário', beneficios: 'Benefícios', aliquota: 'Alíquota', indiceAcessoria: 'Reajuste da receita acessória', pct: 'Parte da receita', justificativa: 'Justificativa',
}
const GRUPOS: Record<string, string> = {
  pracas: 'Praça', contratos: 'Contrato', opex: 'Conta', investimentos: 'Investimento', sindicatos: 'Sindicato', linhas: 'Folha',
  ajustesPrazo: 'Ajuste de prazo', indicadores: 'Indicador', ajustesVdm: 'Ajuste de tráfego', vigencias: 'Vigência', sazonalidade: 'Sazonalidade',
}

const humanizar = (k: string) => ROTULOS[k] ?? (k.includes(' ') ? k : k.replace(/([A-Z])/g, ' $1').toLowerCase().replace(/^./, (c) => c.toUpperCase()))
const SEM_MILHAR = new Set(['anoInicial', 'mesReajuste', 'mesDataBase', 'meses', 'prazoMeses', 'carenciaMeses'])
const EM_REAIS = new Set(['tarifaLeve']) // valores em R$ por passagem: sempre duas casas, como no resto do sistema
const EM_PCT = new Set(['indiceTarifa', 'participacaoPesado', 'crescimentoVegetativo', 'participacaoManual', 'descontoAVI', 'indiceAcessoria', 'payoutDividendos', 'cdiMensal', 'percentualCDI', 'percentualAplicado', 'limiteDesvioOpex', 'encargos', 'provisaoFeriasDecimo', 'crescimentoQuantidade', 'issAliquota', 'aliquotaIR', 'aliquotaCSLL', 'aliquotaAdicional', 'indice', 'indiceAno2', 'taxaAnual', 'percentual', 'pct'])
const texto = (v: unknown, k = '') => (typeof v === 'number' && EM_PCT.has(k) ? `${(v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 4 })}%` : typeof v === 'number' ? v.toLocaleString('pt-BR', { maximumFractionDigits: 6, minimumFractionDigits: EM_REAIS.has(k) ? 2 : 0, useGrouping: !SEM_MILHAR.has(k) }) : v === undefined || v === null ? '-' : String(v))
const chaveDe = (item: unknown, i: number): string => {
  if (item && typeof item === 'object') { const o = item as Record<string, unknown>; return String(o.id ?? o.classe ?? o.conta ?? o.funcao ?? o.inicio ?? i) }
  return String(i)
}
const nomeDe = (it: unknown, k: string) => (typeof it === 'object' && it && typeof (it as { nome?: unknown }).nome === 'string' ? (it as { nome: string }).nome : k)
// "Praça" + "Praça 1 - Mogi Mirim" vira só "Praça 1 - Mogi Mirim".
const rotuloItem = (grupo: string, nome: string) => (nome.toLowerCase().startsWith(grupo.toLowerCase()) ? nome : `${grupo} ${nome}`)
const ehObjeto = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

export function diferencasPremissas(a: Premissas, b: Premissas): Diferenca[] {
  const saida: Diferenca[] = []
  const visita = (x: unknown, y: unknown, caminho: string[]) => {
    if (Array.isArray(x) || Array.isArray(y)) {
      const ax = Array.isArray(x) ? x : [], ay = Array.isArray(y) ? y : []
      const grupo = GRUPOS[caminho.at(-1) ?? ''] ?? humanizar(caminho.at(-1) ?? '')
      const mx = new Map(ax.map((it, i) => [chaveDe(it, i), it])), my = new Map(ay.map((it, i) => [chaveDe(it, i), it]))
      const primitivos = [...ax, ...ay].every((v) => typeof v !== 'object' || v === null)
      if (primitivos) { // série de números (por exemplo a sazonalidade): compara posição a posição
        const n = Math.max(ax.length, ay.length)
        for (let i = 0; i < n; i++) if (texto(ax[i]) !== texto(ay[i])) saida.push({ rotulo: `${grupo} ${i + 1}`, antes: texto(ax[i]), depois: texto(ay[i]) })
        return
      }
      for (const [k, it] of mx) {
        if (!my.has(k)) saida.push({ rotulo: rotuloItem(grupo, nomeDe(it, k)), antes: 'existe', depois: '-' })
        else visita(it, my.get(k), [...caminho.slice(0, -1), rotuloItem(grupo, nomeDe(it, k))])
      }
      for (const [k, it] of my) if (!mx.has(k)) saida.push({ rotulo: rotuloItem(grupo, nomeDe(it, k)), antes: '-', depois: 'existe' })
      return
    }
    if (ehObjeto(x) || ehObjeto(y)) {
      const ox = ehObjeto(x) ? x : {}, oy = ehObjeto(y) ? y : {}
      for (const k of new Set([...Object.keys(ox), ...Object.keys(oy)])) visita(ox[k], oy[k], [...caminho, k])
      return
    }
    const k = caminho.at(-1) ?? ''
    if (texto(x, k) !== texto(y, k)) {
      const [ultimo, ...resto] = [...caminho].reverse()
      const prefixo = resto.reverse().filter((p) => p !== 'folha' && p !== 'lalur').map(humanizar)
      saida.push({ rotulo: [...prefixo, humanizar(ultimo)].join(' · '), antes: texto(x, k), depois: texto(y, k) })
    }
  }
  visita(a, b, [])
  return saida
}
