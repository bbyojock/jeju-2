export const modes = ['Battle Royale', '1v1', '2v2', '2v2v2', '3v3', 'Free Roam', 'Custom Match']
export const capacity = [10, 2, 4, 6, 6, 10, 10]
export const regions = [
  ['Seongsan', 126.93524, 33.46279, 1.97],
  ['Jeju City', 126.5237, 33.5132, 0],
  ['Hallasan', 126.5294, 33.3614, 0],
  ['Seogwipo', 126.562, 33.243, 2.9],
  ['Hyeopjae', 126.2399, 33.3937, -1],
  ['Jungmun', 126.4117, 33.246, 3],
  ['Gimnyeong', 126.759, 33.555, 0],
  ['Sanbangsan', 126.312, 33.236, 0],
  ['Bijarim', 126.8104, 33.49, -2],
  ['Udo', 126.952, 33.502, 2],
  ['Aewol', 126.32, 33.46, -1],
  ['Pyoseon', 126.841, 33.325, 1.8],
].map(([name, lon, lat, yaw], id) => ({
  id,
  name,
  x: Math.round((lon - 126.08) * 93600),
  z: Math.round((33.6 - lat) * 111600),
  yaw,
}))
import { ports } from './catalog.js'
export { weapons as guns } from './catalog.js'
for (const port of ports)
  regions.push({ ...port, yaw: regions.length === 12 ? -0.75 : port.yaw, id: regions.length })
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
export const width = 3264 * 26,
  depth = 1664 * 31
export const cellKey = (x, z) => Math.floor(x / 512) + '_' + Math.floor(z / 512)
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
let heights, land
export function setGeo(h, l) {
  heights = h
  land = l
}
export function biome(x, z) {
  return land[Math.floor(x / 26) + 3264 * Math.floor(z / 31)] || 0
}
export function height(x, z) {
  x /= 26
  z /= 31
  if (x < 0 || z < 0 || x >= 3263 || z >= 1663) return -2
  const i = Math.floor(x) + Math.floor(z) * 3264,
    a = x % 1,
    b = z % 1
  const h =
    (heights[i] * (1 - a) + heights[i + 1] * a) * (1 - b) +
    (heights[i + 3264] * (1 - a) + heights[i + 3265] * a) * b
  return h > 0 ? h : -1
}
export function structure([, x, z, w, d, angle, f, meta]) {
  const levels =
    f ||
    (meta?.height > 2 ? clamp(Math.round(meta.height / 3.25), 1, 45) : 0) ||
    (w * d > 440 ? 3 : 1) + ((x * 13 + z) % 2)
  return {
    x,
    z,
    w,
    d,
    angle,
    c: Math.cos(angle),
    s: Math.sin(angle),
    meta,
    h: Math.max(levels * 3.25 + 0.35, Math.min(meta?.height || 0, levels * 3.25 + 3)),
    levels,
    y: height(x, z),
  }
}
export function inside(b, x, z, pad = 0.4) {
  if (b.edges) {
    if (Math.abs(x - b.x) > b.radius + pad || Math.abs(z - b.z) > b.radius + pad) return false
    let inRing = false
    for (const e of b.edges) {
      const dx = x - e.x,
        dz = z - e.z
      if (e.z > z != e.endZ > z && dx < (dz * e.dx) / e.dz) inRing = !inRing
      const u = clamp(dx * e.c + dz * e.s, 0, e.len)
      if ((dx - u * e.c) ** 2 + (dz - u * e.s) ** 2 < pad * pad) return pad > 0
    }
    return inRing
  }
  x -= b.x
  z -= b.z
  return Math.abs(x * b.c + z * b.s) < b.w / 2 + pad && Math.abs(z * b.c - x * b.s) < b.d / 2 + pad
}
export const eyes = (p) => (p.prone ? 0.54 : p.low ? 1.1 : 1.66)
export const speed = (p) => (p.fly ? 105 : p.prone ? 1.32 : p.low ? 2.6 : p.run ? 8.5 : 4.6)
export function advance(p, input, dt, blocked) {
  let { a = 0, b = 0 } = input
  let t = (speed(p) * dt) / Math.max(1, Math.hypot(a, b)),
    s = Math.sin(p.yaw),
    c = Math.cos(p.yaw)
  const x = clamp(p.x + (b * s + a * c) * t, 1, width - 30),
    z = clamp(p.z + (a * s - b * c) * t, 1, depth - 32)
  if (p.fly || !blocked(x, p.z)) p.x = x
  if (p.fly || !blocked(p.x, z)) p.z = z
  p.moving = !!(a || b)
}
