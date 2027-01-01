import * as T from './three.js'
import { fleet, drones } from './catalog.js'
import { dist } from './shared.js'
const cube = new T.BoxGeometry(),
  sphere = new T.SphereGeometry(1, 24, 14),
  wheel = new T.CylinderGeometry(1, 1, 1, 28)
const paint = (color, metalness = 0.2, roughness = 0.56) =>
  new T.MeshStandardMaterial({ color, roughness, metalness })
const dark = paint(0x151a1c),
  rubber = paint(0x191919, 0.03, 0.88),
  chrome = paint(0x939e9d, 0.7, 0.26),
  olive = paint(0x565740),
  red = paint(0xb6251b),
  white = paint(0xe5e6d9),
  leather = paint(0x473e34)
const glass = new T.MeshStandardMaterial({
  color: 0x426277,
  metalness: 0.36,
  roughness: 0.2,
  transparent: true,
  opacity: 0.49,
  side: T.DoubleSide,
  depthWrite: false,
})
const panel = new T.MeshBasicMaterial({ color: 0x62cfff })
function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent?.add(g)
  return g
}
function mesh(parent, mat, x, y, z, w, h, d, geo = cube) {
  const m = new T.Mesh(geo, mat)
  m.position.set(x, y, z)
  m.scale.set(w, h, d)
  parent.add(m)
  m.castShadow = m.receiveShadow = mat !== glass
  return m
}
const oval = (...args) => mesh(...args, sphere)
const drum = (g, m, x, y, z, r, len) => mesh(g, m, x, y, z, r, len, r, wheel)
// Ruled surface through cross sections, nose at negative Z.
function shell(group, mat, sections, roof = true) {
  const pos = [],
    tri = [],
    uv = []
  for (const [z, bottom, top, w, ratio = 0.92] of sections) {
    const i = pos.length / 3
    for (const [x, y] of [
      [-w * 0.84, bottom],
      [-w, bottom + 0.16 * (top - bottom)],
      [-w * ratio, top],
      [w * ratio, top],
      [w, bottom + 0.16 * (top - bottom)],
      [w * 0.84, bottom],
    ])
      pos.push(x, y, z)
    for (let k = 0; k < 6; k++)
      uv.push(
        (z - sections[0][0]) / (sections.at(-1)[0] - sections[0][0]),
        [0.08, 0.2, 0.49, 0.89, 0.58, 0.45][k]
      )
    if (i)
      for (let k = 0; k < 6; k++) {
        if (roof === 'cab' && i === 18 && k === 2) continue
        if (!roof && (k === 2 || k === 5)) continue
        const a = i + k,
          b = i + ((k + 1) % 6)
        tri.push(a - 6, a, b, b, b - 6, a - 6)
      }
  }
  for (let k = 1; k < 5; k++) {
    const n = pos.length / 3 - 6
    tri.push(0, k, k + 1, n, n + k + 1, n + k)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(tri)
  geo.computeVertexNormals()
  mat.side = T.DoubleSide
  return mesh(group, mat, 0, 0, 0, 1, 1, 1, geo)
}
const colors = [
  0x909eab, 0x382329, 0x22252a, 0x839387, 0xd1d1be, 0x454c54, 0x253c55, 0xe5e4db, 0x3e4349, 0x858381,
  0xd4d6d6, 0x676764, 0x804039, 0x30383a, 0x9f3829,
]
function camo() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d')
  let seed = 15455
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  ctx.fillStyle = '#5a5f43'
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 47; i++) {
    ctx.fillStyle = ['#494337', '#363831', '#776956', '#4e553f'][i % 4]
    ctx.beginPath()
    ctx.ellipse(random() * 256, random() * 256, 10 + random() * 30, 4 + random() * 8, -0.5, 0, 7)
    ctx.fill()
  }
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  return new T.MeshStandardMaterial({ map: t, roughness: 0.83 })
}
const fatigue = camo()
export function buildVehicle(id) {
  const f = fleet[id],
    { height: H, width: W, length: L, style: S } = f
  const root = group(),
    body = group(root),
    tires = [],
    rotors = []
  const color = f.military ? fatigue : f.boat ? white : paint(colors[id], 0.36, 0.31)
  const light = new T.MeshBasicMaterial({ color: 0xadae9d })
  const track = ['tank', 'tracked', 'engineer'].includes(S)
  const truck = ['cargo', 'ambulance'].includes(S)
  const tallBoat = S === 'passenger' || S === 'ferry'
  const enclosed = track || S === 'apc'
  const cabY = f.boat
    ? tallBoat
      ? 2.23
      : S === 'launch' || S === 'landing'
        ? 1.27
        : 1.55
    : f.air
      ? 1.87
      : enclosed
        ? H * 0.72
        : truck
          ? H * 0.46
          : Math.min(H - 0.79, H * 0.46)
  const cabZ = f.boat
    ? -L * 0.14
    : f.air
      ? -L * 0.32
      : truck
        ? -L * 0.235
        : enclosed
          ? -L * 0.27
          : -L * 0.082
  const gauges = []
  const cabW = f.air ? 0.58 : Math.min(0.77, W * 0.226)
  const seat = (i) =>
    new T.Vector3((i % 2 ? 1 : -1) * cabW, cabY, cabZ + Math.floor(i / 2) * (f.boat ? 0.98 : 0.81))
  const steering = group(body, -cabW, cabY + 0.31, cabZ - 0.38)
  for (const s of [-1, 1]) {
    for (let k = 0; k < Math.ceil(f.seats / 2); k++) {
      mesh(body, leather, s * cabW, cabY - 0.16, cabZ + k * (f.boat ? 0.98 : 0.81), 0.47, 0.16, 0.46)
      mesh(
        body,
        leather,
        s * cabW,
        cabY + 0.06,
        cabZ + 0.23 + k * (f.boat ? 0.98 : 0.81),
        0.47,
        0.63,
        0.105
      ).rotation.x = 0.11
      oval(body, dark, s * cabW, cabY + 0.47, cabZ + 0.25 + k * (f.boat ? 0.98 : 0.81), 0.155, 0.12, 0.064)
    }
  }
  mesh(body, dark, 0, cabY + 0.22, cabZ - 0.62, Math.min(W * 0.88, 2.2), 0.23, 0.36)
  mesh(body, panel, -cabW, cabY + 0.32, cabZ - 0.421, 0.26, 0.084, 0.022)
  const hoop = new T.TorusGeometry(0.17, 0.016, 7, 24)
  mesh(steering, dark, 0, 0, 0, 1, 1, 1, hoop)
  mesh(steering, dark, 0, 0, 0, 0.34, 0.041, 0.043)
  mesh(steering, leather, 0, 0, 0.016, 0.113, 0.085, 0.062)
  mesh(steering, dark, 0, -0.077, 0, 0.043, 0.15, 0.035)
  mesh(body, dark, -cabW, cabY + 0.3, cabZ - 0.61, 0.52, 0.24, 0.17)
  for (const side of [-1, 1]) {
    const dash = group(body, -cabW + side * 0.091, cabY + 0.318, cabZ - 0.508)
    drum(dash, chrome, 0, 0, 0, 0.079, 0.022).rotation.x = Math.PI / 2
    drum(dash, dark, 0, 0, 0.012, 0.072, 0.017).rotation.x = Math.PI / 2
    for (let k = -4; k <= 4; k++)
      mesh(
        dash,
        white,
        0.061 * Math.sin(k * 0.52),
        0.061 * Math.cos(k * 0.52),
        0.024,
        0.004,
        0.011,
        0.003
      ).rotation.z = -k * 0.52
    const needle = group(dash, 0, 0, 0.025)
    gauges.push(needle)
    mesh(needle, red, 0, 0.029, 0, 0.006, 0.06, 0.004)
  }
  if (f.boat) {
    const board = S === 'landing',
      ferry = S === 'ferry',
      tall = ferry || S === 'passenger'
    const deck = tall ? 1.45 : 0.82,
      front = board ? 0.45 : 0.056
    shell(body, color, [
      [-L * 0.5, -0.05, deck * 1.47, W * front, 1],
      [-L * 0.36, -0.53, deck * 1.18, W * 0.4, 1.16],
      [-L * 0.18, -0.67, deck, W * 0.46, 1.07],
      [L * 0.42, -0.56, deck, W * 0.465, 1.05],
      [L * 0.5, -0.18, deck, W * 0.42, 1.05],
    ])
    mesh(body, dark, 0, deck + 0.03, 0, W * 0.72, 0.06, L * 0.72)
    if (board) mesh(body, olive, 0, 1, -L * 0.47, W * 0.89, 1.4, 0.12).rotation.x = 0.23
    const band = f.military ? dark : paint(0x234464)
    const depth = tall ? L * 0.62 : L * 0.31,
      bridge = board ? L * 0.21 : 0
    if (S !== 'launch' && !board) {
      mesh(body, color, 0, deck + 0.42, bridge, W * 0.78, 0.84, depth)
      mesh(body, glass, 0, deck + 1.31, bridge, W * 0.725, 0.95, depth * 0.94)
      mesh(body, color, 0, deck + 1.91, bridge, W * 0.84, 0.16, depth)
      if (tall) {
        mesh(body, white, 0, deck + 2.31, -L * 0.11, W * 0.66, 0.72, L * 0.29)
        mesh(body, glass, 0, deck + 3.1, -L * 0.11, W * 0.62, 0.93, L * 0.27)
        mesh(body, white, 0, deck + 3.58, -L * 0.11, W * 0.71, 0.12, L * 0.32)
      }
      drum(body, chrome, 0, H - 0.48, 0, 0.048, 1.6)
      oval(body, white, 0, H + 0.31, 0, 0.26, 0.19, 0.26)
      mesh(body, white, 0, H, 0.08, 1.34, 0.1, 0.12)
    } else mesh(body, glass, 0, 1.83, cabZ - 0.58, 1.52, 0.68, 0.09).rotation.x = -0.35
    for (const s of [-1, 1]) {
      mesh(body, chrome, s * W * 0.47, deck + 0.72, 0, 0.046, 0.046, L * 0.73)
      for (let j = -5; j <= 5; j++) {
        mesh(body, chrome, s * W * 0.47, deck + 0.36, j * L * 0.071, 0.033, 0.72, 0.033)
        if (tall) mesh(body, color, s * W * 0.362, deck + 1.3, j * depth * 0.089, 0.074, 1, 0.14)
      }
      mesh(body, band, s * W * 0.475, 0.47, 0, 0.094, 0.27, L * 0.76)
      if (tall) {
        mesh(body, band, s * W * 0.391, deck + 0.64, 0, 0.044, 0.23, depth)
        for (let j = -4; j <= 4; j++) {
          mesh(body, dark, s * W * 0.392, deck + 0.642, depth * 0.1 * j, 0.05, 0.16, 0.36)
          mesh(body, chrome, s * W * 0.29, deck + 2.25, j * depth * 0.11, 0.028, 0.52, 0.032)
        }
        mesh(body, chrome, s * W * 0.29, deck + 2.5, 0, 0.04, 0.044, depth * 0.91)
        mesh(body, band, s * W * 0.28, deck + 4.1, 0.073 * L, 0.55, 1.29, 0.86).rotation.x = 0.24
        mesh(body, dark, s * W * 0.28, deck + 4.68, 0.073 * L + 0.15, 0.57, 0.15, 0.9)
        mesh(body, band, s * W * 0.37, deck + 0.55, L * 0.358, 0.26, 0.89, 1.05)
        for (let j = -3; j <= 3; j++)
          mesh(body, rubber, s * W * 0.48, deck * 0.62, j * 0.107 * L, 0.17, 0.78, 0.28)
      }
      mesh(
        body,
        red,
        s * W * 0.475,
        deck + 0.42,
        L * 0.25,
        1,
        1,
        1,
        new T.TorusGeometry(0.25, 0.064, 8, 24)
      ).rotation.y = 1.57
      if (S === 'launch') mesh(body, dark, s * 0.39, 0.46, L * 0.51, 0.39, 1.02, 0.62).rotation.x = -0.17
    }
  } else if (f.air) {
    oval(body, color, 0, 1.98, -1.51, 1.39, 1.46, 3.44)
    oval(body, glass, 0, 2.21, -4.63, 1.23, 1.02, 1.79)
    mesh(body, dark, 0, 2.45, -6.28, 0.08, 1.2, 0.085).rotation.x = 0.19
    shell(body, olive, [
      [0.25, 1.19, 3, 0.91],
      [3.5, 1.92, 2.72, 0.48],
      [8.32, 2.51, 2.91, 0.18],
    ])
    mesh(body, olive, 0, 3.43, 7.96, 0.23, 2.84, 1.02).rotation.x = 0.32
    mesh(body, olive, 0, 2.53, 6.55, 3.2, 0.14, 0.74)
    drum(body, dark, 0, 3.95, -1.83, 0.16, 1.25)
    for (const s of [-1, 1]) {
      oval(body, olive, s * 0.54, 3.23, -1, 0.52, 0.51, 1.7)
      for (let i = 0; i < 4; i++) mesh(body, glass, s * 1.36, 2.27, -3.62 + i * 0.92, 0.052, 0.68, 0.72)
      for (const z of [-3.9, 0.4]) {
        mesh(body, dark, s * 0.92, 0.58, z, 0.12, 1.12, 0.12)
        drum(body, rubber, s * 0.96, 0.28, z, 0.28, 0.25).rotation.z = Math.PI / 2
      }
    }
    const main = group(body, 0, 4.53, -1.83),
      tail = group(body, 0.25, 4.21, 8.2)
    rotors.push(main, tail)
    tail.rotation.z = Math.PI * 0.5
    for (const a of [0, Math.PI / 2]) {
      mesh(main, dark, 0, 0, 0, 15.8, 0.044, 0.285).rotation.y = a
      mesh(tail, dark, 0, 0, 0, 2.76, 0.041, 0.14).rotation.y = a
    }
  } else {
    const sedan = S === 'sedan' || S === 'cross',
      armored = track || S === 'apc'
    const r = track ? 0.35 : f.military ? 0.49 : sedan ? 0.318 : 0.375
    const baseY = f.military ? 0.46 : 0.21,
      waist = armored ? H * 0.73 : truck ? H * 0.52 : H * 0.61
    shell(
      body,
      color,
      [
        [-L * 0.5, baseY + 0.1, waist * 0.81, W * 0.385],
        [-L * 0.46, baseY, waist * 0.89, W * 0.48],
        [-L * 0.28, baseY, waist, W * 0.5],
        [L * 0.32, baseY, waist, W * 0.5],
        [L * 0.47, baseY + 0.03, waist * 0.94, W * 0.48],
        [L * 0.5, baseY + 0.13, waist * 0.85, W * 0.408],
      ],
      armored || truck ? true : 'cab'
    )
    if (armored) {
      for (const sign of [-1, 1]) {
        mesh(body, color, sign * W * 0.441, waist * 0.785, 0, W * 0.15, 0.34, L * 0.95)
        for (let i = 0; i < 7; i++)
          mesh(
            body,
            olive,
            sign * W * 0.515,
            waist * 0.62,
            (i - 3) * L * 0.13,
            0.062,
            0.46,
            L * 0.12
          ).rotation.z = sign * 0.12
        for (let i = 0; i < 3; i++)
          mesh(body, dark, sign * W * 0.23, waist + 0.067, L * (0.295 + i * 0.05), W * 0.26, 0.07, 0.13)
        drum(body, dark, sign * 0.76, H + 0.61, 1.12, 0.015, 1.95)
        drum(body, olive, sign * 0.54, waist + 0.61, 0.32, 0.32, 0.12)
        mesh(body, dark, sign * 0.515, waist + 0.73, 0.24, 0.29, 0.14, 0.17)
      }
      if (S === 'tank')
        shell(body, color, [
          [-1.54, waist + 0.22, waist + 0.42, 0.59],
          [-0.68, waist + 0.06, waist + 0.56, 1.54],
          [1.2, waist + 0.07, waist + 0.56, 1.5],
          [1.8, waist + 0.11, waist + 0.46, 1.35],
        ])
      drum(body, olive, 0, waist + 0.05, 0, W * 0.34, 0.33)
      mesh(body, color, 0, waist + 0.32, 0.14, W * 0.58, 0.52, L * 0.32)
      if (S !== 'engineer' && S !== 'apc') {
        drum(body, olive, 0, waist + 0.38, -L * 0.46, S === 'tank' ? 0.115 : 0.061, L * 0.69).rotation.x =
          Math.PI * 0.5
        oval(body, olive, 0, waist + 0.4, -L * 0.15, 0.55, 0.32, 0.35)
      }
      if (S === 'engineer') {
        mesh(body, olive, 0, 0.69, -L * 0.52, W * 1.18, 1.21, 0.25).rotation.x = 0.2
        mesh(body, olive, 1.19, waist + 0.44, -0.42, 0.37, 0.46, 4.63).rotation.x = -0.23
      }
      for (const s of [-1, 1]) mesh(body, dark, s * 0.745, waist - 0.07, -L * 0.305, 0.64, 0.17, 0.19)
    } else {
      const front = truck ? -0.389 : sedan ? -0.292 - (id % 4) * 0.009 : -0.32,
        back = truck ? -0.082 : sedan ? 0.313 + (id % 5) * 0.014 : 0.457
      const start = front + (sedan ? 0.169 : 0.088),
        end = back - (sedan ? 0.163 : 0.044),
        top = truck ? H * 0.89 : H
      shell(
        body,
        glass,
        [
          [front * L, waist * 0.96, waist, W * 0.44],
          [start * L, waist, top, W * 0.462, 0.86],
          [end * L, waist, top, W * 0.462, 0.86],
          [back * L, waist * 0.95, waist, W * 0.441],
        ],
        true
      )
      mesh(body, color, 0, top, ((start + end) * L) / 2, W * 0.805, 0.085, (end - start) * L + 0.091)
      for (const s of [-1, 1]) {
        for (const [a, b] of [
          [front, start],
          [back, end],
          [(start + end) / 2, (start + end) / 2],
        ]) {
          const p = new T.Vector3(s * W * 0.445, waist, a * L),
            q = new T.Vector3(s * W * 0.397, top, b * L),
            v = q.clone().sub(p)
          mesh(
            body,
            color,
            ...p.addScaledVector(v, 0.5).toArray(),
            0.077,
            v.length(),
            0.086
          ).quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize())
        }
        oval(body, color, s * W * 0.524, waist + 0.095, front * L + 0.19, 0.149, 0.081, 0.081)
        for (let j = 0; j < (truck ? 1 : 2); j++) {
          mesh(body, chrome, s * W * 0.475, waist - 0.11, cabZ + 0.21 + j * 0.85, 0.05, 0.037, 0.17)
          mesh(body, dark, s * W * 0.49, waist * 0.67, cabZ + 0.4 + j * 0.86, 0.015, waist * 0.53, 0.012)
        }
      }
      if (truck) {
        const amb = S === 'ambulance'
        mesh(body, amb ? white : color, 0, H * 0.75, L * 0.189, W * 0.96, H * 0.5, L * 0.6)
        for (const s of [-1, 1]) {
          if (amb) {
            mesh(body, red, s * W * 0.483, H * 0.77, L * 0.19, 0.03, 0.18, 0.82)
            mesh(body, red, s * W * 0.483, H * 0.77, L * 0.19, 0.03, 0.84, 0.18)
          } else
            for (let j = 0; j < 7; j++)
              mesh(body, olive, s * W * 0.49, H * 0.75, L * (0.085 * j - 0.06), 0.045, H * 0.5, 0.058)
        }
      }
      if (S === 'tactical') {
        drum(body, rubber, -0.34, waist * 0.8, L * 0.506, 0.415, 0.16).rotation.x = 1.57
        drum(body, olive, -0.34, waist * 0.8, L * 0.524, 0.24, 0.072).rotation.x = 1.57
        for (const sign of [-1, 1]) {
          mesh(body, olive, sign * 0.74, waist + 0.537, L * 0.42, 0.248, 1, 0.19)
          mesh(body, dark, sign * W * 0.51, 0.48, 0, 0.13, 0.09, L * 0.45)
          mesh(body, olive, sign * 0.592, H + 0.081, 0.3, 0.056, 0.099, 2.61)
        }
        if (id === 15) drum(body, dark, -0.79, H + 0.66, 0.92, 0.014, 1.62)
      }
      if (id === 16) {
        drum(body, olive, 0, H + 0.12, 0, 0.42, 0.22)
        drum(body, dark, 0.4, H + 0.58, 0.17, 0.013, 1.31)
      }
    }
    const count = track ? 7 : S === 'apc' ? 4 : truck && id === 18 ? 3 : 2
    for (const s of [-1, 1]) {
      if (track) {
        mesh(body, rubber, s * W * 0.426, 0.52, 0, W * 0.176, 0.88, L * 0.93)
        for (let k = -8; k <= 8; k++)
          mesh(body, dark, s * W * 0.429, 0.084, k * L * 0.053, 0.64, 0.16, L * 0.047)
      }
      for (let i = 0; i < count; i++) {
        const z =
          count === 3
            ? [-0.322, 0.167, 0.312][i] * L
            : (i / (count - 1) - 0.5) * L * (track ? 0.81 : count === 4 ? 0.72 : 0.605)
        const pivot = group(body, s * W * (track ? 0.475 : 0.456), r, z),
          spin = group(pivot)
        tires.push({ pivot, spin, steer: i === 0, r })
        drum(spin, rubber, 0, 0, 0, r, r * 0.73).rotation.z = Math.PI / 2
        drum(spin, track ? olive : chrome, s * r * 0.345, 0, 0, r * 0.64, r * 0.135).rotation.z =
          Math.PI / 2
        for (let n = 0; n < 5; n++)
          mesh(spin, dark, s * r * 0.424, 0, 0, 0.026, r * 1.17, r * 0.096).rotation.x = (n * Math.PI) / 5
      }
      mesh(
        body,
        light,
        s * W * 0.32,
        waist * 0.712,
        -L * 0.499,
        W * 0.205,
        id % 3 === 1 ? 0.125 : 0.072,
        0.06
      )
      mesh(body, red, s * W * 0.303, waist * 0.719, L * 0.499, W * 0.196, 0.113, 0.066)
    }
    const grille = id < 5 ? 0.55 : id < 10 ? 0.63 : 0.48
    mesh(body, dark, 0, waist * 0.56, -L * 0.504, W * grille, waist * 0.32, 0.052)
    if (!f.military) {
      mesh(body, dark, 0, waist * 0.32, -L * 0.488, W * 0.83, 0.09, 0.15)
      mesh(body, white, 0, waist * 0.46, -L * 0.528, 0.45, 0.098, 0.022)
      mesh(body, white, 0, waist * 0.61, L * 0.508, 0.47, 0.105, 0.018)
      mesh(body, chrome, 0, waist * 0.85, L * 0.496, W * 0.69, 0.034, 0.026)
      if ([1, 2, 4, 6, 12, 14].includes(id))
        mesh(body, red, 0, waist * 0.743, L * 0.505, W * 0.65, 0.038, 0.027)
      if (id >= 10) mesh(body, chrome, 0, waist * 0.62, -L * 0.521, 0.086, 0.086, 0.034).rotation.z = 0.785
      for (let s of [-1, 1]) {
        mesh(body, dark, s * W * 0.49, 0.24, 0, 0.065, 0.104, L * 0.48)
        mesh(body, chrome, s * W * 0.46, waist, 0.06, 0.032, 0.026, L * 0.54)
        if ([3, 4, 7, 8, 9, 13].includes(id))
          mesh(body, chrome, s * W * 0.342, H + 0.07, L * 0.09, 0.045, 0.054, L * 0.53)
        if ([5, 6, 7, 8, 9, 11, 13].includes(id))
          mesh(body, light, s * W * 0.403, waist * 0.64, -L * 0.482, 0.056, 0.22, 0.071).rotation.z =
            -s * 0.4
        for (let j = 0; j < 3; j++)
          mesh(body, red, s * W * (0.281 + j * 0.041), waist * 0.695, L * 0.503, 0.042, 0.126, 0.062)
      }
    }
    if (!f.military && id % 3)
      for (let i = -2; i <= 2; i++)
        mesh(body, chrome, 0, waist * (0.56 + i * 0.055), -L * 0.512, W * grille * 0.97, 0.012, 0.041)
    else
      for (let i = -4; i <= 4; i++)
        mesh(
          body,
          f.military ? olive : chrome,
          i * W * 0.051,
          waist * 0.56,
          -L * 0.512,
          0.018,
          waist * 0.26,
          0.041
        )
    if (id < 5) mesh(body, light, 0, waist * 0.778, -L * 0.511, W * 0.736, 0.023, 0.038)
  }
  const smoke = oval(body, paint(0x242320), 0, H, -L * 0.26, 0.41, 0.7, 0.41)
  const beam = new T.SpotLight(0xffefc2, 0, 52, 0.51, 0.52, 1.24)
  beam.position.set(0, H * 0.76, -L * 0.52)
  beam.target.position.set(0, 0.12, -L * 0.52 - 14)
  body.add(beam, beam.target)
  root.traverse((o) => {
    if (o.isMesh) o.frustumCulled = true
  })
  return {
    root,
    body,
    seat,
    pose(v, t, own) {
      root.position.set(v.x, v.y, v.z)
      root.rotation.y = -v.yaw
      gauges.forEach(
        (g, i) => (g.rotation.z = 2.07 - 4.14 * Math.min(1, (Math.abs(v.speed) / f.speed) * (i ? 1 : 1.25)))
      )
      body.rotation.x = v.tilt + Math.sin(v.travel * 2) * Math.min(0.018, Math.abs(v.speed) * 0.001)
      body.rotation.z = v.roll
      steering.rotation.z = -v.steer * 1.78
      for (const w of tires) {
        w.spin.rotation.x = -v.travel / w.r
        if (w.steer) w.pivot.rotation.y = -v.steer * 0.46
      }
      rotors.forEach((o, i) => (o.rotation.y = t * (i ? 61 : 29) * (v.hp ? 1 : 0)))
      light.color.set(v.lights ? 0xfffbd9 : 0x9da69f)
      beam.visible = v.lights && own
      beam.intensity = 320
      smoke.visible = v.hp < 65
      smoke.position.y = H + 0.1 + Math.sin(t * 3) * 0.13
    },
  }
}
export function buildDrone(type) {
  const f = drones[type],
    root = group(),
    fans = [],
    fixed = type === 4,
    paintwork = type === 0 ? white : type > 2 ? olive : dark
  root.scale.setScalar(f.span)
  oval(root, paintwork, 0, 0, 0, 0.109, 0.074, fixed ? 0.46 : 0.193)
  if (fixed) {
    mesh(root, olive, 0, 0.027, -0.02, 1, 0.023, 0.14)
    for (const s of [-1, 1])
      mesh(root, olive, s * 0.083, 0.079, 0.347, 0.019, 0.22, 0.116).rotation.z = -s * 0.64
    mesh(root, olive, 0, 0.029, 0.345, 0.265, 0.02, 0.115)
    const hub = group(root, 0, 0, 0.49)
    mesh(hub, dark, 0, 0, 0, 0.265, 0.018, 0.012)
    fans.push(hub)
  } else {
    const count = [4, 4, 6, 8][type]
    for (let i = 0; i < count; i++) {
      const a = ((i + 0.5) * 2 * Math.PI) / count,
        x = Math.cos(a) * 0.386,
        z = Math.sin(a) * 0.386
      mesh(root, paintwork, x / 2, 0, z / 2, 0.395, 0.032, 0.04).rotation.y = -a
      drum(root, dark, x, 0.027, z, 0.035, 0.082)
      const rot = group(root, x, 0.077, z)
      fans.push(rot)
      mesh(rot, dark, 0, 0, 0, 0.31, 0.009, 0.03)
      oval(root, i % 2 ? red : panel, x, -0.012, z, 0.016, 0.016, 0.016)
    }
    if (type > 0)
      for (const s of [-1, 1]) {
        mesh(root, chrome, s * 0.11, -0.112, 0, 0.013, 0.19, 0.019)
        mesh(root, dark, s * 0.11, -0.205, 0, 0.023, 0.023, 0.31)
      }
  }
  oval(root, dark, 0, -0.086, -0.116, 0.067, 0.062, 0.058)
  oval(root, panel, 0, -0.081, -0.169, 0.026, 0.028, 0.017)
  return {
    root,
    pose(d, t) {
      root.position.set(d.x, d.y, d.z)
      root.rotation.set(-d.speed * 0.006, -d.yaw, 0.042 * Math.sin(t * 2), 'YXZ')
      fans.forEach((a) => (a.rotation[fixed ? 'z' : 'y'] = t * 71))
    },
  }
}
const crates = paint(0x62553a),
  gold = paint(0xe69e34)
export function objects(scene) {
  const pool = new Map()
  const shared = new Set([cube, sphere, wheel])
  function clear(o) {
    o.removeFromParent()
    o.traverse((n) => {
      if (n.geometry && !shared.has(n.geometry)) n.geometry.dispose()
    })
  }
  function sync(state, p, t, third) {
    const active = new Set()
    const show = (id, fn) => {
      active.add(id)
      if (!pool.has(id)) {
        const o = fn()
        pool.set(id, o)
        scene.add(o.root)
      }
      return pool.get(id)
    }
    for (const v of state.cars)
      if (dist(p.uav || p, v) < 420 || p.car === v.id) {
        const o = show('v' + v.id + ':' + v.model, () => buildVehicle(v.model))
        o.pose(v, t, p.car === v.id)
      }
    for (const q of state.players)
      if (q.uav && ((p !== q && p.id !== q.id) || third)) {
        const d = q.uav
        show('u' + q.id + d.type, () => buildDrone(d.type)).pose(d, t)
      }
    for (const b of state.loot) {
      show('l' + b.id, () => {
        const root = group()
        root.position.set(b.x, b.y + 0.04, b.z)
        const kit = b.name.includes('Cache')
        mesh(root, kit ? dark : crates, 0, 0.152, 0, 0.66, 0.304, 0.42)
        for (const s of [-1, 1]) mesh(root, kit ? red : gold, 0.211 * s, 0.16, 0, 0.047, 0.322, 0.437)
        mesh(root, dark, 0, 0.17, 0.226, 0.128, 0.067, 0.021)
        return { root }
      })
    }
    for (const b of state.projectiles) {
      const o = show('g' + b.id, () => {
        const mat = new T.MeshBasicMaterial({
          color: b.k === 'frag' ? 0xff9225 : 0xc9ccca,
          transparent: true,
          opacity: 0.86,
        })
        const root = group()
        for (let i = 0; i < 14; i++)
          oval(
            root,
            mat,
            Math.sin(i * 4.6) * 0.5,
            Math.sin(i * 1.5) * 0.36 + 0.25,
            Math.cos(i * 3.8) * 0.54,
            0.67,
            0.53,
            0.75
          )
        return { root }
      })
      o.root.position.set(b.x, b.y, b.z)
      o.root.scale.setScalar(b.burst ? (b.k === 'smoke' ? Math.min(5, -b.fuse * 6) : 2) : 0.083)
    }
    for (const [key, v] of pool)
      if (!active.has(key)) {
        clear(v.root)
        pool.delete(key)
      }
  }
  return { sync, get: (v) => pool.get('v' + v.id + ':' + v.model) }
}
