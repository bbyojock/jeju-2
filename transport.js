import { height, clamp, dist, width, depth } from './public/shared.js'
import { fleet, ports, sailing, drones } from './public/catalog.js'
const nearestPort = (p) => ports.findIndex((t) => dist(t, p) < 45)
const moving = (p, a, d) => ({ x: p.x + Math.sin(a) * d, z: p.z - Math.cos(a) * d })
const bound = (p) => p.x > 1 && p.z > 1 && p.x < width - 32 && p.z < depth - 32
export const shipPoint = (i) => {
  const [x, z] = sailing[i ? sailing.length - 1 : 0]
  return { x, z }
}
export function carAt(room, p, ignore, extra = 0) {
  return room.cars.find((v) => {
    if (v === ignore || Math.abs(v.y - p.y) > 3) return false
    const f = fleet[v.model],
      s = Math.sin(v.yaw),
      c = Math.cos(v.yaw)
    const x = p.x - v.x,
      z = p.z - v.z
    return Math.abs(x * c + z * s) < f.width / 2 + extra && Math.abs(x * s - z * c) < f.length / 2 + extra
  })
}
function testVehicle(r, v, t, a) {
  const spec = fleet[v.model],
    w = spec.width * 0.44
  if (!bound(t)) return false
  if (spec.air && v.y > height(t.x, t.z) + 1.8)
    return !r.space.blocked(t.x, t.z, v.y, r.open, true, w) && !carAt(r, { ...t, y: v.y }, v, w)
  for (const sign of [-1, 0, 1]) {
    const pt = moving(t, a, sign * spec.length * 0.4)
    const y = height(pt.x, pt.z)
    if (spec.boat ? y > 0.12 : y < 0.24 || Math.abs(y - height(t.x, t.z)) > 2.5) return false
    if (!spec.boat && r.space.blocked(pt.x, pt.z, y, null, false, w)) return false
    if (carAt(r, { ...pt, y }, v, w)) return false
  }
  return true
}
export function addVehicle(r, model, pos, yaw = 0) {
  const f = fleet[model]
  if (!f) return
  const v = {
    id: ++r.serial,
    model,
    yaw,
    x: pos.x,
    z: pos.z,
    y: 0,
    speed: 0,
    steer: 0,
    hp: f.military ? 360 : 180,
    lights: false,
    passengers: [],
    tilt: 0,
    roll: 0,
    travel: 0,
  }
  for (let i = 0; i < 220; i++) {
    const t = i ? moving(pos, yaw + i * 2.4, 2 + i * 0.35) : pos
    v.y = Math.max(0.2, height(t.x, t.z))
    if (model === 28 || testVehicle(r, v, t, yaw)) {
      Object.assign(v, { x: t.x, z: t.z })
      r.cars.push(v)
      return v
    }
  }
}
export function leaveSeat(r, p, force = false) {
  const v = r.cars.find((c) => c.id === p.car)
  if (!v) return false
  if (!force && (Math.abs(v.speed) > 5 || (v.model === 24 && v.y > height(v.x, v.z) + 2))) return false
  let exit
  if (v.model === 28) {
    if (v.target !== undefined && !force) return false
    const port = ports[v.port]
    for (let i = 0; i < 128; i++) {
      const pt = moving(port, i * 2.4, i * 0.23),
        y = height(pt.x, pt.z)
      if (y > 0.65 && !r.space.blocked(pt.x, pt.z, y, r.open) && !carAt(r, { ...pt, y }, v, 0.33)) {
        exit = pt
        break
      }
    }
    if (!exit && !force) return false
  }
  for (let i = 0; !exit && i < 36; i++) {
    const t = moving(v, v.yaw + Math.PI / 2 + i * 2.4, fleet[v.model].width * 0.5 + 1 + i * 0.28)
    const y = Math.max(0, height(t.x, t.z))
    if (!carAt(r, { ...t, y }, null, 0.35) && !r.space.blocked(t.x, t.z, y)) exit = t
  }
  if (!exit && !force) return false
  v.passengers[p.seat] = null
  p.car = null
  p.seat = null
  p.vy = 0
  if (exit) {
    p.x = exit.x
    p.z = exit.z
    p.y = Math.max(0, height(exit.x, exit.z))
  }
  p.input = {}
  return true
}
export function board(r, p, v) {
  if (!v || !v.hp || p.car || p.uav || p.drop || Math.abs(v.speed) > 5) return false
  const seat = Array.from({ length: fleet[v.model].seats }, (_, i) => i).find((i) => !v.passengers[i])
  if (seat === undefined) return false
  v.passengers[seat] = p.id
  p.car = v.id
  p.fly = false
  p.seat = seat
  p.input = {}
  p.action = ''
  p.prone = false
  p.low = false
  if (v.model === 28 && !v.depart) v.depart = r.time + 5
  return true
}
export function vehicleAction(r, p, m) {
  const v = r.cars.find((c) => c.id === p.car)
  if (m.a === 'lights' && v && p.seat === 0) {
    v.lights = !v.lights
    return true
  }
  if (m.a === 'exit') return leaveSeat(r, p)
  if (p.car || p.uav || p.drop || !p.hp || p.fly) return false
  if (m.a === 'board') {
    const c = r.cars.find((o) => o.id === m.id)
    return c && dist(c, p) < fleet[c.model].width / 2 + 4 && Math.abs(p.y - c.y) < 4 && board(r, p, c)
  }
  if (!Number.isInteger(m.model) || !fleet[m.model] || r.mode !== 5) return false
  const f = fleet[m.model],
    port = nearestPort(p)
  if (f.boat && port < 0) return false
  let car
  if (m.model === 28) {
    car = r.cars.find((c) => c.model === 28 && c.port === port && c.hp && c.target === undefined)
    if (!car) {
      car = addVehicle(r, 28, shipPoint(port), ports[port].yaw)
      car.port = port
    }
  } else {
    const prev = r.cars.find((c) => c.owner === p.id && !c.passengers.some(Boolean))
    if (prev) r.cars.splice(r.cars.indexOf(prev), 1)
    const dest = f.boat ? moving(shipPoint(port), ports[port].yaw, 25) : moving(p, p.yaw, 5)
    car = addVehicle(r, f.id, dest, f.boat ? ports[port].yaw : p.yaw)
    if (car) car.owner = p.id
  }
  return board(r, p, car)
}
function ferry(v, t, dt) {
  if (v.target === undefined && v.depart && t >= v.depart) {
    v.depart = 0
    if (!v.passengers.some(Boolean)) return
    v.target = v.port ? sailing.length - 2 : 1
  }
  if (v.target === undefined) return
  const [x, z] = sailing[v.target]
  const d = Math.hypot(x - v.x, z - v.z)
  v.yaw = Math.atan2(x - v.x, v.z - z)
  v.speed = Math.min(28, v.speed + dt * 8)
  const step = Math.min(d, v.speed * dt)
  Object.assign(v, moving(v, v.yaw, step))
  if (d <= step + 0.01) {
    if (v.target === 0 || v.target === sailing.length - 1) {
      v.port = 1 - v.port
      v.speed = 0
      delete v.target
    } else v.target += v.port ? -1 : 1
  }
}
export function vehicles(r, t, dt) {
  for (const v of r.cars) {
    const f = fleet[v.model],
      driver = r.players.find((p) => p.id === v.passengers[0]),
      i = driver?.input || {}
    if (v.model === 28) ferry(v, t, dt)
    else if (v.hp && (driver || Math.abs(v.speed) > 0.01 || f.air)) {
      const b = i.b || 0,
        accel = f.boat ? 6 : f.military ? 7 : 11
      v.speed = clamp(v.speed + b * dt * accel * (b * v.speed < 0 ? 2 : 1), -f.speed * 0.36, f.speed)
      v.speed *= Math.exp(-dt * (i.brake && !f.air ? 4 : !driver ? 3 : b ? 0.12 : f.boat ? 0.32 : 0.68))
      v.steer += ((i.a || 0) - v.steer) * Math.min(1, dt * 6)
      if (f.air) {
        const ground = height(v.x, v.z)
        const climb = driver ? (i.jump ? 1 : i.low ? -1 : 0) : -1
        v.y = clamp(v.y + climb * dt * 13, Math.max(0.3, ground), Math.max(350, ground + 260))
        if (v.y < ground + 1) v.speed *= 0.8
      }
      const a = v.yaw + dt * v.steer * (f.air ? 1.3 : clamp(v.speed / 6, -1, 1) * (f.boat ? 0.67 : 1.3))
      const n = Math.max(1, Math.ceil(Math.abs(v.speed * dt) / 0.48))
      for (let j = 0; j < n; j++) {
        const next = moving(v, a, (v.speed * dt) / n)
        if (!testVehicle(r, v, next, a)) {
          if (Math.abs(v.speed) > 5) v.hp = Math.max(0, v.hp - Math.floor(Math.abs(v.speed) * 1.65))
          v.speed *= -0.12
          break
        }
        Object.assign(v, next)
        v.yaw = a
        v.travel += (v.speed * dt) / n
      }
      if (!f.air && !f.boat) {
        const h = (offset) => {
          const q = moving(v, v.yaw, offset)
          return height(q.x, q.z)
        }
        v.y += (h(0) - v.y) * Math.min(1, dt * 17)
        v.tilt = clamp(Math.atan2(h(f.length * 0.4) - h(-f.length * 0.4), f.length * 0.8), -0.52, 0.52)
      }
      v.roll = clamp(-v.steer * v.speed * 0.006, -0.23, 0.23)
    }
    if (f.boat) {
      const wave = r.weather === 2 ? 0.25 : 0.115
      v.y = 0.32 + wave * Math.sin(t * 1.7 + v.x * 0.1 + v.z * 0.08)
      v.tilt = wave * 0.116 * Math.cos(t * 1.7 + v.z * 0.08)
      v.roll = wave * 0.18 * Math.sin(t + v.x * 0.1)
    }
    for (const id of v.passengers) {
      const p = r.players.find((o) => o.id === id)
      if (!p) continue
      if (!v.hp || !p.hp) {
        leaveSeat(r, p, true)
        continue
      }
      p.x = v.x
      p.z = v.z
      p.y = v.y
      p.moving = false
    }
  }
}
export function toggleDrone(p, type) {
  if (p.uav) {
    p.uav.returning = true
    return true
  }
  if (
    !Number.isInteger(type) ||
    !drones[type] ||
    !p.bag['uav' + type] ||
    p.fly ||
    p.car ||
    p.drop ||
    p.action
  )
    return false
  const spec = drones[type]
  if (p.room.space.blocked(p.x, p.z, p.y + 2.4, null, false, spec.span / 2)) return false
  p.bag['uav' + type]--
  p.uav = {
    type,
    x: p.x,
    z: p.z,
    y: p.y + 2.4,
    yaw: p.yaw,
    pitch: 0,
    battery: 100,
    signal: 100,
    returning: false,
    speed: 0,
  }
  return true
}
export function flyDrone(p, dt) {
  const d = p.uav,
    f = drones[d.type],
    i = p.input,
    r = p.room
  d.battery = Math.max(0, d.battery - (dt * 100) / f.seconds)
  d.signal = clamp(100 - (dist(d, p) / f.range) * 100, 0, 100)
  if (d.signal <= 3 || d.battery < 18) d.returning = true
  let x = d.x,
    z = d.z,
    y = d.y
  if (d.returning) {
    const delta = dist(d, p)
    if (delta < 1.8 && d.y <= p.y + 2.65) {
      p.bag['uav' + d.type] = (p.bag['uav' + d.type] || 0) + 1
      p.uav = null
      return
    }
    d.yaw = Math.atan2(p.x - d.x, d.z - p.z)
    d.pitch = -0.4
    const dest = delta < 1.8 ? p.y + 1.8 : Math.max(height(d.x, d.z), p.y) + 28
    y += clamp(dest - y, -12 * dt, 12 * dt)
    if (delta > 1.7 && y >= dest - 2) ({ x, z } = moving(d, d.yaw, Math.min(delta, f.speed * dt)))
  } else {
    d.yaw = p.yaw
    d.pitch = p.pitch
    const b = d.type === 4 ? Math.max(0.34, i.b || 0) : i.b || 0
    d.speed += (f.speed * b - d.speed) * Math.min(1, dt * 4)
    const t = moving(d, d.yaw, d.speed * dt)
    ;({ x, z } = moving(t, d.yaw + Math.PI / 2, (i.a || 0) * f.speed * 0.62 * dt))
    y += ((i.jump ? 1 : 0) - (i.low ? 1 : 0)) * dt * 9
  }
  const radius = clamp(f.span * 0.38, 0.24, 1.8)
  const hits = (x, z, y) =>
    !bound({ x, z }) ||
    r.space.blocked(x, z, y, r.open, true, radius) ||
    !!carAt(r, { x, z, y }, null, radius)
  if (d.battery <= 0) {
    r.drop({ x: d.x, z: d.z, y: Math.max(0, height(d.x, d.z)) }, { ['uav' + d.type]: 1 }, 'Downed UAV')
    p.uav = null
    return
  }
  y = clamp(y, Math.max(0.55, height(x, z) + 0.55), height(x, z) + 185)
  if (!hits(x, z, y)) Object.assign(d, { x, y, z })
  else if (d.returning) d.y += dt * 8
  else {
    d.speed = 0
    d.y = Math.max(d.y, y)
  }
}
