// Armazenamento do estado do planejamento. IndexedDB no navegador (sem o limite pequeno do
// localStorage e sem bloquear a tela); em memória nos testes. A carga nunca derruba o app.
import type { Estado } from '../gestao/gestao'

export interface Armazem {
  ler(): Promise<Estado | null>
  gravar(e: Estado): Promise<void>
}

const DATA = /^\d{4}-\d{2}-\d{2}$/

/** Forma mínima que o aplicativo exige. Dado fora disso é descartado em vez de quebrar a tela. */
export function estadoValido(x: unknown): x is Estado {
  if (!x || typeof x !== 'object') return false
  const e = x as Partial<Estado>
  if (!Array.isArray(e.versoes) || e.versoes.length === 0) return false
  if (!e.versoes.every((v) => v && typeof v.id === 'string' && typeof v.nome === 'string' && Number.isInteger(v.ano) && typeof v.situacao === 'string' && v.premissas && typeof v.premissas === 'object' && Number.isInteger(v.premissas.anoInicial))) return false
  return !!e.calendario && DATA.test(e.calendario.inicio) && DATA.test(e.calendario.fim)
    && Array.isArray(e.aprovacoes) && Array.isArray(e.auditoria) && Array.isArray(e.comentarios)
}

export function armazemMemoria(inicial: Estado | null = null): Armazem {
  let guardado = inicial
  return { ler: async () => guardado, gravar: async (e) => { guardado = structuredClone(e) } }
}

export function armazemIndexedDB(banco = 'rotta-planejamento', chave = 'estado'): Armazem {
  const abrir = () => new Promise<IDBDatabase>((ok, erro) => {
    const r = indexedDB.open(banco, 1)
    r.onupgradeneeded = () => r.result.createObjectStore('kv')
    r.onsuccess = () => ok(r.result)
    r.onerror = () => erro(r.error ?? new Error('IndexedDB indisponível'))
  })
  const pedir = <T,>(db: IDBDatabase, modo: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>) =>
    new Promise<T>((ok, erro) => {
      const t = db.transaction('kv', modo)
      const r = f(t.objectStore('kv'))
      t.oncomplete = () => ok(r.result)
      t.onerror = () => erro(t.error ?? new Error('falha ao acessar o IndexedDB'))
      t.onabort = () => erro(t.error ?? new Error('operação cancelada no IndexedDB'))
    })
  return {
    async ler() { const db = await abrir(); try { return ((await pedir(db, 'readonly', (s) => s.get(chave))) as Estado | undefined) ?? null } finally { db.close() } },
    async gravar(e) { const db = await abrir(); try { await pedir(db, 'readwrite', (s) => s.put(e, chave)) } finally { db.close() } },
  }
}

/**
 * Ordem de carga: armazém, depois o estado antigo do localStorage (migração, gravado no armazém),
 * depois os dados de demonstração. Qualquer falha ou dado inválido passa para a próxima fonte.
 */
export async function carregarEstado(armazem: Armazem, legado: () => unknown, padrao: () => Estado): Promise<Estado> {
  try {
    const g = await armazem.ler()
    if (estadoValido(g)) return g
  } catch { /* armazém indisponível: tenta a próxima fonte */ }
  try {
    const antigo = legado()
    if (estadoValido(antigo)) { await armazem.gravar(antigo).catch(() => undefined); return antigo }
  } catch { /* estado antigo ilegível */ }
  return padrao()
}

/** Junta alterações seguidas em uma só gravação, com o último estado. `descarregar` grava o que estiver pendente. */
export function gravarComPausa(armazem: Armazem, ms = 400, aoFalhar: (e: unknown) => void = () => undefined) {
  let timer: ReturnType<typeof setTimeout> | null = null
  let pendente: Estado | null = null
  const gravar = async () => {
    timer = null
    const e = pendente
    pendente = null
    if (e) { try { await armazem.gravar(e) } catch (err) { aoFalhar(err) } }
  }
  return {
    agendar(e: Estado) { pendente = e; if (timer) clearTimeout(timer); timer = setTimeout(gravar, ms) },
    async descarregar() { if (timer) clearTimeout(timer); await gravar() },
  }
}
