import { Plot } from '../plot.js'
import { derivative, parseFn, simpson, roots, adaptive } from '../expr.js'
import { card, kpi, fmt, esc, table } from '../ui.js'

export function mount(host) {
  let plot = null
  let ctx = null
  const on = { d: true, F: true, shade: true }
  let hover = null

  host.innerHTML = `<div class="grid">
    ${card({
      title: 'Plano cartesiano',
      sub: 'role para dar zoom · arraste para mover',
      span: 'c8',
      actions: `<div class="toggles" id="tog">
        <button class="toggle" type="button" data-k="f" aria-pressed="true"><i></i>f(x)</button>
        <button class="toggle" type="button" data-k="d" aria-pressed="true"><i></i>f′(x)</button>
        <button class="toggle" type="button" data-k="F" aria-pressed="true" title="primitiva com F(a)=0"><i></i>F(x)</button>
        <button class="toggle" type="button" data-k="shade" aria-pressed="true"><i></i>área</button>
      </div>`,
      body: `<div id="plot-main"></div>`,
      foot: `<div class="legend"><span class="lf"><i></i>f(x)</span><span class="ld"><i></i>f′(x)</span><span class="li"><i></i>F(x)</span></div>
             <span style="margin-left:auto">x₀ = cursor</span>`,
    })}
    ${card({
      title: 'Leitura do intervalo',
      sub: '[a, b]',
      span: 'c4',
      body: `<div class="kpis" id="kpis"></div>
             <div class="subhead">pontos notáveis</div>
             <div id="marks"></div>`,
    })}
    ${card({
      title: 'Resumo',
      span: 'c4',
      body: `<div id="summary"></div>`,
    })}
    ${card({
      title: 'Tabela de valores',
      sub: '11 pontos igualmente espaçados',
      span: 'c8',
      body: `<div id="vals"></div>`,
    })}
  </div>`

  plot = new Plot(host.querySelector('#plot-main'), { height: 340, includeZero: false, label: 'gráfico de f, f′ e F' })

  host.querySelector('#tog').addEventListener('click', (ev) => {
    const btn = ev.target.closest('button[data-k]')
    if (!btn) return
    on[btn.dataset.k] = !on[btn.dataset.k]
    btn.setAttribute('aria-pressed', String(on[btn.dataset.k]))
    if (on.F && !on.d) {
      on.d = true
      host.querySelector('button[data-k="d"]').setAttribute('aria-pressed', 'true')
    }
    draw()
  })

  function buildCurves() {
    if (!ctx) return []
    const pad = ctx.span * 0.22
    const curves = [{ fn: ctx.fn, color: 'var(--c1)', label: 'f(x)', width: 2.4 }]

    const d = derivative(ctx.src)
    const dp = d.ok ? parseFn(d.text) : null
    const dfn = dp?.ok ? dp.fn : (x) => {
      const h = Math.max(1e-6, Math.abs(x) * 1e-6)
      return (ctx.fn(x + h) - ctx.fn(x - h)) / (2 * h)
    }
    if (on.d) curves.push({ fn: dfn, color: 'var(--c3)', label: 'f′(x)', width: 1.9, dash: '6 5' })

    if (on.F) {
      const N = 1600
      const xs = []
      const acc = [0]
      const a = ctx.a
      const h = ctx.span / N
      for (let i = 0; i <= N; i++) {
        const x = a + i * h
        xs.push(x)
        if (i > 0) acc.push(acc[i - 1] + ((ctx.fn(xs[i - 1]) + ctx.fn(x)) / 2) * h)
      }
      const F = (x) => {
        if (x <= a) return 0
        if (x >= ctx.b) return acc[N]
        const t = ((x - a) / ctx.span) * N
        const i = Math.floor(t)
        const fr = t - i
        return acc[i] * (1 - fr) + acc[Math.min(N, i + 1)] * fr
      }
      curves.push({ fn: F, color: 'var(--c4)', label: 'F(x)', width: 1.9 })
    }
    return { curves, x0: ctx.a - pad, x1: ctx.b + pad, pad }
  }

  function draw() {
    if (!ctx) return
    const { curves, x0, x1 } = buildCurves()
    const bands = on.shade
      ? [{ top: ctx.fn, x1: ctx.a, x2: ctx.b, color: 'var(--c1)', opacity: 0.14 }]
      : []
    plot.setOptions({
      curves,
      bands,
      bars: [],
      vlines: [
        { x: ctx.a, label: 'a', color: 'var(--c2)' },
        { x: ctx.b, label: 'b', color: 'var(--c2)' },
      ],
      markers: [],
      x0,
      x1,
      y0: null,
      y1: null,
    })
  }

  function insights() {
    const { fn, a, b, span } = ctx
    const exact = simpson(fn, a, b, 2000)
    const integral = Number.isFinite(exact) ? exact : adaptive(fn, a, b)
    const zero = roots(fn, a, b)
    const N = 800
    let max = -Infinity, min = Infinity, xmax = a, xmin = a, sum = 0
    for (let i = 0; i <= N; i++) {
      const x = a + (span * i) / N
      const y = fn(x)
      if (!Number.isFinite(y)) continue
      sum += y
      if (y > max) { max = y; xmax = x }
      if (y < min) { min = y; xmin = x }
    }
    return { integral, zero, max, min, xmax, xmin, mean: sum / (N + 1) }
  }

  host.querySelector('#kpis').dataset.ready = '1'

  function renderSide() {
    if (!ctx) return
    const r = insights()
    host.querySelector('#kpis').innerHTML =
      kpi('∫ₐᵇ f(x) dx', fmt(r.integral, 6), 'info') +
      kpi('f(a)', fmt(ctx.fn(ctx.a), 5)) +
      kpi('f(b)', fmt(ctx.fn(ctx.b), 5)) +
      kpi('média no intervalo', fmt(r.mean, 5), '', 'valor médio de f')

    const rows = []
    for (const z of r.zero.slice(0, 6)) rows.push(['raiz', `x = ${fmt(z)}`, { text: `f = ${fmt(ctx.fn(z), 3)}`, cls: 'good' }])
    if (Number.isFinite(r.max)) rows.push(['máximo', `x = ${fmt(r.xmax)}`, { text: fmt(r.max, 5), cls: 'good' }])
    if (Number.isFinite(r.min)) rows.push(['mínimo', `x = ${fmt(r.xmin)}`, { text: fmt(r.min, 5), cls: 'bad' }])
    rows.push(['extremos', `${r.zero.length} raiz(es) no intervalo`, ''])
    host.querySelector('#marks').innerHTML = table(['tipo', 'onde', 'valor'], rows.map((r2) => [r2[0], { text: r2[1], cls: 'n' }, r2[2]]))

    host.querySelector('#summary').innerHTML = `
      <div class="kpis">
        ${kpi('Δx = b − a', fmt(ctx.span, 6))}
        ${kpi('taxa média', fmt((ctx.fn(ctx.b) - ctx.fn(ctx.a)) / ctx.span, 5), '', 'f(b)−f(a) sobre Δx')}
      </div>
      <div class="subhead">se o sinal de f muda</div>
      <p class="note">A integral soma <strong>com sinal</strong>: trechos abaixo do eixo contam negativo. Use a aba Área para medir a área geométrica.</p>`

    const rowsV = []
    const dsrc = derivative(ctx.src)
    const dparsed = dsrc.ok ? parseFn(dsrc.text) : null
    for (let i = 0; i <= 10; i++) {
      const x = ctx.a + (ctx.span * i) / 10
      const y = ctx.fn(x)
      const dy = dparsed?.ok ? dparsed.fn(x) : NaN
      rowsV.push([{ text: fmt(x), cls: 'n' }, { text: fmt(y, 5), cls: 'n' }, { text: fmt(dy, 5), cls: 'n' }])
    }
    host.querySelector('#vals').innerHTML = table(['x', 'f(x)', 'f′(x)'], rowsV)
  }

  return {
    activate() {
      if (ctx) { draw(); }
    },
    update(next) {
      ctx = next
      draw()
      renderSide()
    },
  }
}
