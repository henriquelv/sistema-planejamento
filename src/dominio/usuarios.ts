import type { Usuario } from '../gestao/gestao'

export const CENTROS_DE_CUSTO = [
  { cc: '1100', nome: 'Operação de praças' }, { cc: '2100', nome: 'Manutenção e conservação' },
  { cc: '3100', nome: 'Atendimento e CCO' }, { cc: '4100', nome: 'Administrativo' }, { cc: '5100', nome: 'Rotta Serviços' },
]
export const NOME_CC: Record<string, string> = Object.fromEntries(CENTROS_DE_CUSTO.map((c) => [c.cc, c.nome]))

export const USUARIOS_DEMO: Usuario[] = [
  { id: 'u1', nome: 'Carla Duarte', perfil: 'controladoria', ccs: [] },
  { id: 'u2', nome: 'Aldo Ferraz', perfil: 'areas', ccs: ['2100'] },
  { id: 'u3', nome: 'Bia Nogueira', perfil: 'areas', ccs: ['3100', '4100'] },
  { id: 'u4', nome: 'Téo Marques', perfil: 'areas', ccs: ['1100'] },
  { id: 'u5', nome: 'Gil Amaral', perfil: 'gerencia', ccs: ['1100', '2100', '3100', '4100'] },
  { id: 'u6', nome: 'Davi Rocha', perfil: 'diretoria', ccs: [] },
  { id: 'u7', nome: 'Cléo Pacheco', perfil: 'conselho', ccs: [] },
  { id: 'u8', nome: 'Ana Souza', perfil: 'administrador', ccs: [] },
]
export const NOME_PERFIL: Record<string, string> = {
  controladoria: 'Controladoria', areas: 'Área de negócio', gerencia: 'Gerência', diretoria: 'Diretoria', conselho: 'Conselho', administrador: 'Administrador',
}
