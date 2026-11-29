import { parse as mparse } from 'mathjs'
import nerdamer from 'nerdamer'

/* ------------------------------------------------------------------ */
/* normalização de entrada                                             */
/* ------------------------------------------------------------------ */

const WORD = [
  [/\bln\b/g, 'log'],
  [/\bsen\b/g, 'sin'],
  [/\btg\b/g, 'tan'],
  [/\barccos\b/g, 'acos'],
  [/\barcsen\b/g, 'asin'],
  [/\barctg\b/g, 'atan'],
]

/** Converte a sintaxe "de sala de aula" para a dos motores. */
export function normalize(src) {
  let s = String(src ?? '').trim()
  if (!s) return ''
  s = s.replace(/[πΠ]/g, 'pi').replace(/[·×]/g, '*').replace(/÷/g, '/')
  s = s.replace(/²/g, '^2').replace(/³/g, '^3').replace(/√/g, 'sqrt')
  s = s.replace(/(\d),(\d)/g, '$1.$2')
  for (const [re, to] of WORD) s = s.replace(re, to)
  return s
}

/** Só o que o nerdamer entende (ele não tem `**`, `|x|` nem `%`). */
function forCas(src) {
  return normalize(src).replace(/\*\*/g, '^')
}

/* ------------------------------------------------------------------ */
/* funções numéricas                                                   */
/* ------------------------------------------------------------------ */

export function parseFn(src) {
  const norm = normalize(src)
  if (!norm) return { ok: false, error: 'Escreva uma expressão, por exemplo sin(x).' }
  let node
  try {
    node = mparse(norm)
  } catch (err) {
    return { ok: false, error: prettyError(err.message) }
  }
  if (node.type === 'AssignmentNode' || node.type === 'FunctionAssignmentNode') {
    return { ok: false, error: 'Use apenas uma expressão em x, sem "=".' }
  }
  let code
  try {
    code = node.compile()
  } catch (err) {
    return { ok: false, error: prettyError(err.message) }
  }
  const fn = (x) => {
    try {
      const v = code.evaluate({ x })
      if (typeof v === 'number') return Number.isFinite(v) ? v : NaN
      if (v && typeof v.re === 'number') return Math.abs(v.im) < 1e-12 ? v.re : NaN
      return NaN
    } catch {
      return NaN
    }
  }
  const tex = safe(() => node.toTex({ parenthesis: 'auto' }), norm)

  // confere se a função responde em pelo menos um ponto
  let alive = false
  for (let i = 0; i <= 20; i++) {
    if (Number.isFinite(fn(i / 5))) { alive = true; break }
  }
  if (!alive) return { ok: false, error: 'A expressão não devolve valores reais em x.' }

  return { ok: true, src: norm, node, fn, tex }
}

function prettyError(msg) {
  const m = String(msg)
  if (/Undefined symbol (\w+)/.test(m)) {
    return `Símbolo desconhecido: ${m.match(/Undefined symbol (\w+)/)[1]}. Use x como variável.`
  }
  if (/Unexpected end of expression/.test(m)) return 'Expressão incompleta — confira os parênteses.'
  if (/Value expected/.test(m)) return 'Falta um número ou termo na expressão.'
  return m.replace(/^Error: /, '')
}

/** Lê "pi", "2pi", "-1/2", "3,5"... Aceita também expressões simples. */
export function parseNumber(src, fallback = NaN) {
  const s = normalize(src)
  if (!s) return fallback
  try {
    const v = mparse(s).compile().evaluate({})
    const n = typeof v === 'number' ? v : v && v.re
    return Number.isFinite(n) ? n : fallback
  } catch {
    return fallback
  }
}

/* ------------------------------------------------------------------ */
/* motor simbólico (nerdamer)                                          */
/* ------------------------------------------------------------------ */

function cas(expr) {
  return nerdamer(forCas(expr))
}

const TEX_FIX = [
  [/\\mathrm\{log\}/g, '\\ln'],
  [/\\ln\s*\\left\(/g, '\\ln\\left('],
]

function tex(e) {
  let t = safe(() => e.toTeX(), '')
  for (const [re, to] of TEX_FIX) t = t.replace(re, to)
  return t
}

export function derivative(src, order = 1) {
  const s = forCas(src)
  try {
    const args = order > 1 ? `${s},x,${order}` : `${s},x`
    const r = cas(`diff(${args})`)
    return { ok: true, text: r.toString(), tex: tex(r) }
  } catch (err) {
    return { ok: false, error: String(err.message || err) }
  }
}

export function antiderivative(src) {
  const s = forCas(src)
  try {
    const r = cas(`integrate(${s},x)`)
    const text = r.toString()
    const elementary = !/integrate\(/.test(text) && !/\bEi\b|Si\(|Ci\(|Li/.test(text)
    return { ok: true, text, tex: tex(r), elementary }
  } catch (err) {
    return { ok: false, error: String(err.message || err) }
  }
}

export function symbolicLimit(src, x0) {
  const s = forCas(src)
  try {
    const r = cas(`limit(${s},x,${x0})`)
    const text = r.toString()
    if (/limit\(/.test(text)) return { ok: false }
    return { ok: true, text, tex: tex(r) }
  } catch {
    return { ok: false }
  }
}

/** Raízes de uma expressão em x dentro de [lo, hi] (busca numérica). */
export function roots(src, lo, hi, samples = 3000) {
  const p = typeof src === 'function' ? { ok: true, fn: src } : parseFn(src)
  if (!p.ok) return []
  const f = p.fn
  const out = []
  const span = hi - lo
  let prevX = lo
  let prevY = f(lo)
  const consider = (x) => {
    if (!Number.isFinite(x)) return
    if (Math.abs(f(x)) > 1e-4) return
    if (out.some((r) => Math.abs(r - x) < 1e-7 * Math.max(1, span))) return
    out.push(x)
  }
  if (Number.isFinite(prevY) && Math.abs(prevY) < 1e-12) consider(lo)
  for (let i = 1; i <= samples; i++) {
    const x = lo + (span * i) / samples
    const y = f(x)
    if (Number.isFinite(y) && Number.isFinite(prevY) && Math.sign(y) !== Math.sign(prevY)) {
      consider(bisect(f, prevX, x))
    }
    prevX = x
    prevY = y
  }
  return out.sort((a, b) => a - b)
}

function bisect(f, lo, hi) {
  let flo = f(lo)
  for (let i = 0; i < 200; i++) {
    const m = (lo + hi) / 2
    const fm = f(m)
    if (!Number.isFinite(fm)) return NaN
    if (fm === 0 || hi - lo < 1e-14) return m
    if (Math.sign(fm) === Math.sign(flo)) { lo = m; flo = fm } else hi = m
  }
  return (lo + hi) / 2
}

/* ------------------------------------------------------------------ */
/* integração numérica                                                 */
/* ------------------------------------------------------------------ */

export function simpson(f, a, b, n = 2000) {
  if (!(b > a)) return 0
  if (n % 2) n++
  const h = (b - a) / n
  let s = 0
  const fa = f(a)
  const fb = f(b)
  if (!Number.isFinite(fa) || !Number.isFinite(fb)) return adaptive(f, a, b)
  for (let i = 1; i < n; i++) {
    const y = f(a + i * h)
    if (!Number.isFinite(y)) return adaptive(f, a, b)
    s += y * (i % 2 ? 4 : 2)
  }
  return (h / 3) * (fa + s + fb)
}

/** Simpson adaptativo — usado quando há pontos singulares. */
export function adaptive(f, a, b, eps = 1e-9, depth = 0) {
  const c = (a + b) / 2
  const fa = f(a), fb = f(b), fc = f(c)
  if (![fa, fb, fc].every(Number.isFinite)) {
    if (depth > 40) return 0
    return adaptive(f, a, c, eps, depth + 1) + adaptive(f, c, b, eps, depth + 1)
  }
  const S = ((b - a) / 6) * (fa + 4 * fc + fb)
  if (depth > 16) return S
  const d = (a + c) / 2, e = (c + b) / 2
  const S2 = ((c - a) / 6) * (fa + 4 * f(d) + fc) + ((b - c) / 6) * (fc + 4 * f(e) + fb)
  if (Math.abs(S2 - S) < 15 * eps) return S2 + (S2 - S) / 15
  return adaptive(f, a, c, eps / 2, depth + 1) + adaptive(f, c, b, eps / 2, depth + 1)
}

/** Somas de Riemann / trapézios. */
export function riemann(f, a, b, n, mode = 'left') {
  const h = (b - a) / n
  const rects = []
  let sum = 0
  for (let i = 0; i < n; i++) {
    const x0 = a + i * h
    const x1 = x0 + h
    let hgt
    let at
    if (mode === 'left') { at = x0; hgt = f(x0) }
    else if (mode === 'right') { at = x1; hgt = f(x1) }
    else if (mode === 'mid') { at = x0 + h / 2; hgt = f(at) }
    else if (mode === 'trap') { hgt = (f(x0) + f(x1)) / 2; at = x0 }
    else { hgt = (f(x0) + 4 * f((x0 + x1) / 2) + f(x1)) / 6; at = x0 }
    if (!Number.isFinite(hgt)) hgt = 0
    sum += hgt * h
    rects.push({ x0, x1, y: hgt, at, mode })
  }
  return { sum, rects, h }
}

/* ------------------------------------------------------------------ */
/* utilidades                                                          */
/* ------------------------------------------------------------------ */

export function safe(fn, fallback = null) {
  try { return fn() } catch { return fallback }
}

export function fmt(x, sig = 6) {
  if (x == null || Number.isNaN(x)) return '—'
  if (!Number.isFinite(x)) return x > 0 ? '+∞' : '−∞'
  if (Math.abs(x) < 1e-13) return '0'
  const ax = Math.abs(x)
  let out
  if (ax >= 1e6 || ax < 1e-4) {
    out = x.toExponential(3).replace('e+', 'e').replace('e', ' · 10^')
    return out.replace('.', ',')
  }
  out = Number(x.toPrecision(sig)).toString()
  return out.replace('.', ',')
}

export function fmtTex(x, sig = 5) {
  const s = fmt(x, sig)
  return s.replace(' · 10^', ' \\times 10^{') + (s.includes('10^{') ? '}' : '')
}

export function decimals(x) {
  if (!Number.isFinite(x)) return String(x)
  const s = Math.abs(x) < 1e-4 || Math.abs(x) >= 1e6 ? x.toExponential(2) : String(Number(x.toPrecision(4)))
  return s
}

/** Dicas de regras de derivação usadas pela expressão. */
export function rulesUsed(node) {
  const tags = new Set()
  const walk = (n) => {
    if (!n || typeof n !== 'object') return
    if (n.type === 'OperatorNode' && n.op === '/') {
      if (hasVar(n.args[1])) tags.add('quociente')
    }
    if (n.type === 'OperatorNode' && n.op === '*') {
      if (hasVar(n.args[0]) && hasVar(n.args[1])) tags.add('produto')
    }
    if (n.type === 'OperatorNode' && n.op === '^') {
      if (hasVar(n.args[1])) tags.add('potência logarítmica')
    }
    if (n.type === 'FunctionNode') {
      const arg = n.args[0]
      if (arg && hasVar(arg) && !(arg.type === 'SymbolNode')) tags.add('cadeia')
    }
    for (const key of ['args', 'content']) {
      const v = n[key]
      if (Array.isArray(v)) v.forEach(walk)
      else if (v && typeof v === 'object') walk(v)
    }
  }
  walk(node)
  if (tags.has('quociente')) tags.delete('cadeia')
  return [...tags]
}

function hasVar(n) {
  try { return n.toString().includes('x') } catch { return false }
}
