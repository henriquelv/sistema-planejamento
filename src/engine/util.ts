// Utilidades de data no formato AAAA-MM, compartilhadas pelos módulos.
const FORMATO = /^(\d{4})-(0[1-9]|1[0-2])$/

export function indiceDoMes(anoMes: string, anoInicial: number): number {
  const m = FORMATO.exec(anoMes)
  if (!m) throw new RangeError(`data inválida: ${anoMes} (use AAAA-MM)`)
  return (Number(m[1]) - anoInicial) * 12 + Number(m[2]) - 1
}

export function exigirAnoMes(anoMes: string) {
  if (!FORMATO.test(anoMes)) throw new RangeError(`data inválida: ${anoMes} (use AAAA-MM)`)
}
