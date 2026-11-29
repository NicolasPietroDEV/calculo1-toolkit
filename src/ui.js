import katex from 'katex'

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
}

export function tex(src, display = false) {
  try {
    return katex.renderToString(src, { displayMode: display, throwOnError: false, strict: false, output: 'html' })
  } catch {
    return `<code>${esc(src)}</code>`
  }
}

/** Bloco de fórmula já renderizado. */
export function math(src, cls = '', display = false) {
  return `<div class="math ${cls}">${tex(src, display)}</div>`
}

/** Número em pt-BR. */
export function fmt(x, sig = 6) {
  if (x == null || Number.isNaN(x)) return '—'
  if (!Number.isFinite(x)) return x > 0 ? '+∞' : '−∞'
  if (Math.abs(x) < 1e-13) return '0'
  const ax = Math.abs(x)
  if (ax >= 1e6 || ax < 1e-4) {
    return x.toExponential(3).replace('e+', 'e').replace('.', ',').replace('e', 'e')
  }
  return Number(x.toPrecision(sig)).toString().replace('.', ',')
}

export function tnum(v, sig = 5) {
  if (v == null || Number.isNaN(v)) return '?'
  if (!Number.isFinite(v)) return v > 0 ? '\\infty' : '-\\infty'
  if (Math.abs(v) < 1e-10) return '0'
  return fmt(v, sig).replace(',', '{,}')
}

export function kpi(label, value, tone = '', hint = '') {
  return `<dl class="kpi" ${tone ? `data-tone="${tone}"` : ''}>
    <dt>${esc(label)}</dt>
    <dd>${value}</dd>
    ${hint ? `<div class="kpi-hint">${hint}</div>` : ''}
  </dl>`
}

export function card({ title, sub = '', body = '', actions = '', span = 'c12', foot = '', bodyCls = '' }) {
  return `<section class="card ${span}">
    <header class="card-head">
      <h2>${esc(title)}</h2>
      ${sub ? `<span class="sub">${esc(sub)}</span>` : ''}
      ${actions ? `<div class="controls">${actions}</div>` : ''}
    </header>
    <div class="card-body ${bodyCls}">${body}</div>
    ${foot ? `<footer class="card-foot">${foot}</footer>` : ''}
  </section>`
}

export function table(cols, rows, cls = '') {
  if (!rows.length) return `<div class="empty">sem valores no intervalo</div>`
  return `<div class="table-wrap"><table class="data ${cls}">
    <thead><tr>${cols.map((c) => `<th>${esc(typeof c === 'string' ? c : c.label)}</th>`).join('')}</tr></thead>
    <tbody>${rows
      .map((r) => `<tr>${r.map((cell) => (cell && typeof cell === 'object' ? `<td class="${cell.cls || ''}">${cell.html ?? esc(cell.text)}</td>` : `<td>${esc(cell)}</td>`)).join('')}</tr>`)
      .join('')}</tbody>
  </table></div>`
}

export function segment(items, active) {
  return `<div class="seg" role="group">${items
    .map((it) => `<button type="button" data-val="${esc(it.value)}" aria-pressed="${it.value === active}">${esc(it.label)}</button>`)
    .join('')}</div>`
}

export function callout(html, tone = '') {
  return `<div class="callout" ${tone ? `data-tone="${tone}"` : ''}>${html}</div>`
}

export function bindSegment(root, onChange) {
  const seg = root.querySelector('.seg')
  if (!seg) return
  seg.addEventListener('click', (ev) => {
    const btn = ev.target.closest('button[data-val]')
    if (!btn) return
    seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)))
    onChange(btn.dataset.val)
  })
}
