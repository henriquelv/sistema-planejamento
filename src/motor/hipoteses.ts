// O que o motor testa: indicadores por setor e os pares com motivo de negócio (MD-03).
export type IdIndicador = 'trafego' | 'receita' | 'recebido' | 'tarifa' | 'atendimentos' | 'combustivel' | 'pavimento' | 'compras' | 'pagamentos' | 'efetivo' | 'horasExtras' | 'energia'
export interface Indicador { id: IdIndicador; nome: string; setor: string; unidade: string; genero?: 'a' }

export const INDICADORES: Indicador[] = [
  { id: 'trafego', nome: 'Tráfego', setor: 'Operação', unidade: 'veículos por dia' },
  { id: 'atendimentos', nome: 'Atendimentos na pista', setor: 'Operação', unidade: 'chamados' },
  { id: 'receita', nome: 'Receita de pedágio', setor: 'Comercial', unidade: 'R$ mil', genero: 'a' },
  { id: 'tarifa', nome: 'Tarifa', setor: 'Comercial', unidade: 'R$', genero: 'a' },
  { id: 'recebido', nome: 'Recebimento', setor: 'Financeiro', unidade: 'R$ mil' },
  { id: 'pagamentos', nome: 'Pagamentos a fornecedores', setor: 'Financeiro', unidade: 'R$ mil' },
  { id: 'compras', nome: 'Pedidos de compra', setor: 'Suprimentos', unidade: 'R$ mil' },
  { id: 'pavimento', nome: 'Manutenção de pavimento', setor: 'Conservação', unidade: 'R$ mil', genero: 'a' },
  { id: 'combustivel', nome: 'Combustível da frota', setor: 'Frota', unidade: 'R$ mil' },
  { id: 'efetivo', nome: 'Equipe', setor: 'Pessoas', unidade: 'pessoas', genero: 'a' },
  { id: 'horasExtras', nome: 'Horas extras', setor: 'Pessoas', unidade: 'horas', genero: 'a' },
  { id: 'energia', nome: 'Energia elétrica', setor: 'Controladoria', unidade: 'R$ mil', genero: 'a' },
]
export interface Hipotese { de: IdIndicador; para: IdIndicador; prioridade: 1 | 2; motivo: string }
export const HIPOTESES: Hipotese[] = [
  { de: 'trafego', para: 'receita', prioridade: 1, motivo: 'Cada veículo que passa paga pedágio.' },
  { de: 'receita', para: 'recebido', prioridade: 1, motivo: 'A cobrança automática cai na conta no mês seguinte.' },
  { de: 'trafego', para: 'atendimentos', prioridade: 1, motivo: 'Mais veículos, mais panes e acidentes.' },
  { de: 'atendimentos', para: 'horasExtras', prioridade: 1, motivo: 'Chamados acima do normal esticam os turnos.' },
  { de: 'atendimentos', para: 'combustivel', prioridade: 1, motivo: 'Cada chamado põe viatura e guincho na estrada.' },
  { de: 'trafego', para: 'pavimento', prioridade: 1, motivo: 'O peso dos veículos desgasta a pista meses depois.' },
  { de: 'compras', para: 'pagamentos', prioridade: 1, motivo: 'O pedido de hoje vira pagamento no vencimento.' },
  { de: 'pavimento', para: 'compras', prioridade: 2, motivo: 'Obra de conservação consome material.' },
  { de: 'efetivo', para: 'horasExtras', prioridade: 2, motivo: 'Equipe menor cobre os turnos com hora extra.' },
  { de: 'tarifa', para: 'trafego', prioridade: 2, motivo: 'Tarifa mais alta poderia afastar veículos.' },
  { de: 'trafego', para: 'energia', prioridade: 2, motivo: 'Praças mais cheias poderiam gastar mais energia.' },
  { de: 'efetivo', para: 'atendimentos', prioridade: 2, motivo: 'Equipe maior poderia atender mais chamados.' },
]
export const indicador = (id: string) => INDICADORES.find((x) => x.id === id)!
