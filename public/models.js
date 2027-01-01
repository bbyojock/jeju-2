import * as T from './three.js'
const v = (...a) => new T.Vector3(...a)
const material = (color, roughness = 0.72, metalness = 0.05, map = null) =>
  new T.MeshStandardMaterial({ color, roughness, metalness, map })
function canvasTexture(draw, w = 256, h = 256) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'))
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  return t
}
const camo = canvasTexture((ctx) => {
  ctx.fillStyle = '#66664c'
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 860; i++) {
    ctx.fillStyle = ['#423e32', '#353b31', '#797660', '#4b523d', '#8f886b', '#535241'][i % 6]
    let x = (Math.random() * 64) | 0,
      y = (Math.random() * 64) | 0
    for (let j = 0; j < 7; j++) {
      ctx.fillRect(x * 4, y * 4, 8, 8)
      x += Math.round(Math.random() * 4 - 2)
      y += Math.round(Math.random() * 3 - 1.5)
    }
  }
  for (let i = 0; i < 256; i += 2) {
    ctx.fillStyle = '#0002'
    ctx.fillRect(i, 0, 1, 256)
    ctx.fillRect(0, i, 256, 1)
  }
})
const flag = canvasTexture(
  (c) => {
    c.fillStyle = '#d6d4c9'
    c.fillRect(0, 0, 256, 170)
    c.translate(128, 85)
    c.rotate(0.55)
    for (let i = 0; i < 2; i++) {
      c.fillStyle = i ? '#232e4e' : '#9e3031'
      c.beginPath()
      c.arc(0, 0, 43, Math.PI, Math.PI * 2)
      c.arc(21.5, 0, 21.5, 0, Math.PI, true)
      c.arc(-21.5, 0, 21.5, 0, Math.PI)
      c.fill()
      c.rotate(Math.PI)
    }
    c.fillStyle = '#18191b'
    for (let k = 0; k < 2; k++) {
      for (let s of [-1, 1]) for (let i = 0; i < 3; i++) c.fillRect(s * (74 + i * 10), -21, 6, 42)
      c.rotate(-1.1)
    }
  },
  256,
  170
)
const cloth = material(0xffffff, 0.94, 0, camo),
  patch = material(0xffffff, 0.92, 0, flag),
  web = material(0x484735),
  olive = material(0x686347),
  rubber = material(0x17191a),
  gunmetal = material(0x414448, 0.38, 0.57),
  edge = material(0x70716b, 0.39, 0.68),
  steel = material(0x292c30, 0.42, 0.52),
  glove = material(0x35332c),
  strap = material(0x27291f)
const fabric = canvasTexture((c) => {
  c.fillStyle = '#ddd'
  c.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 30000; i++) {
    c.fillStyle = Math.random() > 0.5 ? '#fff5' : '#10101045'
    c.fillRect(Math.random() * 256, Math.random() * 256, 1, 2)
  }
})
glove.map = fabric
glove.bumpMap = fabric
glove.bumpScale = 0.0005
glove.color.set(0x574e3e)
gunmetal.map = fabric
gunmetal.roughnessMap = fabric
const serial = new T.MeshBasicMaterial({
  map: canvasTexture(
    (c) => {
      c.fillStyle = '#cccac2'
      c.font = 'bold 42px monospace'
      c.fillText('K · 02   |   556', 10, 55)
      c.font = '23px monospace'
      c.fillText('ROK     27-106', 10, 88)
    },
    512,
    110
  ),
  transparent: true,
})
const geometries = new Map()
function part(parent, geo, m, x, y, z) {
  const obj = new T.Mesh(geo, m)
  obj.position.set(x, y, z)
  parent.add(obj)
  return obj
}
function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}
function box(parent, m, x, y, z, w, h, d, bevel = 0) {
  const key = [w, h, d, bevel].join()
  if (!geometries.has(key)) {
    const g = new T.BoxGeometry(w, h, d, bevel ? 5 : 1, bevel ? 5 : 1, bevel ? 5 : 1)
    if (bevel) {
      const pos = g.attributes.position,
        n = g.attributes.normal
      const max = v(w / 2 - bevel, h / 2 - bevel, d / 2 - bevel),
        min = max.clone().negate()
      for (let i = 0; i < pos.count; i++) {
        const a = v().fromBufferAttribute(pos, i),
          b = a.clone().clamp(min, max),
          norm = a.sub(b).normalize()
        n.setXYZ(i, norm.x, norm.y, norm.z)
        b.addScaledVector(norm, bevel)
        pos.setXYZ(i, b.x, b.y, b.z)
      }
    }
    geometries.set(key, g)
  }
  return part(parent, geometries.get(key), m, x, y, z)
}
const sphere = new T.SphereGeometry(1, 18, 14)
function oval(g, m, x, y, z, a, b, c) {
  const o = part(g, sphere, m, x, y, z)
  o.scale.set(a, b, c)
  return o
}
function tube(g, m, a, b, r, R = r, n = 16) {
  const A = v(...a),
    B = v(...b),
    dir = B.clone().sub(A),
    p = A.add(B).multiplyScalar(0.5)
  const key = 't' + [r, R, n].join()
  if (!geometries.has(key)) geometries.set(key, new T.CylinderGeometry(R, r, 1, n))
  const o = part(g, geometries.get(key), m, ...p.toArray())
  o.scale.y = dir.length()
  o.quaternion.setFromUnitVectors(v(0, 1, 0), dir.normalize())
  return o
}
export function soldier() {
  const root = new T.Group(),
    body = group(root, 0, 0.93, 0)
  const legs = [],
    elbows = [],
    knee = []
  const canopy = group(root, 0, 4.8, 0)
  const wing = part(canopy, new T.SphereGeometry(1, 28, 12, 0, 6.283, 0, 1.63), web, 0, 0, 0)
  wing.scale.set(3.38, 1.31, 2.45)
  for (let i = 0; i < 10; i++) {
    const a = i * 0.6283,
      x = Math.cos(a),
      z = Math.sin(a)
    tube(canopy, strap, [x * 0.25, -3.43, z * 0.16], [x * 3.3, 0, z * 2.42], 0.009)
  }
  for (let s of [-1, 1]) {
    const l = group(body, s * 0.108, 0, 0)
    legs.push(l)
    tube(l, cloth, [0, 0, 0], [0, -0.42, 0.014], 0.11, 0.092)
    const shin = group(l, 0, -0.42, 0.014)
    knee.push(shin)
    tube(shin, cloth, [0, 0, 0], [0, -0.35, 0.026], 0.093, 0.07)
    for (let j = 0; j < 4; j++)
      oval(shin, cloth, 0, -0.07 - j * 0.065, 0.018, 0.091 - j * 0.004, 0.05, 0.099 - j * 0.004)
    box(l, web, 0, -0.43, -0.06, 0.153, 0.18, 0.09, 0.035)
    box(shin, rubber, 0, -0.395, -0.03, 0.165, 0.218, 0.29, 0.04)
    box(l, cloth, s * 0.09, -0.2, 0, 0.075, 0.2, 0.16, 0.025)
    oval(body, cloth, s * 0.232, 0.437, 0, 0.114, 0.156, 0.13)
    const upper = tube(body, cloth, [0, 0, 0], [0, 1, 0], 0.097, 0.079)
    const fore = tube(body, cloth, [0, 0, 0], [0, 1, 0], 0.081, 0.056)
    const palm = oval(body, glove, 0, 0, 0, 0.058, 0.068, 0.068)
    const joint = oval(body, web, 0, 0, 0, 0.082, 0.083, 0.086)
    elbows.push({ upper, fore, palm, joint, s })
    box(body, patch, s * 0.34, 0.441, 0, 0.012, 0.09, 0.135)
  }
  box(body, cloth, 0, 0.24, 0, 0.42, 0.62, 0.31, 0.09)
  box(body, web, 0, 0.321, -0.012, 0.44, 0.49, 0.37, 0.06)
  box(body, olive, 0, 0.316, 0.215, 0.38, 0.52, 0.196, 0.05)
  box(body, web, 0, 0.29, 0.322, 0.31, 0.3, 0.044, 0.02)
  for (let i = -1; i <= 1; i++) {
    box(body, olive, i * 0.127, 0.23, -0.21, 0.115, 0.19, 0.08, 0.015)
    box(body, strap, 0, 0.3 + i * 0.08, 0.347, 0.302, 0.024, 0.009)
  }
  oval(body, strap, 0, 0.696, 0, 0.142, 0.187, 0.149)
  oval(body, cloth, 0, 0.81, 0, 0.177, 0.129, 0.19)
  box(body, rubber, 0, 0.73, -0.131, 0.267, 0.081, 0.056, 0.025)
  box(body, web, 0, 0.845, -0.175, 0.06, 0.07, 0.03)
  const held = group(body, 0.082, 0.404, -0.26),
    carried = group(held)
  box(carried, steel, 0, 0, 0, 0.074, 0.104, 0.56, 0.012)
  box(carried, gunmetal, 0, -0.117, -0.11, 0.05, 0.172, 0.078, 0.009)
  tube(carried, steel, [0, 0.021, -0.28], [0, 0.021, -0.68], 0.021)
  box(carried, steel, 0, 0.085, 0, 0.052, 0.071, 0.076, 0.008)
  const blade = group(held)
  tube(blade, rubber, [0, -0.128, 0.031], [0, 0.01, 0.031], 0.021)
  box(blade, steel, 0, 0.03, -0.079, 0.005, 0.037, 0.235)
  oval(body, cloth, 0, 0.611, 0.041, 0.117, 0.144, 0.113)
  box(body, strap, 0, 0.756, -0.139, 0.246, 0.076, 0.039, 0.014)
  for (const s of [-1, 1]) {
    oval(body, rubber, s * 0.142, 0.718, 0, 0.046, 0.086, 0.079)
    box(body, web, s * 0.137, 0.466, -0.186, 0.069, 0.225, 0.044, 0.01)
    for (let j = 0; j < 6; j++) box(body, strap, s * 0.148, 0.27 + j * 0.039, 0.35, 0.035, 0.021, 0.026)
  }
  function link(obj, a, b) {
    const d = b.clone().sub(a)
    obj.position.copy(a).lerp(b, 0.5)
    obj.scale.y = d.length()
    obj.quaternion.setFromUnitVectors(v(0, 1, 0), d.normalize())
  }
  const flash = oval(
    body,
    new T.MeshBasicMaterial({ color: 0xffbe63 }),
    0.046,
    0.43,
    -1,
    0.092,
    0.088,
    0.17
  )
  root.traverse((o) => {
    if (o.isMesh) o.castShadow = true
  })
  return {
    root,
    pose(p, t, f, death = 0) {
      const down = Math.min(1, death * 2.35),
        cycle = t * (p.run ? 13 : 9),
        pr = p.prone
      canopy.visible = !!p.drop
      held.visible = !p.car && !p.drop
      carried.visible = p.gun !== 8
      blade.visible = p.gun === 8
      body.position.y = p.car
        ? 0
        : down
          ? 0.93 - 0.72 * down
          : pr
            ? 0.245
            : p.low
              ? 0.66
              : 0.93 + Math.abs(Math.sin(cycle)) * (p.moving ? 0.04 : 0.005)
      body.rotation.x = p.car ? -0.06 : pr ? -1.33 : p.low ? -0.28 : p.run ? -0.2 : 0
      body.rotation.z = down * 1.56
      const reload = p.action ? Math.sin(p.wait * 2) : 0
      const ready = p.ads ? 0.078 : p.run ? -0.116 : 0
      held.position.set(0.083, 0.414 + ready, -0.214)
      held.rotation.x = p.pitch * 0.63 - reload * 0.64
      held.rotation.y = p.run ? 0.48 : 0
      carried.scale.z = p.gun === 3 ? 0.43 : p.gun === 4 ? 1.13 : p.gun === 8 ? 0.29 : 1
      held.updateMatrix()
      for (const { upper, fore, palm, joint, s } of elbows) {
        const a = v(s * 0.214, 0.46, 0)
        const b = p.car
          ? v(s * 0.145, 0.32, -0.356)
          : p.drop
            ? v(s * 0.32, 0.94, -0.08)
            : v(0, -0.045, s > 0 ? 0.031 : -0.289 * carried.scale.z + reload * 0.23).applyMatrix4(
                held.matrix
              )
        const axis = b.clone().sub(a),
          length = axis.length()
        axis.normalize()
        const pole = v(s * 0.73, -1, 0.22)
        pole.addScaledVector(axis, -axis.dot(pole)).normalize()
        const e = a
          .clone()
          .lerp(b, 0.5)
          .addScaledVector(pole, Math.sqrt(Math.max(0.003, 0.312 ** 2 - (length / 2) ** 2)))
        link(upper, a, e)
        link(fore, e, b)
        joint.position.copy(e)
        palm.position.copy(b)
      }
      legs.forEach((o, i) => {
        const phase = cycle + i * Math.PI
        const stride = p.moving ? Math.sin(phase) * (p.run ? 0.72 : 0.48) : 0
        o.rotation.x = p.car
          ? 1.4
          : pr
            ? 1.18 + stride * 0.26
            : p.low
              ? 1.17 + stride * 0.38
              : stride + (p.vy > 1 ? 0.43 : 0)
        knee[i].rotation.x = p.car
          ? -1.49
          : pr
            ? -0.24
            : p.low
              ? -1.9
              : -(p.moving ? 0.78 * Math.max(0, -Math.cos(phase)) : 0.06) - (p.vy > 1 ? 0.59 : 0)
      })
      root.rotation.y = -p.yaw
      flash.visible = f
    },
  }
}
function arms(root) {
  const arm = group(root)
  tube(arm, cloth, [-0.37, -0.39, 0.26], [-0.103, -0.096, -0.234], 0.091, 0.061, 24)
  for (let i = 0; i < 8; i++) {
    const p = [-0.11 - i * 0.027, -0.105 - i * 0.0294, -0.22 + i * 0.05]
    const r = 0.063 + i * 0.003
    tube(arm, cloth, p, [p[0] - 0.012, p[1] - 0.013, p[2] + 0.022], r + 0.004, r, 24)
  }
  tube(arm, strap, [-0.138, -0.135, -0.168], [-0.114, -0.11, -0.213], 0.074, 0.073)
  box(arm, rubber, -0.136, -0.086, -0.17, 0.084, 0.025, 0.072, 0.011).rotation.z = 0.37
  oval(arm, glove, -0.064, -0.055, -0.277, 0.066, 0.064, 0.092).rotation.y = -0.4
  for (let i = 0; i < 4; i++) {
    oval(arm, glove, -0.008, -0.05, -0.234 - i * 0.027, 0.051, 0.023, 0.017)
    oval(arm, rubber, 0.029, -0.031, -0.234 - i * 0.027, 0.016, 0.029, 0.014)
    oval(arm, web, -0.076, -0.032, -0.24 - i * 0.026, 0.023, 0.026, 0.011)
  }
  oval(arm, glove, -0.051, 0.004, -0.284, 0.022, 0.027, 0.076).rotation.x = 0.22
  oval(arm, strap, -0.056, 0.019, -0.319, 0.019, 0.024, 0.039).rotation.x = 0.22
  tube(root, cloth, [0.24, -0.3, 0.34], [0.063, -0.129, 0.046], 0.105, 0.068)
  oval(root, glove, 0.037, -0.101, 0.021, 0.067, 0.081, 0.079)
  for (let i = 0; i < 4; i++) oval(root, glove, 0.005, -0.07 - i * 0.025, -0.011, 0.056, 0.019, 0.024)
  return arm
}
export function weapon(scene) {
  const root = group(scene),
    left = arms(root),
    guns = []
  let mag
  for (let k = 0; k < 9; k++) {
    const g = group(root)
    guns.push(g)
    const color = [gunmetal, steel, olive, gunmetal, olive, steel, gunmetal, olive, steel][k]
    if (k === 8) {
      const blade = new T.Shape()
      blade.moveTo(0, -0.022)
      blade.lineTo(0.126, -0.022)
      blade.quadraticCurveTo(0.18, -0.018, 0.229, 0.019)
      blade.lineTo(0, 0.019)
      blade.closePath()
      const metal = part(
        g,
        new T.ExtrudeGeometry(blade, {
          depth: 0.004,
          bevelThickness: 0.001,
          bevelSize: 0.001,
          bevelSegments: 2,
        }),
        edge,
        0,
        0.033,
        0.016
      )
      metal.rotation.y = 1.57
      box(g, gunmetal, 0, 0.01, 0.02, 0.078, 0.012, 0.056, 0.004)
      tube(g, rubber, [0, -0.17, 0.021], [0, 0.016, 0.021], 0.022, 0.024)
      for (let i = 0; i < 9; i++)
        tube(g, web, [0, -0.016 * i - 0.012, 0.021], [0, -0.016 * i - 0.019, 0.021], 0.024)
      g.rotation.z = 0.47
      continue
    }
    if (k === 3) {
      box(g, glove, 0, -0.064, 0.02, 0.044, 0.16, 0.063, 0.009).rotation.x = -0.19
      box(g, steel, 0, 0.014, -0.04, 0.046, 0.055, 0.248, 0.008)
      for (let i of [-1, 1]) box(g, rubber, i * 0.015, 0.044, 0.057, 0.013, 0.018, 0.023)
      box(g, edge, 0, 0.044, -0.145, 0.007, 0.017, 0.014)
      continue
    }
    const len = [0.54, 0.41, 0.66, 0, 0.79, 0.374, 0.694, 0.69][k]
    if (k === 4 || k === 2) {
      tube(g, gunmetal, [-0.015, 0.021, 0.013], [-0.086, 0.036, 0.025], 0.009)
      oval(g, steel, -0.085, 0.036, 0.025, 0.018, 0.018, 0.018)
      box(g, olive, 0, -0.01, -0.379, 0.073, 0.063, 0.245, 0.012)
    }
    if (k === 6) {
      tube(g, steel, [0, -0.018, -0.26], [0, -0.018, -0.68], 0.023)
      for (let i = 0; i < 14; i++)
        tube(g, web, [0, -0.012, -0.38 - i * 0.012], [0, -0.012, -0.389 - i * 0.012], 0.033)
    }
    if (k === 7) {
      box(g, web, 0, -0.097, -0.157, 0.166, 0.144, 0.169, 0.016)
      for (let i = 0; i < 8; i++)
        tube(g, edge, [-0.058, 0.007, 0.002 - i * 0.013], [-0.058, 0.014, -0.046 - i * 0.013], 0.006)
      tube(g, steel, [0, 0.022, -0.41], [0, 0.022, -0.61], 0.047)
    }
    if (k === 5) tube(g, rubber, [0, 0.01, -0.18], [0, 0.01, -0.372], 0.043)
    box(g, color, 0, 0, -0.034, 0.067, 0.096, 0.277, 0.011)
    const stamp = part(g, new T.PlaneGeometry(0.068, 0.015), serial, -0.0339, -0.014, 0.033)
    stamp.rotation.y = -Math.PI / 2
    box(g, rubber, 0, -0.064, 0.021, 0.055, 0.144, 0.076, 0.009).rotation.x = -0.16
    box(g, steel, 0, 0.003, 0.143, 0.058, 0.077, 0.17, 0.008)
    tube(g, steel, [0, 0.011, 0.04], [0, 0.011, -len], 0.027)
    tube(g, steel, [0, 0.011, -len], [0, 0.011, -len - 0.09], 0.016)
    tube(g, gunmetal, [0, 0.011, -len - 0.085], [0, 0.011, -len - 0.136], 0.023)
    box(g, color, 0, 0.011, -0.262, 0.069, 0.078, 0.222, 0.01)
    for (let s of [-1, 1]) {
      for (let i = 0; i < 8; i++) box(g, rubber, s * 0.0345, 0.022, -0.168 - i * 0.026, 0.004, 0.012, 0.017)
      for (let i = 0; i < 4; i++)
        tube(g, edge, [0, 0.008, 0.072 - i * 0.063], [s * 0.036, 0.008, 0.072 - i * 0.063], 0.005)
      box(g, edge, s * 0.034, 0.021, -0.026, 0.008, 0.012, 0.075)
      box(g, steel, s * 0.044, 0.022, -0.041, 0.017, 0.02, 0.027, 0.004)
    }
    box(g, steel, 0, 0.05, -0.142, 0.044, 0.011, 0.463)
    for (let i = 0; i < 33; i++) box(g, gunmetal, 0, 0.06, 0.081 - i * 0.014, 0.05, 0.011, 0.009)
    mag = box(g, steel, 0, -0.114, -0.122, 0.05, 0.183, 0.086, 0.006)
    mag.rotation.x = 0.14
    g.userData.mag = mag
    box(g, rubber, 0, 0.075, -0.025, 0.065, 0.026, 0.103, 0.006)
    const scope = group(g)
    g.userData.scope = scope
    const grip = box(g, rubber, 0, -0.074, -0.258, 0.044, 0.114, 0.051, 0.009)
    g.userData.grip = grip
    const stock = box(g, olive, 0, 0.047, 0.164, 0.063, 0.041, 0.132, 0.009)
    g.userData.stock = stock
    const R = k === 2 || k === 4 ? 0.045 : 0.036
    const ring = new T.TorusGeometry(R, 0.006, 10, 40)
    for (let i = 0; i < 3; i++)
      part(
        scope,
        ring,
        i === 0 ? gunmetal : rubber,
        0,
        0.117,
        0.007 - i * (k === 2 || k === 4 ? 0.057 : 0.022)
      )
    const shell = part(
      scope,
      new T.CylinderGeometry(R, 0.99 * R, k === 2 || k === 4 ? 0.119 : 0.05, 40, 1, true),
      steel,
      0,
      0.117,
      k === 2 || k === 4 ? -0.047 : -0.015
    )
    shell.rotation.x = Math.PI / 2
    shell.material.side = T.DoubleSide
    tube(scope, rubber, [-0.034, 0.115, -0.013], [-0.065, 0.115, -0.013], 0.017)
    tube(scope, edge, [-0.061, 0.115, -0.013], [-0.066, 0.115, -0.013], 0.014)
    box(g, gunmetal, 0, 0.071, -len + 0.03, 0.014, 0.066, 0.016)
    box(g, steel, 0, 0.099, -len + 0.03, 0.044, 0.01, 0.016)
  }
  const flare = oval(root, new T.MeshBasicMaterial({ color: 0xffcb72 }), 0, 0, -0.72, 0.075, 0.09, 0.14)
  const glow = new T.PointLight(0xff9e40, 0.6, 1)
  root.add(glow)
  glow.position.set(0, 0.1, -0.44)
  return {
    root,
    pose(p, t, motion, ads, kick, look) {
      const side = p.gun === 3 || p.gun === 8
      const parts = guns[p.gun].userData
      if (!side) {
        parts.grip.visible = !!p.gear.grip
        parts.stock.visible = !!p.gear.stock
        parts.mag.scale.y = p.gear.mag ? 1.25 : 1
        parts.scope.scale.set(p.gear.optic ? 1.17 : 1, 1, p.gear.optic ? 1.6 : 1)
      }
      guns.forEach((g, i) => (g.visible = i === p.gun))
      const progress = p.action
        ? Math.sin((Math.PI * p.wait) / { reload: 1.55, swap: 0.36, heal: 2.35 }[p.action])
        : 0
      const drop = Math.max(0, progress),
        run = p.run && motion > 0.1
      const hip = 1 - ads,
        bob = Math.sin(t * 1.55) * 0.002 + Math.sin(t * 10) * motion * 0.009
      root.position.set(
        (0.148 + look * 0.001) * hip + bob * 0.55,
        -0.166 + 0.05 * ads + (side ? 0.067 : 0) + bob * 0.6 - drop * 0.122,
        -0.418 - 0.065 * ads + kick * 0.049
      )
      root.rotation.set(
        kick * 0.079 + 0.021 * hip + drop * 0.39 - (run ? 0.32 : 0),
        hip * 0.158 + drop * 0.55 + (run ? 0.28 : 0),
        -0.045 * hip + drop * 0.66 + bob
      )
      left.position.set(side ? 0.01 : 0, -drop * 0.081, side ? 0.259 : drop * 0.17)
      if (p.gun === 8) {
        root.position.z -= kick * 0.22
        root.rotation.y += kick * 0.63
        left.position.set(-0.12, -0.05, 0.19)
      }
      if (!side) guns[p.gun].userData.mag.position.y = -0.114 - (p.action === 'reload' ? drop * 0.18 : 0)
      flare.position.z = -[0.72, 0.59, 0.84, 0.21, 0.97, 0.55, 0.87, 0.87, 0.32][p.gun]
      flare.visible = glow.visible = kick > 0.59 && p.gun !== 8
    },
  }
}
