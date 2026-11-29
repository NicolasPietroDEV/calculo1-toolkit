import { Plot } from '../plot.js'
import { derivative, parseFn, roots, simpson } from '../expr.js'
import { card, kpi, fmt, math, table, esc, tnum } from '../ui.js'

export function mount(host) {
  let ctx = null
  let x0 = null
  let plot = null
  let cache = null

  host.innerHTML = `<div class="grid">
    ${card({
      title: 'Derivadas sucessivas',
      sub: 'resultado simbólico',
      span: 'c6',
      body: `<div id="sym"></div>
             <div class="subhead">f′ em pontos do intervalo</div>
             <div id="sym-pts"></div>
             <div class="note" style="margin-top:10px">f″ &gt; 0 indica concavidade para cima; onde f′ troca de sinal aparecem máximos e mínimos locais.</div>`,
      foot: `<div class="tags" id="rules"></div>`,
    })}
    ${card({
      title: 'Reta tangente',
      span: 'c6',
      actions: `<div class="field field-num"><label for="x0">x₀</label><input id="x0" class="input input-mono" value="1.5" spellcheck="false"></div>`,
      body: `<div class="kpis" id="tang-kpis"></div>
             <div class="subhead">equação</div>
             <div id="tang-eq" class="big-math"></div>
             <div class="subhead">gráfico</div>
             <div id="tang-plot"></div>`,
    })}
    ${card({
      title: 'Análise no intervalo',
      sub: 'crescimento, extremos e concavidade',
      span: 'c12',
      body: `<div class="split">
               <div><div class="subhead" style="margin-top:0">pontos críticos de f′</div><div id="crit"></div></div>
               <div><div class="subhead" style="margin-top:0">inflexão (f″ = 0)</div><div id="inflect"></div></div>
             </div>
             <div class="subhead">sinal de f′</div>
             <div id="sign"></div>`,
    })}
  </div>`

  plot = new Plot(host.querySelector('#tang-plot'), { height: 250, includeZero: false, label: 'função e reta tangente' })

  const input = host.querySelector('#x0')
  input.addEventListener('input', () => {
    const v = parseFloat(input.value.replace(',', '.'))
    if (Number.isFinite(v)) { x0 = v; drawTangent() }
  })

  function analyse() {
    if (cache) return cache
    const d1 = derivative(ctx.src, 1)
    const d2 = derivative(ctx.src, 2)
    const d3 = derivative(ctx.src, 3)
    const p1 = d1.ok ? parseFn(d1.text) : null
    const p2 = d2.ok ? parseFn(d2.text) : null
    const p3 = d3.ok ? parseFn(d3.text) : null
    const f1 = p1?.ok ? p1.fn : (x) => {
      const h = 1e-6
      return (ctx.fn(x + h) - ctx.fn(x - h)) / (2 * h)
    }
    const f2 = p2?.ok ? p2.fn : (x) => {
      const h = 1e-4
      return (ctx.fn(x + h) - 2 * ctx.fn(x) + ctx.fn(x - h)) / (h * h)
    }
    const crit = roots(f1, ctx.a, ctx.b, 4000).map((x) => {
      const eps = Math.max(1e-4, Math.abs(x) * 1e-4)
      const left = f1(x - eps)
      const right = f1(x + eps)
      let tipo = 'ponto de sela'
      if (left > 0 && right < 0) tipo = 'máximo local'
      else if (left < 0 && right > 0) tipo = 'mínimo local'
      return { x, y: ctx.fn(x), tipo, d2: f2(x) }
    })
    const infl = roots(f2, ctx.a, ctx.b, 4000).filter((x) => {
      const eps = Math.max(1e-4, Math.abs(x) * 1e-4)
      return Math.sign(f2(x - eps)) !== Math.sign(f2(x + eps))
    })
    cache = { d1, d2, d3, f1, f2, p3, crit, infl }
    return cache
  }

  function renderSymbolic(a) {
    const items = [
      ['f(x)', ctx.tex],
      ['f′(x)', a.d1.ok ? a.d1.tex : null],
      ['f″(x)', a.d2.ok ? a.d2.tex : null],
      ['f‴(x)', a.d3.ok ? a.d3.tex : null],
    ]
    host.querySelector('#sym').innerHTML = items
      .filter(([, t]) => t)
      .map(([name, t]) => `<div class="sublabel">${esc(name)}</div><div class="math big-math">${math(t)}</div>`)
      .join('')

    const pts = [ctx.a, (ctx.a + ctx.b) / 2, ctx.b]
    host.querySelector('#sym-pts').innerHTML = table(
      ['x', 'f(x)', 'f′(x)'],
      pts.map((x) => [
        { text: fmt(x), cls: 'n' },
        { text: fmt(ctx.fn(x), 5), cls: 'n' },
        { text: fmt(a.f1(x), 5), cls: 'n' },
      ])
    )

    const rules = ctx.rules
    host.querySelector('#rules').innerHTML = rules.length
      ? rules.map((r) => `<span class="tag" data-kind="${esc(r)}">${esc(labelRule(r))}</span>`).join('')
      : `<span class="tag">regras básicas</span>`
  }

  function drawTangent() {
    if (!ctx) return
    const a = analyse()
    if (x0 == null) x0 = (ctx.a + ctx.b) / 2
    x0 = Math.min(ctx.b, Math.max(ctx.a, x0))
    const y0 = ctx.fn(x0)
    const m = a.f1(x0)
    const eq = `y = ${tnum(y0)} + ${tnum(m)}\\,(x - ${tnum(x0)})`
    host.querySelector('#tang-kpis').innerHTML =
      kpi('f(x₀)', fmt(y0, 6)) +
      kpi('f′(x₀)', fmt(m, 6), m > 0 ? 'good' : m < 0 ? 'bad' : '') +
      kpi('f″(x₀)', fmt(a.f2(x0), 5), '', a.f2(x0) > 0 ? 'concavidade ↑' : a.f2(x0) < 0 ? 'concavidade ↓' : '')
    host.querySelector('#tang-eq').innerHTML = math(eq)

    const pad = ctx.span * 0.2
    plot.setOptions({
      curves: [
        { fn: ctx.fn, color: 'var(--c1)', label: 'f(x)', width: 2.4 },
        { fn: (x) => y0 + m * (x - x0), color: 'var(--c2)', label: 'tangente', width: 1.8, dash: '7 5' },
      ],
      vlines: [{ x: x0, label: 'x₀', color: 'var(--c2)' }],
      markers: [{ x: x0, y: y0, color: 'var(--c2)', label: `(${fmt(x0, 4)}; ${fmt(y0, 4)})`, dy: -12 }],
      x0: ctx.a - pad,
      x1: ctx.b + pad,
      y0: null,
      y1: null,
    })
  }

  function renderAnalysis(a) {
    host.querySelector('#crit').innerHTML = table(
      ['x', 'f(x)', 'classificação', 'f″'],
      a.crit.map((c) => [
        { text: fmt(c.x), cls: 'n' },
        { text: fmt(c.y, 5), cls: 'n' },
        { text: c.tipo, cls: c.tipo.startsWith('máx') ? 'good' : c.tipo.startsWith('mín') ? 'bad' : 'warn' },
        { text: fmt(c.d2, 4), cls: 'n' },
      ])
    )
    host.querySelector('#inflect').innerHTML = a.infl.length
      ? table(['x', 'f(x)'], a.infl.map((x) => [{ text: fmt(x), cls: 'n' }, { text: fmt(ctx.fn(x), 5), cls: 'n' }]))
      : `<div class="empty">f″ não troca de sinal no intervalo</div>`

    const cuts = [ctx.a, ...a.crit.map((c) => c.x), ctx.b]
    const segs = []
    for (let i = 0; i < cuts.length - 1; i++) {
      const m = (cuts[i] + cuts[i + 1]) / 2
      const s = a.f1(m)
      segs.push(`<div><span class="${s > 0 ? 'up' : 'down'}">${s > 0 ? '↗ crescente' : '↘ decrescente'}</span><small>${fmt(cuts[i], 3)} → ${fmt(cuts[i + 1], 3)}</small></div>`)
    }
    host.querySelector('#sign').innerHTML = `<div class="sign">${segs.join('')}</div>`
  }

  return {
    activate() {
      if (ctx) { drawTangent() }
    },
    update(next) {
      ctx = next
      cache = null
      if (x0 == null) x0 = (ctx.a + ctx.b) / 2
      input.value = String(Number(x0.toFixed(4)))
      const a = analyse()
      renderSymbolic(a)
      renderAnalysis(a)
      drawTangent()
    },
  }
}



function labelRule(r) {
  return { produto: 'regra do produto', quociente: 'regra do quociente', cadeia: 'regra da cadeia', 'potência logarítmica': 'derivada logarítmica' }[r] || r
}
