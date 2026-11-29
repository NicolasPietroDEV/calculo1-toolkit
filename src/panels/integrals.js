import { Plot } from '../plot.js'
import { antiderivative, derivative, parseFn, simpson, adaptive, riemann } from '../expr.js'
import { card, kpi, fmt, math, table, esc, segment, bindSegment, tnum } from '../ui.js'

const METHODS = [
  { value: 'left', label: 'esquerda' },
  { value: 'right', label: 'direita' },
  { value: 'mid', label: 'ponto médio' },
  { value: 'trap', label: 'trapézios' },
  { value: 'simpson', label: 'Simpson' },
]

export function mount(host) {
  let ctx = null
  let n = 8
  let method = 'left'
  let cache = null
  let plot = null

  host.innerHTML = `<div class="grid">
    ${card({
      title: 'Primitiva',
      sub: 'integral indefinida',
      span: 'c6',
      body: `<div id="anti" class="big-math"></div><div id="anti-ver"></div>`,
      foot: `<span id="anti-badge"></span>
             <span class="note" style="margin-left:auto">válida no domínio real de f</span>`,
    })}
    ${card({
      title: 'Integral definida',
      sub: 'Teorema Fundamental do Cálculo',
      span: 'c6',
      body: `<div id="def" class="big-math"></div><div class="kpis" id="def-kpis"></div>`,
    })}
    ${card({
      title: 'Somas de Riemann',
      span: 'c12',
      actions: `<div id="seg">${segment(METHODS, method)}</div>
        <div class="slider"><label for="n" class="field-label">n</label><input id="n" type="range" min="1" max="120" step="1" value="8"><span class="range-val" id="nval">8</span></div>`,
      body: `<div class="split">
               <div><div id="riem-plot"></div></div>
               <div>
                 <div class="kpis" id="riem-kpis"></div>
                 <div class="subhead">erro absoluto</div>
                 <div id="riem-err" class="math"></div>
                 <div class="subhead">expressão da soma</div>
                 <div id="riem-sum" class="math"></div>
                 <div id="riem-table" style="margin-top:12px"></div>
               </div>
             </div>`,
    })}
  </div>`

  plot = new Plot(host.querySelector('#riem-plot'), { height: 320, includeZero: true, label: 'soma de Riemann' })

  bindSegment(host, (v) => { method = v; draw() })
  const slider = host.querySelector('#n')
  slider.addEventListener('input', () => {
    n = Number(slider.value)
    host.querySelector('#nval').textContent = String(n)
    draw()
  })

  function prep() {
    if (cache) return cache
    const anti = antiderivative(ctx.src)
    let F = null
    let exact = null
    if (anti.ok) {
      const p = parseFn(anti.text)
      if (p.ok) {
        F = p.fn
        const fb = F(ctx.b)
        const fa = F(ctx.a)
        if (Number.isFinite(fb) && Number.isFinite(fa)) exact = fb - fa
        // confere se F realmente deriva para f
        const d = derivative(anti.text)
        const p2 = d.ok ? parseFn(d.text) : null
        if (p2?.ok) {
          let worst = 0
          for (const t of [0.21, 0.47, 0.73]) {
            const x = ctx.a + ctx.span * t
            const lhs = p2.fn(x)
            const rhs = ctx.fn(x)
            if (Number.isFinite(lhs) && Number.isFinite(rhs)) worst = Math.max(worst, Math.abs(lhs - rhs) / Math.max(1, Math.abs(rhs)))
          }
          anti.check = worst
        } else {
          anti.check = null
        }
      } else anti.check = null
    } else anti.check = null
    const singular = hasPole(ctx.fn, ctx.a, ctx.b)
    const num = simpson(ctx.fn, ctx.a, ctx.b, 4000)
    cache = { anti, F, exact, singular, num: Number.isFinite(num) ? num : adaptive(ctx.fn, ctx.a, ctx.b) }
    return cache
  }

  function render() {
    if (!ctx) return
    const c = prep()

    const hasAnti = c.anti.ok && !/integrate\(/.test(String(c.anti.text || ''))
    host.querySelector('#anti').innerHTML = hasAnti
      ? math(`\\int ${ctx.tex}\\,dx = ${c.anti.tex} + C`)
      : `<div class="empty">Sem primitiva elementar para esta função — use a integral definida numérica abaixo.</div>`
    host.querySelector('#anti-badge').innerHTML = hasAnti
      ? `<span class="tag" data-kind="${c.anti.elementary ? 'potência logarítmica' : 'cadeia'}">${c.anti.elementary ? 'primitiva elementar' : 'forma especial (erf/série)'}</span>
         <span class="sub">${c.anti.check != null ? `verificação F′ ≈ f (erro ${fmt(c.anti.check * 100, 2)}%)` : 'sem verificação automática'}</span>`
      : `<span class="tag">sem forma fechada</span>`

    const exactTxt = c.exact != null ? fmt(c.exact, 8) : '—'
    const diff = c.exact != null ? Math.abs(c.exact - c.num) : null
    host.querySelector('#def').innerHTML = math(
      `\\int_{${tnum(ctx.a)}}^{${tnum(ctx.b)}} ${ctx.tex}\\,dx = F(${tnum(ctx.b)}) - F(${tnum(ctx.a)}) \\approx ${tnum(c.num)}`
    )
    host.querySelector('#def-kpis').innerHTML =
      kpi('F(b) − F(a)', exactTxt, 'good') +
      kpi('Simpson (numérico)', fmt(c.num, 8), 'info') +
      kpi('|diferença|', diff == null ? '—' : fmt(diff, 3), diff != null && diff < 1e-6 ? 'good' : 'warn') +
      (c.singular
        ? `<dl class="kpi" data-tone="bad"><dt>atenção</dt><dd style="font-size:12px;line-height:1.4;font-family:var(--sans)">f tem descontinuidade em [a, b]: a integral é imprópria e o valor numérico pode não convergir.</dd></dl>`
        : '')

    draw()
  }

  function draw() {
    if (!ctx) return
    const c = prep()
    const r = riemann(ctx.fn, ctx.a, ctx.b, n, method)
    const target = c.exact ?? c.num
    const err = Math.abs(r.sum - target)

    const bars = r.rects.map((rc) => ({
      x0: rc.x0,
      x1: rc.x1,
      y: rc.y,
      color: rc.y >= 0 ? 'var(--c5)' : 'var(--red)',
      opacity: 0.2,
    }))
    const pad = ctx.span * 0.14
    plot.setOptions({
      curves: [{ fn: ctx.fn, color: 'var(--c1)', label: 'f(x)', width: 2.2 }],
      bars,
      bands: [],
      vlines: [],
      markers: [],
      x0: ctx.a - pad,
      x1: ctx.b + pad,
      y0: null,
      y1: null,
    })

    host.querySelector('#riem-kpis').innerHTML =
      kpi('soma', fmt(r.sum, 8), 'info') +
      kpi('valor de referência', fmt(target, 8)) +
      kpi('n', String(n)) +
      kpi('Δx', fmt(r.h, 5))

    host.querySelector('#riem-err').innerHTML = math(
      `\\left|\\,S_{${n}} - \\int_a^b f \\,\\right| = ${tnum(err)}` + (target ? ` \\quad (${fmt((err / Math.abs(target)) * 100, 2)}\\,\\%)` : '')
    )

    const meth = {
      left: 'f(x_i)',
      right: 'f(x_{i+1})',
      mid: 'f\\left(\\tfrac{x_i+x_{i+1}}{2}\\right)',
      trap: '\\tfrac{f(x_i)+f(x_{i+1})}{2}',
      simpson: '\\tfrac{f(x_i)+4f(m_i)+f(x_{i+1})}{6}',
    }[method]
    host.querySelector('#riem-sum').innerHTML =
      math(`\\Delta x = \\frac{b-a}{n} = \\frac{${tnum(ctx.span)}}{${n}} = ${tnum(r.h)}`) +
      math(`S_{${n}} = \\sum_{i=0}^{${n - 1}} ${meth}\\,\\Delta x`)

    if (n <= 9) {
      const rows = r.rects.map((rc, i) => [
        { text: String(i), cls: 'n' },
        { text: fmt(rc.x0), cls: 'n' },
        { text: fmt(rc.x1), cls: 'n' },
        { text: fmt(rc.y, 5), cls: 'n' },
      ])
      host.querySelector('#riem-table').innerHTML = table(['i', 'xᵢ', 'xᵢ₊₁', 'altura'], rows)
    } else {
      host.querySelector('#riem-table').innerHTML = `<div class="empty">tabela oculta com n > 9</div>`
    }
  }

  return {
    activate() { if (ctx) draw() },
    update(next) {
      ctx = next
      cache = null
      render()
    },
  }
}

/** Detecta descontinuidade (polo) dentro do intervalo: |f| grande trocando de sinal. */
function hasPole(f, a, b, N = 6000) {
  const dx = (b - a) / N
  let prev = f(a)
  for (let i = 1; i <= N; i++) {
    const y = f(a + dx * i)
    if (!Number.isFinite(y)) return true
    if (Number.isFinite(prev) && Math.abs(y) > 1e3 && Math.abs(prev) > 1e3 && Math.sign(y) !== Math.sign(prev)) return true
    prev = y
  }
  return false
}
