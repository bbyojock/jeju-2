import * as T from './three.js'

// Each sample is a detail on a physical part. All cabin parts use seat height as the datum.
const fabric = new T.Texture()
export const cabinReady = new T.TextureLoader().loadAsync('/fixtures.jpg').then((t) => {
  fabric.image = t.image
  fabric.needsUpdate = true
})
const sample = (x, y, w, h, emission = 0.16) => {
  const map = fabric.clone()
  map.colorSpace = T.SRGBColorSpace
  map.offset.set(x / 1254, 1 - (y + h) / 1254)
  map.repeat.set(w / 1254, h / 1254)
  map.anisotropy = 4
  cabinReady.then(() => (map.needsUpdate = true))
  return new T.MeshStandardMaterial({
    map,
    roughness: 0.7,
    emissiveMap: map,
    emissive: 0xffffff,
    emissiveIntensity: emission,
  })
}
export const seatCover = sample(6, 631, 614, 616)
const hvac = sample(633, 14, 615, 607, 0.28),
  aux = sample(631, 632, 618, 618, 0.27),
  hub = sample(201, 219, 226, 219),
  buttons = [sample(82, 261, 100, 105), sample(444, 261, 100, 105)]
const black = new T.MeshStandardMaterial({ color: 0x222327, roughness: 0.64 }),
  steel = new T.MeshStandardMaterial({ color: 0x979797, metalness: 0.47, roughness: 0.44 })
const trim = [0x343438, 0x343635, 0x4b3c34, 0x535340, 0x232628].map(
  (color) => new T.MeshStandardMaterial({ color, roughness: 0.79 })
)
const indicator = new T.MeshBasicMaterial({ color: 0xfe6e39 })
const dialCache = new Map()
function dial(max, label, army) {
  const key = [max, label, army].join('/')
  if (dialCache.has(key)) return dialCache.get(key)
  const sheet = document.createElement('canvas')
  sheet.width = sheet.height = 384
  const c = sheet.getContext('2d')
  c.translate(192, 192)
  const shade = c.createRadialGradient(0, 0, 4, 0, 0, 190)
  shade.addColorStop(0, '#272a2c')
  shade.addColorStop(0.86, '#101415')
  shade.addColorStop(1, '#363e3f')
  c.fillStyle = shade
  c.fillRect(-192, -192, 384, 384)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * 4.4 - 2.2
    c.save()
    c.rotate(a)
    c.fillStyle = i > 34 ? '#f47650' : army ? '#e3deb7' : '#c3eaf5'
    c.fillRect(-2, -172, i % 5 ? 3 : 5, i % 5 ? 12 : 23)
    c.restore()
    if (i % 5 === 0) {
      c.font = 'bold 26px sans-serif'
      c.fillStyle = '#f8f6e8'
      c.fillText(String((i * max) / 40), Math.sin(a) * 124, -Math.cos(a) * 124)
    }
  }
  c.fillStyle = army ? '#e3d7bb' : '#add4eb'
  c.font = '20px sans-serif'
  c.fillText(label, 0, 78)
  const map = new T.CanvasTexture(sheet)
  map.colorSpace = T.SRGBColorSpace
  const m = new T.MeshBasicMaterial({ map })
  dialCache.set(key, m)
  return m
}
export function cockpit(f, parent, width, y, z, enclosed, { mesh, drum, oval, group }) {
  const { id, military, boat, air } = f
  const rugged = military || air
  const dash = group(parent, 0, y, z)
  const molding = trim[boat ? 4 : military ? 3 : Math.floor(id / 5)]
  const span = Math.min(f.width * 0.86, 2.25)
  const panelWidth = rugged ? 0.386 : id >= 10 && !boat ? 0.286 : 0.333
  const rim = group(dash, -width, 0.271, -0.438)
  rim.rotation.x = -0.29
  const steering = group(rim)
  const gauges = []
  const scale = air ? 320 : boat ? 120 : military ? 160 : 240
  mesh(dash, molding, 0, 0.184, -0.748, span, 0.36, 0.346)
  oval(dash, black, 0, 0.324, -0.778, span * 0.509, 0.052, 0.206)
  mesh(dash, steel, 0, 0.307, -0.57, span, 0.014, 0.019)
  mesh(dash, black, 0, 0.194, -0.565, panelWidth + 0.039, 0.418, 0.149)
  mesh(dash, rugged ? aux : hvac, 0, 0.193, -0.486, panelWidth, 0.369, 0.014).rotation.x = -0.045
  if (!rugged) {
    for (const s of [-1, 1]) {
      mesh(dash, steel, s * (panelWidth / 2 + 0.009), 0.19, -0.486, 0.008, 0.39, 0.022)
      const dialX = s * panelWidth * 0.374
      drum(dash, steel, dialX, 0.132, -0.474, 0.031, 0.018).rotation.x = Math.PI / 2
      drum(dash, black, dialX, 0.132, -0.465, 0.025, 0.018).rotation.x = Math.PI / 2
    }
  }
  for (const side of [-1, 1]) {
    const x = side * (span / 2 - 0.116)
    mesh(dash, steel, x, 0.284, -0.555, 0.161, 0.103, 0.039)
    mesh(dash, black, x, 0.284, -0.536, 0.153, 0.095, 0.02)
    for (let i = -2; i <= 2; i++) mesh(dash, molding, x, 0.284 + i * 0.016, -0.521, 0.144, 0.007, 0.021)
    if (!boat && !air && !enclosed) {
      mesh(dash, black, side * (span / 2 + 0.018), 0.087, 0.054, 0.096, 0.36, 1.41)
      mesh(dash, molding, side * (span / 2 - 0.023), 0.122, 0.012, 0.077, 0.092, 0.575)
      mesh(dash, steel, side * (span / 2 - 0.039), 0.203, -0.182, 0.019, 0.024, 0.139)
    }
  }
  mesh(dash, black, 0, -0.104, -0.067, 0.276, 0.217, 0.876)
  mesh(dash, steel, 0, 0.012, -0.238, 0.136, 0.017, 0.222)
  mesh(dash, black, 0, 0.018, -0.238, 0.126, 0.019, 0.207)
  drum(dash, steel, 0, 0.077, -0.253, 0.017, 0.11)
  oval(dash, black, 0, 0.151, -0.252, 0.043, 0.048, 0.056)
  if (enclosed) {
    for (const s of [-1, 1]) {
      mesh(dash, molding, -width + s * 0.485, 0.66, -0.615, 0.089, 0.54, 0.135)
      mesh(dash, black, -width + s * 0.225, 0.66, -0.62, 0.022, 0.41, 0.054)
    }
    mesh(dash, molding, -width, 0.875, -0.442, 1.08, 0.123, 1.13)
    mesh(dash, black, -width, 0.492, -0.702, 1.04, 0.054, 0.091)
  } else if (!air && !boat) {
    const top = f.height * (f.style === 'cargo' || f.style === 'ambulance' ? 0.89 : 1) - y
    mesh(dash, black, 0, top - 0.066, -0.28, 0.024, 0.151, 0.037)
    mesh(dash, black, 0, top - 0.143, -0.255, 0.238, 0.074, 0.024)
    mesh(dash, steel, 0, top - 0.143, -0.241, 0.22, 0.058, 0.006)
  }
  const cluster = group(dash, -width, 0.413, -0.594)
  cluster.rotation.x = -0.29
  oval(cluster, black, 0, -0.019, -0.084, 0.258, 0.136, 0.096)
  mesh(cluster, black, 0, 0, 0.004, 0.375, 0.184, 0.056)
  for (const s of [-1, 1]) {
    const x = s * 0.096
    drum(cluster, steel, x, 0, 0.034, 0.087, 0.017).rotation.x = Math.PI / 2
    mesh(
      cluster,
      s > 0 ? dial(scale, 'km/h', rugged) : dial(8, '×1000', rugged),
      x,
      0,
      0.044,
      1,
      1,
      1,
      new T.CircleGeometry(0.082, 48)
    )
    const needle = group(cluster, x, 0, 0.046)
    gauges.push(needle)
    mesh(needle, indicator, 0, 0.032, 0, 0.004, 0.076, 0.003)
    drum(needle, black, 0, 0, 0.002, 0.009, 0.004).rotation.x = Math.PI / 2
  }
  if (air || (enclosed && f.style !== 'apc')) {
    for (const sign of [-1, 1]) {
      const stick = group(steering, sign * 0.148, -0.059, 0)
      mesh(stick, black, 0, 0, 0, 0.032, 0.288, 0.032).rotation.x = 0.17
      oval(stick, black, 0, 0.114, 0.018, 0.03, 0.089, 0.034)
      oval(stick, indicator, 0, 0.159, 0.047, 0.011, 0.011, 0.006)
    }
    mesh(steering, black, 0, -0.103, 0, 0.3, 0.034, 0.036)
  } else {
    mesh(steering, black, 0, 0, 0, 1, 1, 1, new T.TorusGeometry(boat ? 0.191 : 0.173, 0.018, 12, 60))
    for (const s of [-1, 1]) {
      mesh(steering, steel, s * 0.113, 0, 0, 0.126, 0.067, 0.02).rotation.z = s * 0.085
      mesh(steering, buttons[(s + 1) / 2], s * 0.106, 0, 0.013, 0.065, 0.055, 0.014)
      mesh(steering, steel, s * 0.047, -0.112, 0, 0.026, 0.14, 0.024).rotation.z = s * 0.317
    }
    oval(steering, black, 0, 0, 0.006, 0.091, 0.081, 0.032)
    mesh(steering, hub, 0, 0, 0.037, 0.119, 0.108, 0.011)
    drum(rim, black, 0, 0, -0.112, 0.057, 0.192).rotation.x = Math.PI / 2
  }
  dash.traverse((o) => {
    o.castShadow = false
  })
  return (v, own) => {
    dash.visible = own !== false
    steering.rotation.z = -v.steer * (air || enclosed ? 0.24 : 1.78)
    gauges[0].rotation.z = 2.2 - 4.4 * Math.min(1, 0.093 + (0.83 * Math.abs(v.speed)) / f.speed)
    gauges[1].rotation.z = 2.2 - 4.4 * Math.min(1, (Math.abs(v.speed) * 3.6) / scale)
  }
}
