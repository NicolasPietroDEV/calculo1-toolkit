import { Plot } from '../plot.js'
import { parseFn, symbolicLimit, adaptive } from '../expr.js'
import { card, kpi, fmt, math, table, esc, callout, tnum } from '../ui.js'

export function mount(host) {
  let ctx = null
  let x0 = null
  let plot = null

  host.innerHTML = `<div class="grid">
    ${card({
      title: 'Limite no ponto',
      span: 'c5',
      actions: `<div class="field field-num"><label for="lim-x0">x₀</label><input id="lim-x0" class="input input-mono" value="0" spellcheck="false"></div>`,
      body: `<div id="lim-sym" class="big-math"></div><div class="kpis" id="lim-kpis" style="margin-top:12px"></div><div id="lim-verdict" style="margin-top:12px"></div>`,
    })}
    ${card({
      title: 'Aproximação numérica',
      sub: 'h → 0',
      span: 'c7',
      body: `<div id="lim-table"></div>`,
    })}
    ${card({
      title: 'Vizinhança de x₀',
      span: 'c7',
      body: `<div id="lim-plot"></div>`,
    })}
    ${card({
      title: 'Comportamento no infinito',
      span: 'c5',
      body: `<div id="lim-inf"></div>`,
    })}
  </div>`

  plot = new Plot(host.querySelector('#lim-plot'), { height: 300, includeZero: false, label: 'comportamento perto do ponto' })
  const input = host.querySelector('#lim-x0')
  input.addEventListener('input', () => {
    const v = parseFloat(input.value.replace(',', '.'))
    if (Number.isFinite(v)) { x0 = v; draw() }
  })

  function numericLimit() {
    const fx0 = ctx.fn(x0)
    const eps = []
    const leftRows = []
    const rightRows = []
    let lval = fx0
    let rval = fx0
    for (let k = 1; k <= 8; k++) {
      const h = Math.pow(10, -k) * Math.max(1, Math.abs(x0))
      const lx = x0 - h
      const rx = x0 + h
      const lf = ctx.fn(lx)
      const rf = ctx.fn(rx)
      leftRows.push([{ text: fmt(lx, 8), cls: 'n' }, { text: fmt(lf, 7), cls: 'n' }])
      rightRows.push([{ text: fmt(rx, 8), cls: 'n' }, { text: fmt(rf, 7), cls: 'n' }])
      if (Number.isFinite(lf)) lval = lf
      if (Number.isFinite(rf)) rval = rf
      eps.push({ h, lf, rf })
    }
    const snap = (v) => (Number.isFinite(v) && Math.abs(v) < 1e-7 ? 0 : v)
    const blow = (v) => (Number.isFinite(v) && Math.abs(v) > 1e6 ? Math.sign(v) * Infinity : v)
    return {
      leftRows,
      rightRows,
      lval: blow(snap(lval)),
      rval: blow(snap(rval)),
      fx0: Number.isFinite(fx0) && Math.abs(fx0) > 1e6 ? Math.sign(fx0) * Infinity : fx0,
      eps,
    }
  }

  function draw() {
    if (!ctx) return
    const sym = symbolicLimit(ctx.src, x0)
    const num = numericLimit()

    host.querySelector('#lim-sym').innerHTML = sym.ok
      ? math(`\\lim_{x \\to ${tnum(x0)}} ${ctx.tex} ${limitValue(sym)}`)
      : math(`\\lim_{x \\to ${tnum(x0)}} ${ctx.tex} \\;=\\; ?`)

    const eps = 1e-4 * Math.max(1, Math.abs(num.lval))
    const agrees = Number.isFinite(num.lval) && Number.isFinite(num.rval) && Math.abs(num.lval - num.rval) <= eps
    const cont = agrees && Number.isFinite(num.fx0) && Math.abs(num.lval - num.fx0) <= 1e-6 * Math.max(1, Math.abs(num.fx0))

    host.querySelector('#lim-kpis').innerHTML =
      kpi('limite pela esquerda', fmt(num.lval, 6), 'info') +
      kpi('limite pela direita', fmt(num.rval, 6), 'info') +
      kpi('f(x₀)', Number.isFinite(num.fx0) ? fmt(num.fx0, 6) : 'não definido',
        Number.isFinite(num.fx0) ? '' : 'bad')

    let verdict
    if (!Number.isFinite(num.lval) || !Number.isFinite(num.rval)) {
      const both = num.lval === num.rval
      verdict = both
        ? callout(`Ambos os lados crescem sem limite: <strong>limite = ${fmt(num.lval)}</strong>. O limite não é um número real.`, 'bad')
        : callout(`Um lado diverge (<strong>${fmt(num.lval)}</strong>) e o outro tende a <strong>${fmt(num.rval)}</strong>: o limite não existe.`, 'bad')
    } else if (!agrees) {
      verdict = callout(
        `Os limites laterais não coincidem (<strong>${fmt(num.lval)}</strong> e <strong>${fmt(num.rval)}</strong>): o limite não existe.` +
          (Number.isFinite(num.lval) && !Number.isFinite(num.rval) ? ' Um dos lados explode.' : ''),
        'bad'
      )
    } else if (!Number.isFinite(num.fx0)) {
      verdict = callout(`O limite existe e vale <strong>${fmt(num.lval)}</strong>, mas f não está definida em x₀: descontinuidade removível (buraco).`, 'warn')
    } else if (!cont) {
      verdict = callout(`O limite vale <strong>${fmt(num.lval)}</strong>, mas f(x₀) = <strong>${fmt(num.fx0)}</strong>: descontinuidade.`, 'warn')
    } else {
      verdict = callout(`f é contínua em x₀: limite = f(x₀) = <strong>${fmt(num.fx0)}</strong>.`, 'good')
    }
    host.querySelector('#lim-verdict').innerHTML = verdict

    const rows = []
    for (let i = 0; i < num.leftRows.length; i++) {
      const h = Math.pow(10, -(i + 1))
      rows.push([
        { text: `10${'⁻¹²³⁴⁵⁶⁷⁸'[i]}`, cls: 'n' },
        num.leftRows[i][0],
        num.leftRows[i][1],
        num.rightRows[i][1],
      ])
    }
    host.querySelector('#lim-table').innerHTML = table(['h', 'x₀ − h', 'f(x₀ − h)', 'f(x₀ + h)'], rows)

    const pad = Math.max(1e-2, Math.abs(x0) * 0.02 + 1e-2)
    plot.setOptions({
      curves: [{ fn: ctx.fn, color: 'var(--c1)', label: 'f(x)', width: 2.4 }],
      vlines: [{ x: x0, label: 'x₀', color: 'var(--c2)' }],
      markers: Number.isFinite(num.fx0)
        ? [{ x: x0, y: num.fx0, color: 'var(--c2)', hollow: true }]
        : [],
      x0: x0 - pad * 6,
      x1: x0 + pad * 6,
      y0: null,
      y1: null,
    })

    const inf = symbolicLimit(ctx.src, 'Infinity')
    const infn = symbolicLimit(ctx.src, '-Infinity')
    host.querySelector('#lim-inf').innerHTML = `
      <div class="rules">
        <div class="rule"><span class="name">x → +∞</span><div class="math">${math(inf.ok ? inf.tex : '\\text{não existe}')}</div></div>
        <div class="rule"><span class="name">x → −∞</span><div class="math">${math(infn.ok ? infn.tex : '\\text{não existe}')}</div></div>
      </div>
      <div class="subhead">assíntotas horizontais</div>
      ${asymText(inf, infn)}`
  }

  return {
    activate() { if (ctx) draw() },
    update(next) {
      ctx = next
      if (x0 == null || !Number.isFinite(x0) || x0 < ctx.a - ctx.span || x0 > ctx.b + ctx.span) x0 = (ctx.a + ctx.b) / 2
      input.value = String(Number(x0.toFixed(4)))
      draw()
    },
  }
}

function limitValue(sym) {
  const raw = String(sym.text || '')
  if (/^-?\d+$/.test(raw)) return `= ${tnum(Number(raw))}`
  if (/^-?\d*\.\d{5,}$/.test(raw)) return `\\approx ${tnum(Number(raw), 6)}`
  return `= ${sym.tex}`
}

function asymText(a, b) {
  const finite = [
    ...new Set(
      [a, b]
        .filter((v) => v.ok && v.text !== 'Infinity' && v.text !== '-Infinity' && Number.isFinite(Number(v.text)))
        .map((v) => Number(v.text))
    ),
  ]
  if (!finite.length) return `<p class="note">sem assíntota horizontal detectada.</p>`
  return `<p class="note">${finite
    .map((v) => `y = <strong>${fmt(v)}</strong>`)
    .join(' e ')} ${finite.length > 1 ? 'são assíntotas horizontais' : 'é assíntota horizontal'}.</p>`
}


