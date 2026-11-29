import { Plot } from '../plot.js'
import { parseFn, roots, simpson, adaptive } from '../expr.js'
import { card, kpi, fmt, math, table, esc, segment, bindSegment, callout } from '../ui.js'

export function mount(host) {
  let ctx = null
  let axis = 'x'
  let g = null
  let plot = null
  let solid = null
  let canvas = null

  host.innerHTML = `<div class="grid">
    ${card({
      title: 'Área entre curvas',
      span: 'c7',
      actions: `<div class="field" style="min-width:150px"><label for="gfn">g(x)</label><input id="gfn" class="input input-mono" value="x^2" spellcheck="false"></div>`,
      body: `<div id="area-plot"></div><div class="kpis" id="area-kpis" style="margin-top:12px"></div>
             <div class="note" style="margin-top:10px">A área usa |f − g| trecho a trecho; a coluna ∫(f − g) guarda o sinal para mostrar quem está por cima.</div>`,
      foot: `<div class="legend"><span class="lf"><i></i>f(x)</span><span class="lg"><i></i>g(x)</span></div><span id="area-note" style="margin-left:auto"></span>`,
    })}
    ${card({
      title: 'Sólido de revolução',
      span: 'c5',
      actions: `<div id="axis-seg">${segment([{ value: 'x', label: 'eixo x' }, { value: 'y', label: 'eixo y' }], axis)}</div>`,
      body: `<div class="viewport" id="vp"><canvas id="cv"></canvas><span class="viewport-hint">arraste para girar · scroll para zoom</span></div>
             <div class="kpis" id="vol-kpis" style="margin-top:12px"></div>`,
      foot: `<span id="vol-formula" class="math"></span>`,
    })}
    ${card({
      title: 'Intervalos de integração',
      sub: 'onde f e g se cruzam',
      span: 'c12',
      body: `<div id="area-table"></div>`,
    })}
  </div>`

  plot = new Plot(host.querySelector('#area-plot'), { height: 320, includeZero: true, label: 'área entre duas curvas' })
  canvas = host.querySelector('#cv')
  let solidPromise = null
  const ensureSolid = () =>
    (solidPromise ||= import('../solid3d.js').then((m) => {
      solid = m.createSolidView(canvas, host.querySelector('#vp'))
      return solid
    }))

  const gInput = host.querySelector('#gfn')
  gInput.value = localStorage.getItem('calc.g') || 'x^2'
  gInput.addEventListener('input', () => {
    localStorage.setItem('calc.g', gInput.value)
    clearTimeout(gInput._t)
    gInput._t = setTimeout(() => { g = parseFn(gInput.value); draw() }, 300)
  })
  bindSegment(host, (v) => { axis = v; drawSolid() })

  function draw() {
    if (!ctx) return
    g = parseFn(gInput.value)
    if (!g.ok) {
      host.querySelector('#area-note').textContent = 'g(x) inválida'
      return
    }
    host.querySelector('#area-note').textContent = ''

    const X = roots((x) => ctx.fn(x) - g.fn(x), ctx.a, ctx.b, 3000)
    const cuts = [ctx.a, ...X, ctx.b]
    let total = 0
    const rows = []
    for (let i = 0; i < cuts.length - 1; i++) {
      const lo = cuts[i]
      const hi = cuts[i + 1]
      if (!(hi - lo > 1e-9)) continue
      const v = simpson((x) => ctx.fn(x) - g.fn(x), lo, hi, 1000)
      const val = Number.isFinite(v) ? v : adaptive((x) => ctx.fn(x) - g.fn(x), lo, hi)
      total += Math.abs(val)
      rows.push({
        lo,
        hi,
        val,
        area: Math.abs(val),
        who: ctx.fn((lo + hi) / 2) >= g.fn((lo + hi) / 2) ? 'f acima' : 'g acima',
      })
    }

    const pad = ctx.span * 0.18
    plot.setOptions({
      curves: [
        { fn: ctx.fn, color: 'var(--c1)', label: 'f(x)', width: 2.3 },
        { fn: g.fn, color: 'var(--c2)', label: 'g(x)', width: 2.1, dash: '7 4' },
      ],
      bands: rows.map((r) => ({ top: ctx.fn, bottom: g.fn, x1: r.lo, x2: r.hi, color: 'var(--c4)', opacity: 0.16 })),
      markers: X.map((x) => ({ x, y: ctx.fn(x), color: 'var(--c4)', label: fmt(x, 3), dy: -11 })),
      vlines: [],
      x0: ctx.a - pad,
      x1: ctx.b + pad,
      y0: null,
      y1: null,
    })

    host.querySelector('#area-kpis').innerHTML =
      kpi('área total', fmt(total, 7), 'good') +
      kpi('intersecções', String(X.length), 'info') +
      kpi('∫ (f − g) dx', fmt(total === 0 ? 0 : rows.reduce((s, r) => s + r.val, 0), 6))

    host.querySelector('#area-table').innerHTML = table(
      ['trecho', 'quem está acima', '∫ (f − g) dx', 'área'],
      rows.map((r) => [
        { text: `[${fmt(r.lo, 4)}; ${fmt(r.hi, 4)}]`, cls: 'n' },
        { text: r.who, cls: r.who === 'f acima' ? 'good' : 'warn' },
        { text: fmt(r.val, 6), cls: 'n' },
        { text: fmt(r.area, 6), cls: 'n' },
      ])
    )
    drawSolid()
  }

  function volume() {
    if (axis === 'x') {
      const v = simpson((x) => Math.PI * ctx.fn(x) ** 2, ctx.a, ctx.b, 3000)
      return { v: Number.isFinite(v) ? v : adaptive((x) => Math.PI * ctx.fn(x) ** 2, ctx.a, ctx.b), formula: 'V = \\pi\\int_a^b [f(x)]^2\\,dx' }
    }
    const v = simpson((x) => 2 * Math.PI * x * ctx.fn(x), ctx.a, ctx.b, 3000)
    return { v: Number.isFinite(v) ? v : adaptive((x) => 2 * Math.PI * x * ctx.fn(x), ctx.a, ctx.b), formula: 'V = 2\\pi\\int_a^b x\\,f(x)\\,dx' }
  }

  function drawSolid() {
    if (!ctx) return
    const vol = volume()
    host.querySelector('#vol-kpis').innerHTML =
      kpi('volume', fmt(vol.v, 7), 'good') +
      kpi('raio máximo', fmt(maxAbs(ctx)), '') +
      kpi('altura máxima', fmt(maxH(ctx)), '')
    host.querySelector('#vol-formula').innerHTML = math(vol.formula)
    const snapshot = { f: ctx.fn, a: ctx.a, b: ctx.b, axis }
    ensureSolid()
      .then((s) => s.render(snapshot))
      .catch((err) => {
        host.querySelector('#vol-kpis').innerHTML = callout(`Não foi possível montar o sólido: ${esc(err.message)}`, 'bad')
      })
  }

  return {
    activate() {
      if (!ctx) return
      requestAnimationFrame(() => { if (ctx) drawSolid() })
    },
    update(next) {
      ctx = next
      g = null
      draw()
    },
  }
}

function maxAbs(ctx) {
  let m = 0
  for (let i = 0; i <= 200; i++) m = Math.max(m, Math.abs(ctx.fn(ctx.a + (ctx.span * i) / 200)))
  return m
}
function maxH(ctx) {
  let m = 0
  for (let i = 0; i <= 200; i++) m = Math.max(m, ctx.fn(ctx.a + (ctx.span * i) / 200))
  return m
}
