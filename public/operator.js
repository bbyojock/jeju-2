// Local space is in metres, facing -Z. The hips, spine, hands and feet have
// independent transforms. Rigid sections share baked geometry across players.
import * as T from './three.js'
const vec = (...a) => new T.Vector3(...a),
  tau = Math.PI * 2
const clip = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const signed = (n, k) => Math.sign(n) * Math.pow(Math.abs(n), k)
const loader = new T.TextureLoader()
export const outfit = new T.Texture(),
  kit = new T.Texture()
export const dressed = Promise.all(
  [
    [outfit, 'fatigues'],
    [kit, 'uniform'],
  ].map(async ([map, name]) => {
    map.image = (await loader.loadAsync('/' + name + '.jpg')).image
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    map.needsUpdate = true
  })
)
const mat = (map, roughness = 0.88) =>
  new T.MeshStandardMaterial({ map, vertexColors: true, roughness, side: T.DoubleSide })
const cloth = mat(outfit),
  field = mat(kit),
  solid = mat(null, 0.74)
const fabric = [10, 10, 612, 612],
  sleeve = [740, 74, 1160, 590],
  trousers = [121, 654, 476, 1242]
const belt = 0x47422e,
  black = 0x201f1b,
  cord = 0x514936,
  thread = 0x85785b,
  leather = 0x362f27
const cache = new Map()
function node(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent?.add(g)
  return g
}
// Merge by fabric within a rigid piece, keeping all articulation on the joints.
function piece(parent, key, build) {
  const g = node(parent)
  if (!cache.has(key)) {
    const src = node(),
      parts = new Map()
    build(src)
    src.updateMatrixWorld(true)
    src.traverseVisible((o) => {
      if (!o.isMesh) return
      const m = o.material
      if (!parts.has(m)) parts.set(m, { pos: [], norm: [], uv: [], color: [], indices: [] })
      const { pos, norm, uv, color, indices } = parts.get(m),
        geo = o.geometry
      const base = pos.length / 3,
        nm = new T.Matrix3().getNormalMatrix(o.matrixWorld),
        v = vec()
      const a = geo.attributes
      for (let i = 0; i < a.position.count; i++) {
        v.fromBufferAttribute(a.position, i).applyMatrix4(o.matrixWorld)
        pos.push(v.x, v.y, v.z)
        v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize()
        norm.push(v.x, v.y, v.z)
        uv.push(a.uv?.getX(i) || 0, a.uv?.getY(i) || 0)
        const col = o.userData.tint || m.color
        const shade = a.color?.getX(i) ?? 1
        color.push(col.r * shade, col.g * shade, col.b * shade)
      }
      if (geo.index) for (const i of geo.index.array) indices.push(i + base)
      else for (let i = 0; i < a.position.count; i++) indices.push(base + i)
    })
    cache.set(
      key,
      Array.from(parts, ([material, data]) => {
        const geo = new T.BufferGeometry()
        for (const [name, a, n] of [
          ['position', data.pos, 3],
          ['normal', data.norm, 3],
          ['color', data.color, 3],
          ['uv', data.uv, 2],
        ])
          geo.setAttribute(name, new T.Float32BufferAttribute(a, n))
        geo.setIndex(data.indices)
        return [geo, material]
      })
    )
  }
  for (const [geom, m] of cache.get(key)) {
    const o = new T.Mesh(geom, m)
    o.castShadow = o.receiveShadow = true
    g.add(o)
  }
  return g
}
function part(g, geom, m, color = 0xffffff, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(geom, m)
  o.userData.tint = new T.Color(color)
  o.position.set(x, y, z)
  g.add(o)
  return o
}
const blob = new T.SphereGeometry(1, 14, 10)
const cube = new T.BoxGeometry()
function oval(g, col, x, y, z, w, h, d) {
  const o = part(g, blob, solid, col, x, y, z)
  o.scale.set(w, h, d)
  return o
}
function trim(g, col, x, y, z, w, h, d) {
  const o = part(g, cube, solid, col, x, y, z)
  o.scale.set(w, h, d)
  return o
}
function cordon(g, col, r, points) {
  const curve = new T.CatmullRomCurve3(points.map((a) => vec(...a)))
  return part(g, new T.TubeGeometry(curve, points.length * 2, r, 6, false), solid, col)
}
// Elliptical sections [height, lateral radius, depth radius, depth offset, lateral offset].
// A periodic displacement models diagonal tension folds around elbows and knees.
function loft(g, rows, options = {}) {
  const {
    material = cloth,
    rect = fabric,
    boxiness = 1,
    fold = 0,
    segments = 24,
    profile,
    tint = 0xffffff,
    project = 0,
  } = options
  const pos = [],
    uv = [],
    indices = [],
    colors = []
  const lo = rows[0][0],
    span = rows.at(-1)[0] - lo
  const [left, top, right, bottom] = rect
  const samples = []
  for (let i = 0; i < rows.length - 1; i++) {
    const a = rows[i],
      b = rows[i + 1],
      count = fold ? Math.max(1, Math.ceil((b[0] - a[0]) / 0.011)) : 1
    for (let j = 0; j < count; j++)
      samples.push(
        Array.from({ length: 5 }, (_, k) => (a[k] || 0) * (1 - j / count) + ((b[k] || 0) * j) / count)
      )
  }
  samples.push(rows.at(-1))
  for (let j = 0; j < samples.length; j++) {
    const [y, w, h, oz = 0, ox = 0] = samples[j],
      v = (y - lo) / span
    for (let i = 0; i <= segments; i++) {
      const angle = tau * (i / segments - 0.5),
        sn = Math.sin(angle),
        cs = Math.cos(angle)
      const pleat =
        fold *
        (0.49 * Math.sin(101 * y + 2.4 * sn) +
          0.31 * Math.cos(174 * y + 3.4 * cs + 1) +
          0.29 * Math.sin(8 * angle + 7 * y))
      const x = signed(sn, boxiness),
        z = -signed(cs, boxiness)
      let u = project
        ? 0.5 + project * (0.69 * x + ((0.31 * 2) / Math.PI) * Math.asin(sn)) * 0.5
        : i / segments
      const q = {
        x: ox + w * x * (1 + pleat),
        y,
        z: oz + h * z * (1 + pleat),
        u: left + u * (right - left),
        v: bottom - v * (bottom - top),
      }
      profile?.(q, sn, cs, v, angle)
      pos.push(q.x, q.y, q.z)
      uv.push(q.u / 1254, 1 - q.v / 1254)
      const ao = clip(0.96 + pleat * 1.48, 0.62, 1.08)
      colors.push(ao, ao, ao)
      const a = j * (segments + 1) + i,
        b = a + segments + 1
      if (i < segments && j < samples.length - 1) indices.push(a, b, a + 1, a + 1, b, b + 1)
    }
  }
  for (let i = 1; i < segments - 1; i++) {
    const k = (samples.length - 1) * (segments + 1)
    indices.push(0, i, i + 1, k, k + i + 1, k + i)
  }
  const geo = new T.BufferGeometry()
  for (const [key, arr, n] of [
    ['position', pos, 3],
    ['uv', uv, 2],
    ['color', colors, 3],
  ])
    geo.setAttribute(key, new T.Float32BufferAttribute(arr, n))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return part(g, geo, material, tint)
}
function pouch(g, rect, x, y, z, w, h, d, back = false) {
  const shape = loft(
    g,
    [
      [0, 0.38 * w, 0.27 * d],
      [0.045 * h, 0.474 * w, 0.453 * d],
      [0.15 * h, w * 0.5, d * 0.5],
      [0.7 * h, w * 0.492, d * 0.494],
      [0.9 * h, w * 0.477, d * 0.489],
      [0.98 * h, w * 0.421, d * 0.376],
      [h, w * 0.36, d * 0.26],
    ],
    { boxiness: 0.43, material: field, rect, project: back ? 1 : -1, fold: 0.032 }
  )
  shape.position.set(x, y, z)
  return shape
}
function pack(g) {
  loft(
    g,
    [
      [0.035, 0.112, 0.058, 0.214],
      [0.064, 0.16, 0.089, 0.22],
      [0.15, 0.174, 0.104, 0.223],
      [0.32, 0.171, 0.098, 0.209],
      [0.45, 0.149, 0.089, 0.194],
      [0.502, 0.125, 0.059, 0.181],
      [0.528, 0.083, 0.046, 0.17],
    ],
    { material: field, rect: [730, 623, 1130, 1231], project: 1, boxiness: 0.54, fold: 0.021 }
  )
  pouch(g, [790, 921, 1119, 1233], 0, 0.068, 0.326, 0.276, 0.209, 0.113, true)
  pouch(g, [803, 709, 1090, 916], 0, 0.284, 0.308, 0.25, 0.147, 0.096, true).rotation.x = -0.07
  cordon(g, belt, 0.009, [
    [-0.071, 0.488, 0.201],
    [-0.051, 0.547, 0.193],
    [0.051, 0.547, 0.193],
    [0.071, 0.488, 0.201],
  ])
  for (const s of [-1, 1]) {
    pouch(g, [652, 949, 735, 1209], 0.164 * s, 0.069, 0.223, 0.084, 0.207, 0.14, true).rotation.y = s * 0.69
    for (const [y, w, d] of [
      [0.175, 0.204, 0.385],
      [0.405, 0.161, 0.347],
    ]) {
      const x = s * w
      trim(g, belt, x, y, 0.222, 0.012, 0.033, 0.163).rotation.x = 0.09
      trim(g, cord, x * 0.805, y, d - 0.067, 0.094, 0.032, 0.012).rotation.y = 0.84 * s
      trim(g, black, x * 0.823, y, d - 0.063, 0.043, 0.038, 0.015).rotation.y = 0.84 * s
      for (let i of [-1, 1])
        trim(g, thread, x * 0.823, y + i * 0.013, d - 0.055, 0.041, 0.003, 0.005).rotation.y = 0.84 * s
    }
    for (const [y, z] of [
      [0.265, 0.38],
      [0.413, 0.345],
      [0.483, 0.293],
    ]) {
      const x = 0.017 * s
      cordon(g, cord, 0.0025, [
        [x, y, z],
        [x + 0.002, y - 0.026, z + 0.013],
        [x + 0.011 * s, y - 0.043, z + 0.009],
      ])
      oval(g, black, x + 0.011 * s, y - 0.045, z + 0.009, 0.005, 0.008, 0.004)
    }
    cordon(g, belt, 0.005, [
      [s * 0.159, 0.105, 0.263],
      [s * 0.151, 0.389, 0.256],
      [s * 0.123, 0.472, 0.253],
      [s * 0.056, 0.497, 0.248],
      [0, 0.497, 0.247],
    ])
  }
}
function trunk(g) {
  loft(
    g,
    [
      [-0.076, 0.141, 0.099],
      [0.014, 0.172, 0.116],
      [0.11, 0.151, 0.102],
      [0.22, 0.15, 0.108],
      [0.35, 0.18, 0.122],
      [0.443, 0.203, 0.117],
      [0.509, 0.189, 0.093],
      [0.548, 0.113, 0.082],
      [0.567, 0.079, 0.071],
    ],
    { fold: 0.048 }
  )
  loft(
    g,
    [
      [0.084, 0.164, 0.124],
      [0.116, 0.167, 0.127],
      [0.274, 0.188, 0.145],
      [0.401, 0.191, 0.148],
      [0.467, 0.143, 0.126],
      [0.481, 0.116, 0.119],
    ],
    { rect: [143, 718, 504, 1210], material: field, boxiness: 0.67, project: -1, fold: 0.014 }
  )
  loft(
    g,
    [
      [0.014, 0.17, 0.124],
      [0.03, 0.18, 0.133],
      [0.077, 0.177, 0.129],
      [0.083, 0.168, 0.123],
    ],
    { material: solid, tint: belt, boxiness: 0.78 }
  )
  trim(g, black, 0, 0.049, -0.135, 0.073, 0.045, 0.016)
  for (let j = 0; j < 10; j++) {
    const a = ((j + 0.5) * Math.PI) / 5
    const x = Math.sin(a) * 0.174,
      z = Math.cos(a) * 0.131
    trim(g, cord, x, 0.047, z, 0.026, 0.068, 0.014).rotation.y = a
    trim(g, thread, x * 1.045, 0.054, z * 1.056, 0.019, 0.002, 0.002).rotation.y = a
  }
  pouch(g, [735, 1014, 812, 1220], -0.124, 0.006, 0.119, 0.093, 0.107, 0.074, true).rotation.y = -0.52
  for (let j = -1; j <= 1; j++)
    pouch(g, [173, 968, 259, 1214], j * 0.096, 0.113, -0.161, 0.092, 0.189, 0.091)
  for (const s of [-1, 1]) {
    const x = s * 0.118
    loft(
      g,
      [
        [0.293, 0.031, 0.011, -0.136, x],
        [0.42, 0.033, 0.016, -0.131, x],
        [0.512, 0.038, 0.047, -0.08, x],
        [0.539, 0.037, 0.073, -0.019, x],
        [0.551, 0.031, 0.065, 0.004, x],
      ],
      { rect: [422, 602, 476, 751], material: field, boxiness: 0.41, project: -1 }
    )
    trim(g, belt, x, 0.442, -0.153, 0.067, 0.045, 0.019)
    trim(g, black, x, 0.445, -0.164, 0.05, 0.015, 0.009)
    pouch(g, [32, 965, 105, 1179], s * 0.171, 0.067, -0.037, 0.085, 0.168, 0.117).rotation.y = -s * 0.82
  }
  pouch(g, [444, 821, 516, 946], -0.137, 0.283, -0.127, 0.073, 0.102, 0.071)
  trim(g, black, -0.138, 0.398, -0.131, 0.055, 0.06, 0.041)
  cordon(g, black, 0.004, [
    [-0.155, 0.412, -0.125],
    [-0.163, 0.553, -0.085],
    [-0.155, 0.611, -0.073],
  ])
  cordon(g, black, 0.005, [
    [-0.121, 0.427, -0.14],
    [-0.075, 0.461, -0.148],
    [-0.094, 0.524, -0.098],
    [-0.074, 0.559, -0.034],
  ])
  loft(
    g,
    [
      [0.482, 0.089, 0.089],
      [0.521, 0.103, 0.107],
      [0.54, 0.088, 0.084],
      [0.57, 0.092, 0.093],
      [0.609, 0.081, 0.08],
      [0.656, 0.071, 0.069],
    ],
    { material: field, rect: [202, 417, 310, 516], fold: 0.089 }
  )
}
function head(g) {
  // Sculpted brow, bridge, eye sockets and cheeks underneath the helmet rim.
  const face = [
    [0.569, 0.05, 0.058, -0.018],
    [0.594, 0.067, 0.078, -0.019],
    [0.624, 0.081, 0.088, -0.016],
    [0.67, 0.088, 0.096, -0.01],
    [0.691, 0.092, 0.096, -0.008],
    [0.709, 0.094, 0.095, -0.008],
    [0.722, 0.095, 0.094, -0.006],
    [0.741, 0.095, 0.092, -0.003],
    [0.754, 0.095, 0.094, -0.004],
    [0.776, 0.096, 0.099, -0.003],
    [0.806, 0.093, 0.093],
    [0.841, 0.072, 0.079],
    [0.854, 0.047, 0.057],
  ]
  loft(g, face, {
    material: field,
    segments: 48,
    profile(q, s, c, v, a) {
      const front = Math.max(0, c)
      q.z -=
        front *
        (0.021 * Math.exp(-((q.x / 0.018) ** 2) - ((q.y - 0.699) / 0.042) ** 2) -
          0.008 * Math.exp(-(((Math.abs(q.x) - 0.034) / 0.02) ** 2) - ((q.y - 0.738) / 0.013) ** 2))
      q.u = 318 - clip(a, -1.28, 1.28) * 129
      q.v = 293 - (q.y - 0.738) * 1640
      if (c < 0.23) {
        q.u = 259 + 49 * s
        q.v = 413 - (q.y - 0.66) * 274
      }
    },
  })
  loft(
    g,
    [
      [0.754, 0.112, 0.134],
      [0.764, 0.118, 0.148],
      [0.797, 0.119, 0.145],
      [0.836, 0.107, 0.133, 0.004],
      [0.871, 0.078, 0.102, 0.006],
      [0.889, 0.048, 0.061],
      [0.897, 0.018, 0.02],
    ],
    {
      segments: 40,
      material: field,
      profile(q, s, c, v, a) {
        q.y -= 0.044 * (1 - v) * Math.max(0, -c)
        q.v = 233 - 217 * v
        q.u = 318 - s * (173 - 64 * v)
        if (c < -0.12) {
          q.u = 1000 + s * (146 - 55 * v)
          q.v = 149 - 100 * v
        }
      },
    }
  )
  for (const s of [-1, 1]) {
    const x = 0.099 * s
    const cup = loft(
      g,
      [
        [0.656, 0.013, 0.023],
        [0.67, 0.022, 0.039],
        [0.7, 0.024, 0.045],
        [0.734, 0.021, 0.042],
        [0.753, 0.012, 0.029],
      ],
      {
        material: field,
        rect: [951, 258, 1074, 407],
        boxiness: 0.73,
        profile(q, sn, cs) {
          q.u = 1012 - 57 * cs
        },
      }
    )
    cup.position.set(x, 0, 0.008)
    cordon(g, black, 0.005, [
      [s * 0.113, 0.693, 0.033],
      [s * 0.123, 0.756, 0.033],
      [s * 0.111, 0.798, -0.044],
    ])
    cordon(g, belt, 0.005, [
      [s * 0.109, 0.756, -0.065],
      [s * 0.121, 0.778, 0.015],
      [s * 0.099, 0.743, 0.077],
    ])
    cordon(g, belt, 0.006, [
      [s * 0.08, 0.712, -0.06],
      [s * 0.075, 0.637, -0.058],
      [s * 0.028, 0.59, -0.093],
      [0, 0.59, -0.095],
    ])
  }
  trim(g, black, 0, 0.819, -0.145, 0.042, 0.057, 0.009)
  trim(g, cord, 0, 0.819, -0.15, 0.031, 0.047, 0.011)
  trim(g, black, 0, 0.82, -0.16, 0.019, 0.024, 0.014)
  cordon(g, black, 0.0035, [
    [-0.12, 0.671, -0.002],
    [-0.115, 0.662, -0.085],
    [-0.072, 0.653, -0.123],
    [-0.045, 0.649, -0.128],
  ])
  oval(g, black, -0.038, 0.649, -0.128, 0.019, 0.012, 0.011)
}
function thigh(g, s) {
  loft(
    g,
    [
      [-0.477, 0.056, 0.049, -0.014],
      [-0.435, 0.076, 0.083, -0.019],
      [-0.371, 0.085, 0.085, -0.016],
      [-0.261, 0.089, 0.094],
      [-0.119, 0.101, 0.111, 0.009],
      [-0.056, 0.103, 0.12, 0.014],
      [0.021, 0.092, 0.109, 0.017],
      [0.073, 0.065, 0.074, 0.009],
    ],
    { rect: [20, 5, 611, 600], fold: 0.058 }
  )
  const patch = loft(
    g,
    [
      [-0.316, 0.024, 0.046],
      [-0.302, 0.031, 0.067],
      [-0.185, 0.032, 0.074],
      [-0.15, 0.025, 0.068],
    ],
    {
      rect: sleeve,
      boxiness: 0.58,
      fold: 0.078,
      profile(q, sn, c) {
        q.u = 967 - 147 * c
      },
    }
  )
  patch.position.set(s * 0.078, 0, 0.006)
  loft(
    g,
    [
      [-0.467, 0.052, 0.019],
      [-0.45, 0.064, 0.025],
      [-0.397, 0.066, 0.031],
      [-0.356, 0.057, 0.025],
      [-0.345, 0.041, 0.018],
    ],
    { rect: [160, 733, 475, 994], project: -1, boxiness: 0.68 }
  ).position.z = -0.077
}
function calf(g) {
  loft(
    g,
    [
      [-0.412, 0.056, 0.053],
      [-0.353, 0.064, 0.064],
      [-0.297, 0.071, 0.073],
      [-0.258, 0.066, 0.062],
      [-0.168, 0.08, 0.087, 0.015],
      [-0.091, 0.076, 0.081, 0.013],
      [-0.048, 0.076, 0.076, 0.009],
      [0.032, 0.069, 0.065],
    ],
    { rect: [9, 29, 581, 485], fold: 0.084 }
  )
}
function boot(g) {
  loft(
    g,
    [
      [-0.104, 0.057, 0.137, -0.06],
      [-0.089, 0.062, 0.142, -0.061],
      [-0.059, 0.063, 0.142, -0.063],
      [-0.037, 0.062, 0.131, -0.06],
      [-0.014, 0.059, 0.106, -0.036],
      [0.028, 0.057, 0.077, -0.011],
      [0.106, 0.063, 0.07],
      [0.128, 0.058, 0.067],
    ],
    {
      rect: [772, 648, 1098, 1191],
      project: -1,
      boxiness: 0.69,
      profile(q, s, c, v) {
        if (c < 0) {
          q.u = 826 - s * 43
          q.v = 1090 - 326 * v
        }
      },
    }
  )
  loft(
    g,
    [
      [-0.121, 0.061, 0.143, -0.062],
      [-0.11, 0.064, 0.148, -0.062],
      [-0.087, 0.064, 0.15, -0.062],
    ],
    { material: solid, tint: 0x221e19, boxiness: 0.59 }
  )
  for (let i = -1; i < 6; i++) trim(g, black, 0, -0.123, 0.013 - i * 0.035, 0.106, 0.009, 0.012)
}
function upper(g, s) {
  loft(
    g,
    [
      [-0.337, 0.043, 0.052],
      [-0.292, 0.067, 0.071],
      [-0.218, 0.072, 0.076],
      [-0.136, 0.076, 0.083],
      [-0.06, 0.084, 0.088],
      [0.002, 0.082, 0.079],
      [0.047, 0.069, 0.063],
      [0.071, 0.043, 0.043],
      [0.078, 0.022, 0.02],
    ],
    { rect: [19, 60, 574, 545], fold: 0.048 }
  )
  const pocket = loft(
    g,
    [
      [-0.218, 0.012, 0.04],
      [-0.192, 0.023, 0.064],
      [-0.092, 0.024, 0.065],
      [-0.064, 0.017, 0.05],
    ],
    {
      rect: [851, 56, 1150, 509],
      fold: 0.04,
      profile(q, sn, c) {
        q.u = 1004 - c * 124
      },
    }
  )
  pocket.position.x = 0.063 * s
}
function forearm(g) {
  loft(
    g,
    [
      [-0.268, 0.048, 0.044],
      [-0.243, 0.055, 0.054],
      [-0.21, 0.053, 0.056],
      [-0.149, 0.061, 0.069],
      [-0.083, 0.068, 0.076],
      [-0.032, 0.067, 0.072],
      [0.035, 0.059, 0.059],
    ],
    { fold: 0.085, rect: [24, 57, 589, 487] }
  )
  loft(
    g,
    [
      [-0.273, 0.05, 0.048],
      [-0.268, 0.053, 0.05],
      [-0.245, 0.054, 0.051],
      [-0.239, 0.052, 0.046],
    ],
    { material: solid, tint: leather }
  )
}
function hand(g, s) {
  loft(
    g,
    [
      [-0.055, 0.024, 0.036],
      [-0.032, 0.037, 0.05],
      [0.021, 0.038, 0.049],
      [0.051, 0.029, 0.046],
    ],
    { material: solid, tint: leather, boxiness: 0.73 }
  )
  oval(g, black, s * 0.032, 0.009, 0.003, 0.011, 0.037, 0.039)
  for (let i = 0; i < 4; i++) {
    const y = 0.031 - 0.021 * i
    cordon(g, leather, 0.011, [
      [s * 0.017, y, -0.027],
      [s * 0.012, y, -0.052],
      [-s * 0.029, y, -0.052],
      [-s * 0.044, y, -0.027],
    ])
    oval(g, black, s * 0.012, y, -0.048, 0.015, 0.009, 0.012)
  }
  cordon(g, leather, 0.014, [
    [s * 0.025, 0.032, 0.021],
    [-s * 0.016, 0.05, 0.01],
    [-s * 0.042, 0.037, -0.014],
  ])
}
// Solve two-link joints with a bend direction and reachable target length.
function solve(a, b, pole, l, m) {
  const axis = b.clone().sub(a),
    d = clip(axis.length(), Math.abs(l - m) + 0.0001, l + m - 0.0001)
  axis.normalize()
  const x = (l * l - m * m + d * d) / (2 * d)
  pole.addScaledVector(axis, -axis.dot(pole)).normalize()
  return a
    .clone()
    .addScaledVector(axis, x)
    .addScaledVector(pole, Math.sqrt(Math.max(0, l * l - x * x)))
}
function link(o, a, b, len) {
  const axis = b.clone().sub(a)
  o.position.copy(a)
  o.scale.y = axis.length() / len
  o.quaternion.setFromUnitVectors(vec(0, -1, 0), axis.normalize())
}
function chute(g) {
  const dome = part(g, new T.SphereGeometry(1, 32, 14, 0, tau, 0, 1.63), solid, 0x544d38, 0, 4.8, 0)
  dome.scale.set(3.38, 1.31, 2.45)
  for (let j = 0; j < 12; j++) {
    const a = (j * tau) / 12,
      c = Math.cos(a),
      s = Math.sin(a)
    cordon(g, cord, 0.007, [
      [0.21 * c, 1.37, 0.17 * s],
      [3.3 * c, 4.8, 2.42 * s],
    ])
  }
}
export function operator(armory, flag) {
  const root = node(),
    pelvis = node(root),
    spine = node(pelvis),
    face = node(spine, 0, 0.57),
    bag = node(spine),
    held = node(spine)
  piece(spine, 'body', trunk)
  const mask = piece(face, 'head', head)
  mask.position.y = -0.57
  const packMesh = piece(bag, 'pack', pack)
  const carrier = piece(spine, 'plates', (g) => {
    pouch(g, [188, 748, 457, 915], 0, 0.303, -0.149, 0.196, 0.122, 0.041)
    for (let s of [-1, 1]) {
      pouch(g, [142, 846, 217, 1153], s * 0.174, 0.146, 0.063, 0.083, 0.148, 0.134, true).rotation.y =
        s * 0.96
    }
  })
  const canopy = piece(root, 'chute', chute)
  const limbs = [-1, 1].map((s) => {
    const shoulder = piece(spine, 'upper' + s, (g) => upper(g, s))
    const patch = new T.Mesh(insignia, flag)
    shoulder.add(patch)
    patch.position.set(0.089 * s, -0.101, -0.007)
    patch.rotation.y = (s * Math.PI) / 2
    return {
      s,
      shoulder,
      elbow: piece(spine, 'forearm', forearm),
      hand: piece(spine, 'hand' + s, (g) => hand(g, s)),
      hip: piece(pelvis, 'thigh' + s, (g) => thigh(g, s)),
      knee: piece(pelvis, 'calf', calf),
      foot: piece(pelvis, 'boot', boot),
    }
  })
  let model, oldGun
  const flash = new T.Mesh(flare, fire)
  held.add(flash)
  return {
    root,
    pose(p, t, f, death = 0) {
      const gun = p.gun ?? 0
      const gear = p.gear || {}
      const signature =
        gun +
        ':' +
        [gear.grip, gear.stock, gear.mag, gear.optic]
          .map(Number)
          .map((n) => (n ? 1 : 0))
          .join('')
      if (signature !== oldGun) {
        if (model) held.remove(model)
        model = piece(held, 'weapon' + signature, (src) => {
          const g = armory()[gun],
            parts = g.userData
          if (parts.mag) {
            parts.grip.visible = !!gear.grip
            parts.stock.visible = !!gear.stock
            parts.mag.scale.y = gear.mag ? 1.25 : 1
            parts.scope.scale.set(gear.optic ? 1.17 : 1, 1, gear.optic ? 1.6 : 1)
          }
          src.add(g)
        })
        oldGun = signature
      }
      const run = p.run,
        pr = p.prone && !p.car,
        low = p.low && !pr && !p.car,
        down = clip(death * 2.1)
      const moving = p.moving && !p.car && !p.drop
      const cycle = t * (pr ? 5 : run ? 12.8 : 8.6)
      const bob = moving ? Math.cos(cycle * 2) * (run ? 0.028 : 0.016) : 0.003 * Math.sin(t * 2)
      const lean = p.car ? -0.07 : pr ? -1.37 : low ? -0.33 : run ? -0.27 : p.ads ? -0.126 : -0.083
      const hips = p.car ? 0 : pr ? 0.244 : low ? 0.562 : 0.952 + bob
      const pitch = clip(p.pitch || 0, -1, 1)
      pelvis.position.set(0, hips * (1 - down) + down * 0.207, low ? 0.091 : 0)
      pelvis.rotation.z = down * 1.56
      spine.rotation.set(
        lean,
        moving ? Math.sin(cycle) * 0.059 : 0,
        moving ? 0.033 * Math.cos(cycle) : 0.008,
        'YXZ'
      )
      face.rotation.set((pr ? 1.06 : -lean * 0.78) + pitch * 0.62, p.ads ? -0.104 : 0.03, 0.015, 'YXZ')
      carrier.visible = !!gear.vest
      bag.visible = !p.car
      bag.rotation.x = 0.032 + Math.sin(cycle * 2) * Number(!!moving) * 0.018
      packMesh.scale.setScalar(p.gear?.bag ? 1.03 : 0.88)
      packMesh.position.set(0, p.gear?.bag ? 0 : 0.058, p.gear?.bag ? 0 : 0.023)
      held.visible = !p.car && !p.drop
      canopy.visible = !!p.drop
      const action = p.action
        ? Math.sin(
            Math.PI * clip((p.wait || 0) / ({ reload: 1.55, heal: 2.35, swap: 0.36 }[p.action] || 1))
          )
        : 0
      const pistol = gun === 3 || gun === 8
      held.position.set(
        pistol ? 0.039 : 0.098,
        pr ? 0.53 : p.ads ? 0.539 : run ? 0.358 : 0.419,
        pr ? -0.064 : pistol ? -0.448 : -0.316
      )
      held.rotation.set(
        (pr ? 1.37 : -lean) +
          pitch * 0.63 -
          (p.ads || pr ? 0 : run ? 0.36 : 0.18) -
          action * 0.45 +
          (f ? 0.057 : 0),
        pistol ? 0.04 : run ? 0.77 : 0.18,
        action * 0.76 + (p.ads ? 0 : -0.092),
        'YXZ'
      )
      held.updateMatrix()
      flash.position.set(0, 0.01, -[0.687, 0.554, 0.794, 0.176, 0.93, 0.514, 0.839, 0.831, 0.2][gun])
      flash.visible = !!f && gun !== 8
      for (const l of limbs) {
        const s = l.s,
          phase = cycle + (s === 1 ? Math.PI : 0)
        const start = vec(s * 0.203, 0.477, 0.003)
        const palm = p.car
          ? vec(s * 0.145, 0.32, -0.356)
          : p.drop
            ? vec(s * 0.31, 0.978, -0.08)
            : vec(
                s * 0.027,
                s === 1 ? -0.073 : -0.045,
                s === 1 ? 0.012 : pistol ? -0.018 : -0.27 + action * 0.155
              ).applyMatrix4(held.matrix)
        if (gun === 8 && s === -1 && !p.car) palm.set(-0.153, 0.244, -0.25)
        const elbow = solve(start, palm, vec(0.56 * s, -1, 0.247), 0.309, 0.318)
        link(l.shoulder, start, elbow, 0.304)
        link(l.elbow, elbow, palm, 0.317)
        l.hand.position.copy(palm)
        l.hand.rotation.copy(held.rotation)
        const stride = moving ? Math.sin(phase) * (run ? 0.409 : low ? 0.185 : 0.284) : s * 0.085
        const lift = moving ? Math.max(0, -Math.cos(phase)) * (run ? 0.29 : low ? 0.11 : 0.144) : 0
        const hip = vec(s * 0.093, 0, 0)
        const jump = p.vy > 1 || p.drop
        const ankle = p.car
          ? vec(s * 0.138, -0.358, -0.492)
          : pr
            ? vec(s * 0.185, -0.074, 0.79 + stride * 0.34)
            : vec(
                s * (low ? 0.174 : 0.135),
                0.127 - hips + lift + (jump ? 0.17 + s * 0.104 : 0),
                stride + (low ? 0.162 * s : 0) + (jump ? 0.142 : 0)
              )
        const knee = solve(
          hip,
          ankle,
          pr ? vec(s * 1.24, -0.21, 0) : vec(s * (low ? 0.291 : 0.088), 0, -1),
          0.428,
          0.419
        )
        link(l.hip, hip, knee, 0.428)
        link(l.knee, knee, ankle, 0.411)
        l.foot.position.copy(ankle)
        l.foot.rotation.set(pr ? -1.48 : jump ? -0.48 : -lift * 1.69, -s * 0.15, 0)
      }
      root.rotation.y = -p.yaw
    },
  }
}
const insignia = new T.PlaneGeometry(0.081, 0.054),
  flare = new T.SphereGeometry(0.06, 9, 6),
  fire = new T.MeshBasicMaterial({ color: 0xffc153 })
