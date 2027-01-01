import { guns, dist, height, clamp, eyes, inside } from './public/shared.js'
import { carry, limit, items, mods, magazine, ports, fleet } from './public/catalog.js'
import { openings, point } from './public/space.js'
import { addVehicle, carAt, leaveSeat, toggleDrone, vehicleAction, vehicles } from './transport.js'
export function kit(p, mode) {
  const royale = mode === 0,
    free = mode === 5
  p.gear = {}
  p.bag = { light: 30, kit: royale ? 1 : 2, boost: 1, frag: 1, smoke: 1, uav0: 1 }
  if (free)
    Object.assign(p.bag, {
      uav1: 1,
      uav2: 1,
      uav3: 1,
      uav4: 1,
      optic: 1,
      grip: 1,
      stock: 1,
      mag: 1,
      bag: 1,
      vest: 1,
      helmet: 1,
    })
  p.slots = royale ? [null, null, 3, 8] : [p.main, null, 3, 8]
  p.gun = royale ? 3 : p.main
  p.ammo = guns.map((g) => (p.slots.includes(g.id) ? g.ammo : 0))
  if (!royale) p.bag[guns[p.main].calibre] = (p.bag[guns[p.main].calibre] || 0) + guns[p.main].ammo * 2
  p.kits = p.bag.kit
  p.prone = false
  p.armor = 0
  p.boost = 0
  p.drop = royale ? 1 : 0
  p.landing = { x: p.x, z: p.z }
  if (p.drop) p.y += 68
}
function pickBag(p, key, n) {
  if (!Object.hasOwn(items, key) || n < 1) return false
  const old = p.bag[key] || 0
  p.bag[key] = old + n
  if (carry(p) > limit(p)) {
    p.bag[key] = old
    return false
  }
  p.kits = p.bag.kit || 0
  return true
}
function equip(p, key) {
  if (!p.bag[key]) return false
  if (key.startsWith('gun')) {
    const id = Number(key.slice(3))
    if (p.slots.includes(id)) return false
    const slot =
      id === 3
        ? 2
        : id === 8
          ? 3
          : p.slots[0] == null
            ? 0
            : p.slots[1] == null
              ? 1
              : Math.max(0, p.slots.slice(0, 2).indexOf(p.gun))
    const old = p.slots[slot]
    if (old != null) {
      p.bag['gun' + old] = (p.bag['gun' + old] || 0) + 1
      unload(p, old)
    }
    p.slots[slot] = id
    p.gun = id
    const g = guns[id],
      n = Math.min(p.bag[g.calibre] || 0, magazine(g, p))
    if (g.calibre) {
      p.ammo[id] = n
      p.bag[g.calibre] = (p.bag[g.calibre] || 0) - n
    } else p.ammo[id] = 1
  } else if (mods.includes(key) && !p.gear[key]) {
    p.gear[key] = true
    if (key === 'vest') p.armor = 100
  } else return false
  p.bag[key]--
  return true
}
function unload(p, id) {
  const k = guns[id].calibre
  if (k) p.bag[k] = (p.bag[k] || 0) + p.ammo[id]
  p.ammo[id] = 0
}
export function death(r, p) {
  if (p.car) leaveSeat(r, p, true)
  const loot = { ...p.bag }
  for (const k of Object.keys(p.gear)) if (p.gear[k]) loot[k] = (loot[k] || 0) + 1
  for (const id of p.slots)
    if (id != null) {
      loot['gun' + id] = (loot['gun' + id] || 0) + 1
      const g = guns[id]
      if (g.calibre) loot[g.calibre] = (loot[g.calibre] || 0) + p.ammo[id]
    }
  if (p.uav) {
    loot['uav' + p.uav.type] = 1
    p.uav = null
  }
  r.drop(p, loot, p.name + ' • Cache')
  p.action = ''
  p.input = {}
}
export function setup(r, space, dry) {
  Object.assign(r, {
    space,
    open: {},
    cars: [],
    loot: [],
    serial: 0,
    projectiles: [],
    signals: [],
    time: 0,
    center: { ...r.region },
    zoneStep: 0,
  })
  r.drop = (pt, bag, name = 'Ground') => {
    if (r.loot.length >= 350) r.loot.shift()
    r.loot.push({ id: ++r.serial, x: pt.x, y: pt.y, z: pt.z, name, bag })
  }
  let n = 0
  function crate(pos, prefer) {
    const g = guns[prefer ?? [0, 1, 2, 4, 5, 6, 7][n % 7]]
    const bag = {
      ['gun' + g.id]: 1,
      [g.calibre]: g.ammo * 3,
      [mods[n % 7]]: 1,
      kit: 1,
      [n % 2 ? 'boost' : 'frag']: 1,
    }
    if (n % 4 === 0) bag['uav' + (n % 5)] = 1
    n++
    r.drop(pos, bag, 'Supply case')
  }
  for (const p of r.players) {
    const pos = p.landing
    const side = { x: pos.x + Math.cos(p.yaw) * 1.28, z: pos.z + Math.sin(p.yaw) * 1.28 }
    const drop = height(side.x, side.z) > 0 && !space.blocked(side.x, side.z) ? side : pos
    crate({ ...drop, y: height(drop.x, drop.z) }, p.main)
  }
  const radius = r.mode === 0 ? 380 : 110
  for (const b of space.nearby(r.region.x, r.region.z, radius)) {
    if (b.access && dist(b, r.region) < radius && n < 125) {
      const a = point(b, 0, 0.4)
      if (inside(b, a.x, a.z, -0.4)) crate({ ...a, y: b.y })
    }
  }
  for (let i = 0; i < (r.mode === 0 ? 65 : 14); i++) {
    const a = i * 2.4,
      d = radius * Math.sqrt(Math.random())
    const x = r.region.x + Math.sin(a) * d,
      z = r.region.z + Math.cos(a) * d
    if (height(x, z) > 0.7 && !space.blocked(x, z)) crate({ x, z, y: height(x, z) })
  }
  if (r.mode === 0 || r.mode === 5) {
    const count = r.mode === 0 ? 12 : 3,
      offset = Math.floor(Math.random() * 15)
    for (let i = 0; i < count; i++) {
      const a = i * 2.4,
        d = i === 0 ? 12 : 35 + i * 18
      const id =
        r.mode === 0
          ? i % 2
            ? 15 + ((offset + i * 3 + Math.floor(i / 3)) % 10)
            : (offset + i) % 15
          : [0, 15, 6][i]
      addVehicle(r, id, { x: r.region.x + Math.sin(a) * d, z: r.region.z + Math.cos(a) * d }, a)
    }
  }
  r.radius = r.mode === 0 ? 430 : 115
  r.nextCenter = { ...r.region }
  r.nextRadius = r.radius
  if (r.mode === 0) {
    let c = { ...r.region }
    r.circles = [430, 270, 155, 78, 36, 14, 4, 0].map((radius, i) => {
      if (i) {
        const a = Math.random() * Math.PI * 2
        const x = c.x + Math.cos(a) * radius * 0.33,
          z = c.z + Math.sin(a) * radius * 0.33
        if (height(x, z) > 0.7 && !space.blocked(x, z)) c = { x, z }
      }
      return { x: c.x, z: c.z, radius }
    })
  }
}
export function nearby(p) {
  const r = p.room
  const reachable = (c) => dist(c, p) < 3.7 && Math.abs(c.y - p.y) < 2.5
  const box = r.loot.filter(reachable).sort((a, b) => dist(a, p) - dist(b, p) || b.id - a.id)[0]
  let target
  for (const b of r.space.nearby(p.x, p.z, 4)) {
    for (const o of openings(b)) {
      if (o.kind === 'window' && r.open[o.key]) continue
      if (dist(o, p) < 2.5 && Math.abs(o.y - p.y) < 2.4 && (!target || dist(o, p) < dist(target, p)))
        target = o
    }
  }
  const car = r.cars.find(
    (v) => v.hp && dist(v, p) < fleet[v.model].width / 2 + 4 && Math.abs(v.y - p.y) < 4
  )
  const port = ports.findIndex((o) => dist(p, o) < 45)
  const label = p.car
    ? 'Exit'
    : target
      ? target.kind === 'door'
        ? r.open[target.key]
          ? 'Close door'
          : 'Open door'
        : 'Break window'
      : car
        ? 'Board ' + fleet[car.model].name
        : port >= 0 && r.mode === 5
          ? 'Board ferry'
          : box
            ? 'Collect supplies'
            : ''
  return { box, target, car, port, label }
}
function take(p, c, key, qty) {
  if (!c || !Object.hasOwn(items, key) || !c.bag[key]) return false
  let n = Math.min(c.bag[key], qty || c.bag[key])
  while (n > 0 && !pickBag(p, key, n)) n = Math.floor(n / 2)
  if (!n) return false
  c.bag[key] -= n
  if (!c.bag[key]) delete c.bag[key]
  if (!Object.values(c.bag).some(Boolean)) p.room.loot = p.room.loot.filter((o) => o !== c)
  return true
}
function collect(p, c) {
  if (!c) return false
  let changed = false
  const keys = Object.keys(c.bag)
  for (const k of keys.sort((a, b) => Number(a.startsWith('gun')) - Number(b.startsWith('gun')))) {
    if (take(p, c, k)) {
      changed = true
      if ((k.startsWith('gun') && p.slots.slice(0, 2).includes(null)) || mods.includes(k)) equip(p, k)
    }
  }
  return changed
}
export function interact(p, m, now) {
  const r = p.room,
    k = m.key
  if (!p.hp || p.drop || p.action || p.fly) return false
  if (m.a === 'drone') return toggleDrone(p, m.model)
  if (p.uav) return false
  if (['lights', 'board', 'exit', 'vehicle'].includes(m.a)) return vehicleAction(r, p, m)
  if (m.a === 'ping') {
    const a = p.yaw,
      d = 45
    r.signals = r.signals.filter((o) => o.id !== p.id)
    r.signals.push({
      id: p.id,
      team: p.team,
      x: p.x + Math.sin(a) * d,
      z: p.z - Math.cos(a) * d,
      until: r.time + 10,
    })
    return true
  }
  const { box, target, car, port } = nearby(p)
  if (m.a === 'use') {
    if (p.car) return leaveSeat(r, p)
    if (target) {
      if (
        target.kind === 'door' &&
        r.open[target.key] &&
        r.players.some((q) => q.hp && dist(q, target) < 0.65)
      )
        return false
      r.open[target.key] = !r.open[target.key]
      return true
    }
    if (car) return board(r, p, car)
    if (port >= 0 && r.mode === 5) return vehicleAction(r, p, { model: 28, a: 'vehicle' })
    return collect(p, box)
  }
  if (p.car) return false
  if (m.a === 'collect') return collect(p, box)
  if (m.a === 'slot' && Number.isInteger(m.slot) && p.slots[m.slot] != null) {
    p.gun = p.slots[m.slot]
    p.action = 'swap'
    p.until = now + 0.36
    return true
  }
  if (
    m.a === 'unslot' &&
    Number.isInteger(m.slot) &&
    m.slot >= 0 &&
    m.slot <= 2 &&
    p.slots[m.slot] != null
  ) {
    const id = p.slots[m.slot],
      g = guns[id]
    const bag = { ['gun' + id]: 1 }
    if (p.ammo[id]) bag[g.calibre] = p.ammo[id]
    p.ammo[id] = 0
    p.slots[m.slot] = null
    if (p.gun === id) p.gun = p.slots.find((v) => v != null)
    r.drop(p, bag)
    return true
  }
  if (!Object.hasOwn(items, k)) return false
  if (m.a === 'take' && box?.id === m.id) return take(p, box, k, m.one ? 1 : 0)
  if (m.a === 'remove' && p.gear[k]) {
    if (k === 'bag' && carry(p) > 64) return false
    if (!pickBag(p, k, 1)) return false
    delete p.gear[k]
    if (k === 'vest') p.armor = 0
    if (k === 'mag')
      for (const id of p.slots)
        if (id != null && p.ammo[id] > guns[id].ammo) {
          p.bag[guns[id].calibre] += p.ammo[id] - guns[id].ammo
          p.ammo[id] = guns[id].ammo
        }
    return true
  }
  if (!p.bag[k]) return false
  if (m.a === 'equip') return equip(p, k)
  if (m.a === 'drop') {
    const count = m.one ? 1 : p.bag[k]
    p.bag[k] -= count
    p.kits = p.bag.kit
    const g = r.loot.find((c) => c.name === 'Ground' && dist(c, p) < 0.7 && Math.abs(c.y - p.y) < 1)
    if (g) g.bag[k] = (g.bag[k] || 0) + count
    else r.drop(p, { [k]: count })
    return true
  }
  if (k === 'boost') {
    p.boost = 30
    p.bag[k]--
    return true
  }
  if (k === 'frag' || k === 'smoke') {
    if (now < (p.throwAt || 0)) return false
    p.throwAt = now + 1
    p.bag[k]--
    r.projectiles.push({
      id: ++r.serial,
      owner: p.id,
      k,
      x: p.x,
      y: p.y + eyes(p),
      z: p.z,
      vx: Math.sin(p.yaw) * 15,
      vz: -Math.cos(p.yaw) * 15,
      vy: 6 + Math.sin(p.pitch) * 12,
      fuse: 2.2,
    })
    return true
  }
  return false
}
export function tickWorld(r, dt, t, hurt, now) {
  r.time = t
  vehicles(r, t, dt)
  r.signals = r.signals.filter((a) => a.until > t)
  if (r.mode === 0) {
    const i = Math.min(6, Math.floor(t / 42)),
      f = clamp(((t % 42) - 16) / 26, 0, 1)
    const a = r.circles[i],
      b = r.circles[i + 1],
      mix = (k) => (t >= 294 ? b[k] : a[k] + (b[k] - a[k]) * f)
    r.center = { x: mix('x'), z: mix('z') }
    r.radius = mix('radius')
    r.nextCenter = b
    r.nextRadius = b.radius
    r.zoneStep = i + 1
    r.zoneTime = Math.ceil(t % 42 < 16 ? 16 - (t % 42) : 42 - (t % 42))
    if (t > 52 && !r.airdrop) {
      r.airdrop = true
      r.drop(
        { x: b.x, z: b.z, y: height(b.x, b.z) },
        { gun4: 1, heavy: 25, optic: 1, vest: 1, uav4: 1 },
        'Air supply'
      )
    }
  } else if (r.mode !== 5) r.radius = Math.max(0, 115 - Math.max(0, t - 15) * 0.85)
  for (const o of r.projectiles) {
    o.fuse -= dt
    if (o.fuse > 0) {
      const x = o.x + o.vx * dt,
        z = o.z + o.vz * dt
      if (r.space.blocked(x, z, o.y, r.open, true)) o.vx = o.vz = 0
      else {
        o.x = x
        o.z = z
      }
      o.vy -= 16 * dt
      o.y = Math.max(r.space.ground(o.x, o.z, o.y) + 0.14, o.y + o.vy * dt)
      if (o.y <= height(o.x, o.z) + 0.16) o.vx = o.vz = 0
    } else if (!o.burst) {
      o.burst = true
      const owner = r.players.find((p) => p.id === o.owner)
      if (o.k === 'frag')
        for (const p of r.players) {
          const d = Math.hypot(dist(o, p), p.y - o.y)
          if (d < 8 && owner?.team !== p.team) hurt(r, p, owner, Math.ceil(110 * (1 - d / 8)), now)
        }
    }
  }
  r.projectiles = r.projectiles.filter((o) => o.fuse > (o.k === 'frag' ? -0.36 : -11))
}
export function botTarget(p, goal, visible, now, delta) {
  const r = p.room
  if (!p.pathAt || p.pathAt < now) {
    p.pathAt = now + 0.84
    const { box, target } = nearby(p)
    if (target && !r.open[target.key]) r.open[target.key] = true
    if (box && r.mode === 0) collect(p, box)
    if (p.hp < 48 && p.bag.kit && !p.action) {
      p.action = 'heal'
      p.until = now + 2.35
    }
    if (r.mode === 0 && !visible && dist(p, r.center) < r.radius * 0.68) {
      const loot = r.loot
        .filter((c) => dist(p, c) < 30 && Object.keys(c.bag).some((k) => k.startsWith('gun')))
        .sort((a, b) => dist(a, p) - dist(b, p))[0]
      p.goal = loot
      if (loot) {
        const b = r.space.nearby(loot.x, loot.z, 2).find((o) => o.access && inside(o, loot.x, loot.z))
        if (b && !inside(b, p.x, p.z, 0)) {
          const door = openings(b)
            .filter((o) => o.kind === 'door')
            .sort((a, c) => dist(a, p) - dist(c, p))[0]
          if (dist(door, p) > 1.4) p.goal = door
        }
      }
    } else p.goal = null
  }
  const dst = p.goal || goal
  let yaw = Math.atan2(dst.x - p.x, p.z - dst.z)
  if (!visible || p.goal) {
    for (const ang of [0, 0.51, -0.51, 1, -1, 1.53, -1.53, 2.3, -2.3]) {
      const a = yaw + ang
      if (
        ![0.5, 1, 1.8, 3].some((d) =>
          r.space.blocked(p.x + Math.sin(a) * d, p.z - Math.cos(a) * d, p.y, r.open)
        )
      ) {
        yaw = a
        break
      }
    }
  }
  return yaw
}
