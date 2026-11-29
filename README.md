# Cálculo 1 — toolkit de estudo

**[Abrir o toolkit →](https://nicolaspietrodev.github.io/calculo1-toolkit/)**

Derivadas, integrais, limites, áreas e sólidos de revolução num só lugar — com resultado **simbólico**, conferência **numérica** e gráfico ao vivo.

![Aba Gráfico](docs/grafico.png)

Tudo roda no navegador, sem servidor de cálculo. A barra superior (`f(x)`, `a`, `b`) alimenta as seis abas ao mesmo tempo; `#/grafico`, `#/integrais` etc. são links diretos para cada ferramenta.

---

## O que dá para fazer

### Gráfico
- `f`, `f′` e `F(x) = ∫ₐˣ f` no mesmo plano, com a região de integração sombreada.
- Cursor com leitura de valores, zoom com scroll, arraste para mover, duplo clique volta ao enquadramento original.
- Pontos notáveis do intervalo: raízes, máximo e mínimo, valor de `∫ₐᵇf` e valor médio, além de tabela `x`, `f(x)`, `f′(x)`.

### Derivadas
- `f′`, `f″` e `f‴` simbólicas, renderizadas em KaTeX.
- Regras usadas na derivação identificadas na árvore da expressão (potência, produto, quociente, cadeia, logarítmica).
- Reta tangente em `x₀`: valor de `f′`, equação, reta desenhada sobre o gráfico.
- Pontos críticos classificados (máximo/mínimo/sela), pontos de inflexão, mapa de sinal de `f′` por trecho e `f′` nos extremos do intervalo.

### Integrais
- Primitiva `∫ f(x) dx = F(x) + C` com verificação automática `F′ ≈ f`.
- Integral definida exata por `F(b) − F(a)` comparada com Simpson numérico e a diferença entre os dois.
- Somas de Riemann nos cinco métodos (esquerda, direita, ponto médio, trapézios, Simpson), `n` de 1 a 120, retângulos desenhados sobre a curva, erro absoluto e relativo, expressão da soma e tabela dos subintervalos.
- Alerta quando `f` tem descontinuidade no intervalo (integral imprópria, valor numérico não confiável).

### Área & Volume
- Área entre `f` e `g`: intersecções, área geométrica `∫|f − g|`, valor com sinal `∫(f − g)` e detalhamento por trecho.
- Sólido de revolução em 3D — discos em torno de `x` ou cascas em torno de `y` — com volume calculado e fórmula correspondente.

### Limites
- Limite simbólico (quando existe forma fechada) e tabela numérica bilateral com `h → 0`.
- Veredito de continuidade em `x₀`: contínua, descontinuidade removível (buraco), salto ou divergência.
- Limites em `±∞` e assíntotas horizontais.

### Referência
- Teorema Fundamental do Cálculo, 15 regras de derivação, 10 integrais imediatas, técnicas de integração (substituição, partes, disco, arruela, casca) e limites notáveis.

---

## Capturas

| Derivadas | Integrais |
| --- | --- |
| ![Derivadas](docs/derivadas.png) | ![Integrais](docs/integrais.png) |

![Área e volume](docs/areas.png)

---

## Como rodar

```bash
git clone https://github.com/NicolasPietroDEV/calculo1-toolkit.git
cd calculo1-toolkit
npm install
npm run dev      # http://localhost:5173
```

Build de produção:

```bash
npm run build    # gera dist/
npm run preview
```

Publicar no GitHub Pages (branch `gh-pages`):

```bash
npm run deploy
```

Requisitos: Node 18+.

---

## Sintaxe de entrada

Aceita a notação de sala de aula e a dos motores de cálculo:

| você escreve | interpretado como |
| --- | --- |
| `x^2`, `x**2` | `x²` |
| `2x+3`, `3x^2-2x+1` | multiplicação implícita |
| `sin(x)`, `cos(x)`, `tan(x)` | trigonométricas |
| `ln(x)` ou `log(x)` | logaritmo natural |
| `sen(x)`, `tg(x)`, `arctg(x)` | aliases em português |
| `sqrt(x)`, `abs(x)`, `exp(x)` | raiz, módulo, exponencial |
| `pi`, `2pi`, `pi/2` | constantes |
| `1,5` | vírgula decimal |

Em `a` e `b` valem também frações e múltiplos de `pi` (`0`, `pi`, `2pi`, `pi/2`, `-1/3`).

---

## Como funciona

| camada | papel |
| --- | --- |
| [mathjs](https://mathjs.org) | parsing e avaliação segura das expressões digitadas |
| [nerdamer](https://nerdamer.com) | CAS: derivadas (até 3ª ordem), primitivas, limites e verificação `F′ = f` |
| Simpson adaptativo + somas de Riemann | integração numérica, com fallback para pontos singulares |
| SVG próprio | gráficos com zoom, pan, crosshair e faixas sombreadas |
| [three.js](https://threejs.org) | sólido de revolução (carregado só na aba Área & Volume) |
| [KaTeX](https://katex.org) | toda a notação matemática |
| [Vite](https://vitejs.dev) | dev server e build |

---

## Estrutura

```
index.html
vite.config.js
src/
  main.js          rotas (#/aba), estado compartilhado, validação da entrada
  expr.js          parsing, CAS, integração numérica, busca de raízes, formatação
  plot.js          componente de gráfico SVG (séries, faixas, retângulos, crosshair)
  ui.js            helpers de UI e renderização KaTeX
  solid3d.js       sólido de revolução em three.js
  style.css        tokens de design e layout
  panels/
    graph.js       aba Gráfico
    derivatives.js aba Derivadas
    integrals.js   aba Integrais
    areavol.js     aba Área & Volume
    limits.js      aba Limites
    reference.js   aba Referência
docs/              capturas usadas neste README
```

---

## Limites conhecidos

- O sólido gira a região **sob** o gráfico, então `f(x) ≥ 0` em `[a, b]`.
- A primitiva é mostrada quando o CAS encontra forma fechada; caso contrário, resta a integral definida numérica (que continua correta para funções contínuas).
- Limites usam CAS + tabela numérica — em casos patológicos o valor pode não ter forma fechada e a leitura fica por conta da tabela.
- Nada é enviado para servidor: `f`, `a`, `b` e `g` ficam no `localStorage` do navegador.
- Precisão numérica padrão: Simpson com 2.000–4.000 subintervalos e tolerância `1e-9` no modo adaptativo.

---

Feito com mathjs, nerdamer, three.js, KaTeX e Vite.
