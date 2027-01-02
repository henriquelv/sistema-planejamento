// Acessos: quem entra, com qual perfil e em quais centros de custo. Só o Administrador vê, e ele não vê número nenhum.
import { CENTROS_DE_CUSTO, NOME_PERFIL, USUARIOS_DEMO } from '../src/dominio/usuarios'
import { dataHora } from '../src/analise/format'
import { pode, salvarUsuario, type Perfil, type Usuario } from '../src/gestao/gestao'
import { tabelaHtml } from '../design-system/graficos'
import { ic } from '../design-system/icones'
import { campo, el, esc, folha, seletor, situacao } from '../design-system/pecas'
import type { App } from './app'
import { $, capa } from './blocos'
import { abasDe, frase } from './regras'
import './conferir.css'

const USA_CC = ['areas', 'gerencia']
export const sigla = (n: string) => n.split(' ').map((p) => p[0]).slice(0, 2).join('')
const FAZ: Record<Perfil, string> = { controladoria: 'Cadastra premissas, conduz as versões e carrega dados', areas: 'Lança equipe e contas dos seus centros', gerencia: 'Aprova ou devolve às áreas', diretoria: 'Aprova depois da Gerência', conselho: 'Dá a última aprovação do orçamento', administrador: 'Cuida dos acessos; não vê números' }

const COLUNAS = ['Painel', 'Resultado', 'Custos', 'Premissas', 'Aprovar', 'Acessos']
/** O que o perfil alcança, coluna por coluna, pelas mesmas regras que montam as abas e liberam a aprovação. */
export const acessosDe = (p: Perfil) => { const abas = abasDe(p).map((a) => a.v as string); return COLUNAS.map((n) => (n === 'Aprovar' ? pode(p, 'aprovar') : abas.includes(n.toLowerCase()))) }
/** Na ordem da aprovação; quem não aprova vem depois. */
const ORDEM: Perfil[] = ['areas', 'gerencia', 'diretoria', 'conselho', 'controladoria', 'administrador']
const nomeCC = (k: string) => CENTROS_DE_CUSTO.find((t) => t.cc === k)?.nome ?? k
const centros = (x: Usuario) => (x.perfil === 'administrador' ? [] : USA_CC.includes(x.perfil) ? x.ccs.map(nomeCC) : ['Todos os centros'])

export function telaAcessos(app: App, s: HTMLElement) {
  const todos = app.e.usuarios ?? USUARIOS_DEMO, ativos = todos.filter((x) => !x.inativo).length, ccs = CENTROS_DE_CUSTO.map((x) => x.cc)
  const abrir = (x?: Usuario) => {
    const novo = !x, a: Usuario = x ?? { id: `u${Math.max(0, ...todos.map((t) => Number(t.id.replace(/\D/g, '')) || 0)) + 1}`, nome: '', perfil: 'areas', ccs: [] }; let perfil = a.perfil
    const f = folha(novo ? 'Nova pessoa' : a.nome, '', app.raiz), c = f.lastElementChild!, pe = el('<div class="conf-pe"></div>'), nome = campo({ rotulo: 'Nome', valor: a.nome }), faz = el('<p class="t-rotulo t-2"></p>')
    const marcas = el(`<fieldset class="marcas"><legend class="t-rotulo">Centros de custo</legend>${CENTROS_DE_CUSTO.map((k) => `<button type="button" class="rm-bt neutro pequeno" data-cc="${k.cc}" aria-pressed="${a.ccs.includes(k.cc)}">${ic('certo', 16)}${k.cc} ${esc(k.nome)}</button>`).join('')}</fieldset>`), erro = el('<p class="erro-folha" role="alert" hidden></p>')
    marcas.onclick = (e) => { const b = (e.target as Element).closest('button'); b?.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')) }
    const mudou = () => { marcas.hidden = !USA_CC.includes(perfil); faz.textContent = FAZ[perfil] }
    const qual = el('<div class="rm-campo"><span class="t-rotulo">Perfil</span></div>'); qual.append(seletor({ rotulo: 'Perfil', valor: perfil, opcoes: Object.entries(NOME_PERFIL).map(([v, n]) => ({ v, nome: n })), aoMudar: (v) => { perfil = v as Perfil; mudou() } }), faz)
    const gravar = (inativo: boolean) => {
      try {
        const q: Usuario = { ...a, nome: nome.texto(), perfil, ccs: [...marcas.querySelectorAll<HTMLElement>('[aria-pressed="true"]')].map((b) => b.dataset.cc!), ...(inativo ? { inativo: true } : { inativo: undefined }) }
        const antes = app.e.usuarios, e = salvarUsuario(app.e, todos, q, app.u, { agora: app.agora(), ccsExistentes: ccs }); f.close()
        app.gravar(e, { recado: inativo ? `${q.nome} ficou sem acesso.` : `Acesso de ${q.nome.trim()} gravado.`, desfazer: () => ({ ...app.e, usuarios: antes, auditoria: [...app.e.auditoria, { em: app.agora(), usuario: app.u.id, registro: `usuario:${q.id}`, anterior: '', novo: 'mudança desfeita' }] }) })
      } catch (x) { erro.hidden = false; erro.innerHTML = ic('recusado', 16) + esc(frase(x)) }
    }
    const b = el<HTMLButtonElement>(`<button type="button" class="rm-bt">${ic('salvar', 18)}${a.inativo ? 'Devolver acesso' : 'Gravar'}</button>`), tira = el<HTMLButtonElement>('<button type="button" class="rm-bt perigo-leve">Tirar acesso</button>')
    b.onclick = () => gravar(false); tira.onclick = () => gravar(true)
    pe.append(b, ...(novo || a.inativo || a.id === app.u.id ? [] : [tira])); c.append(nome.raiz, qual, marcas); pe.prepend(erro); f.append(pe); mudou(); if (novo) nome.entrada.focus()
  }

  const topo = capa('Acessos', `${ativos} ${ativos === 1 ? 'pessoa' : 'pessoas'} com acesso`), mais = el<HTMLButtonElement>(`<button type="button" class="rm-bt">${ic('mais', 18)}Nova pessoa</button>`); mais.onclick = () => abrir(); $('.ctl', topo).append(mais)
  const marca = (tem: boolean, i: number) => `<span class="conf-marca${tem ? ' tem' : ''}"><i aria-hidden="true">${tem ? ic('certo', 16) : ''}</i><small aria-hidden="true">${COLUNAS[i]}</small><span class="so-leitor">${COLUNAS[i]}: ${tem ? 'sim' : 'não'}. </span></span>`
  const pessoa = (x: Usuario) => `<li><button type="button" class="rm-linha" data-u="${esc(x.id)}"><span class="conf-quem"><span class="rm-icone grande sigla">${esc(sigla(x.nome))}</span><span><span>${esc(x.nome)}</span>${x.inativo ? situacao('bloqueado', 'Sem acesso') : ''}</span></span>${acessosDe(x.perfil).map((t, i) => marca(t && !x.inativo, i)).join('')}<span class="conf-chips">${centros(x).map((n) => `<span class="conf-chip">${esc(n)}</span>`).join('')}</span></button></li>`
  const grupos = ORDEM.map((p) => ({ p, q: todos.filter((x) => x.perfil === p) })).filter((g) => g.q.length)
  const lista = el(`<div class="rm-painel pessoas"><div class="conf-acesso-cab" aria-hidden="true"><span>Pessoa</span>${COLUNAS.map((n) => `<span>${n}</span>`).join('')}<span>Centros de custo</span></div>${grupos.map((g) => `<h2 class="conf-grupo">${esc(NOME_PERFIL[g.p])}<b>${g.q.filter((x) => !x.inativo).length}</b></h2><ul class="rm-lista solta">${g.q.map(pessoa).join('')}</ul>`).join('')}</div>`)
  lista.querySelectorAll<HTMLElement>('[data-u]').forEach((b) => { b.onclick = () => abrir(todos.find((x) => x.id === b.dataset.u)) })
  const regs = app.e.auditoria.filter((r) => r.registro.startsWith('usuario:')).reverse().slice(0, 50), de = (id: string) => todos.find((x) => x.id === id)?.nome ?? id
  s.append(topo, lista)
  if (regs.length) s.append(el(`<div class="rm-painel"><h2 class="t-destaque">Histórico</h2><div class="rm-rola conf-rola">${tabelaHtml({ cab: ['Quando', 'Quem mudou', 'Acesso de', 'Antes', 'Depois'], linhas: regs.map((r) => [dataHora(r.em), de(r.usuario), de(r.registro.split(':')[1]), r.anterior, r.novo]) }).replace('rm-tabela', 'rm-tabela textos conf-tab empilha')}</div></div>`))
}
