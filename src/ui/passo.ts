// Botões − e + dos campos de número (US-04). Tudo em unidades de exibição (por exemplo 4,5 para 4,5%).

/** Passo de um décimo da ordem de grandeza do valor (9,50 anda 0,10; 18.000 anda 1.000), nunca menor que a última casa exibida. */
export function passoPadrao(exibido: number, casas: number): number {
  const minimo = 10 ** -casas
  if (!Number.isFinite(exibido) || Math.abs(exibido) < minimo) return casas === 0 ? 1 : Math.max(minimo, 0.1)
  return Math.max(minimo, 10 ** (Math.floor(Math.log10(Math.abs(exibido))) - 1))
}

/** Soma o passo, arredonda na casa exibida (sem 0,30000000004) e respeita os limites. */
export function aplicarPasso(exibido: number, delta: number, casas: number, min?: number, max?: number): number {
  let v = Math.round((exibido + delta) * 10 ** casas) / 10 ** casas
  if (min !== undefined) v = Math.max(min, v)
  if (max !== undefined) v = Math.min(max, v)
  return v
}
