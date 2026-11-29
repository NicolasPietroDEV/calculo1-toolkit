import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

const COL = {
  body: 0x2f6fe0,
  wire: 0x1e4fb0,
  x: 0xb55a52,
  y: 0x568f6d,
  z: 0x6d80b6,
  axis: 0x8f97a8,
}

/* ---------- superfícies de revolução ---------- */

/** Gira y = f(x) em torno do eixo x: (x, r cosθ, r senθ). */
function surfaceX(f, a, b, nu, nv) {
  const pos = []
  const idx = []
  const eps = 1e-6
  for (let i = 0; i <= nu; i++) {
    const x = a + ((b - a) * i) / nu
    const r = Math.max(Math.abs(f(x)), eps)
    for (let j = 0; j <= nv; j++) {
      const t = (2 * Math.PI * j) / nv
      pos.push(x, r * Math.cos(t), r * Math.sin(t))
    }
  }
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const p = i * (nv + 1) + j
      const q = p + nv + 1
      idx.push(p, q, p + 1, p + 1, q, q + 1)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** Gira a região 0 ≤ y ≤ f(x), a ≤ x ≤ b, em torno do eixo y. */
function surfaceY(f, a, b, nu, nv) {
  const pos = []
  const idx = []
  for (let i = 0; i <= nu; i++) {
    const r = a + ((b - a) * i) / nu
    const h = Math.max(f(r), 0)
    for (let j = 0; j <= nv; j++) {
      const t = (2 * Math.PI * j) / nv
      pos.push(r * Math.cos(t), h, r * Math.sin(t))
    }
  }
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const p = i * (nv + 1) + j
      const q = p + nv + 1
      idx.push(p, q, p + 1, p + 1, q, q + 1)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/* ---------- rótulos ---------- */

function spriteLabel(text, color, size) {
  const c = document.createElement('canvas')
  c.width = c.height = 96
  const ctx = c.getContext('2d')
  ctx.font = 'italic 600 64px ui-sans-serif, system-ui, sans-serif'
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 48, 52)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  const sp = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })
  )
  sp.scale.set(size, size, 1)
  return sp
}

/* ---------- cena ---------- */

export function createSolidView(canvas, container) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 1e6)
  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = true
  controls.dampingFactor = 0.09
  controls.rotateSpeed = 0.85

  scene.add(new THREE.HemisphereLight(0xffffff, 0x8f9cb5, 1.05))
  const key = new THREE.DirectionalLight(0xffffff, 2.6)
  const fill = new THREE.DirectionalLight(0xffffff, 0.8)
  scene.add(key, key.target, fill, fill.target)

  const root = new THREE.Group()
  scene.add(root)

  function resize() {
    const r = container.getBoundingClientRect()
    if (!r.width || !r.height) return
    renderer.setSize(r.width, r.height, false)
    camera.aspect = r.width / r.height
    camera.updateProjectionMatrix()
  }
  new ResizeObserver(resize).observe(container)
  resize()

  renderer.setAnimationLoop(() => {
    controls.update()
    renderer.render(scene, camera)
  })

  function clear() {
    root.traverse((o) => {
      if (o.geometry) o.geometry.dispose()
      if (o.material) {
        if (o.material.map) o.material.map.dispose()
        o.material.dispose()
      }
    })
    root.clear()
  }

  function addAxes(radius) {
    const len = radius * 1.0
    const axes = [
      ['x', new THREE.Vector3(1, 0, 0), COL.x],
      ['y', new THREE.Vector3(0, 1, 0), COL.y],
      ['z', new THREE.Vector3(0, 0, 1), COL.z],
    ]
    for (const [name, dir, color] of axes) {
      const arrow = new THREE.ArrowHelper(dir, new THREE.Vector3(), len, color, len * 0.07, len * 0.035)
      for (const part of [arrow.line, arrow.cone]) {
        part.material.transparent = true
        part.material.opacity = 0.6
      }
      root.add(arrow)
      const tag = spriteLabel(name, `#${color.toString(16).padStart(6, '0')}`, radius * 0.16)
      tag.position.copy(dir).multiplyScalar(len * 1.06)
      root.add(tag)
    }
  }

  function addRotationAxis(axis, a, b, hMax) {
    const pts =
      axis === 'x'
        ? [new THREE.Vector3(a - (b - a) * 0.12, 0, 0), new THREE.Vector3(b + (b - a) * 0.12, 0, 0)]
        : [new THREE.Vector3(0, -hMax * 0.1, 0), new THREE.Vector3(0, hMax * 1.1, 0)]
    const g = new THREE.BufferGeometry().setFromPoints(pts)
    const size = Math.max(Math.abs(b - a), Math.abs(hMax), 1e-6)
    const line = new THREE.Line(
      g,
      new THREE.LineDashedMaterial({
        color: COL.axis,
        dashSize: size * 0.045,
        gapSize: size * 0.03,
        transparent: true,
        opacity: 0.9,
      })
    )
    line.computeLineDistances()
    root.add(line)
  }

  /** Desenha o sólido de y=f(x) em [a,b] girado em torno de axis. */
  function render({ f, a, b, axis }) {
    clear()

    const mat = new THREE.MeshStandardMaterial({
      color: COL.body,
      metalness: 0.12,
      roughness: 0.42,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    })
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x123a86,
      wireframe: true,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    })

    const pieces = []
    let hMax = Math.max(f(a), f(b), 1e-6)

    if (axis === 'x') {
      pieces.push(surfaceX(f, a, b, 180, 72))
      const rA = Math.abs(f(a))
      const rB = Math.abs(f(b))
      if (rA > 1e-9) {
        const cap = new THREE.CircleGeometry(rA, 96)
        cap.rotateY(Math.PI / 2)
        cap.translate(a, 0, 0)
        pieces.push(cap)
      }
      if (rB > 1e-9) {
        const cap = new THREE.CircleGeometry(rB, 96)
        cap.rotateY(-Math.PI / 2)
        cap.translate(b, 0, 0)
        pieces.push(cap)
      }
    } else {
      pieces.push(surfaceY(f, a, b, 180, 72))
      const hA = Math.max(f(a), 0)
      const hB = Math.max(f(b), 0)
      hMax = Math.max(hA, hB, 1e-6)
      if (hB > 1e-9) {
        const outer = new THREE.CylinderGeometry(b, b, hB, 96, 1, true)
        outer.translate(0, hB / 2, 0)
        pieces.push(outer)
      }
      if (a > 1e-9 && hA > 1e-9) {
        const inner = new THREE.CylinderGeometry(a, a, hA, 96, 1, true)
        inner.translate(0, hA / 2, 0)
        pieces.push(inner)
      }
      const base = new THREE.RingGeometry(Math.max(a, 1e-9), b, 96, 1)
      base.rotateX(-Math.PI / 2)
      pieces.push(base)
    }

    for (const g of pieces) root.add(new THREE.Mesh(g, mat))

    const wire = axis === 'x' ? surfaceX(f, a, b, 30, 14) : surfaceY(f, a, b, 30, 14)
    root.add(new THREE.Mesh(wire, wireMat))

    const solidBox = new THREE.Box3().setFromObject(root)
    const R = Math.max(solidBox.getBoundingSphere(new THREE.Sphere()).radius, 1e-6)

    addRotationAxis(axis, a, b, hMax)
    addAxes(R)

    const sphere = new THREE.Box3().setFromObject(root).getBoundingSphere(new THREE.Sphere())
    camera.near = R * 0.01
    camera.far = R * 300
    const dist = (R / Math.sin((camera.fov * Math.PI) / 360)) * 0.9
    const dir =
      axis === 'x'
        ? new THREE.Vector3(0.3, 0.72, 1).normalize()
        : new THREE.Vector3(1, 0.82, 1).normalize()
    camera.position.copy(sphere.center).addScaledVector(dir, dist)
    camera.updateProjectionMatrix()
    controls.target.copy(sphere.center)
    controls.minDistance = R * 0.6
    controls.maxDistance = R * 30
    controls.update()

    const lightDir = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.55)
    key.position.copy(sphere.center).addScaledVector(lightDir, R * 4)
    key.target.position.copy(sphere.center)
    fill.position.copy(sphere.center).addScaledVector(lightDir, -R * 3)
    fill.position.y += R * 1.2
    fill.target.position.copy(sphere.center)
  }

  return { render }
}
