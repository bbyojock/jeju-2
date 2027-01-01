import { fleet } from './catalog.js'
import { interior, tree, portals, coastal } from './architecture.js'
import { design, nature, propHit, houseHit, harborGround } from './space.js'
import * as T from './three.js'
import { height, biome, structure, inside, dist, cellKey, clamp, setGeo } from './shared.js'
const tex = {},
  tiles = new Map()
const loader = new T.TextureLoader()
const tile = (x, z) => x + '_' + z
export async function assets() {
  const binary = async (name) =>
    new Response(
      (await fetch('/' + name + '.gz')).body.pipeThrough(new DecompressionStream('gzip'))
    ).arrayBuffer()
  await Promise.all([
    Promise.all(['elevation', 'cover'].map(binary)).then(([e, l]) =>
      setGeo(new Uint16Array(e), new Uint8Array(l))
    ),
    ...[
      'sky',
      'satellite',
      'dusk',
      'plants',
      'facades',
      'grass_ground',
      'rock',
      'asphalt_02',
      'coast_sand_01',
      'forest_ground_04',
      'aerial_grass_rock',
      'concrete_wall_004',
    ].map(async (n) => {
      let t = (tex[n] = await loader.loadAsync('/' + n + (n === 'plants' ? '.png' : '.jpg')))
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.colorSpace = T.SRGBColorSpace
      t.anisotropy = 4
    }),
  ])
}
function random(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
const uniform = (value) => ({ value })
const time = uniform(0),
  day = uniform(1),
  storm = uniform(0)
const aoCanvas = document.createElement('canvas')
aoCanvas.width = aoCanvas.height = 1024
const occlusion = new T.CanvasTexture(aoCanvas),
  origin = uniform(new T.Vector2())
function contact(x, z) {
  origin.value.set(x - 256, z - 256)
  const ctx = aoCanvas.getContext('2d')
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, 1024, 1024)
  ctx.setTransform(2, 0, 0, 2, 512 - x * 2, 512 - z * 2)
  return (x, z, w, d = w, rot = 0, intensity = 0.7) => {
    ctx.save()
    ctx.translate(x, z)
    ctx.rotate(rot)
    ctx.scale(w, d)
    const g = ctx.createRadialGradient(0, 0, 0.05, 0, 0, 1)
    g.addColorStop(0, 'rgba(0,0,0,' + intensity + ')')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }
}
function landscape() {
  const m = new T.MeshStandardMaterial({ map: tex.grass_ground, roughness: 1 })
  m.onBeforeCompile = (shader) => {
    const s = shader
    Object.assign(s.uniforms, {
      satellite: uniform(tex.satellite),
      rainLevel: storm,
      aoTex: uniform(occlusion),
      origin,
      stone: uniform(tex.rock),
      sand: uniform(tex.coast_sand_01),
      earth: uniform(tex.forest_ground_04),
      meadow: uniform(tex.aerial_grass_rock),
      paving: uniform(tex.concrete_wall_004),
    })
    s.vertexShader =
      'varying vec3 vPos;varying vec3 vNorm;attribute float land;varying float kind;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvPos=position;vNorm=normal;kind=land;'
      )
    s.fragmentShader =
      'varying vec3 vPos;varying vec3 vNorm;varying float kind;uniform vec2 origin;uniform sampler2D satellite;uniform float rainLevel;uniform sampler2D aoTex;uniform sampler2D stone,sand,earth,meadow,paving;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
   vec2 coord=vPos.xz;
   vec3 macro=texture2D(meadow,coord/46.).rgb;
   float n=macro.g*3.+texture2D(meadow,coord/223.).g*2.;
   float alt=vPos.y+n*1.7;
   vec3 g=texture2D(map,coord/3.4).rgb;
   vec3 soil=texture2D(earth,coord/4.).rgb;
   vec3 base=mix(g*vec3(.83,.93,.63),soil*1.25,smoothstep(.76,1.6,n)*.72);
   base*=.58+macro*1.8;
   base=mix(base,macro*vec3(.56,.83,.42),smoothstep(24.,250.,distance(vPos,cameraPosition))*.8);
   float apron=min(distance(coord,vec2(79985.,14140.)),distance(coord,vec2(81582.,11962.)));

   base=mix(base,texture2D(paving,coord/3.).rgb*.6,smoothstep(2.7,3.,kind)*(1.-smoothstep(3.,3.4,kind)));
   vec3 stoneCol=texture2D(stone,(coord+vPos.y*.6)/5.).rgb;
   base=mix(base,texture2D(sand,coord/4.).rgb,1.-smoothstep(3.6,5.2,alt));
   base=mix(base,texture2D(paving,coord/5.7).rgb*1.34,1.-smoothstep(36.,46.,apron));
   float facets=texture2D(stone,vec2((coord.x+coord.y)/53.,vPos.y/135.)).r;
   vec3 basalt=stoneCol*(.5+facets*4.8)*vec3(1.03,.93,.82);
   base=mix(base,basalt,1.-smoothstep(.69,.942,vNorm.y+n*.044+facets*.17));
   float farMix=smoothstep(55.,360.,distance(vPos,cameraPosition));
   base*=mix(1.,.58+texture2D(meadow,coord/106.).g*1.71+facets*.84,farMix);
   base*=mix(1.,.64,farMix*(1.-smoothstep(.1,.8,abs(kind-1.))));
   base*=mix(1.,.77+.38*fract(sin(dot(floor(coord/74.),vec2(16.2,40.1)))*345.1),farMix*(1.-smoothstep(.1,.6,abs(kind-2.))));
   base=mix(base,stoneCol*.95,smoothstep(1640.,1880.,alt));
   vec2 aouv=(vPos.xz-origin)/512.;
   float sh=texture2D(aoTex,vec2(aouv.x,1.-aouv.y)).r;
   base*=mix(1.,sh,1.-smoothstep(.42,.50,max(abs(aouv.x-.5),abs(aouv.y-.5))));
   vec2 geo=vec2(coord.x/84864.,1.-coord.y/51584.);
   vec3 actual=texture2D(satellite,geo).rgb;
   vec3 remote=pow(max(vec3(.001),actual),vec3(.82))*1.12;
   float distanceFade=smoothstep(74.,370.,distance(cameraPosition,vPos));
   base=mix(base,remote,min(.92,distanceFade*.92));
   diffuseColor.rgb*=base*vec3(1.,1.065,1.04)*(1.-rainLevel*.28);`
      )
  }
  return m
}
function terrain(cx, cz, material, q) {
  const root = new T.Group(),
    N = [28, 48, 76][q]
  for (let ring = 0; ring < 5; ring++) {
    const step = 4 * 4 ** ring,
      verts = [],
      kinds = [],
      indices = [],
      norms = []
    for (let j = -N; j <= N; j++)
      for (let i = -N; i <= N; i++) {
        const x = cx + i * step,
          z = cz + j * step,
          y = height(x, z)
        verts.push(x, y, z)
        kinds.push(biome(x, z))
        const a = height(x - 6, z) - height(x + 6, z),
          b = height(x, z - 6) - height(x, z + 6),
          len = Math.hypot(a, 12, b)
        norms.push(a / len, 12 / len, b / len)
        if (j === N || i === N || (ring && i >= -N / 4 && j >= -N / 4 && i < N / 4 && j < N / 4)) continue
        const k = (j + N) * (N * 2 + 1) + i + N,
          l = k + 2 * N + 1
        indices.push(k, l, k + 1, k + 1, l, l + 1)
      }
    // Match the fine edge to the linear interpolation of the next ring.
    if (ring < 4)
      for (let i = 0; i < 2 * N; i++)
        for (const [start, stride] of [
          [0, 1],
          [2 * N * (2 * N + 1), 1],
          [0, 2 * N + 1],
          [2 * N, 2 * N + 1],
        ]) {
          const f = (i % 4) / 4,
            k = 3 * (start + i * stride) + 1
          verts[k] = verts[k - (i % 4) * stride * 3] * (1 - f) + verts[k + (4 - (i % 4)) * stride * 3] * f
        }
    const geom = new T.BufferGeometry()
    for (const [key, array, n] of [
      ['position', verts, 3],
      ['land', kinds, 1],
      ['normal', norms, 3],
    ])
      geom.setAttribute(key, new T.Float32BufferAttribute(array, n))
    geom.setIndex(indices)
    const obj = new T.Mesh(geom, material)
    obj.receiveShadow = !ring
    root.add(obj)
  }
  return root
}
class Batch {
  constructor() {
    this.p = []
    this.c = []
    this.uv = []
    this.idx = []
  }
  tri(a, b, c, color) {
    const i = this.p.length / 3
    this.p.push(...a, ...b, ...c)
    this.idx.push(i, i + 1, i + 2)
    this.uv.push(0, 0, 1, 0, 0.5, 1)
    const col = new T.Color(color)
    for (let j = 0; j < 3; j++) this.c.push(col.r, col.g, col.b)
  }
  quad(a, b, c, d, color = 0xffffff, u = 1, v = 1, u0 = 0, v0 = 0) {
    const i = this.p.length / 3
    this.p.push(...a, ...b, ...c, ...d)
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3)
    this.uv.push(u0, v0, u, v0, u, v, u0, v)
    const col = new T.Color(color)
    for (let j = 0; j < 4; j++) this.c.push(col.r, col.g, col.b)
  }
  box(x, y, z, w, h, d, angle, color) {
    const c = Math.cos(angle),
      s = Math.sin(angle),
      p = (a, b, f) => [x + c * a * w - s * b * d, y + f * h, z + c * b * d + s * a * w]
    const a = p(-0.5, 0.5, 0),
      b = p(0.5, 0.5, 0),
      e = p(0.5, -0.5, 0),
      f = p(-0.5, -0.5, 0)
    const A = p(-0.5, 0.5, 1),
      B = p(0.5, 0.5, 1),
      E = p(0.5, -0.5, 1),
      F = p(-0.5, -0.5, 1)
    for (const face of [
      [a, b, B, A],
      [b, e, E, B],
      [e, f, F, E],
      [f, a, A, F],
      [A, B, E, F],
    ])
      this.quad(...face, color)
  }
  build(root, m, cast = true) {
    if (!this.p.length) return
    const g = new T.BufferGeometry()
    for (const [key, a, n] of [
      ['position', this.p, 3],
      ['color', this.c, 3],
      ['uv', this.uv, 2],
    ])
      g.setAttribute(key, new T.Float32BufferAttribute(a, n))
    g.setIndex(this.idx)
    g.computeVertexNormals()
    const mesh = new T.Mesh(g, m)
    mesh.castShadow = cast
    mesh.receiveShadow = true
    root.add(mesh)
    return mesh
  }
}
function signage() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 1024
  const ctx = canvas.getContext('2d')
  const names = [
    '제주상회',
    '바다식당',
    '오름민박',
    '돌담카페',
    '한라수산',
    '감귤농장',
    '해녀의 집',
    '우도행 여객선',
  ]
  names.forEach((name, i) => {
    const y = i * 128
    ctx.fillStyle = [
      '#204b54',
      '#973b29',
      '#213758',
      '#eee9d8',
      '#155177',
      '#c55826',
      '#353737',
      '#189568',
    ][i]
    ctx.fillRect(0, y, 1024, 128)
    ctx.fillStyle = i === 3 ? '#35271e' : '#fff7ec'
    ctx.textAlign = 'left'
    ctx.font = 'bold 76px "Noto Sans CJK KR",sans-serif'
    ctx.fillText(name.split('').join(' '), 60, y + 88)
    ctx.fillRect(630, y + 23, 3, 83)
    ctx.font = 'bold 32px Barlow,sans-serif'
    ctx.fillText(
      [
        'JEJU MARKET',
        'COAST KITCHEN',
        'OREUM GUESTHOUSE',
        'DOLDAM COFFEE',
        'HALLA SEAFOOD',
        'CITRUS FARM',
        'HAENYEO HOUSE',
        'UDO FERRY',
      ][i],
      665,
      y + 61
    )
    ctx.font = '21px Mono'
    ctx.fillText('JEJU   •   제주특별자치도', 665, y + 96)
  })
  const t = new T.CanvasTexture(canvas)
  t.colorSpace = T.SRGBColorSpace
  return t
}
function building(b, wall, solid, rng, signs, parts, near) {
  const { x, y, z, w, d, h, levels, angle, c, s, meta } = b
  const open = b.access && near
  const tint = [0xfff9e8, 0xded9d0, 0xf7efe4, 0xd5e2df, 0xeadbc3][Math.floor(rng() * 5)]
  const roof = [0x434d51, 0x48675c, 0x436683, 0x864837, 0x676867][Math.floor(rng() * 5)]
  const tile =
    { brick: 1, concrete: 3, stone: 2 }[meta?.material] ??
    (levels > 4 ? 3 : meta?.type === 'industrial' ? 0 : (x + z) % 4)
  const u0 = (tile % 2) * 0.5 + 0.003,
    v0 = tile >= 2 ? 0.003 : 0.503
  const pitched =
    !b.edges &&
    (meta?.roof
      ? ['gabled', 'hipped', 'half-hipped'].includes(meta.roof)
      : levels <= 2 && w < 23 && d < 16 && x % 3 === 1)
  const sides =
    b.edges ||
    Array.from({ length: 4 }, (_, j) => {
      const len = j % 2 ? d : w,
        depth = j % 2 ? w : d,
        a = angle - (j * Math.PI) / 2,
        C = Math.cos(a),
        S = Math.sin(a)
      return {
        len,
        angle: a,
        c: C,
        s: S,
        x: x - (S * depth + C * len) / 2,
        z: z + (C * depth - S * len) / 2,
      }
    })
  if (open) interior(b, parts, true)
  for (const [j, e] of sides.entries()) {
    const { angle: a, len } = e
    const p = (u, v, r = 0) => [e.x + u * e.c - r * e.s, y + v, e.z + u * e.s + r * e.c]
    const box = (u, v, r, l, high, depth, color, batch = solid) =>
      batch.box(...p(u, v, r), l, high, depth, a, color)
    if (b.edges) {
      box(len / 2, -3, 0, len, 3, 0.18, 0x777675)
      if (open) {
        let start = 0
        for (const o of e.holes) {
          const sill = o.kind === 'window' ? 0.88 : 0,
            left = o.along - o.w / 2
          box((left + start) / 2, 0, 0, left - start, 3.25, 0.2, tint, parts.walls)
          if (sill) box(o.along, 0, 0, o.w, sill, 0.2, tint, parts.walls)
          box(o.along, 2.29, 0, o.w, 0.96, 0.2, tint, parts.walls)
          for (const sign of [-1, 1])
            box(o.along + (sign * o.w) / 2, sill, 0, 0.07, 2.32 - sill, 0.28, 0x434a4b)
          box(o.along, 2.28, 0, o.w + 0.14, 0.09, 0.29, 0x363f41)
          box(o.along, sill - 0.04, 0, o.w + 0.15, 0.075, 0.34, 0x9d9a90)
          parts.doors.push({
            key: o.key,
            x: o.x,
            y: y + sill,
            z: o.z,
            w: o.w,
            h: 2.29 - sill,
            angle: a,
            window: !!sill,
          })
          start = left + o.w
        }
        box((start + len) / 2, 0, 0, len - start, 3.25, 0.2, tint, parts.walls)
      }
      box(len / 2, levels * 3.25, 0, len + 0.07, h - levels * 3.25, 0.29, roof)
    }
    if (len >= 7 && (b.edges ? e.holes.length : j % 2 === 0) && ((x + z) % 3 === 0 || x === 80070)) {
      const k = (x + z) % 7,
        half = Math.min(len * 0.42, 3.3),
        m = len / 2
      box(m, 2.57, 0.125, half * 2 + 0.12, 0.94, 0.23, 0x39403e)
      signs.quad(
        p(m - half, 2.62, 0.246),
        p(m + half, 2.62, 0.246),
        p(m + half, 3.46, 0.246),
        p(m - half, 3.46, 0.246),
        0xffffff,
        1,
        1 - k / 8 - 0.002,
        0,
        1 - (k + 1) / 8 + 0.002
      )
      box(m, 2.48, 0.33, half * 2 + 0.16, 0.12, 1.09, roof)
    }
    const bays = Math.min(near ? 30 : 16, Math.max(1, Math.round(len / 3.85)))
    for (let i = open ? 1 : 0; i < levels; i++) {
      const bot = i * 3.25,
        top = bot + 3.25
      if (len < 2.3) {
        solid.quad(p(0, bot), p(len, bot), p(len, top), p(0, top), tint)
        continue
      }
      for (let n = 0; n < bays; n++) {
        const l = (n * len) / bays,
          r = ((n + 1) * len) / bays
        wall.quad(p(l, bot), p(r, bot), p(r, top), p(l, top), tint, u0 + 0.494, v0 + 0.494, u0, v0)
        if (near && i < 5) {
          box((l + r) / 2, bot + 0.78, 0.065, (r - l) * 0.79, 0.08, 0.19, 0xa6a598)
          if (i === 1 && n === 0 && len > 6) {
            box(r - 0.57, bot + 0.14, 0.24, 0.88, 0.52, 0.34, 0xd0cfc4)
            for (let k = 0; k < 6; k++)
              box(r - 0.57, bot + 0.22 + k * 0.06, 0.413, 0.7, 0.028, 0.016, 0x505758)
          }
        }
      }
      if (near) box(len / 2, top - 0.1, 0.015, len, 0.12, 0.1, 0xb1ada2)
    }
    if (near && len > 4.2) {
      box(0.19, 0, 0.14, 0.094, h, 0.094, 0x686963)
      for (let i = 0; i < Math.min(levels, 6); i++)
        box(0.19, i * 3.25 + 0.44, 0.14, 0.127, 0.048, 0.15, 0x444744)
    }
  }
  if (b.edges) {
    const outline = b.edges.map((e) => new T.Vector2(e.x - x, e.z - z))
    const slab = (v, color, cut = false) => {
      const holes = cut
        ? [
            [-1, -1],
            [-1, 1],
            [1, 1],
            [1, -1],
          ].map(([i, j]) => {
            const u = (i * b.run) / 2,
              r = b.stair + j * 0.83
            return new T.Vector2(c * u - s * r, s * u + c * r)
          })
        : []
      const faces = T.ShapeUtils.triangulateShape(outline, cut ? [holes] : [])
      const pts = outline.concat(holes).map((q) => [q.x + x, y + v, q.y + z])
      for (const [a, b, c] of faces) solid.tri(pts[c], pts[b], pts[a], color)
    }
    slab(h, roof)
    if (open) {
      slab(0.026, 0xa69883)
      for (let k = 1; k <= b.floors; k++) slab(k * 3.25 - 0.035, 0xc8bcab, k < b.floors)
    }
    return
  }
  if (!open) solid.box(x, y - 3, z, w + 0.02, 3.08, d + 0.02, angle, 0x696967)
  solid.box(x, y + levels * 3.25, z, w + 0.48, h - levels * 3.25 + 0.01, d + 0.48, angle, roof)
  if (pitched) {
    const rise = Math.min(2.6, d * 0.21)
    const r = (i, j) => [
      x + c * i * (w / 2 + 0.23) - s * j * (d / 2 + 0.23),
      y + h + (j ? 0.02 : rise),
      z + s * i * (w / 2 + 0.23) + c * j * (d / 2 + 0.23),
    ]
    for (const k of [-1, 1]) {
      solid.tri(r(k, -1), r(k, 1), r(k, 0), tint)
      solid.quad(r(-1, k), r(1, k), r(1, 0), r(-1, 0), roof)
    }
  } else if (w > 7 && d > 6) {
    solid.box(x, y + h, z, 3.5, 2.1, 2.6, angle, tint)
    solid.box(x, y + h + 2.1, z, 3.8, 0.18, 2.9, angle, roof)
    if (near)
      for (const e of sides)
        solid.box(
          e.x + (e.c * e.len) / 2,
          y + h,
          e.z + (e.s * e.len) / 2,
          e.len,
          0.34,
          0.17,
          e.angle,
          0x828079
        )
  }
}
function road([t, x, z, u, v, w], roads, solid, lines) {
  const dx = u - x,
    dz = v - z,
    l = Math.hypot(dx, dz)
  if (!l) return
  const c = dz / l,
    s = -dx / l,
    angle = Math.atan2(s, c)
  const point = (a, b, h = 0) => {
    const X = x + c * a + dx * b,
      Z = z + s * a + dz * b
    return [X, Math.max(0.4, height(X, Z)) + 0.067 + h, Z]
  }
  const N = Math.ceil(l / 5)
  for (let i = 0; i < N; i++) {
    const a = i / N,
      b = (i + 1) / N
    const stripe = (batch, left, right, col, y) =>
      batch.quad(
        point(left, b, y),
        point(right, b, y),
        point(right, a, y),
        point(left, a, y),
        col,
        w / 4,
        ((i + 1) * l) / N / 4,
        0,
        (i * l) / N / 4
      )
    if (t === 5) {
      stripe(roads, -w / 2, w / 2, 0x477783, 0.025)
      continue
    }
    stripe(roads, -w / 2, w / 2, w <= 3 ? 0xb0a28e : 0xffffff, 0)
    if (w >= 4 && t === 1) {
      for (const sign of [-1, 1]) {
        stripe(roads, (sign * w) / 2 - 0.35, (sign * w) / 2 + 0.35, 0xf2eee2, -0.014)
        stripe(lines, (sign * w) / 2 - 0.06, (sign * w) / 2 + 0.06, 0xe2dfbd, 0.021)
      }
    }
    if (w >= 8 && t !== 4) {
      stripe(lines, -0.085, 0.085, 0xffc554, 0.019)
      for (let sign of [-1, 1])
        stripe(lines, sign * w * 0.46 - 0.06, sign * w * 0.46 + 0.06, 0xe6e5df, 0.018)
    }
    if (!i && l > 23 && w >= 5 && t === 1) {
      const [X, Y, Z] = point(-w * 0.5 - 0.56, 0.12)
      solid.box(X, Y - 0.35, Z, 0.19, 7.65, 0.19, angle, 0x999591)
      solid.box(X, Y, Z, 0.25, 1, 0.25, angle, 0x464946)
      for (let j = 0; j < 4; j++) solid.box(X, Y + j * 0.23, Z, 0.26, 0.098, 0.26, angle, 0xf3b336)
      solid.box(X, Y + 6.88, Z, 0.13, 0.12, 1.57, angle, 0x474d4c)
      solid.box(X + c * 0.61, Y + 6.23, Z, 1.4, 0.1, 0.09, angle, 0x7c8385)
      solid.box(X + c * 1.27, Y + 6.12, Z, 0.56, 0.14, 0.32, angle, 0x464949)
      solid.box(X + c * 1.27, Y + 6.08, Z, 0.54, 0.08, 0.3, angle, 0xffefd5)
      const [U, _, V] = point(-w * 0.5 - 0.56, 1)
      if (l > 39) {
        solid.box(U, point(-w * 0.5 - 0.56, 1)[1] - 0.4, V, 0.16, 7.7, 0.16, angle, 0x8d9194)
        for (const off of [-0.6, 0.6])
          for (let j = 0; j < 8; j++) {
            const cable = (f) => [
              X + (U - X) * f + s * off,
              Y + 6.95 + (_ - Y) * f - 0.61 * Math.sin(f * Math.PI),
              Z + (V - Z) * f + c * off,
            ]
            const a = cable(j / 8),
              b = cable((j + 1) / 8)
            lines.quad(a, b, [b[0], b[1] + 0.037, b[2]], [a[0], a[1] + 0.037, a[2]], 0x161b1b)
          }
      }
    }
    if (t > 1) {
      for (let sign of [-1, 1]) {
        const [X, Y, Z] = point(sign * w * 0.48, (a + b) / 2)
        solid.box(X, Y - 0.15, Z, 0.24, t === 3 ? 4.6 : 0.8, l / N + 0.1, angle, 0x868787)
      }
      if (t === 3) {
        const [X, Y, Z] = point(0, (a + b) / 2)
        solid.box(X, Y + 4, Z, w, 0.65, l / N + 0.1, angle, 0x595855)
      }
    }
  }
}
function nearRoad(x, z, r, pad) {
  const [, a, b, c, d, w] = r
  const t = clamp(((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2 || 1), 0, 1)
  return (x - a - t * (c - a)) ** 2 + (z - b - t * (d - b)) ** 2 < (w / 2 + pad) ** 2
}
function plant(batch, k, x, y, z, size, angle, col) {
  const l = (k % 2) * 0.5,
    b = k < 2 ? 0.5 : 0
  for (let i = 0; i < (k === 3 ? 2 : 3); i++) {
    const a = angle + (i * Math.PI) / (k === 3 ? 2 : 3),
      dx = (Math.cos(a) * size) / 2,
      dz = (Math.sin(a) * size) / 2
    batch.quad(
      [x - dx, y, z - dz],
      [x + dx, y, z + dz],
      [x + dx, y + size, z + dz],
      [x - dx, y + size, z - dz],
      col,
      l + 0.496,
      b + 0.495,
      l + 0.004,
      b + 0.005
    )
  }
}
function dispose(g) {
  if (!g) return
  g.traverse((o) => {
    o.geometry?.dispose()
    if (o.isInstancedMesh) o.dispose()
  })
  g.removeFromParent()
}
function materials() {
  const mat = (map) => new T.MeshStandardMaterial({ map, vertexColors: true, side: T.DoubleSide })
  const plants = new T.MeshLambertMaterial({
    map: tex.plants,
    vertexColors: true,
    side: T.DoubleSide,
    alphaTest: 0.54,
  })
  plants.onBeforeCompile = (s) => {
    s.uniforms.t = time
    s.vertexShader =
      'varying float cardAngle;uniform float t;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
   vec2 edge=normalize(normal.xz+vec2(.00001));
   vec2 ray=normalize((cameraPosition-position).xz);
   float face=abs(dot(edge,ray));
   cardAngle=face;
   transformed.x+=.083*sin(t*1.8+position.x*.18+position.z*.27)*fract(uv.y*2.);`
      )
    s.fragmentShader =
      'varying float cardAngle;\n' +
      s.fragmentShader
        .replace(
          '#include <alphatest_fragment>',
          '#include <alphatest_fragment>\n if(cardAngle<.23)discard;'
        )
        .replace(
          '#include <normal_fragment_begin>',
          '#include <normal_fragment_begin>\n normal=normalize(normal*.24+mat3(viewMatrix)*vec3(0.,1.,0.));'
        )
  }
  return {
    lamps: new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    walls: mat(tex.concrete_wall_004),
    signs: mat(signage()),
    ground: landscape(),
    wall: mat(tex.facades),
    solid: mat(null),
    roads: mat(tex.asphalt_02),
    plants,
    stones: mat(tex.rock),
  }
}
async function getCells(x, z) {
  let jobs = []
  for (let i = Math.floor((x - 420) / 512); i <= Math.floor((x + 420) / 512); i++)
    for (let j = Math.floor((z - 420) / 512); j <= Math.floor((z + 420) / 512); j++) {
      const k = tile(i, j)
      if (!tiles.has(k))
        tiles.set(
          k,
          fetch('/tiles/' + k + '?v=3')
            .then((r) => r.json())
            .catch(() => {
              tiles.delete(k)
              return []
            })
        )
      jobs.push(tiles.get(k))
    }
  while (tiles.size > 48) tiles.delete(tiles.keys().next().value)
  return (await Promise.all(jobs)).flat()
}
function detail(cx, cz, q, rows, m) {
  const root = new T.Group(),
    [wall, solid, roads, lines, plants, grass] = Array.from({ length: 6 }, () => new Batch())
  const parts = { walls: new Batch(), lamps: new Batch(), doors: [], solid }
  const signs = new Batch(),
    shade = contact(cx, cz),
    houses = [],
    paths = [],
    radius = [155, 255, 318][q]
  const near = new Map()
  const key = (x, z) => Math.floor(x / 16) * 8192 + Math.floor(z / 16)
  for (const row of rows) {
    const [t, x, z, u, v] = row
    if (Math.hypot(x - cx, z - cz) > radius + 70) continue
    const b = t ? row : design(row)
    if (t) {
      road(row, roads, solid, lines)
      paths.push(row)
    } else {
      building(
        b,
        wall,
        solid,
        random(x + z),
        signs,
        parts,
        Math.hypot(x - cx, z - cz) < Math.hypot(u, v) * 0.5 + 98
      )
      houses.push(b)
      shade(x, z, b.w * 0.91 + 2, b.d * 0.91 + 2, b.angle, 0.95)
    }
    let r = t ? row[5] + 4 : Math.hypot(u, v) / 2 + 4
    for (let i = Math.min(x, t ? u : x) - r; i < Math.max(x, t ? u : x) + r + 16; i += 16)
      for (let j = Math.min(z, t ? v : z) - r; j < Math.max(z, t ? v : z) + r + 16; j += 16) {
        const k = key(i, j)
        if (!near.has(k)) near.set(k, [])
        near.get(k).push(b)
      }
  }
  const intersects = (x, z, pad) =>
    near.get(key(x, z))?.some((b) => (b.w ? inside(b, x, z, pad) : nearRoad(x, z, b, pad)))
  const rocks = [],
    props = []
  coastal(cx, cz, parts, signs)
  const windows = portals(root, parts.doors)
  parts.walls.build(root, m.walls)
  parts.lamps.build(root, m.lamps, false)
  for (let X = Math.floor((cx - radius) / 32); X <= (cx + radius) / 32; X++)
    for (let Z = Math.floor((cz - radius) / 32); Z <= (cz + radius) / 32; Z++) {
      const rng = random(X * 183631 + Z * 87211)
      const density = biome(X * 32, Z * 32)
      const d = Math.hypot(cx - X * 32, cz - Z * 32)
      if (d > radius) continue
      for (const o of nature(X, Z, intersects)) {
        props.push(o)
        const { x, z, y, size, angle } = o
        if (o.rock) {
          rocks.push([x, y, z, size, angle])
          shade(x, z, size * 1.6)
        } else {
          shade(x, z, size * 0.5, size * 0.5, 0, 0.68)
          if (d < 95) tree(o, solid, plants, d < 53)
          else plant(plants, o.pine ? 0 : 1, x, y - size * 0.04, z, size, angle, 0xc3c8ad)
        }
      }
      for (let i = 0; i < (d < 80 ? [120, 310, 420][q] : d < 150 ? 23 : 9); i++) {
        const x = (X + rng()) * 32,
          z = (Z + rng()) * 32,
          y = height(x, z),
          a = rng() * 6.28,
          k = rng(),
          j = rng()
        if (y < 0.12 || harborGround(x, z) || intersects(x, z, 1)) continue
        if (y < 3 || y > 1680) continue
        if (i < 9 && j < 0.64 && density !== 3) plant(plants, 2, x, y - 0.16, z, 1 + k * 2.1, a, 0xb4bd99)
        else if (d < 85 && density !== 3)
          plant(grass, 3, x, y - 0.09, z, 0.26 + j ** 3 * 0.93, a, k > 0.35 ? 0xb6b885 : 0xd6c497)
      }
    }
  occlusion.needsUpdate = true
  signs.build(root, m.signs, false)
  wall.build(root, m.wall)
  solid.build(root, m.solid)
  roads.build(root, m.roads, false)
  lines.build(root, m.solid, false)
  plants.build(root, m.plants)
  grass.build(root, m.plants, false)
  if (rocks.length) {
    const g = new T.IcosahedronGeometry(1, 1),
      p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const v = new T.Vector3().fromBufferAttribute(p, i)
      v.multiplyScalar(0.9 + 0.13 * Math.cos(12 * v.x + 4 * v.y))
      p.setXYZ(i, v.x, v.y, v.z)
    }
    g.computeVertexNormals()
    g.setAttribute('color', new T.Float32BufferAttribute(Array(p.count * 3).fill(0.75), 3))
    const mesh = new T.InstancedMesh(g, m.stones, rocks.length),
      obj = new T.Object3D()
    rocks.forEach(([x, y, z, size, a], i) => {
      obj.position.set(x, y - 0.09, z)
      obj.rotation.set(0.3, a, 0.15)
      obj.scale.set(size, size * 0.55, size * 0.73)
      obj.updateMatrix()
      mesh.setMatrixAt(i, obj.matrix)
    })
    mesh.castShadow = mesh.receiveShadow = true
    root.add(mesh)
  }
  return { root, houses, paths, props, windows }
}
function atmosphere(scene) {
  const sky = new T.Mesh(
    new T.SphereGeometry(34000, 48, 28),
    new T.ShaderMaterial({
      uniforms: {
        day,
        storm,
        time,
        mist: uniform(scene.fog.color),
        sky: uniform(tex.sky),
        dusk: uniform(tex.dusk),
      },
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 v;uniform float time,day,storm;uniform sampler2D sky,dusk;uniform vec3 mist;
  void main(){
   vec2 uv=vec2(v.x+time*.00023,max(.502,v.y));
   vec3 color=texture2D(sky,uv).rgb*vec3(1.1,1.13,1.1);
   color=mix(texture2D(dusk,uv).rgb,color,smoothstep(.25,.96,day)*.78);
   color=mix(color,vec3(.36,.43,.50)*(.4+color.r),storm*.82);
   gl_FragColor=vec4(mix(mist,color*(vec3(.035,.065,.14)+.97*day),smoothstep(.497,.559,v.y)),1.);
   #include <colorspace_fragment>
  }`,
    })
  )
  sky.rotation.y = 2.9
  sky.renderOrder = -2
  const wake = uniform(new T.Vector4()),
    hull = uniform(new T.Vector2())
  const seaGrid = new T.PlaneGeometry(2, 2, 196, 196)
  const xy = seaGrid.attributes.position
  const stretch = (n) => n * 48 + Math.pow(n, 5) * 540 + Math.pow(n, 17) * 29412
  for (let k = 0; k < xy.count; k++) xy.setXY(k, stretch(xy.getX(k)), stretch(xy.getY(k)))
  const water = new T.Mesh(
    seaGrid,
    new T.ShaderMaterial({
      uniforms: {
        time,
        day,
        storm,
        sky: uniform(tex.sky),
        noiseMap: uniform(tex.rock),
        wake,
        hull,
        mist: uniform(scene.fog.color),
      },
      vertexShader: `varying vec3 pos;uniform float time,storm;
       void main(){
        pos=(modelMatrix*vec4(position,1.)).xyz;
        float w=sin(dot(pos.xz,vec2(.38,.51))+time*1.7)+.57*sin(dot(pos.xz,vec2(-.74,.25))-time*1.32);
        pos.y+=(.095+storm*.134)*w*(1.-smoothstep(40.,180.,distance(pos,cameraPosition)));
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
       }`,
      fragmentShader: `varying vec3 pos;uniform float time,day,storm;uniform sampler2D sky,noiseMap;uniform vec4 wake;uniform vec2 hull;uniform vec3 mist;
  void main(){
   vec3 v=normalize(cameraPosition-pos);
   vec2 u=pos.xz;
   float d=distance(cameraPosition,pos);
   vec2 n=texture2D(noiseMap,u/19.+time*.009).rg+texture2D(noiseMap,u.yx/8.-time*.013).gb;
   vec2 swell=texture2D(noiseMap,u*vec2(.003,.01)+time*.004).gr;
   n+=.8*(swell-.14);
   float a=dot(u,vec2(.38,.51))+time*1.7;
   float b=dot(u,vec2(-.74,.25))-time*1.32;
   vec2 ripple=vec2(cos(a)*.38-.42*cos(b),cos(a)*.51+.14*cos(b));
   vec2 chop=texture2D(noiseMap,u*.104+time*.017).rg;
   ripple+=.42*vec2(cos(dot(u,vec2(2.7,1.32))+time*2.61+chop.g*21.),sin(dot(u,vec2(-1.3,3.6))-time*2.45+chop.r*17.));
   ripple+=.28*vec2(sin(dot(u,vec2(.61,-1.37))+time*1.7),cos(dot(u,vec2(-.34,-2.16))+time*1.83));
   vec2 normal=(n-.21)*.54+ripple*(.112+storm*.142);
   vec3 N=normalize(vec3(normal.x,1.,normal.y));
   vec3 R=reflect(-v,N);
   vec3 reflection=texture2D(sky,vec2(atan(R.z,R.x)/6.283,.51+abs(R.y)*.31)).rgb;
   float deep=smoothstep(35.,960.,d);
   float f=pow(1.-max(dot(v,N),0.),3.);
   vec3 ocean=mix(vec3(.011,.235,.236),vec3(.008,.082,.126),deep);
   ocean*=.76+1.9*swell.x+texture2D(noiseMap,u/650.).r;
   vec3 c=mix(ocean,reflection,clamp(.105+.31*f,.08,.72));
   c+=vec3(.7,.88,.91)*smoothstep(.26,.48,swell.r)*.17;
   c+=pow(max(0.,dot(R,normalize(vec3(.24,.43,-.8)))),255.)*1.51;
   if(wake.w>0.){
    vec2 offset=u-wake.xy;
    vec2 forward=vec2(sin(wake.z),-cos(wake.z));
    float aft=-dot(offset,forward);
    float side=abs(dot(offset,vec2(-forward.y,forward.x)));
    float spread=hull.x*.39+max(aft,0.)*.267;
    float edge=1.-smoothstep(.01,1.42,abs(side-spread+n.x*1.9));
    float trail=(1.-smoothstep(.1,spread,side))*smoothstep(hull.y*.35,hull.y*.55,aft);
    float foam=(edge+trail)*smoothstep(-hull.y*.45,0.,aft)*(1.-smoothstep(4.,hull.y*2.+16.,aft));
    c=mix(c,vec3(.72,.91,.93),clamp(foam*wake.w*(.42+n.x+normal.y+chop.r*2.),0.,.91));
   }
   gl_FragColor=vec4(mix(c*(.08+day)*(1.-storm*.47),mist,smoothstep(80.,5700.,d)),1.);
   #include <colorspace_fragment>
  }`,
    })
  )
  water.rotation.x = -Math.PI / 2
  water.position.y = 0.21
  const light = new T.DirectionalLight(0xffe3b5, 2.4),
    ambient = new T.HemisphereLight(0xd8edff, 0xbaac97, 1.6)
  light.castShadow = true
  light.shadow.mapSize.set(1024, 1024)
  Object.assign(light.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 210 })
  light.shadow.normalBias = 0.035
  light.shadow.bias = -0.00015
  const drops = []
  for (let i = 0; i < 2000; i++) {
    let x = Math.random() * 42 - 21,
      y = Math.random() * 25,
      z = Math.random() * 42 - 21
    drops.push(x, y, z, x + 0.05, y - 0.6, z)
  }
  const rain = new T.LineSegments(
    new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(drops, 3)),
    new T.LineBasicMaterial({ color: 0xd4e6ff, transparent: true, opacity: 0.32 })
  )
  scene.add(sky, water, ambient, light, light.target, rain)
  return (camera, t, weather, vehicle, insideRoom) => {
    const model = vehicle && fleet[vehicle.model]
    if (model?.boat) {
      wake.value.set(vehicle.x, vehicle.z, vehicle.yaw, clamp(Math.abs(vehicle.speed) / 8, 0, 1))
      hull.value.set(model.width, model.length)
    } else wake.value.w = 0
    const pos = camera.position
    time.value = t
    const sun = Math.sin(0.93 + t * 0.0087)
    day.value = clamp(0.48 + sun * 0.55, 0, 1)
    const w = (storm.value =
      weather === 0 ? clamp((Math.sin(t * 0.031 - 1.6) - 0.4) * 2, 0, 1) : weather === 1 ? 0 : 1)
    const D = day.value
    rain.visible = !insideRoom && weather !== 3 && w > 0.44
    rain.position.set(pos.x, pos.y - 8 - ((t * 17) % 10), pos.z)
    sky.position.copy(pos)
    water.position.x = pos.x
    water.position.z = pos.z
    scene.fog.color
      .set(0xc9dbe9)
      .lerp(new T.Color(0x85939a), w)
      .multiplyScalar(0.065 + D * 0.92)
    scene.fog.density = 0.000245 + w * (weather === 3 ? 0.009 : 0.0025) + (pos.y > 600 ? 0.00038 : 0)
    light.position.copy(pos).add(new T.Vector3(62, 29 + D * 33, -45))
    light.target.position.copy(pos)
    light.intensity = (0.13 + 2.55 * D) * (1 - w * 0.9)
    light.color.set(0xffac6e).lerp(new T.Color(0xfff1d6), D * 0.73)
    ambient.intensity = (0.25 + D * 1.47) * (1 - w * 0.26)
    return { rain: rain.visible, fog: w > 0.44, day: D }
  }
}
export function world(scene, prefs) {
  scene.fog = new T.FogExp2(0xbacdda, 0.00032)
  const weatherSky = atmosphere(scene),
    m = materials()
  let land,
    local,
    last = { x: -1e6, z: -1e6 },
    version = 0
  async function load(p) {
    if (dist(p, last) < 68 && last.quality === prefs.quality) return
    const q = prefs.quality,
      x = Math.round(p.x / 32) * 32,
      z = Math.round(p.z / 32) * 32
    last = { x, z, quality: q }
    const current = ++version
    const rows = await getCells(x, z)
    if (current !== version) return
    dispose(land)
    local?.windows.dispose()
    dispose(local?.root)
    land = terrain(x, z, m.ground, q)
    local = detail(x, z, q, rows, m)
    scene.add(land, local.root)
  }
  function radar(c, p) {
    if (!local) return
    c.save()
    c.scale(2, 2)
    c.translate(-p.x, -p.z)
    c.strokeStyle = '#a7bfbd70'
    c.fillStyle = '#abbaad42'
    for (const [, x, z, u, v, w] of local.paths) {
      if (Math.abs(x - p.x) > 165 || Math.abs(z - p.z) > 165) continue
      c.lineWidth = w
      c.beginPath()
      c.moveTo(x, z)
      c.lineTo(u, v)
      c.stroke()
    }
    for (const b of local.houses) {
      if (dist(p, b) > 130) continue
      c.save()
      c.translate(b.x, b.z)
      if (b.meta?.outline) {
        c.beginPath()
        for (const [x, z] of b.meta.outline) c.lineTo(x, z)
        c.closePath()
        c.fill()
      } else {
        c.rotate(b.angle)
        c.fillRect(-b.w / 2, -b.d / 2, b.w, b.d)
      }
      c.restore()
    }
    c.restore()
  }
  let open = {},
    py = 0
  const indoor = new T.PointLight(0xffeccb, 0, 7, 1.7)
  scene.add(indoor)
  function sync(state, p) {
    open = state.open
    py = p.y
    local?.windows.animate(open)
    const b = local?.houses.find((b) => b.access && inside(b, p.x, p.z, 0))
    indoor.intensity = b && p.y < b.y + b.h ? 7 : 0
    indoor.position.set(p.x, p.y + 2.5, p.z)
    m.roads.roughness = 1 - storm.value * 0.79
  }
  function sky(camera, t, weather, vehicle) {
    return weatherSky(camera, t, weather, vehicle, indoor.intensity > 0)
  }
  return {
    load,
    sky,
    radar,
    sync,
    blocked: (x, z) =>
      local?.houses.some((b) => houseHit(b, x, z, py, open)) ||
      local?.props.some((o) => propHit(o, x, z, py)),
  }
}
