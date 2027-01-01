// Termos técnicos explicados em palavras simples (US-03). A ordem importa: o termo mais longo vem antes ("Margem EBITDA" antes de "EBITDA").
export const GLOSSARIO: [string, string][] = [
  ['Margem EBITDA', 'Quanto sobra da operação para cada R$ 100 de receita. Por exemplo, 40% quer dizer que sobram R$ 40.'],
  ['EBITDA', 'Resultado da operação antes de juros, impostos sobre o lucro, depreciação e amortização. Mostra se a operação da rodovia dá lucro.'],
  ['Resultado líquido', 'O lucro ou o prejuízo final, depois de pagar tudo: custos, juros e impostos.'],
  ['Receita líquida', 'O que a empresa recebe depois de descontar os impostos sobre a venda.'],
  ['DRE', 'Demonstração do resultado: a conta que mostra quanto entrou, quanto saiu e se sobrou lucro.'],
  ['Fluxo de caixa', 'O dinheiro que entra e sai do banco mês a mês.'],
  ['Balanço', 'Retrato do que a empresa tem (ativo) e do que deve (passivo) no fim de cada mês.'],
  ['Patrimônio líquido', 'O que sobra para os donos: tudo que a empresa tem menos tudo que ela deve.'],
  ['Depreciação', 'O desgaste das obras e equipamentos, lançado aos poucos como custo ao longo dos anos.'],
  ['VDM', 'Volume diário médio: quantos veículos passam por dia numa praça.'],
  ['AVI', 'Cobrança automática de pedágio pela identificação do veículo (tag).'],
  ['D+N', 'Prazo de recebimento: o dinheiro entra N dias depois da passagem.'],
  ['CC', 'Centro de custo: a área que responde por um gasto.'],
  ['Opex', 'Custos e despesas do dia a dia da operação, fora o investimento em obras.'],
  ['OBZ', 'Orçamento base zero: cada gasto é justificado do zero, sem copiar o passado.'],
  ['Capex', 'Investimento em obras, equipamentos e bens da concessão.'],
  ['CDI', 'Taxa de juros de referência dos bancos. É quanto o dinheiro parado no banco rende.'],
  ['Dissídio', 'Reajuste anual dos salários combinado com o sindicato.'],
  ['LALUR', 'Livro de apuração do lucro real, base do cálculo de IR e CSLL.'],
  ['IR e CSLL', 'Imposto de renda e contribuição social: os impostos sobre o lucro.'],
  ['Payout', 'Parte do lucro que a empresa distribui aos donos como dividendos.'],
  ['Conferência', 'Conferência do Balanço: ativo menos passivo, que precisa dar zero em todo mês.'],
  ['De/para', 'Tabela que liga cada conta do sistema de origem à linha do demonstrativo.'],
  ['Previsão', 'Também chamada de forecast: o que já aconteceu até o mês de corte mais a projeção dos meses seguintes.'],
  ['Forecast', 'Previsão atualizada: o que já aconteceu até o mês de corte mais a projeção dos meses seguintes.'],
  ['Caixa mínimo', 'O valor que precisa ficar sempre no banco por segurança. Abaixo dele o sistema sugere pegar empréstimo.'],
]

const MAPA = new Map(GLOSSARIO)
const PADRAO = new RegExp(`(?<![\\p{L}\\d])(${GLOSSARIO.map(([t]) => t.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join('|')})(?![\\p{L}\\d])`, 'u')

/** Encontra o primeiro termo do glossário dentro de um texto: devolve o termo, o que vem antes e o que vem depois. */
export function acharTermo(texto: string): { antes: string; termo: string; depois: string; explicacao: string } | null {
  const m = PADRAO.exec(texto)
  if (!m) return null
  return { antes: texto.slice(0, m.index), termo: m[1], depois: texto.slice(m.index + m[1].length), explicacao: MAPA.get(m[1])! }
}
