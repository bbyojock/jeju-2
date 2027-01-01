// Geometry descriptors used by the renderer, movement, bots and server hit tests.
import { height, biome, inside, structure, dist, clamp } from './shared.js'
import { ports, sailing } from './catalog.js'
export const lighthouseSites = [
  [81403, 12112],
  [81687, 8364],
  [83522, 9541],
  [82913, 11968],
]
const walks = ports.map((p, i) => {
  const [x, z] = sailing[i ? sailing.length - 1 : 0],
    d = Math.hypot(p.x - x, p.z - z)
  return [4, p.x, p.z, x + ((p.x - x) * 14) / d, z + ((p.z - z) * 14) / d, 4.5]
})
const fittings = walks.map(([, x, z, u, v]) => {
  const angle = Math.atan2(v - z, u - x),
    c = Math.cos(angle),
    s = Math.sin(angle),
    points = []
  for (let d = 0; d < Math.hypot(u - x, v - z); d += 12) {
    for (const side of [-1, 1])
      points.push([
        x + c * d - 2 * s * side,
        z + s * d + 2 * c * side,
        side === 1 && d % 24 === 0 ? 4.9 : 0.84,
      ])
  }
  if (x === ports[0].x)
    for (const side of [-1, 1]) points.push([x + c * 13 + side * 3.94, z + s * 13, 4.66])
  return points
})
export function wharf(x, z) {
  if (x < 79500 || z > 14500 || z < 11500) return false
  return walks.some((r) => segmentDistance(x, z, r) < 2.25)
}
export function harborGround(x, z) {
  return (
    x > 79500 &&
    z < 14500 &&
    z > 11500 &&
    (ports.some((p) => Math.hypot(x - p.x, z - p.z) < 45) || wharf(x, z))
  )
}
export const point = (b, u, v) => ({ x: b.x + b.c * u - b.s * v, z: b.z + b.s * u + b.c * v })
export const local = (b, x, z) => [(x - b.x) * b.c + (z - b.z) * b.s, (z - b.z) * b.c - (x - b.x) * b.s]
export function design(row) {
  const b = structure(row)
  b.id = b.x + '_' + b.z
  b.access = b.w >= 6 && b.d >= 5 && b.w < 85 && b.d < 65 && b.y > 0
  if (b.access) {
    let a = point(b, 0, b.d / 2),
      z = point(b, 0, -b.d / 2)
    b.y = Math.max(b.y, height(a.x, a.z), height(z.x, z.z)) + 0.12
    b.floors = b.levels > 1 && b.w >= 8 && b.d >= 7 ? Math.min(4, b.levels) : 1
    b.stair = -b.d / 2 + 1.28
    b.run = Math.min(5, b.w - 3)
  }
  return b
}
export function openings(b) {
  if (!b.access) return []
  let out = []
  for (const sign of [1, -1]) {
    const v = (sign * b.d) / 2
    for (const i of [-1, 0, 1]) {
      const u = b.w * 0.31 * i
      out.push({
        ...point(b, u, v),
        u,
        v,
        y: b.y,
        key: b.id + '_' + sign + '_' + i,
        kind: i ? 'window' : 'door',
        w: i ? 1.55 : 1.75,
      })
    }
  }
  return out
}
export function furniture(b) {
  const w = b.w / 2,
    d = b.d / 2
  const items = [
    [-w + 1.04, d - 1.02, 1.48, 0.76, 0.81, 'desk'],
    [w - 0.62, d - 1.52, 0.72, 2.05, 0.86, 'sofa'],
  ]
  if (b.w > 8 && b.d > 7)
    items.push([1.32, d - 1.25, 0.14, 2.5, 3.14, 'wall'], [-w + 0.46, 0.15, 0.64, 1.15, 1.96, 'cabinet'])
  return items
}
export function floorAt(b, u, v, y) {
  if (b.floors === 1) return b.y
  const k = clamp(Math.floor((y - b.y + 0.26) / 3.25), 0, b.floors - 1)
  const rise = clamp((u + b.run / 2) / b.run, 0, 1) * 3.25
  if (Math.abs(v - b.stair) < 0.83 && Math.abs(u) < b.run / 2) {
    const level = clamp(Math.round((y - b.y - rise) / 3.25), 0, b.floors - 2)
    const floor = b.y + level * 3.25 + rise
    if (floor < y + 0.48) return floor
  }
  return b.y + k * 3.25
}
export function houseHit(b, x, z, y, state = {}, ray = false, pad = ray ? 0.05 : 0.33) {
  if (!inside(b, x, z, pad) || y > b.y + b.h) return false
  if (!b.access || pad > 0.6) return true
  const [u, v] = local(b, x, z),
    h = y - b.y,
    W = b.w / 2,
    D = b.d / 2
  if (Math.abs(u) > W - pad - 0.09) return true
  if (Math.abs(v) > D - pad - 0.09) {
    const i = Math.round(u / (b.w * 0.31))
    if (Math.abs(i) > 1 || Math.abs(u - i * b.w * 0.31) > (i ? 0.775 : 0.875) - pad) return true
    const id = b.id + '_' + Math.sign(v) + '_' + i
    return !state[id] || h > 2.29 || (i !== 0 && (ray ? h < 0.88 : h < 0.6)) || (ray && h < 0)
  }
  if (ray && (h < 0 || (h > 3 && h % 3.25 < 0.16))) return true
  for (const [a, c, w, d, high] of furniture(b)) {
    if (Math.abs(u - a) < w / 2 + pad && Math.abs(v - c) < d / 2 + pad && Math.max(0, h) % 3.25 < high)
      return true
  }
  if (!ray && b.floors > 1 && Math.abs(v - b.stair) < 0.84 && Math.abs(u) < b.run / 2) {
    const level = clamp(Math.round((h - (u / b.run + 0.5) * 3.25) / 3.25), 0, b.floors - 2)
    const diff = level * 3.25 + (u / b.run + 0.5) * 3.25 - h
    if (diff > 0.48 && diff < 2.05) return true
  }
  return false
}
export function segmentDistance(x, z, [, a, b, c, d]) {
  const t = clamp(((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1), 0, 1)
  return Math.hypot(x - a - t * (c - a), z - b - t * (d - b))
}
export function random(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export function nature(X, Z, skip) {
  const out = [],
    rng = random(X * 183631 + Z * 87211)
  for (let i = 0; i < 18; i++) {
    const x = (X + rng()) * 32,
      z = (Z + rng()) * 32,
      y = height(x, z),
      angle = rng() * 6.28,
      k = rng(),
      j = rng(),
      kind = biome(x, z)
    if (y < 0.16 || harborGround(x, z)) continue
    const rock = (y < 2.8 && kind !== 4) || y > 1710 || Math.abs(height(x - 3, z) - y) > 1.85 || j < 0.025
    if (!rock && (i >= (kind === 1 ? 14 : kind === 3 ? 1 : kind === 2 ? 2 : 3) || k < 0.22 || y > 1670))
      continue
    const size = rock ? 0.22 + k * k * 1.75 : kind === 2 ? 4 : 5 + j * 7
    const radius = rock ? size * 0.96 : size * 0.037
    if (skip(x, z, Math.max(0.9, radius))) continue
    out.push({ x, z, y, rock, angle, size, radius, pine: k > 0.65 })
  }
  return out
}
export function propHit(o, x, z, y, pad = 0.31) {
  return (
    (x - o.x) ** 2 + (z - o.z) ** 2 < (pad + o.radius) ** 2 && y < o.y + o.size * (o.rock ? 0.62 : 0.78)
  )
}
export const gridKey = (x, z) => Math.floor(x / 32) * 4096 + Math.floor(z / 32)
export function spatial(cells) {
  const grid = new Map(),
    cache = new Map()
  for (const rows of Object.values(cells))
    for (const r of rows) {
      let [t, x, z, u, v, w] = r
      let b = t ? r : design(r),
        d = t ? w / 2 + 2 : Math.hypot(u, v) / 2 + 3
      if (!t) {
        u = x
        v = z
      }
      for (let i = Math.floor((Math.min(x, u) - d) / 32); i <= Math.floor((Math.max(x, u) + d) / 32); i++)
        for (
          let j = Math.floor((Math.min(z, v) - d) / 32);
          j <= Math.floor((Math.max(z, v) + d) / 32);
          j++
        ) {
          let k = i * 4096 + j
          if (!grid.has(k)) grid.set(k, { houses: [], paths: [] })
          grid.get(k)[t ? 'paths' : 'houses'].push(b)
        }
    }
  const at = (x, z) => grid.get(gridKey(x, z))
  function props(i, j) {
    const k = i * 4096 + j
    if (!cache.has(k)) {
      if (cache.size > 2048) cache.delete(cache.keys().next().value)
      const g = grid.get(k)
      cache.set(
        k,
        nature(
          i,
          j,
          (x, z, pad) =>
            g?.houses.some((b) => inside(b, x, z, pad)) ||
            g?.paths.some((r) => segmentDistance(x, z, r) < r[5] / 2 + pad)
        )
      )
    }
    return cache.get(k)
  }
  function nearby(x, z, range = 10) {
    const s = new Set()
    for (let i = Math.floor((x - range) / 32); i <= Math.floor((x + range) / 32); i++)
      for (let j = Math.floor((z - range) / 32); j <= Math.floor((z + range) / 32); j++)
        for (const b of grid.get(i * 4096 + j)?.houses || []) s.add(b)
    return [...s]
  }
  function ground(x, z, y) {
    const g = at(x, z)
    let h = Math.max(wharf(x, z) ? 0.59 : 0, height(x, z))
    for (const b of g?.houses || [])
      if (b.access && inside(b, x, z, 0.12)) return floorAt(b, ...local(b, x, z), y)
    for (const r of g?.paths || [])
      if (r[0] === 4 && segmentDistance(x, z, r) < r[5] / 2) h = Math.max(0.47, h)
    return h
  }
  function blocked(x, z, y = 0, state = null, ray = false, pad = ray ? 0.035 : 0.32) {
    const g = at(x, z)
    if (
      x > 79500 &&
      z > 11500 &&
      z < 14500 &&
      fittings[x < 80700 ? 0 : 1].some(
        ([a, b, h]) =>
          Math.abs(a - x) < pad + 0.17 &&
          Math.abs(b - z) < pad + 0.17 &&
          y < Math.max(height(a, b), 0.59) + h
      )
    )
      return true
    if (
      x > 81000 &&
      lighthouseSites.some(([a, b]) => Math.hypot(x - a, z - b) < pad + 2.42 && y < height(a, b) + 14)
    )
      return true
    for (const b of g?.houses || [])
      if (state ? houseHit(b, x, z, y, state, ray, pad) : inside(b, x, z, pad)) return true
    for (const path of g?.paths || []) {
      const [t, a, c, u, v, w] = path
      if (
        t > 1 &&
        t < 5 &&
        Math.abs(segmentDistance(x, z, path) - w * 0.48) < pad + 0.08 &&
        y < height(x, z) + (t === 3 ? 4 : 0.65)
      ) {
        const f = ((x - a) * (u - a) + (z - c) * (v - c)) / ((u - a) ** 2 + (v - c) ** 2 || 1)
        if (f > 0 && f < 1) return true
      }
      if (t === 1 && w >= 5 && Math.hypot(u - a, v - c) > 23) {
        const dx = u - a,
          dz = v - c,
          l = Math.hypot(dx, dz),
          r = w * 0.5 + 0.56
        if (
          Math.hypot(x - a - 0.12 * dx + (dz / l) * r, z - c - 0.12 * dz - (dx / l) * r) < pad + 0.11 &&
          y < height(x, z) + 7.5
        )
          return true
      }
    }
    const r = pad + 2
    for (let i = Math.floor((x - r) / 32); i <= Math.floor((x + r) / 32); i++)
      for (let j = Math.floor((z - r) / 32); j <= Math.floor((z + r) / 32); j++)
        for (const o of props(i, j)) if (propHit(o, x, z, y, pad)) return true
    return false
  }
  return { nearby, ground, blocked, props, at }
}
