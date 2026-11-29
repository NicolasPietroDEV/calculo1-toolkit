/* Gráfico SVG com séries, faixas, retângulos e leitura de valores. */

const SVGNS = 'http://www.w3.org/2000/svg'

const css = (v, fb) => (v ? `var(${v}, ${fb})` : fb)

export class Plot {
  constructor(host, opts = {}) {
    this.host = host
    this.host.classList.add('plot-host')
    this.opts = opts
    this.view = null
    this.w = 640
    this.h = opts.height || 320
    this.el = document.createElement('div')
    this.el.className = 'plot'
    this.svg = document.createElementNS(SVGNS, 'svg')
    this.tip = document.createElement('div')
    this.tip.className = 'plot-tip'
    this.tip.hidden = true
    this.el.append(this.svg, this.tip)
    host.append(this.el)
    this.ro = new ResizeObserver(() => this.render())
    this.ro.observe(host)
    this.bind()
  }

  setOptions(opts) {
    this.opts = { ...this.opts, ...opts }
    this.view = null
    this.render()
  }

  destroy() {
    this.ro.disconnect()
    this.el.remove()
  }

  /* ------------------------------ domínio ------------------------------ */

  sampleX() {
    const o = this.opts
    const a = o.x0 ?? 0
    const b = o.x1 ?? 1
    return [a, b]
  }

  computeDomain() {
    const o = this.opts
    let [x0, x1] = this.sampleX()
    if (!(x1 > x0)) x1 = x0 + 1
    const N = 480
    const ys = []
    for (const c of o.curves || []) {
      for (let i = 0; i <= N; i++) {
        const y = c.fn(x0 + ((x1 - x0) * i) / N)
        if (Number.isFinite(y)) ys.push(y)
      }
    }
    for (const b of o.bands || []) {
      for (let i = 0; i <= 80; i++) {
        const x = (b.x1 ?? x0) + ((b.x2 ?? x1) - (b.x1 ?? x0)) * (i / 80)
        const y = b.top(x)
        if (Number.isFinite(y)) ys.push(y)
      }
    }
    let lo = o.y0, hi = o.y1
    if (lo == null || hi == null) {
      ys.sort((p, q) => p - q)
      const q = (p) => ys[Math.min(ys.length - 1, Math.max(0, Math.floor(ys.length * p)))]
      let ymin = ys.length ? q(0.01) : -1
      let ymax = ys.length ? q(0.99) : 1
      if (o.includeZero !== false) { ymin = Math.min(ymin, 0); ymax = Math.max(ymax, 0) }
      const pad = (ymax - ymin || 1) * 0.12
      if (lo == null) lo = ymin - pad
      if (hi == null) hi = ymax + pad
    }
    if (!(hi > lo)) { lo -= 1; hi += 1 }
    return { x0, x1, y0: lo, y1: hi }
  }

  /* ------------------------------ render ------------------------------ */

  render() {
    const o = this.opts
    const w = Math.max(280, this.host.clientWidth)
    const h = o.height || this.h
    this.w = w
    this.h = h
    if (!this.view) this.view = this.computeDomain()
    const d = this.view

    const pad = { l: 46, r: 14, t: 14, b: 30 }
    const iw = w - pad.l - pad.r
    const ih = h - pad.t - pad.b
    const X = (x) => pad.l + ((x - d.x0) / (d.x1 - d.x0)) * iw
    const Y = (y) => pad.t + ((d.y1 - y) / (d.y1 - d.y0)) * ih

    const parts = []
    const defs = []
    const uid = Math.random().toString(36).slice(2, 8)

    /* grade + eixos */
    const xt = ticks(d.x0, d.x1, Math.max(3, Math.round(iw / 90)))
    const yt = ticks(d.y0, d.y1, Math.max(3, Math.round(ih / 60)))
    for (const t of xt) {
      if (t <= d.x0 || t >= d.x1) continue
      parts.push(line(X(t), pad.t, X(t), pad.t + ih, 'var(--line)', 1, '0.55'))
    }
    for (const t of yt) {
      if (t <= d.y0 || t >= d.y1) continue
      parts.push(line(pad.l, Y(t), pad.l + iw, Y(t), 'var(--line)', 1, '0.55'))
    }

    const ax = clamp(0, d.x0, d.x1)
    const ay = clamp(0, d.y0, d.y1)
    const zeroY = Y(ay)
    const zeroX = X(ax)
    const showX = d.y0 <= 0 && d.y1 >= 0
    const showY = d.x0 <= 0 && d.x1 >= 0

    /* faixas */
    for (const b of o.bands || []) {
      const x1 = Math.max(b.x1 ?? d.x0, d.x0)
      const x2 = Math.min(b.x2 ?? d.x1, d.x1)
      if (!(x2 > x1)) continue
      const N = 160
      const top = []
      const bot = []
      for (let i = 0; i <= N; i++) {
        const x = x1 + ((x2 - x1) * i) / N
        const yt2 = b.top(x)
        const yb2 = b.bottom ? b.bottom(x) : 0
        if (!Number.isFinite(yt2) || !Number.isFinite(yb2)) continue
        top.push(`${X(x).toFixed(1)} ${Y(yt2).toFixed(1)}`)
        bot.push(`${X(x).toFixed(1)} ${Y(yb2).toFixed(1)}`)
      }
      if (top.length > 1) {
        const dpath = `M ${top[0]} L ${top.slice(1).join(' L ')} L ${bot.reverse().join(' L ')} Z`
        parts.push(`<path d="${dpath}" fill="${b.color}" opacity="${b.opacity ?? 0.18}" stroke="none"/>`)
      }
    }

    /* retângulos (Riemann) */
    for (const r of o.bars || []) {
      const x1 = Math.max(r.x0, d.x0)
      const x2 = Math.min(r.x1, d.x1)
      if (!(x2 > x1)) continue
      const y = clamp(r.y ?? 0, d.y0, d.y1)
      const top = Math.min(Y(y), Y(0))
      const hh = Math.max(1, Math.abs(Y(y) - Y(0)))
      parts.push(
        `<rect x="${X(x1).toFixed(1)}" y="${top.toFixed(1)}" width="${Math.max(1, X(x2) - X(x1)).toFixed(1)}" height="${hh.toFixed(1)}" fill="${r.color}" opacity="${r.opacity ?? 0.22}" stroke="${r.color}" stroke-width="0.8" stroke-opacity="0.5"/>`
      )
    }

    /* séries */
    for (const c of o.curves || []) {
      const N = o.samples || 700
      let dpath = ''
      let open = false
      let prevPy = null
      const jump = ih * 2.2
      for (let i = 0; i <= N; i++) {
        const x = d.x0 + ((d.x1 - d.x0) * i) / N
        const y = c.fn(x)
        if (!Number.isFinite(y)) { open = false; prevPy = null; continue }
        const py = Y(clamp(y, d.y0 - (d.y1 - d.y0), d.y1 + (d.y1 - d.y0)))
        const px = X(x)
        if (!open) { dpath += `M ${px.toFixed(1)} ${py.toFixed(1)}`; open = true }
        else if (prevPy != null && Math.abs(py - prevPy) > jump) { dpath += `M ${px.toFixed(1)} ${py.toFixed(1)}` }
        else dpath += ` L ${px.toFixed(1)} ${py.toFixed(1)}`
        prevPy = py
      }
      if (c.dash) defs.push(`<clipPath id="c${uid}"><rect x="${pad.l}" y="${pad.t}" width="${iw}" height="${ih}"/></clipPath>`)
      parts.push(
        `<path d="${dpath}" fill="none" stroke="${c.color}" stroke-width="${c.width || 2.2}" stroke-linecap="round" stroke-linejoin="round" ${c.dash ? `stroke-dasharray="${c.dash}"` : ''} ${c.opacity ? `opacity="${c.opacity}"` : ''} clip-path="url(#c${uid})"/>`
      )
    }

    /* guias verticais */
    for (const v of o.vlines || []) {
      if (v.x < d.x0 || v.x > d.x1) continue
      parts.push(line(X(v.x), pad.t, X(v.x), pad.t + ih, v.color || 'var(--muted)', 1, '0.6', v.dash || '4 4'))
      if (v.label) {
        const anchor = X(v.x) < pad.l + 24 ? 'start' : X(v.x) > pad.l + iw - 24 ? 'end' : 'middle'
        parts.push(
          `<text x="${X(v.x).toFixed(1)}" y="${(pad.t + 11).toFixed(1)}" font-size="11" fill="${v.color || 'var(--muted)'}" text-anchor="${anchor}" font-family="var(--mono)">${esc(v.label)}</text>`
        )
      }
    }

    /* pontos */
    for (const p of o.markers || []) {
      if (!Number.isFinite(p.y) || p.x < d.x0 || p.x > d.x1) continue
      const cy = clamp(p.y, d.y0, d.y1)
      parts.push(
        `<circle cx="${X(p.x).toFixed(1)}" cy="${Y(cy).toFixed(1)}" r="4.5" fill="${p.hollow ? 'var(--panel)' : p.color}" stroke="${p.color}" stroke-width="2"/>`
      )
      if (p.label) {
        const lx = X(p.x) + (p.dx ?? 8)
        const ly = Y(cy) + (p.dy ?? -10)
        parts.push(
          `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" font-size="11" fill="var(--fg-2)" font-family="var(--mono)" text-anchor="${p.anchor || 'start'}">${esc(p.label)}</text>`
        )
      }
    }

    /* eixos por cima */
    if (showX) parts.push(line(pad.l, zeroY, pad.l + iw, zeroY, 'var(--axis)', 1.4))
    if (showY) parts.push(line(zeroX, pad.t, zeroX, pad.t + ih, 'var(--axis)', 1.4))

    /* rótulos dos eixos */
    const tickFont = 11.5
    for (const t of xt) {
      if (t < d.x0 || t > d.x1 || Math.abs(t) < 1e-12) continue
      const yy = showX ? zeroY + 15 : pad.t + ih + 15
      parts.push(
        `<text x="${X(t).toFixed(1)}" y="${yy.toFixed(1)}" font-size="${tickFont}" fill="var(--muted)" text-anchor="middle" font-family="var(--mono)">${esc(numTick(t))}</text>`
      )
    }
    for (const t of yt) {
      if (t < d.y0 || t > d.y1 || Math.abs(t) < 1e-12) continue
      const xx = showY ? zeroX - 7 : pad.l - 7
      parts.push(
        `<text x="${xx.toFixed(1)}" y="${(Y(t) + 4).toFixed(1)}" font-size="${tickFont}" fill="var(--muted)" text-anchor="end" font-family="var(--mono)">${esc(numTick(t))}</text>`
      )
    }
    if (showX && showY) {
      parts.push(`<text x="${(zeroX - 7).toFixed(1)}" y="${(zeroY + 15).toFixed(1)}" font-size="${tickFont}" fill="var(--muted)" text-anchor="end" font-family="var(--mono)">0</text>`)
    }

    this.svg.setAttribute('viewBox', `0 0 ${w} ${h}`)
    this.svg.setAttribute('width', String(w))
    this.svg.setAttribute('height', String(h))
    this.svg.setAttribute('role', 'img')
    this.svg.setAttribute('aria-label', o.label || 'gráfico de função')
    this.svg.innerHTML =
      `<defs>${defs.join('')}</defs>` +
      `<rect x="0" y="0" width="${w}" height="${h}" fill="transparent"/>` +
      parts.join('')

    this.geom = { pad, iw, ih, X, Y, d }
    this.crosshair?.remove()
    this.crosshair = null
  }

  /* ---------------------------- interação ---------------------------- */

  bind() {
    const o = this.opts
    this.el.addEventListener('pointermove', (ev) => {
      if (ev.pointerType === 'touch' && !this.dragging) return
      this.hover(ev)
    })
    this.el.addEventListener('pointerleave', () => {
      this.tip.hidden = true
      this.crosshair?.remove()
      this.crosshair = null
      o.onHover?.(null)
    })
    this.el.addEventListener(
      'wheel',
      (ev) => {
        if (!this.view) return
        ev.preventDefault()
        const rect = this.el.getBoundingClientRect()
        const px = ev.clientX - rect.left
        const { pad, iw, d } = this.geom
        const t = clamp((px - pad.l) / iw, 0, 1)
        const cx = d.x0 + t * (d.x1 - d.x0)
        const k = ev.deltaY > 0 ? 1.18 : 1 / 1.18
        const n0 = cx - (cx - d.x0) * k
        const n1 = cx + (d.x1 - cx) * k
        if (n1 - n0 < 1e-6) return
        d.x0 = n0
        d.x1 = n1
        this.render()
      },
      { passive: false }
    )
    this.el.addEventListener('dblclick', () => {
      this.view = null
      this.render()
    })
    this.el.addEventListener('pointerdown', (ev) => {
      this.dragging = { x: ev.clientX, d: { ...this.view } }
      this.el.setPointerCapture(ev.pointerId)
    })
    this.el.addEventListener('pointerup', (ev) => {
      this.dragging = null
      this.el.releasePointerCapture?.(ev.pointerId)
    })
    this.el.addEventListener('pointermove', (ev) => {
      if (!this.dragging || !this.view) return
      const dx = ev.clientX - this.dragging.x
      const span = this.dragging.d.x1 - this.dragging.d.x0
      const shift = (-dx / this.geom.iw) * span
      this.view = {
        ...this.view,
        x0: this.dragging.d.x0 + shift,
        x1: this.dragging.d.x1 + shift,
      }
      this.render()
    })
  }

  hover(ev) {
    if (this.dragging) return
    const { pad, iw, ih, X, Y, d } = this.geom
    const rect = this.el.getBoundingClientRect()
    const px = ev.clientX - rect.left
    const py = ev.clientY - rect.top
    if (px < pad.l || px > pad.l + iw || py < pad.t || py > pad.t + ih) {
      this.tip.hidden = true
      this.crosshair?.remove()
      this.crosshair = null
      return
    }
    const x = d.x0 + ((px - pad.l) / iw) * (d.x1 - d.x0)
    const rows = []
    for (const c of this.opts.curves || []) {
      const y = c.fn(x)
      if (Number.isFinite(y)) rows.push({ label: c.label || '', y, color: c.color })
    }
    if (!rows.length) return
    if (!this.crosshair) {
      this.crosshair = document.createElementNS(SVGNS, 'g')
      this.svg.append(this.crosshair)
    }
    this.crosshair.innerHTML =
      `<line x1="${X(x)}" y1="${pad.t}" x2="${X(x)}" y2="${pad.t + ih}" stroke="var(--fg-2)" stroke-width="1" stroke-dasharray="3 3" opacity="0.5"/>` +
      rows
        .map((r) => `<circle cx="${X(x)}" cy="${Y(clamp(r.y, d.y0, d.y1))}" r="4" fill="${r.color}" stroke="var(--panel)" stroke-width="2"/>`)
        .join('')
    this.tip.hidden = false
    this.tip.innerHTML =
      `<div class="tip-x">x = ${esc(nice(x))}</div>` +
      rows.map((r) => `<div class="tip-row"><i style="background:${r.color}"></i><span>${esc(r.label)}</span><b>${esc(nice(r.y))}</b></div>`).join('')
    const left = X(x) > this.w - 150 ? X(x) - 10 : X(x) + 12
    this.tip.style.left = `${left}px`
    this.tip.style.top = `${Math.max(6, py - 18)}px`
    this.tip.style.transform = X(x) > this.w - 150 ? 'translateX(-100%)' : 'none'
    this.opts.onHover?.({ x, rows })
  }
}

/* ------------------------------ helpers ------------------------------ */

function line(x1, y1, x2, y2, stroke, w = 1, opacity = '1', dash = '') {
  return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${stroke}" stroke-width="${w}" opacity="${opacity}" ${dash ? `stroke-dasharray="${dash}"` : ''}/>`
}

export function clamp(v, a, b) {
  return Math.min(b, Math.max(a, v))
}

export function ticks(lo, hi, count) {
  const span = hi - lo
  if (!(span > 0)) return []
  const raw = span / count
  const mag = Math.pow(10, Math.floor(Math.log10(raw)))
  const norm = raw / mag
  const step = (norm < 1.5 ? 1 : norm < 3.5 ? 2 : norm < 7.5 ? 5 : 10) * mag
  const out = []
  const start = Math.ceil(lo / step - 1e-9) * step
  for (let v = start; v <= hi + step * 1e-9; v += step) out.push(Number(v.toPrecision(12)))
  return out
}

export function numTick(v) {
  const s = Math.abs(v) < 1e-12 ? 0 : v
  if (Math.abs(s) >= 1e4 || (Math.abs(s) < 1e-3 && s !== 0)) return s.toExponential(1).replace('e', 'e')
  return String(Number(s.toPrecision(6))).replace('.', ',')
}

export function nice(v) {
  if (!Number.isFinite(v)) return String(v)
  if (Math.abs(v) >= 1e5 || (Math.abs(v) < 1e-4 && v !== 0)) return v.toExponential(3).replace('e', 'e')
  return String(Number(v.toPrecision(5))).replace('.', ',')
}

export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
}
