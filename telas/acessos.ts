// Acessos: quem entra, com qual perfil e em quais centros de custo. Só o Administrador vê, e ele não vê número nenhum.
import { CENTROS_DE_CUSTO, NOME_PERFIL, USUARIOS_DEMO } from '../src/dominio/usuarios'
import { dataHora } from '../src/analise/format'
import { salvarUsuario, type Perfil, type Usuario } from '../src/gestao/gestao'
import { tabelaHtml } from '../design-system/graficos'
import { ic } from '../design-system/icones'
import { campo, el, esc, folha, seletor, situacao } from '../design-system/pecas'
import type { App } from './app'
import { $, capa } from './blocos'
import { frase } from './regras'

const USA_CC = ['areas', 'gerencia']
export const sigla = (n: string) => n.split(' ').map((p) => p[0]).slice(0, 2).join('')
const FAZ: Record<Perfil, string> = { controladoria: 'Cadastra premissas, conduz as versões e carrega dados', areas: 'Lança equipe e contas dos seus centros', gerencia: 'Aprova ou devolve às áreas', diretoria: 'Aprova depois da Gerência', conselho: 'Dá a última aprovação do orçamento', administrador: 'Cuida dos acessos; não vê números' }

/** Os números que o perfil alcança, nas palavras da tela. */
const ve = (x: Usuario) => (x.perfil === 'administrador' ? 'só esta tela' : USA_CC.includes(x.perfil) ? `${x.perfil === 'gerencia' ? 'os demonstrativos e ' : ''}os custos de ${x.ccs.map((k) => CENTROS_DE_CUSTO.find((t) => t.cc === k)?.nome ?? k).join(', ') || 'nenhum centro'}` : 'todos os números')

export function telaAcessos(app: App, s: HTMLElement) {
  const todos = app.e.usuarios ?? USUARIOS_DEMO, ativos = todos.filter((x) => !x.inativo).length, ccs = CENTROS_DE_CUSTO.map((x) => x.cc)
  const abrir = (x?: Usuario) => {
    const novo = !x, a: Usuario = x ?? { id: `u${Math.max(0, ...todos.map((t) => Number(t.id.replace(/\D/g, '')) || 0)) + 1}`, nome: '', perfil: 'areas', ccs: [] }; let perfil = a.perfil
    const f = folha(novo ? 'Nova pessoa' : a.nome, '', app.raiz), c = f.lastElementChild!, nome = campo({ rotulo: 'Nome', valor: a.nome }), faz = el('<p class="t-rotulo t-2"></p>')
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
    const b = el<HTMLButtonElement>(`<button type="button" class="rm-bt">${ic('salvar', 18)}${a.inativo ? 'Devolver acesso' : 'Gravar'}</button>`), tira = el<HTMLButtonElement>('<button type="button" class="rm-bt perigo-leve">Tirar acesso</button>'), pe = el('<div class="linha"></div>')
    b.onclick = () => gravar(false); tira.onclick = () => gravar(true)
    pe.append(b, ...(novo || a.inativo || a.id === app.u.id ? [] : [tira])); c.append(nome.raiz, qual, marcas, erro, pe); mudou(); if (novo) nome.entrada.focus()
  }

  const topo = capa('Acessos', `${ativos} ${ativos === 1 ? 'pessoa' : 'pessoas'} com acesso`), mais = el<HTMLButtonElement>(`<button type="button" class="rm-bt">${ic('mais', 18)}Nova pessoa</button>`); mais.onclick = () => abrir(); $('.ctl', topo).append(mais)
  const lista = el(`<div class="rm-painel rm-cartao pessoas"><header><div><h3>Quem entra e o que faz?</h3><p class="resposta">Cada perfil vê só o que usa.</p></div></header><ul class="rm-lista solta">${todos.map((x) => `<li><button type="button" class="rm-linha" data-u="${esc(x.id)}"><span class="rm-icone grande sigla">${esc(sigla(x.nome))}</span><span class="nome">${esc(x.nome)}<small class="t-legenda t-2">${esc(NOME_PERFIL[x.perfil])}</small></span><span class="ve t-rotulo">${esc(FAZ[x.perfil])}<small class="t-legenda t-2">Vê ${esc(ve(x))}</small></span>${x.inativo ? situacao('bloqueado', 'Sem acesso') : ''}${ic('adiante', 16)}</button></li>`).join('')}</ul><p class="t-legenda t-2">Sem login nesta versão, a lista vale para a troca de pessoa no botão do topo.</p></div>`)
  lista.querySelectorAll<HTMLElement>('[data-u]').forEach((b) => { b.onclick = () => abrir(todos.find((x) => x.id === b.dataset.u)) })
  const regs = app.e.auditoria.filter((r) => r.registro.startsWith('usuario:')).reverse().slice(0, 50), de = (id: string) => todos.find((x) => x.id === id)?.nome ?? id
  const dois = el('<div class="g"></div>'); dois.append(lista, el(`<div class="rm-painel"><h2 class="t-destaque">Histórico</h2>${regs.length ? `<div class="rm-rola">${tabelaHtml({ cab: ['Quando', 'Quem mudou', 'Acesso de', 'Antes', 'Depois'], linhas: regs.map((r) => [dataHora(r.em), de(r.usuario), de(r.registro.split(':')[1]), r.anterior, r.novo]) }).replace('rm-tabela', 'rm-tabela textos empilha')}</div>` : '<p class="t-2" style="margin-top:8px">Nenhum acesso mudou até agora.</p>'}</div>`))
  s.append(topo, dois)
}
