// Avaliador de fórmulas de indicadores (RF-34, RF-40). Analisador recursivo próprio:
// só aceita números, nomes de variáveis, + - * / e parênteses. Nunca usa eval, então um
// texto digitado pelo usuário não consegue executar código. Divisão por zero dá nulo.

type Tok = { t: 'num'; v: number } | { t: 'id'; v: string } | { t: 'op'; v: string }

function tokenizar(src: string): Tok[] {
  const out: Tok[] = []
  let i = 0
  while (i < src.length) {
    const c = src[i]
    if (/\s/.test(c)) { i++; continue }
    const num = /^\d+(?:[.,]\d+)?/.exec(src.slice(i))
    if (num) { out.push({ t: 'num', v: Number(num[0].replace(',', '.')) }); i += num[0].length; continue }
    const id = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i))
    if (id) { out.push({ t: 'id', v: id[0] }); i += id[0].length; continue }
    if ('+-*/()'.includes(c)) { out.push({ t: 'op', v: c }); i++; continue }
    throw new SyntaxError(`caractere não permitido na fórmula: "${c}"`)
  }
  return out
}

export function variaveisDe(expr: string): string[] {
  return [...new Set(tokenizar(expr).filter((t): t is Extract<Tok, { t: 'id' }> => t.t === 'id').map((t) => t.v))]
}

export function avaliarFormula(expr: string, vars: Record<string, number>): number | null {
  const toks = tokenizar(expr)
  if (toks.length === 0) throw new SyntaxError('a fórmula está vazia')
  let p = 0
  const ve = (o: string) => { const t = toks[p]; return t?.t === 'op' && t.v === o }
  const expressao = (): number | null => {
    let a = termo()
    while (ve('+') || ve('-')) {
      const op = (toks[p++] as { v: string }).v
      const b = termo()
      a = a === null || b === null ? null : op === '+' ? a + b : a - b
    }
    return a
  }
  const termo = (): number | null => {
    let a = fator()
    while (ve('*') || ve('/')) {
      const op = (toks[p++] as { v: string }).v
      const b = fator()
      a = a === null || b === null ? null : op === '*' ? a * b : b === 0 ? null : a / b
    }
    return a
  }
  const fator = (): number | null => {
    const t = toks[p]
    if (!t) throw new SyntaxError('a fórmula termina antes do esperado')
    if (t.t === 'op' && t.v === '-') { p++; const x = fator(); return x === null ? null : -x }
    if (t.t === 'op' && t.v === '(') {
      p++
      const x = expressao()
      if (!ve(')')) throw new SyntaxError('falta fechar o parêntese')
      p++
      return x
    }
    if (t.t === 'num') { p++; return t.v }
    if (t.t === 'id') {
      p++
      if (!Object.hasOwn(vars, t.v)) throw new RangeError(`variável desconhecida: ${t.v}`)
      return vars[t.v]
    }
    throw new SyntaxError(`símbolo inesperado: ${t.v}`)
  }
  const r = expressao()
  if (p < toks.length) throw new SyntaxError('a fórmula tem texto sobrando depois da expressão')
  return r === null || !Number.isFinite(r) ? null : r
}
