import { card, math, esc, table } from '../ui.js'

const DERIV = [
  ['constante', 'k', "\\left(k\\right)' = 0"],
  ['potência', 'x^n', "\\left(x^n\\right)' = n\\,x^{n-1}"],
  ['constante × f', 'k\\,f(x)', "\\left(kf\\right)' = k\\,f'" ],
  ['soma', 'u \\pm v', "(u \\pm v)' = u' \\pm v'"],
  ['produto', 'u \\cdot v', "(uv)' = u'v + uv'"],
  ['quociente', '\\dfrac{u}{v}', "\\left(\\dfrac{u}{v}\\right)' = \\dfrac{u'v - uv'}{v^2}"],
  ['cadeia', 'f(g(x))', "\\left(f(g(x))\\right)' = f'(g(x))\\,g'(x)"],
  ['exponencial', 'e^x', "\\left(e^x\\right)' = e^x"],
  ['exponencial base a', 'a^x', "\\left(a^x\\right)' = a^x \\ln a"],
  ['logaritmo', '\\ln x', "\\left(\\ln x\\right)' = \\dfrac{1}{x}"],
  ['seno', '\\sin x', "\\left(\\sin x\\right)' = \\cos x"],
  ['cosseno', '\\cos x', "\\left(\\cos x\\right)' = -\\sin x"],
  ['tangente', '\\tan x', "\\left(\\tan x\\right)' = \\sec^2 x"],
  ['arco-seno', '\\arcsin x', "\\left(\\arcsin x\\right)' = \\dfrac{1}{\\sqrt{1-x^2}}"],
  ['arco-tangente', '\\arctan x', "\\left(\\arctan x\\right)' = \\dfrac{1}{1+x^2}"],
]

const INTEG = [
  ['potência (n ≠ −1)', '\\int x^n\\,dx', '\\dfrac{x^{n+1}}{n+1} + C'],
  ['recíproco', '\\int \\dfrac{1}{x}\\,dx', '\\ln|x| + C'],
  ['exponencial', '\\int e^x\\,dx', 'e^x + C'],
  ['seno', '\\int \\sin x\\,dx', '-\\cos x + C'],
  ['cosseno', '\\int \\cos x\\,dx', '\\sin x + C'],
  ['secante²', '\\int \\sec^2 x\\,dx', '\\tan x + C'],
  ['arctan', '\\int \\dfrac{dx}{1+x^2}', '\\arctan x + C'],
  ['arcsen', '\\int \\dfrac{dx}{\\sqrt{1-x^2}}', '\\arcsin x + C'],
  ['logaritmo', '\\int \\ln x\\,dx', 'x\\ln x - x + C'],
  ['constante', '\\int k\\,dx', 'kx + C'],
]

const LIMITS = [
  ['\\lim_{x\\to 0}\\dfrac{\\sin x}{x}', '1'],
  ['\\lim_{x\\to 0}\\dfrac{1-\\cos x}{x^2}', '\\dfrac{1}{2}'],
  ['\\lim_{x\\to 0}\\dfrac{e^x-1}{x}', '1'],
  ['\\lim_{x\\to 0}\\dfrac{\\ln(1+x)}{x}', '1'],
  ['\\lim_{x\\to\\infty}\\left(1+\\dfrac{1}{x}\\right)^x', 'e'],
  ['\\lim_{x\\to 0}\\dfrac{\\tan x}{x}', '1'],
]

export function mount(host) {
  host.innerHTML = `<div class="grid">
    ${card({
      title: 'Teorema Fundamental do Cálculo',
      span: 'c12',
      body: `<div class="split">
        <div>${math('F(x)=\\int_a^x f(t)\\,dt \\;\\Longrightarrow\\; F\'(x)=f(x)')}
          <p class="note">Derivar e integrar são operações inversas: toda função contínua tem primitiva.</p></div>
        <div>${math('\\int_a^b f(x)\\,dx = F(b)-F(a)')}
          <p class="note">A integral definida é a variação total da primitiva no intervalo.</p></div>
      </div>`,
    })}
    ${card({ title: 'Regras de derivação', span: 'c12', body: `<div class="rules cols2">${DERIV.map((r) => ruleRow(r[0], '', r[2])).join('')}</div>` })}
    ${card({ title: 'Integrais imediatas', span: 'c12', body: `<div class="rules cols2">${INTEG.map((r) => ruleRow(r[0], r[1], r[2])).join('')}</div>` })}
    ${card({
      title: 'Técnicas de integração',
      span: 'c6',
      body: `<div class="rules">
        ${ruleRow('substituição', 'u = g(x)', '\\int f(g(x))g\'(x)\\,dx = \\int f(u)\\,du')}
        ${ruleRow('por partes', '\\int u\\,dv', 'uv - \\int v\\,du')}
        ${ruleRow('área entre curvas', 'f \\ge g', 'A = \\int_a^b \\left[f(x)-g(x)\\right]dx')}
        ${ruleRow('disco (eixo x)', 'y=f(x)', 'V = \\pi\\int_a^b f(x)^2\\,dx')}
        ${ruleRow('arruela', 'R, r', 'V = \\pi\\int_a^b \\left[R^2-r^2\\right]dx')}
        ${ruleRow('casca cilíndrica', 'eixo y', 'V = 2\\pi\\int_a^b x\\,f(x)\\,dx')}
      </div>`,
    })}
    ${card({
      title: 'Limites notáveis',
      span: 'c6',
      body: `<div class="rules">${LIMITS.map((r) => `<div class="rule"><span class="name"></span><div class="math">${mathInline(r[0] + ' = ' + r[1])}</div></div>`).join('')}</div>`,
    })}
    ${card({
      title: 'Roteiro de estudo',
      span: 'c12',
      body: table(
        ['tema', 'o que treinar', 'onde praticar aqui'],
        [
          ['Limites', 'tabela numérica, laterais, continuidade', 'aba Limites'],
          ['Derivadas', 'regras, reta tangente, extremos', 'aba Derivadas'],
          ['Aplicações', 'crescimento, concavidade, otimização', 'aba Derivadas (análise)'],
          ['Integrais', 'primitivas, TFC, soma de Riemann', 'aba Integrais'],
          ['Áreas e volumes', 'entre curvas, sólidos de revolução', 'aba Área & Volume'],
        ].map((r) => [{ text: r[0] }, { text: r[1] }, { text: r[2], cls: 'n' }])
      ),
    })}
  </div>`

  return { update() {} }
}

function ruleRow(name, lhs, rhs) {
  return `<div class="rule">
    <span class="name">${esc(name)}</span>
    <div class="math">${mathInline(lhs ? lhs + ' = ' + rhs : rhs)}</div>
  </div>`
}

function mathInline(t) {
  return math(t).replace(/^<div class="math ">/, '').replace(/<\/div>$/, '')
}
