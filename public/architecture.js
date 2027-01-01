import * as T from './three.js'
import { point, openings, furniture, lighthouseSites } from './space.js'
import { height, inside } from './shared.js'
import { ports, sailing } from './catalog.js'

export function interior(b, parts, levelOfDetail) {
  const { walls, solid, glass, doors, lamps } = parts
  const W = b.w / 2,
    D = b.d / 2
  const wallColor = [0xc4c5bc, 0xcabfa6, 0xb7c2bd, 0xe1d4b9][b.x % 4]
  const trim = 0x36454a
  const box = (u, y, v, w, h, d, col, batch = solid) => {
    const p = point(b, u, v)
    batch.box(p.x, b.y + y, p.z, w, h, d, b.angle, col)
  }
  if (!b.edges) {
    box(0, -3, 0, b.w, 3, b.d, 0x767673)
    for (const sign of [-1, 1]) {
      const v = sign * D
      const edges = [
        [-b.w * 0.31, 0.775, 0.88],
        [0, 0.875, 0],
        [b.w * 0.31, 0.775, 0.88],
      ]
      let x = -W
      for (const [u, r, sill] of edges) {
        const len = u - r - x
        box(x + len / 2, 0, v, len, 3.25, 0.21, wallColor, walls)
        if (sill) box(u, 0, v, r * 2, sill, 0.21, wallColor, walls)
        box(u, 2.29, v, r * 2, 0.96, 0.21, wallColor, walls)
        x = u + r
        const key = b.id + '_' + sign + '_' + Math.round(u / (b.w * 0.31))
        if (levelOfDetail) {
          for (const s of [-1, 1]) box(u + s * r, sill, v, 0.065, 2.32 - sill, 0.27, trim)
          box(u, 2.27, v, 2 * r + 0.1, 0.08, 0.3, trim)
          box(u, sill - 0.05, v, 2 * r + 0.14, 0.1, 0.36, 0xa69c87)
          if (!sill) {
            const grade = Math.max(0, b.y - height(point(b, 0, v + sign).x, point(b, 0, v + sign).z))
            for (let i = 0; i < Math.ceil(grade / 0.2); i++)
              box(0, -(i + 1) * 0.2 - 0.16, v + sign * (0.24 + i * 0.28), 1.95, 0.2, 0.36, 0x8f8d85)
          }
        }
        const a = point(b, u, v)
        doors.push({
          key,
          x: a.x,
          y: b.y + sill,
          z: a.z,
          w: r * 2,
          h: 2.29 - sill,
          angle: b.angle,
          window: !!sill,
        })
      }
      box((W + x) / 2, 0, v, W - x, 3.25, 0.21, wallColor, walls)
      box(sign * W, 0, 0, 0.22, 3.25, b.d, wallColor, walls)
      box(0, 2.83, v, b.w + 0.28, 0.13, 0.53, trim)
    }
  }
  if (!levelOfDetail) return
  for (let level = 0; level < b.floors; level++) {
    const y = 3.25 * level
    if (!b.edges && level === 0) box(0, y, 0, b.w, 0.03, b.d, 0x998872, walls)
    if (level < b.floors - 1) {
      if (!b.edges) {
        const side = (b.w - b.run) / 2,
          back = b.stair - 0.83 + D,
          front = D - b.stair - 0.83
        for (const s of [-1, 1]) box(s * (W - side / 2), y + 3.12, 0, side, 0.13, b.d, 0xc9bda9, walls)
        box(0, y + 3.12, -D + back / 2, b.run, 0.13, back, 0x9b8c7c, walls)
        box(0, y + 3.12, D - front / 2, b.run, 0.13, front, 0xc9bda9, walls)
      }
      for (let i = 0; i < 17; i++) {
        const u = b.run * ((i + 0.5) / 17 - 0.5)
        box(u, y + ((i + 1) * 3.25) / 17 - 0.2, b.stair, b.run / 17 + 0.01, 0.2, 1.64, 0x827969)
        box(u, y + ((i + 1) * 3.25) / 17, b.stair, b.run / 17, 0.016, 1.64, 0xc3b29a)
      }
    } else if (!b.edges) box(0, y + 3.12, 0, b.w, 0.1, b.d, 0xaaa79b)
    // Skylight panel and recessed warm bulbs
    if (inside(b, b.x, b.z, -0.75)) box(0, y + 3, 0, 1.15, 0.08, 0.49, 0xffeac1, lamps)
    for (const [a, c, w, d, h, type] of furniture(b)) {
      if (type === 'desk') {
        box(a, y + h - 0.09, c, w, 0.09, d, 0x75523f)
        for (const i of [-1, 1])
          for (const j of [-1, 1]) box(a + i * w * 0.43, y, c + j * d * 0.38, 0.06, h, 0.06, trim)
        box(a, y + h, c, 0.25, 0.06, 0.36, 0xa6b5ae)
      } else if (type === 'sofa') {
        box(a, y, c, w, 0.39, d, 0x363d38)
        box(a + 0.28, y + 0.39, c, 0.16, 0.5, d, 0x474c46)
        for (const i of [-1, 0, 1]) box(a - 0.08, y + 0.38, c + i * 0.66, 0.55, 0.14, 0.65, 0x66685a)
      } else if (type === 'cabinet') {
        box(a, y, c, w, h, d, 0x705544)
        for (let i = 0; i < 4; i++) box(a + w / 2, y + 0.12 + i * 0.45, c, 0.04, 0.405, d * 0.96, 0xa1835f)
      } else box(a, y, c, w, h, d, 0xe4dcd0, walls)
    }
  }
}
export function portals(root, doors) {
  const doorMat = new T.MeshStandardMaterial({ color: 0x506669, roughness: 0.61, metalness: 0.22 })
  const windowMat = new T.MeshStandardMaterial({
    color: 0x7299ab,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    metalness: 0.38,
    roughness: 0.21,
  })
  const meshes = []
  for (const win of [false, true]) {
    const subset = doors.filter((d) => d.window === win)
    if (!subset.length) continue
    const geom = new T.BoxGeometry(1, 1, 1)
    const mesh = new T.InstancedMesh(geom, win ? windowMat : doorMat, subset.length)
    mesh.castShadow = !win
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    root.add(mesh)
    meshes.push({ subset, mesh })
  }
  const dummy = new T.Object3D()
  let last = ''
  function animate(open) {
    const str = JSON.stringify(open)
    if (str === last) return
    last = str
    for (const { subset, mesh } of meshes) {
      let i = 0
      for (const d of subset) {
        if (d.window && open[d.key]) continue
        dummy.rotation.y = -d.angle
        const slide = open[d.key] ? d.w : 0
        dummy.position.set(d.x + Math.cos(d.angle) * slide, d.y + d.h / 2, d.z + Math.sin(d.angle) * slide)
        dummy.scale.set(d.w, d.h, d.window ? 0.025 : 0.105)
        dummy.updateMatrix()
        mesh.setMatrixAt(i++, dummy.matrix)
      }
      mesh.count = i
      mesh.instanceMatrix.needsUpdate = true
    }
  }
  animate({})
  return {
    animate,
    dispose() {
      windowMat.dispose()
      doorMat.dispose()
    },
  }
}
export function coastal(cx, cz, parts, signs) {
  const { solid, lamps } = parts
  function round(batch, x, y, z, r, R, h, color, n = 16) {
    for (let i = 0; i < n; i++) {
      const a = (i * Math.PI * 2) / n,
        b = ((i + 1) * Math.PI * 2) / n
      const pt = (t, r, h) => [x + r * Math.cos(t), y + h, z + r * Math.sin(t)]
      const u = pt(a, R, h),
        v = pt(b, R, h)
      batch.quad(pt(b, r, 0), pt(a, r, 0), u, v, color)
      batch.tri(v, u, [x, y + h, z], color)
    }
  }
  for (const [i, p] of ports.entries()) {
    if (Math.hypot(cx - p.x, cz - p.z) > 510) continue
    const [x, z] = sailing[i ? sailing.length - 1 : 0]
    const a = Math.atan2(z - p.z, x - p.x),
      l = Math.hypot(x - p.x, z - p.z) - 14
    const px = p.x + Math.cos(a) * 13,
      pz = p.z + Math.sin(a) * 13,
      gy = height(px, pz)
    if (i === 0) {
      const arch = (d, u, y) => [
        px + Math.cos(a) * d - Math.sin(a) * u,
        gy + y,
        pz + Math.sin(a) * d + Math.cos(a) * u,
      ]
      const beam = (d, u, y, l, w, h, col, batch = solid) => batch.box(...arch(d, u, y), l, h, w, a, col)
      beam(0, 0, 3.48, 0.28, 8.35, 1.2, 0x2c3841)
      for (const s of [-1, 1]) {
        const post = arch(0, s * 3.94, -0.6)
        round(solid, ...post, 0.171, 0.12, 5.3, 0x57626a)
        round(parts.walls, ...post, 0.355, 0.355, 1.2, 0xb2b0a6)
        for (const y of [3.53, 4.61]) beam(-0.02, 0, y, 0.39, 8.37, 0.048, 0xbbc2c3)
        for (let k = -1; k <= 1; k++) beam(k * 2.65, 0, 4.67, 0.084, 8.52, 0.14, 0x34444c)
        beam(0, s * 3.94, 4.67, 5.6, 0.15, 0.14, 0x34444c)
        beam(0, s * 1.8, 4.61, 4.4, 0.137, 0.05, 0xffecd1, lamps)
        const x1 = arch(0.16 * s, s * 4, 3.58),
          x2 = arch(0.16 * s, -s * 4, 3.58)
        signs.quad(
          x1,
          x2,
          arch(0.16 * s, -s * 4, 4.55),
          arch(0.16 * s, s * 4, 4.55),
          0xffffff,
          1,
          0.123,
          0,
          0.002
        )
      }
      beam(0, 0, 4.8, 5.75, 8.6, 0.076, 0x416477)
      for (let k = -12; k <= 12; k++) beam(0, k * 0.35, 4.87, 5.75, 0.045, 0.041, 0x677982)
    }
    for (let d = p.pierStart; d < l; d += 3) {
      const X = p.x + Math.cos(a) * d,
        Z = p.z + Math.sin(a) * d
      const h = Math.max(0.59, height(X, Z))
      parts.walls.box(X, h - 0.47, Z, 3.01, 0.52, 4.5, a, 0xa8a7a3)
      solid.box(X, h + 0.051, Z, 0.018, 0.004, 4.49, a, 0x444649)
      for (let k = -1; k <= 1; k++)
        solid.box(
          X + Math.cos(a) * k * 0.54,
          h + 0.053,
          Z + Math.sin(a) * k * 0.54,
          0.28,
          0.005,
          0.066,
          a,
          0xe1b758
        )
      for (const s of [-1, 1]) {
        const u = X - s * 2 * Math.sin(a),
          v = Z + s * 2 * Math.cos(a)
        solid.box(u, h + 0.095, v, 2.97, 0.064, 0.21, a, d % 2 ? 0xf4ad39 : 0x252d30)
        if (d % 12 === 0) {
          round(solid, u, h + 0.05, v, 0.225, 0.216, 0.114, 0x262c2e)
          round(solid, u, h + 0.15, v, 0.121, 0.105, 0.575, 0x293235)
          round(solid, u, h + 0.51, v, 0.121, 0.112, 0.092, 0xdba339)
          round(solid, u, h + 0.72, v, 0.167, 0.171, 0.12, 0xe0a333)
          for (const i of [-1, 1])
            for (const j of [-1, 1])
              round(solid, u + i * 0.112, h + 0.16, v + j * 0.112, 0.024, 0.023, 0.032, 0x7f8381, 6)
        }
        if (s === 1 && d % 24 === 0) {
          round(solid, u, h, v, 0.084, 0.05, 4.76, 0x576569)
          solid.box(u, h + 4.74, v, 0.45, 0.15, 1, a, 0x37424a)
          lamps.box(u, h + 4.68, v, 0.38, 0.06, 0.96, a, 0xfff0d2)
        }
      }
      if (d % 18 === 0)
        for (let s of [-1, 1]) {
          solid.box(X - s * 2 * Math.sin(a), 0.04, Z + s * 2 * Math.cos(a), 0.42, 1.26, 0.42, a, 0x494844)
        }
    }
  }
  for (const [x, z] of lighthouseSites) {
    if (Math.hypot(x - cx, z - cz) > 900) continue
    const y = Math.max(0.7, height(x, z))
    round(parts.walls, x, y, z, 2.48, 1.48, 11.9, 0xf8f6ef, 28)
    round(solid, x, y + 11.9, z, 2.14, 2.18, 0.35, 0x4b5357, 28)
    round(lamps, x, y + 12.25, z, 1.1, 1.1, 1.53, 0xffe9b3)
    round(solid, x, y + 13.78, z, 1.54, 0.16, 0.83, 0x913329)
    for (let k = 0; k < 18; k++) {
      const a = (k * Math.PI) / 9
      for (const r of [1.12, 2.08])
        round(
          solid,
          x + Math.cos(a) * r,
          y + 12.25,
          z + Math.sin(a) * r,
          0.038,
          0.037,
          r < 2 ? 1.57 : 0.94,
          0x343f46,
          6
        )
      for (const y1 of [12.68, 13.16])
        solid.box(x + Math.cos(a) * 2.08, y + y1, z + Math.sin(a) * 2.08, 0.05, 0.047, 0.763, a, 0x344545)
    }
  }
}
export function tree(o, wood, crown, close) {
  const { x, y, z, pine, size: H, angle } = o
  function limb(a, b, r, R, sides) {
    const p = new T.Vector3(...a),
      q = new T.Vector3(...b),
      n = q.clone().sub(p).normalize()
    const i = n
        .clone()
        .cross(new T.Vector3(1, 0, 0))
        .normalize(),
      j = n.clone().cross(i)
    const pt = (p, r, t) =>
      p
        .clone()
        .addScaledVector(i, Math.sin(t) * r)
        .addScaledVector(j, Math.cos(t) * r)
        .toArray()
    for (let k = 0; k < sides; k++) {
      const t = (k * 2 * Math.PI) / sides,
        u = ((k + 1) * 2 * Math.PI) / sides
      wood.quad(pt(p, r, t), pt(p, r, u), pt(q, R, u), pt(q, R, t), k % 2 ? 0x4b4132 : 0x594b3c)
    }
  }
  limb([x, y - 0.29, z], [x, y + H * 0.74, z], H * 0.04, H * 0.014, close ? 8 : 4)
  const N = close ? 11 : 5
  for (let k = 0; k < N; k++) {
    const a = angle + k * 2.4,
      base = 0.28 + (0.51 * k) / N
    const r = H * (pine ? 0.29 : 0.32) * (1 - (k / N) * 0.67),
      dx = Math.cos(a) * r,
      dz = Math.sin(a) * r
    const top = [x + dx, y + H * (base + 0.13), z + dz]
    if (close) limb([x, y + H * base, z], top, H * 0.015, H * 0.004, 4)
    // Volumetric radial boughs, with intersecting tilted sprays of leaves.
    for (let j = 0; j < (close ? 3 : 2); j++) {
      const b = a + j * 1.27,
        w = H * (pine ? 0.24 : 0.27),
        h = H * (pine ? 0.17 : 0.23)
      const p = (s, t) => [
        top[0] + s * w * Math.cos(b) + t * h * 0.4 * Math.sin(b),
        top[1] + h * t,
        top[2] + s * w * Math.sin(b) - t * h * 0.4 * Math.cos(b),
      ]
      const u = pine ? 0 : 0.5
      crown.quad(
        p(-1, -1),
        p(1, -1),
        p(1, 1),
        p(-1, 1),
        k % 2 ? 0xb2b78c : 0xa7b59d,
        u + 0.49,
        0.997,
        u + 0.01,
        0.65
      )
    }
  }
}
