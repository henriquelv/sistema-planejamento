import { describe, expect, it } from 'vitest'
import { USUARIOS_DEMO } from '../dominio/usuarios'
import { criarEstado, salvarAlertas, salvarUsuario, type Usuario } from './gestao'

const e = criarEstado({ inicio: '2026-12-01', fim: '2027-01-31' }), admin = USUARIOS_DEMO.find((u) => u.perfil === 'administrador')!
const o = { agora: '2026-12-31T10:00:00', ccsExistentes: ['1100', '2100'] }
const novo: Usuario = { id: 'u9', nome: ' Rui Alves ', perfil: 'areas', ccs: ['2100'] }
describe('usuários e acessos', () => {
  it('o Administrador cria e a auditoria registra', () => {
    const r = salvarUsuario(e, USUARIOS_DEMO, novo, admin, o)
    expect(r.usuarios).toHaveLength(9); expect(r.usuarios![8].nome).toBe('Rui Alves')
    expect(r.auditoria[0]).toMatchObject({ usuario: admin.id, registro: 'usuario:u9', novo: 'Rui Alves, areas, CC 2100' })
  })
  it('nenhum outro perfil gere usuários', () => {
    for (const u of USUARIOS_DEMO.filter((x) => x.perfil !== 'administrador')) expect(() => salvarUsuario(e, USUARIOS_DEMO, novo, u, o)).toThrow(/sem permissão/)
  })
  it('recusa nome vazio ou repetido, CC ausente ou inexistente', () => {
    const f = (x: Partial<Usuario>) => () => salvarUsuario(e, USUARIOS_DEMO, { ...novo, ...x }, admin, o)
    expect(f({ nome: ' ' })).toThrow(/nome/); expect(f({ nome: 'carla duarte' })).toThrow(/já existe/)
    expect(f({ ccs: [] })).toThrow(/centro de custo/); expect(f({ ccs: ['9999'] })).toThrow(/inexistente/)
  })
  it('ninguém muda o próprio acesso e sempre sobra um Administrador', () => {
    expect(() => salvarUsuario(e, USUARIOS_DEMO, { ...admin, inativo: true }, admin, o)).toThrow(/próprio acesso/)
    const outro: Usuario = { id: 'x', nome: 'Outro', perfil: 'administrador', ccs: [], inativo: true }
    expect(() => salvarUsuario(e, [admin, outro], { ...admin, perfil: 'conselho' }, { ...outro, inativo: false }, o)).toThrow(/ao menos um Administrador/)
  })
  it('perfil sem CC guarda a lista vazia', () => { expect(salvarUsuario(e, USUARIOS_DEMO, { ...novo, perfil: 'conselho' }, admin, o).usuarios![8].ccs).toEqual([]) })
  it('só a Controladoria muda alertas', () => {
    const a = [{ id: '1', nome: 'Margem', metrica: 'margem' as const, sinal: 'abaixo' as const, limite: 0.4 }]
    expect(salvarAlertas(e, a, USUARIOS_DEMO[0], { ...o, descricao: 'x' }).alertas).toEqual(a)
    expect(() => salvarAlertas(e, a, USUARIOS_DEMO[1], { ...o, descricao: 'x' })).toThrow(/sem permissão/)
    expect(() => salvarAlertas(e, [{ ...a[0], limite: NaN }], USUARIOS_DEMO[0], { ...o, descricao: 'x' })).toThrow(/limite/)
  })
})
