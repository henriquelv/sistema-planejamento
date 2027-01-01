// Usuários e perfis: quem entra, o que cada um vê e o que pode fazer.
import { useState } from 'react'
import { CENTROS_DE_CUSTO, NOME_CC, NOME_PERFIL } from '../../dominio/usuarios'
import { ACOES, pode, salvarUsuario, type Acao, type Perfil, type Usuario } from '../../gestao/gestao'
import { Avatar } from '../Avatar'
import { Cabecalho, Gaveta, Icone, Seletor } from '../comp'
import { dataHora } from '../format'
import { NAV, useApp, type Tela } from '../store'

const PAPEL: Record<Perfil, string> = {
  controladoria: 'Monta o plano, cadastra premissas e fecha os demonstrativos.', areas: 'Lança e justifica os gastos dos seus centros de custo.', gerencia: 'Confere as áreas e dá a primeira aprovação.',
  diretoria: 'Analisa o resultado e aprova o plano.', conselho: 'Dá a aprovação final do orçamento.', administrador: 'Cuida dos acessos. Não vê números.',
}
const FAZ: Record<Acao, string> = {
  abrirPlanejamento: 'Abre e encerra o planejamento', cadastrarPremissas: 'Cadastra premissas e limites', lancar: 'Lança valores', justificar: 'Justifica variações',
  elaborarDemonstrativos: 'Elabora demonstrativos', aprovar: 'Aprova ou reprova', consultarDemonstrativos: 'Consulta demonstrativos', gerirUsuarios: 'Gere usuários',
}
const CAMINHO: Perfil[] = ['areas', 'controladoria', 'gerencia', 'diretoria', 'conselho']
const PERFIS = Object.keys(PAPEL) as Perfil[]
const ccsDe = (u: Usuario) => (u.perfil === 'administrador' ? 'Nenhum centro de custo' : u.perfil === 'areas' || u.perfil === 'gerencia' ? u.ccs.map((c) => NOME_CC[c] ?? c).join(', ') : 'Todos os centros de custo')

function Permissoes({ perfil }: { perfil: Perfil }) {
  return <ul className="perms">{ACOES.map((a) => <li key={a} className={pode(perfil, a) ? '' : 'nao'}><Icone n={pode(perfil, a) ? 'ok' : 'fechar'} tam={15} /><span className="sr">{pode(perfil, a) ? 'Pode:' : 'Não pode:'} </span>{FAZ[a]}</li>)}</ul>
}

export function TelaUsuarios() {
  const { usuarios, usuario, estado, agir } = useApp(), admin = pode(usuario.perfil, 'gerirUsuarios')
  const [ed, setEd] = useState<Usuario | null>(null)
  const novo = !!ed && !usuarios.some((u) => u.id === ed.id), usaCC = ed?.perfil === 'areas' || ed?.perfil === 'gerencia'
  const ultima = (id: string) => [...estado.auditoria].reverse().find((r) => r.usuario === id)?.em, agiu = usuarios.some((u) => ultima(u.id))
  const salvar = (u: Usuario, msg: string) => { if (agir((e, agora) => salvarUsuario(e, usuarios, u, usuario, { agora, ccsExistentes: CENTROS_DE_CUSTO.map((c) => c.cc) }), msg)) setEd(null) }
  return (
    <>
      <Cabecalho titulo="Usuários e perfis" texto={admin ? 'Crie pessoas, escolha o perfil e os centros de custo. Toda mudança fica na auditoria.' : 'Quem participa do planejamento e o que cada perfil faz. Só o Administrador muda acessos.'}
        acoes={admin && <button className="btn prim" onClick={() => setEd({ id: `u${Date.now()}`, nome: '', perfil: 'areas', ccs: [] })}><Icone n="mais" tam={15} />Novo usuário</button>} />
      <section className="card" aria-label="Caminho da aprovação"><header><div><h3>Por onde o orçamento passa</h3><p>Cada etapa entrega para a seguinte. Quem elabora não aprova. O Administrador cuida só dos acessos e fica fora do caminho.</p></div></header>
        <ol className="caminho">{CAMINHO.map((p) => { const gente = usuarios.filter((u) => u.perfil === p && !u.inativo); return <li key={p}><span className="cam-g">{gente.slice(0, 3).map((u) => <Avatar key={u.id} nome={u.nome} tam={40} />)}{gente.length > 1 && <em className="cam-mais">+{gente.length - 1}</em>}</span><b>{NOME_PERFIL[p]}</b><span>{PAPEL[p]}</span></li> })}</ol></section>
      <section className="card" aria-label="Pessoas"><header><div><h3>Pessoas</h3><p>{usuarios.filter((u) => !u.inativo).length} com acesso.</p></div></header>
        <div className="rolagem livre"><table className="tab empilha pessoas">
          <thead><tr><th>Pessoa</th><th>Perfil</th><th>Centros de custo</th><th>Telas</th>{agiu && <th>Última ação</th>}{admin && <th><span className="sr">Editar</span></th>}</tr></thead>
          <tbody>{[...usuarios].sort((x, y) => PERFIS.indexOf(x.perfil) - PERFIS.indexOf(y.perfil)).map((u) => { const ult = ultima(u.id); return (
            <tr key={u.id} className={u.inativo ? 'inativo' : ''}><td><span className="pes"><Avatar nome={u.nome} tam={34} /><b>{u.nome}</b></span></td><td data-r="Perfil">{NOME_PERFIL[u.perfil]}</td><td data-r="Centros de custo">{ccsDe(u)}</td><td data-r="Telas">{u.inativo ? 'Acesso encerrado' : `${NAV.filter((n) => n.acesso(u.perfil)).length} de ${NAV.length}`}</td>{agiu && <td data-r="Última ação">{ult ? dataHora(ult) : <span className="muted">sem registro</span>}</td>}
              {admin && <td><button className="btn peq" onClick={() => setEd(u)} aria-label={`Editar ${u.nome}`}>Editar</button></td>}</tr>) })}</tbody>
        </table></div></section>
      <Gaveta aberta={!!ed} aoFechar={() => setEd(null)} titulo={novo ? 'Novo usuário' : 'Editar usuário'}>
        {ed && <form className="meu-form" onSubmit={(e) => { e.preventDefault(); salvar(ed, novo ? 'Usuário criado.' : 'Usuário atualizado.') }}>
          <label className="campo"><span className="rotulo">Nome</span><input value={ed.nome} onChange={(e) => setEd({ ...ed, nome: e.target.value })} /></label>
          <label className="campo"><span className="rotulo">Perfil</span><Seletor value={ed.perfil} onChange={(e) => setEd({ ...ed, perfil: e.target.value as Perfil })}>{PERFIS.map((p) => <option key={p} value={p}>{NOME_PERFIL[p]}</option>)}</Seletor><small>{PAPEL[ed.perfil]}</small></label>
          {usaCC && <fieldset className="ccs"><legend>Centros de custo</legend>{CENTROS_DE_CUSTO.map((c) => <label key={c.cc} className="base"><input type="checkbox" checked={ed.ccs.includes(c.cc)} onChange={(e) => setEd({ ...ed, ccs: e.target.checked ? [...ed.ccs, c.cc].sort() : ed.ccs.filter((x) => x !== c.cc) })} />{c.cc} {c.nome}</label>)}</fieldset>}
          <div><h3 style={{ marginBottom: 8 }}>O que este perfil pode fazer</h3><Permissoes perfil={ed.perfil} /></div>
          <button className="btn prim" type="submit">{novo ? 'Criar usuário' : 'Salvar'}</button>
          {!novo && ed.id !== usuario.id && <button className="btn" type="button" onClick={() => salvar({ ...ed, inativo: !ed.inativo }, ed.inativo ? 'Acesso devolvido.' : 'Acesso encerrado.')}>{ed.inativo ? 'Devolver o acesso' : 'Encerrar o acesso'}</button>}
        </form>}
      </Gaveta>
    </>)
}

/** Gaveta aberta pela foto no topo: quem sou, o que posso e minhas preferências. */
export function MeuPerfil({ aberta, fechar }: { aberta: boolean; fechar: () => void }) {
  const { usuario, estado, tema, alternarTema, letrasGrandes, alternarLetras, telaInicial, definirTelaInicial } = useApp()
  const minhas = [...estado.auditoria].reverse().filter((r) => r.usuario === usuario.id)
  return (
    <Gaveta aberta={aberta} aoFechar={fechar} titulo="Meu perfil">
      <div className="eu"><Avatar nome={usuario.nome} tam={64} /><div><b>{usuario.nome}</b><span>{NOME_PERFIL[usuario.perfil]}</span><span className="muted">{ccsDe(usuario)}</span></div></div>
      <p>{PAPEL[usuario.perfil]}</p>
      <section><h3>Preferências</h3>
        <label className="campo"><span className="rotulo" style={{ minHeight: 0 }}>Tela que abre primeiro</span><Seletor value={telaInicial} onChange={(e) => definirTelaInicial(e.target.value as Tela)}>{NAV.filter((n) => n.acesso(usuario.perfil)).map((n) => <option key={n.id} value={n.id}>{n.rotulo}</option>)}</Seletor></label>
        <label className="base"><input type="checkbox" checked={tema === 'escuro'} onChange={alternarTema} />Tema escuro</label>
        <label className="base"><input type="checkbox" checked={letrasGrandes} onChange={alternarLetras} />Letras e botões maiores</label></section>
      <section><h3>O que você pode fazer</h3><Permissoes perfil={usuario.perfil} /></section>
      <section><h3>Suas últimas ações</h3>{minhas.length === 0 ? <p className="muted">Nenhuma alteração sua ainda.</p> : <ul className="hist">{minhas.slice(0, 5).map((r, i) => <li key={i}>{r.registro.split(':').slice(-1)[0]}<span>{dataHora(r.em)}</span></li>)}</ul>}</section>
    </Gaveta>)
}
