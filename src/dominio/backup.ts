// Backup e restauração do estado inteiro (RNF-08). A leitura valida tudo antes de devolver:
// um arquivo ruim nunca chega a substituir o que está guardado.
import { estadoValido } from './armazem'
import { calcularPlano } from './plano'
import type { Estado } from '../gestao/gestao'

const FORMATO = 'rotta-planejamento'
const VERSAO = 1

export function gerarBackup(estado: Estado, geradoEm: string): string {
  return JSON.stringify({ formato: FORMATO, versaoFormato: VERSAO, geradoEm, estado })
}

export function lerBackup(texto: string): { estado: Estado; geradoEm: string } {
  let o: unknown
  try { o = JSON.parse(texto) } catch { throw new Error('O arquivo não é um JSON válido.') }
  const b = o as { formato?: string; versaoFormato?: number; geradoEm?: string; estado?: unknown } | null
  if (!b || b.formato !== FORMATO) throw new Error('O arquivo não é um backup deste sistema.')
  if (b.versaoFormato !== VERSAO) throw new Error(`Versão de backup não suportada: ${b.versaoFormato}. Esta versão do sistema lê a versão ${VERSAO}.`)
  if (!estadoValido(b.estado)) throw new Error('O backup está corrompido ou incompleto (estado inválido).')
  for (const v of b.estado.versoes) {
    try { calcularPlano(v.premissas) } catch (e) { throw new Error(`A versão "${v.nome}" do backup não fecha um cálculo: ${(e as Error).message}`) }
  }
  return { estado: b.estado, geradoEm: String(b.geradoEm ?? '') }
}
