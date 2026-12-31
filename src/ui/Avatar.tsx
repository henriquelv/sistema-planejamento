export function Avatar({ nome, tam = 34 }: { nome: string; tam?: number }) {
  const p = nome.trim().split(/\s+/)
  return <span className="avatar" aria-hidden="true" style={{ width: tam, height: tam, fontSize: tam * 0.37 }}>{(p[0]?.[0] ?? '?') + (p.length > 1 ? p[p.length - 1][0] : '')}</span>
}
