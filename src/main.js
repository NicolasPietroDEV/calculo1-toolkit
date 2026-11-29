import './style.css'
import { parseFn, parseNumber, rulesUsed } from './expr.js'
import { esc, fmt } from './ui.js'
import * as graph from './panels/graph.js'
import * as derivatives from './panels/derivatives.js'
import * as integrals from './panels/integrals.js'
import * as areavol from './panels/areavol.js'
import * as limits from './panels/limits.js'
import * as reference from './panels/reference.js'

const ICONS = {
  graph: '<path d="M3 3v18h18"/><path d="m7 15 4-5 4 4 5-7"/>',
  derivative: '<path d="M3 17 9 11l4 4 8-8"/><path d="M15 7h6v6"/>',
  integral: '<path d="M16.5 3.5c-2.2 0-3.3 1.5-3.3 3.8v9.4c0 2.3-1.1 3.8-3.3 3.8"/><path d="M9 7.5h6M9 16.5h6"/>',
  area: '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
  limits: '<path d="m18 8 4 4-4 4"/><path d="m6 8-4 4 4 4"/><path d="M2 12h20"/>',
  reference: '<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>',
}

const PANELS = [
  { id: 'grafico', name: 'Gráfico', desc: 'curva, f′ e área', icon: 'graph', mod: graph },
  { id: 'derivadas', name: 'Derivadas', desc: 'taxa, reta, extremos', icon: 'derivative', mod: derivatives },
  { id: 'integrais', name: 'Integrais', desc: 'primitiva e Riemann', icon: 'integral', mod: integrals },
  { id: 'areas', name: 'Área & Volume', desc: 'entre curvas, sólidos', icon: 'area', mod: areavol },
  { id: 'limites', name: 'Limites', desc: 'tabela, assíntotas', icon: 'limits', mod: limits },
  { id: 'referencia', name: 'Referência', desc: 'regras e tabelas', icon: 'reference', mod: reference },
]

const PRESETS = [
  ['sin(x)', 'sin x'],
  ['x^2', 'x²'],
  ['2x+3', '2x+3'],
  ['x^3-3x', 'x³−3x'],
  ['1/x', '1/x'],
  ['exp(-x^2)', 'e⁻ˣ²'],
  ['sqrt(x)', '√x'],
  ['log(x)', 'ln x'],
  ['tan(x)', 'tan x'],
  ['abs(x)', '|x|'],
]

const $ = (sel, root = document) => root.querySelector(sel)

const state = {
  fSrc: 'sin(x)',
  aSrc: '0',
  bSrc: 'pi',
  ctx: null,
  active: null,
  mounted: new Map(),
}

/* ------------------------------ contexto ------------------------------ */

function buildContext() {
  const p = parseFn(state.fSrc)
  if (!p.ok) return { ok: false, error: p.error, field: 'fn' }

  const a = parseNumber(state.aSrc)
  const b = parseNumber(state.bSrc)
  if (!Number.isFinite(a)) return { ok: false, error: 'O limite "a" não é um número válido.', field: 'a' }
  if (!Number.isFinite(b)) return { ok: false, error: 'O limite "b" não é um número válido.', field: 'b' }
  if (!(b > a)) return { ok: false, error: 'É preciso que b > a para montar o intervalo.', field: 'b' }

  const g = parseFn(localStorage.getItem('calc.g') || 'x^2')
  return {
    ok: true,
    src: p.src,
    fn: p.fn,
    tex: p.tex,
    node: p.node,
    rules: rulesUsed(p.node),
    a,
    b,
    span: b - a,
    gSrc: g.ok ? g.src : 'x^2',
    g: g.ok ? g.fn : (x) => x * x,
    gTex: g.ok ? g.tex : 'x^{2}',
  }
}

function setStatus(tone, text) {
  const el = $('#status')
  el.dataset.tone = tone
  $('#status-text').textContent = text
}

function showError(msg, field) {
  const box = $('#fn-error')
  const input = field ? $(`#${field}`) : $('#fn')
  box.hidden = !msg
  box.textContent = msg || ''
  $('#fn').setAttribute('aria-invalid', String(!!msg && field === 'fn'))
  $('#a').setAttribute('aria-invalid', String(!!msg && field === 'a'))
  $('#b').setAttribute('aria-invalid', String(!!msg && field === 'b'))
  if (msg && input) input.setAttribute('aria-invalid', 'true')
  setStatus(msg ? 'err' : 'ok', msg ? 'revise a entrada' : 'tudo válido')
}

let commitTimer = 0
function commit({ quiet = false } = {}) {
  const built = buildContext()
  if (!built.ok) {
    if (!quiet) showError(built.error, built.field)
    return false
  }
  showError('')
  state.ctx = built
  const preview = $(`#fn-preview`)
  const va = built.fn(built.a)
  preview.textContent = Number.isFinite(va) ? `f(a) = ${fmt(va, 4)}` : ''
  localStorage.setItem('calc.f', state.fSrc)
  localStorage.setItem('calc.a', state.aSrc)
  localStorage.setItem('calc.b', state.bSrc)
  if (state.active) state.mounted.get(state.active)?.update(built)
  return true
}

/* ------------------------------ navegação ------------------------------ */

function renderRail() {
  $('#rail').innerHTML = PANELS.map(
    (p) => `<button class="rail-btn" type="button" data-panel="${p.id}" aria-current="false">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[p.icon]}</svg>
      <span class="rail-text"><span class="rail-name">${esc(p.name)}</span><small>${esc(p.desc)}</small></span>
    </button>`
  ).join('')
  $('#rail').addEventListener('click', (ev) => {
    const btn = ev.target.closest('button[data-panel]')
    if (btn) location.hash = `#/${btn.dataset.panel}`
  })
}

function mountPanel(id) {
  if (state.mounted.has(id)) return state.mounted.get(id)
  const meta = PANELS.find((p) => p.id === id)
  const host = document.createElement('div')
  host.className = 'panel'
  host.id = `panel-${id}`
  host.dataset.panel = id
  $('#panels').append(host)
  const inst = meta.mod.mount(host)
  state.mounted.set(id, inst)
  return inst
}

function activate(id, { initial = false } = {}) {
  if (!PANELS.some((p) => p.id === id)) id = PANELS[0].id
  state.active = id
  for (const p of PANELS) {
    const btn = $(`#rail button[data-panel="${p.id}"]`)
    btn?.setAttribute('aria-current', String(p.id === id))
  }
  const inst = mountPanel(id)
  for (const host of $('#panels').children) {
    host.classList.toggle('is-active', host.dataset.panel === id)
  }
  inst.activate?.()
  if (state.ctx) inst.update(state.ctx)
  if (!initial) $('#main').scrollIntoView({ block: 'start', behavior: 'instant' })
  document.title = `${PANELS.find((p) => p.id === id).name} · Cálculo 1`
}

/* ------------------------------- eventos ------------------------------- */

function bindInputs() {
  const fn = $('#fn')
  const a = $('#a')
  const b = $('#b')

  state.fSrc = localStorage.getItem('calc.f') ?? state.fSrc
  state.aSrc = localStorage.getItem('calc.a') ?? state.aSrc
  state.bSrc = localStorage.getItem('calc.b') ?? state.bSrc
  fn.value = state.fSrc
  a.value = state.aSrc
  b.value = state.bSrc

  const onEdit = (field, input) => {
    state[field] = input.value
    clearTimeout(commitTimer)
    commitTimer = setTimeout(() => commit(), 320)
  }
  fn.addEventListener('input', () => onEdit('fSrc', fn))
  a.addEventListener('input', () => onEdit('aSrc', a))
  b.addEventListener('input', () => onEdit('bSrc', b))

  $('#fnbar').addEventListener('submit', (ev) => {
    ev.preventDefault()
    clearTimeout(commitTimer)
    commit()
  })

  const presets = $('#presets')
  presets.innerHTML =
    `<span class="chip-label">exemplos</span>` +
    PRESETS.map(([val, label]) => `<button class="chip" type="button" data-f="${esc(val)}">${esc(label)}</button>`).join('')
  presets.addEventListener('click', (ev) => {
    const chip = ev.target.closest('button[data-f]')
    if (!chip) return
    fn.value = chip.dataset.f
    state.fSrc = chip.dataset.f
    presets.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === chip)))
    // ajusta o intervalo para algo visível na função escolhida
    const fit = { '1/x': ['1', '4'], 'log(x)': ['1', '4'], 'sqrt(x)': ['0', '4'], 'tan(x)': ['0', '1.2'], 'exp(-x^2)': ['-2', '2'], 'abs(x)': ['-2', '2'] }
    const f = fit[chip.dataset.f]
    if (f) { a.value = f[0]; b.value = f[1]; state.aSrc = f[0]; state.bSrc = f[1] }
    commit()
  })

  document.addEventListener('keydown', (ev) => {
    if (ev.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) {
      ev.preventDefault()
      fn.focus()
      fn.select()
    }
    if (ev.key === 'Escape' && document.activeElement === fn) fn.blur()
  })
}

function route() {
  const id = (location.hash.replace(/^#\/?/, '') || PANELS[0].id).split('/')[0]
  activate(id, { initial: true })
}

window.addEventListener('hashchange', route)

/* -------------------------------- boot -------------------------------- */

renderRail()
bindInputs()
if (commit({ quiet: true })) route()
else {
  state.fSrc = 'sin(x)'
  state.aSrc = '0'
  state.bSrc = 'pi'
  $('#fn').value = state.fSrc
  $('#a').value = state.aSrc
  $('#b').value = state.bSrc
  commit()
  route()
}
