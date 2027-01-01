import { correlacao, embaralhar, holm, intervaloMedia, media, prever, regressao, sorteador, type Correlacao } from './estatistica'
import { HIPOTESES, indicador, type Hipotese } from './hipoteses'
import { PARAM } from './parametros'
import type { Historico } from './qualidade'

type Serie = (number | null)[]
/** Variação contra o mesmo mês do ano anterior (MD-04). Nula se faltar um dos dois meses. */
export const variacaoAnual = (s: Serie): Serie => s.map((v, i) => { const a = s[i - 12]; return i >= 12 && v !== null && a != null && a > 0 ? v / a - 1 : null })

/** Mudança de um mês para o outro: tira o embalo da série, que faria meses vizinhos contarem como provas separadas. */
const passo = (s: Serie): Serie => s.map((v, i) => { const a = s[i - 1]; return v !== null && a != null ? v - a : null })

/** Pares (origem no mês i − k, destino no mês i) com os dois valores presentes, só de [de, ate). */
function parear(x: Serie, y: Serie, k: number, de: number, ate: number) {
  const xs: number[] = [], ys: number[] = [], meses: number[] = []
  for (let i = Math.max(de, k); i < ate; i++) { const a = x[i - k], b = y[i]; if (a != null && b != null) { xs.push(a); ys.push(b); meses.push(i) } }
  return { xs, ys, meses }
}

export interface Previsao {
  /** Erro médio na previsão de 3 meses à frente, em % do valor real. */
  erroBase: number; erroSozinha: number; erroCruzada: number
  reducao: [number, number]; embaralhamentos: number; venceu: boolean
  meses: number[]; real: number[]; base: number[]; cruzada: number[]
}
export interface Relacao {
  hipotese: Hipotese; estado: 'aprovada' | 'reprovada' | 'insuficiente'
  frase: string; motivoEstado: string
  /** `r` da variação anual no treino; intervalo e p vêm da mudança mês a mês. */
  defasagem: number; treino: Correlacao | null; pAjustado: number | null; teste: number | null
  pontos: [number, number][]; previsao: Previsao | null
}

/** Compara a linha de base com a previsão que usa o outro setor, sempre com o que já era conhecido (MD-07). */
function preverCruzado(yBruto: Serie, x: Serie, y: Serie, rnd: () => number): Previsao | null {
  const h = PARAM.horizonte, n = y.length, corte = n - PARAM.mesesTeste
  type Caso = { i: number; propria: number; outro: number; alvo: number; antes: number }
  const casos: Caso[] = []
  for (let i = 12 + h; i < n; i++) { const p = y[i - h], o = x[i - h], a = y[i], v = yBruto[i - 12]; if (p != null && o != null && a != null && v != null) casos.push({ i, propria: p, outro: o, alvo: a, antes: v }) }
  // Só treina com alvos já conhecidos na data em que a primeira previsão do teste seria feita.
  const treino = casos.filter((c) => c.i < corte - h + 1), teste = casos.filter((c) => c.i >= corte)
  if (treino.length < 20 || teste.length < 8) return null
  const erro = (c: Caso, g: number) => Math.abs((c.antes * (1 + g)) / (c.antes * (1 + c.alvo)) - 1)
  const modelo = (outros: number[]) => { const b = regressao(treino.map((c, k) => [c.propria, outros[k]]), treino.map((c) => c.alvo)); return b && ((c: Caso) => prever(b, [c.propria, c.outro])) }
  const so = regressao(treino.map((c) => [c.propria]), treino.map((c) => c.alvo)), cruz = modelo(treino.map((c) => c.outro))
  if (!so || !cruz) return null
  const eBase = teste.map((c) => erro(c, c.propria)), eSo = teste.map((c) => erro(c, prever(so, [c.propria]))), eCruz = teste.map((c) => erro(c, cruz(c)))
  // O cruzamento precisa bater o melhor dos dois concorrentes que não usam o outro setor.
  const piso = media(eBase) <= media(eSo) ? eBase : eSo, reducao = intervaloMedia(piso.map((e, k) => e - eCruz[k]), PARAM.reamostragens, rnd), real = media(eCruz)
  let melhores = 0
  for (let v = 0; v < PARAM.embaralhamentos; v++) { const f = modelo(embaralhar(treino.map((c) => c.outro), rnd)); if (!f || real < media(teste.map((c) => erro(c, f(c))))) melhores++ }
  return {
    erroBase: media(eBase), erroSozinha: media(eSo), erroCruzada: real, reducao, embaralhamentos: melhores, venceu: reducao[0] > 0 && melhores >= PARAM.embaralhamentos * 0.95,
    meses: teste.map((c) => c.i), real: teste.map((c) => c.antes * (1 + c.alvo)), base: teste.map((c) => c.antes * (1 + c.propria)), cruzada: teste.map((c) => c.antes * (1 + cruz(c))),
  }
}

const dec = (v: number, c = 2) => v.toFixed(c).replace('.', ',').replace('-', '−')
const forca = (r: number) => (Math.abs(r) >= 0.7 ? 'forte' : Math.abs(r) >= 0.5 ? 'moderada' : 'leve')

export function medirRelacoes(h: Historico, hipoteses: Hipotese[] = HIPOTESES): Relacao[] {
  const rnd = sorteador(PARAM.semente)
  const testes: { h: number; k: number; c: Correlacao }[] = []
  const base = hipoteses.map((hip, idx) => {
    const a = h.series[hip.de] ?? [], b = h.series[hip.para] ?? [], total = Math.max(a.length, b.length), comuns = a.filter((v, i) => v != null && b[i] != null).length
    const x = variacaoAnual(a), y = variacaoAnual(b), corte = total - PARAM.mesesTeste
    if (comuns >= PARAM.minimoMeses) for (let k = 0; k <= PARAM.defasagemMax; k++) { const p = parear(passo(x), passo(y), k, 12, corte), c = correlacao(p.xs, p.ys); if (c) testes.push({ h: idx, k, c }) }
    return { hip, a, b, x, y, total, corte, comuns }
  })
  const ajustados = holm(testes.map((t) => t.c.p))
  return base.map(({ hip, b, x, y, total, corte, comuns }, idx): Relacao => {
    const de = indicador(hip.de), para = indicador(hip.para), vazio = { hipotese: hip, defasagem: 0, treino: null, pAjustado: null, teste: null, pontos: [], previsao: null }
    if (comuns < PARAM.minimoMeses) { const falta = PARAM.minimoMeses - comuns; return { ...vazio, estado: 'insuficiente', frase: `Base insuficiente para ${de.nome} e ${para.nome}.`, motivoEstado: `Há ${comuns} meses com os dois indicadores; o mínimo é ${PARAM.minimoMeses}. ${falta === 1 ? 'Falta 1' : `Faltam ${falta}`}.` } }
    const meus = testes.map((t, i) => ({ ...t, p: ajustados[i] })).filter((t) => t.h === idx).sort((m, n) => Math.abs(n.c.r) - Math.abs(m.c.r))
    if (!meus.length) return { ...vazio, estado: 'reprovada', frase: `${de.nome} ou ${para.nome} não varia no período.`, motivoEstado: 'Sem variação não há relação a medir.' }
    const { k, c: prova, p } = meus[0], dentro = parear(x, y, k, 12, corte), nivel = correlacao(dentro.xs, dentro.ys), c = { ...prova, r: nivel?.r ?? 0, postos: nivel?.postos ?? 0 }, tudo = parear(x, y, k, 12, total), t = parear(x, y, k, corte, total), teste = correlacao(t.xs, t.ys)?.r ?? null
    const motivo = Math.abs(c.r) < PARAM.rMinimo ? 'A ligação é fraca demais.' : (c.de <= 0 && c.ate >= 0) || Math.sign(prova.r) !== Math.sign(c.r) ? 'As duas séries não mudam juntas de um mês para o outro.' : p >= PARAM.pMaximo ? 'Pode ser acaso, considerando quantos pares foram testados.' : teste === null || Math.sign(teste) !== Math.sign(c.r) ? 'Não se repetiu nos últimos 12 meses.' : ''
    const quando = k === 0 ? 'no mesmo mês' : `${k} ${k === 1 ? 'mês' : 'meses'} depois`
    return {
      hipotese: hip, estado: motivo ? 'reprovada' : 'aprovada', defasagem: k, treino: c, pAjustado: p, teste, pontos: tudo.xs.map((v, i) => [v, tudo.ys[i]]),
      frase: motivo ? (Math.abs(c.r) >= 0.5 ? `${de.nome} e ${para.nome} andam parecidos em 12 meses, mas a ligação não se confirma.` : `${de.nome} não ajuda a explicar ${para.nome}.`) : k === 0 && c.r > 0 ? `${de.nome} e ${para.nome} sobem no mesmo mês.` : `Alta em ${de.nome}, ${c.r > 0 ? 'alta' : 'queda'} em ${para.nome} ${quando}.`,
      motivoEstado: motivo || `Ligação ${forca(c.r)}: ${dec(Math.abs(c.r))} de 1 em todo o período e ${dec(Math.abs(teste!))} nos últimos 12 meses.`, previsao: motivo ? null : preverCruzado(b, x, y, rnd),
    }
  })
}
