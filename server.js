import { spatial, openings } from './public/space.js'
import { magazine, fleet } from './public/catalog.js'
import { kit, death, setup, nearby, interact, tickWorld, botTarget } from './survival.js'
import { flyDrone, carAt, leaveSeat } from './transport.js'
import { createServer } from 'node:http'
import { WebSocketServer } from 'ws'
import { readFileSync, createReadStream, statSync } from 'node:fs'
import { gzipSync, gunzipSync } from 'node:zlib'
import { randomUUID, randomBytes } from 'node:crypto'
import { performance } from 'node:perf_hooks'
import {
  advance,
  height,
  setGeo,
  cellKey,
  inside,
  structure,
  guns,
  clamp,
  dist,
  eyes,
  capacity,
  regions,
} from './public/shared.js'

const unpack = (name) => gunzipSync(readFileSync('public/' + name + '.gz'))
const elev = unpack('elevation')
setGeo(new Uint16Array(elev.buffer, elev.byteOffset, elev.length / 2), unpack('cover'))
const cells = JSON.parse(unpack('osm'))
for (const [k, rows] of Object.entries(JSON.parse(unpack('water')))) (cells[k] ??= []).push(...rows)
const space = spatial(cells)
const blocked = space.blocked
const files = {
  '/three.js': 'node_modules/three/build/three.module.js',
  '/three.core.js': 'node_modules/three/build/three.core.js',
  '/icons.js': 'node_modules/lucide/dist/umd/lucide.min.js',
}
for (const [name, w] of [
  ['anton', 400],
  ['barlow-condensed', 600],
  ['barlow-condensed', 700],
  ['ibm-plex-mono', 500],
])
  files['/' + name + w + '.woff2'] =
    'node_modules/@fontsource/' + name + '/files/' + name + '-latin-' + w + '-normal.woff2'
const types = {
  js: 'text/javascript',
  html: 'text/html',
  css: 'text/css',
  jpg: 'image/jpeg',
  png: 'image/png',
  woff2: 'font/woff2',
  gz: 'application/gzip',
}
const http = createServer((req, res) => {
  let url = req.url.split('?')[0]
  if (/^\/tiles\/\d+_\d+$/.test(url)) {
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Content-Encoding': 'gzip',
      'Cache-Control': 'max-age=86400',
    })
    return res.end(gzipSync(JSON.stringify(cells[url.slice(7)] || [])))
  }
  if (url === '/') url = '/index.html'
  const file =
    Object.hasOwn(files, url) && statSync('vendor' + url, { throwIfNoEntry: false })
      ? 'vendor' + url
      : Object.hasOwn(files, url)
        ? files[url]
        : /^\/[\w.-]+$/.test(url) && url != '/osm.gz'
          ? 'public' + url
          : null
  if (!file || !statSync(file, { throwIfNoEntry: false })?.isFile()) {
    res.writeHead(404)
    return res.end()
  }
  res.writeHead(200, {
    'Content-Type': types[file.split('.').pop()] || 'application/octet-stream',
    'Cache-Control': 'no-cache',
  })
  createReadStream(file).pipe(res)
})
const sockets = new WebSocketServer({ server: http, maxPayload: 4096 })
const rooms = new Map(),
  sessions = new Map(),
  clock = () => performance.now() / 1000
const send = (ws, t, data) => {
  if (ws?.readyState === 1 && ws.bufferedAmount < 300000) ws.send(JSON.stringify({ t, ...data }))
}
const emit = (r, t, data) => r.players.forEach((p) => send(p.ws, t, data))
const integer = (v, max, f = 0) => (Number.isInteger(v) && v >= 0 && v <= max ? v : f)
const clean = (n) =>
  String(n || 'Operator')
    .replace(/[^a-zA-Z0-9 _가-힣-]/g, '')
    .trim()
    .slice(0, 16) || 'Operator'
function info(r) {
  return {
    code: r.code,
    mode: r.mode,
    squad: r.squad,
    queued: !!r.queueUntil,
    region: r.region,
    host: r.host,
    phase: r.phase,
    count: r.players.length,
    max: r.max,
    teams: r.teams,
    fill: r.fill,
    weather: r.weather,
  }
}
function update(r) {
  emit(r, 'room', {
    ...info(r),
    players: r.players.map(({ id, name, bot, team, main, ws }) => ({
      id,
      name,
      bot,
      team,
      main,
      online: bot || !!ws,
    })),
  })
}
function leave(p) {
  if (!p) return
  const r = p.room
  if (p.car) leaveSeat(r, p, true)
  sessions.delete(p.token)
  if (p.ws) p.ws.player = null
  p.ws = null
  r.players = r.players.filter((q) => q !== p)
  if (!r.players.some((q) => !q.bot)) {
    rooms.delete(r.code)
    return
  }
  if (p.id === r.host) r.host = r.players.find((q) => !q.bot).id
  update(r)
}
function add(r, ws, name, main, team) {
  const p = {
    room: r,
    id: randomBytes(4).toString('hex'),
    name: clean(name),
    ws,
    main: [0, 1, 2, 4, 5, 6, 7].includes(main) ? main : 0,
    bot: !ws,
    team: team ?? 0,
  }
  if (team === undefined) {
    const counts = Array.from({ length: r.teams }, (_, i) => r.players.filter((q) => q.team === i).length)
    p.team = counts.indexOf(Math.min(...counts))
  }
  if (ws) {
    ws.player = p
    p.token = randomUUID()
    sessions.set(p.token, p)
    send(ws, 'identity', { id: p.id, token: p.token })
  }
  r.host ??= p.id
  r.players.push(p)
  return p
}
function drySpot(center, x, z) {
  for (let i = 0; i < 240; i++) {
    if (height(x, z) > 0.65 && !blocked(x, z)) return { x, z, y: height(x, z) }
    const a = i * 2.4,
      d = 2 + i * 0.7
    x = center.x + Math.sin(a) * d
    z = center.z + Math.cos(a) * d
  }
  return { ...center, y: Math.max(height(center.x, center.z), 0) }
}
function spawn(r, p) {
  const i = r.players.filter((q) => q.team === p.team).indexOf(p)
  const a = r.region.yaw + (Math.PI * 2 * p.team) / r.teams,
    d = r.mode === 5 ? (r.players.indexOf(p) ? 4 : 0) : r.mode === 0 ? 108 : r.teams > 3 ? 38 : 21
  const x = r.region.x - Math.sin(a) * d + i * 3 * Math.cos(a),
    z = r.region.z + Math.cos(a) * d + i * 3 * Math.sin(a)
  Object.assign(p, drySpot({ x, z }, x, z), {
    yaw: a,
    pitch: 0,
    vy: 0,
    hp: 100,
    kills: 0,
    damage: 0,
    gun: p.main,
    ammo: [30, 32, 12, 15],
    kits: 2,
    action: '',
    until: 0,
    next: 0,
    input: {},
    low: false,
    run: false,
    fly: false,
    moving: false,
    shots: 0,
    hit: 0,
  })
  kit(p, r.mode)
}
function start(r) {
  r.queueUntil = 0
  if (r.fill)
    while (r.players.length < r.max) add(r, null, 'Echo ' + (r.players.length + 1), r.players.length % 3)
  r.players.forEach((p) => spawn(r, p))
  r.phase = 'loading'
  r.start = clock() + 40
  setup(r, space, drySpot)
  r.winner = -1
  update(r)
}
function clearShot(p, q, delta) {
  for (let i = 0.75; i < delta - 0.35; i += 0.34) {
    const f = i / delta,
      x = p.x + f * (q.x - p.x),
      z = p.z + f * (q.z - p.z),
      y = p.y + eyes(p) + (q.y + eyes(q) * 0.7 - p.y - eyes(p)) * f
    if (
      height(x, z) > y ||
      blocked(x, z, y, p.room.open, true) ||
      p.room.projectiles.some(
        (g) => g.k === 'smoke' && g.burst && Math.hypot(x - g.x, z - g.z, y - g.y) < 5
      )
    )
      return false
  }
  return true
}
function hurt(r, q, p, dmg, now) {
  if (q.hp <= 0 || r.mode === 5) return
  if (p && q.armor) {
    const saved = Math.min(q.armor, Math.floor(dmg * 0.34))
    dmg -= saved
    q.armor -= saved
    if (!q.armor) delete q.gear.vest
  }
  if (p) p.damage += Math.min(dmg, q.hp)
  q.hp = Math.max(0, q.hp - dmg)
  if (!q.hp) {
    death(r, q)
    if (p) p.kills++
    emit(r, 'kill', { by: p?.name || 'Zone', name: q.name })
  }
}
function shoot(r, p, now, target) {
  const gun = guns[p.gun]
  if (p.car || p.uav || p.drop || p.action || p.next > now || p.run || !p.ammo[p.gun] || !p.hp) return
  if (p.gun !== 8) p.ammo[p.gun]--
  p.shots++
  p.next = now + gun.delay / 1000
  if (p.bot) {
    p.next = now + 0.45 + Math.random() * 0.52
    if (target && dist(p, target) < gun.range && Math.random() < 0.36) {
      const car = r.cars.find((v) => v.id === target.car)
      if (car) car.hp = Math.max(0, car.hp - 12)
      else hurt(r, target, p, Math.min(35, Math.round(gun.power * 0.46)), now)
    }
    return
  }
  let nearest = gun.range,
    victim,
    head
  const cone = [0.008, 0.012, 0.003, 0.014, 0.002, 0.015, 0.054, 0.019, 0.0][p.gun]
  const spread =
    cone *
    (p.input.aim ? 0.23 : 1) *
    (p.moving ? 1.44 : p.prone ? 0.46 : p.low ? 0.76 : 1) *
    (p.gear.grip ? 0.73 : 1) *
    (p.gear.stock ? 0.81 : 1)
  const angle = p.yaw + (Math.random() - 0.5) * spread
  const s = Math.sin(angle),
    c = Math.cos(angle)
  for (const q of r.players) {
    if (q === p || q.team === p.team || !q.hp || q.car) continue
    const x = q.x - p.x,
      z = q.z - p.z,
      d = x * s - z * c
    if (d <= 0 || d > nearest || Math.abs(x * c + z * s) > 0.41) continue
    const y = p.y + eyes(p) + Math.tan(p.pitch) * d - q.y
    if (y < 0 || y > eyes(q) + 0.23 || !clearShot(p, q, d)) continue
    victim = q
    head = y > eyes(q) - 0.18
    nearest = d
  }
  let vehicle
  for (const v of r.cars) {
    const x = v.x - p.x,
      z = v.z - p.z,
      d = x * s - z * c,
      f = fleet[v.model],
      y = p.y + eyes(p) + Math.tan(p.pitch) * d - v.y
    if (
      d > 0 &&
      d < nearest &&
      Math.abs(x * c + z * s) < f.width * 0.58 &&
      y > 0 &&
      y < f.height &&
      clearShot(p, { ...v, low: true }, d)
    ) {
      nearest = d
      vehicle = v
    }
  }
  if (vehicle) {
    vehicle.hp = Math.max(0, vehicle.hp - gun.power)
    p.hit++
    return
  }
  if (!victim) {
    for (const b of space.nearby(p.x, p.z, 26))
      for (const o of openings(b)) {
        const d = (o.x - p.x) * s - (o.z - p.z) * c
        if (
          o.kind === 'window' &&
          d > 0 &&
          d < Math.min(gun.range, 26) &&
          Math.abs((o.x - p.x) * c + (o.z - p.z) * s) < 0.7 &&
          Math.abs(p.y + eyes(p) + Math.tan(p.pitch) * d - o.y - 1.53) < 0.72 &&
          clearShot(p, o, d)
        )
          r.open[o.key] = true
      }
  }
  if (victim) {
    hurt(
      r,
      victim,
      p,
      Math.round(
        gun.power * (head ? (victim.gear.helmet ? 1.18 : 2) : 1) * (p.gun === 6 ? 1 - nearest / 42 : 1)
      ),
      now
    )
    p.hit++
  }
}
function act(p, a, now) {
  if (p.action || p.drop || p.car || p.uav || !p.hp) return
  if (a === 'reload' && p.bag[guns[p.gun].calibre] && p.ammo[p.gun] < magazine(guns[p.gun], p)) {
    p.action = a
    p.until = now + 1.55
  }
  if (a === 'heal' && p.kits && p.hp < 100) {
    p.action = a
    p.until = now + 2.35
  }
  if (a === 'swap') {
    p.gun = p.gun === 3 ? (p.slots[0] ?? p.slots[1] ?? 8) : (p.slots[2] ?? p.slots[3])
    p.action = a
    p.until = now + 0.36
  }
  if (a === 'fly' && p.room.mode === 5) {
    p.fly = !p.fly
    p.vy = 0
    if (!p.fly && blocked(p.x, p.z)) Object.assign(p, drySpot(p, p.x, p.z))
  }
}
function think(r, p, now) {
  let q,
    delta = Infinity
  for (const o of r.players)
    if (o.team !== p.team && o.hp > 0 && dist(p, o) < delta) {
      q = o
      delta = dist(o, p)
    }
  if (!q) return
  const zone = dist(p, r.center) > r.radius * 0.74
  const goal = zone ? r.center : q
  p.yaw = Math.atan2(goal.x - p.x, p.z - goal.z)
  const visible = delta < 70 && clearShot(p, q, delta)
  p.yaw = botTarget(p, goal, visible && !zone, now, delta)
  p.input = {
    a: p.goal ? 0 : Math.sin(now * 1.9 + p.team) > 0 ? 0.55 : -0.55,
    b: zone || !visible || delta > 22 ? 1 : 0,
  }
  if (!p.ammo[p.gun]) {
    if (!p.bag[guns[p.gun].calibre]) p.gun = p.slots.find((i) => i != null && p.ammo[i]) ?? 8
    else act(p, 'reload', now)
  } else if (!p.goal && !zone && visible && now - r.start > 3) shoot(r, p, now, q)
}
function step(r, now, dt) {
  if (r.phase === 'loading' && (now >= r.start || r.players.every((p) => p.bot || p.ready))) {
    r.phase = 'countdown'
    r.start = now + 4
    update(r)
  }
  if (r.phase === 'countdown' && now >= r.start) {
    r.phase = 'active'
    update(r)
  }
  if (r.phase !== 'active') return
  const elapsed = now - r.start
  for (const p of r.players) if (!p.bot && now - p.last > 0.6) p.input = {}
  tickWorld(r, dt, elapsed, hurt, now)
  for (const p of r.players) {
    if (!p.hp) continue
    if (r.mode !== 5 && dist(p, r.center) > r.radius && now >= (p.burn || 0)) {
      hurt(r, p, null, r.mode === 0 ? 3 + r.zoneStep * 2 : 10, now)
      p.burn = now + 1
    }
    if (!p.hp) continue
    if (p.car) continue
    if (p.boost > 0) {
      p.boost -= dt
      p.hp = Math.min(100, p.hp + dt * 1.4)
    }
    if (p.drop) {
      p.drop = Math.max(0, 1 - elapsed / 6)
      const a = p.bot ? 0 : p.input.a || 0,
        b = p.bot ? 0 : p.input.b || 0
      const x = p.x + dt * 5 * (b * Math.sin(p.yaw) + a * Math.cos(p.yaw)),
        z = p.z + dt * 5 * (a * Math.sin(p.yaw) - b * Math.cos(p.yaw))
      if (!blocked(x, z) && height(x, z) > 0.5) {
        p.x = x
        p.z = z
      }
      p.y = height(p.x, p.z) + 68 * p.drop
      if (!p.drop && p.bot) interact(p, { a: 'collect' }, now)
      continue
    }
    if (p.uav) {
      flyDrone(p, dt)
      continue
    }
    if (p.bot && now >= (p.aiAt || 0)) {
      think(r, p, now)
      p.aiAt = now + 0.17
    }

    if (p.action && now >= p.until) {
      if (p.action === 'reload') {
        const g = guns[p.gun],
          n = Math.min(p.bag[g.calibre] || 0, magazine(g, p) - p.ammo[p.gun])
        p.ammo[p.gun] += n
        p.bag[g.calibre] -= n
      }
      if (p.action === 'heal') {
        p.kits--
        p.bag.kit--
        p.hp = Math.min(100, p.hp + 65)
      }
      p.action = ''
    }
    const i = p.input
    p.prone = !!i.prone
    p.low = !!i.low || p.prone
    p.run = !!(i.run && !p.low && !p.action && i.b > 0 && !i.fire)
    advance(p, i, dt, (x, z) => space.blocked(x, z, p.y, r.open) || carAt(r, { x, z, y: p.y }, null, 0.28))
    const base = space.ground(p.x, p.z, p.y)
    if (p.fly) p.y = base + 90
    else {
      if (i.jump && !p.prone && p.y <= base + 0.06) p.vy = 5.9
      p.vy -= 16 * dt
      p.y = Math.max(base, p.y + p.vy * dt)
      if (p.y === base) p.vy = 0
    }
    if (i.fire && !p.fly) shoot(r, p, now)
  }
  const alive = new Set(r.players.filter((p) => p.hp).map((p) => p.team))
  if (r.mode !== 5 && (alive.size <= 1 || elapsed > (r.mode === 0 ? 307 : 165))) {
    r.phase = 'finished'
    r.winner = alive.size === 1 ? [...alive][0] : -1
    r.end = now
    update(r)
  }
}
function snapshot(r, now) {
  const players = r.players.map((p) => {
    const {
      x,
      y,
      z,
      yaw,
      pitch,
      hp,
      kills,
      damage,
      gun,
      low,
      run,
      moving,
      shots,
      hit,
      action,
      kits,
      id,
      fly,
    } = p
    return {
      id,
      x,
      y,
      z,
      yaw,
      pitch,
      hp,
      kills,
      damage,
      gun,
      low,
      run,
      moving,
      shots,
      hit,
      action,
      kits,
      fly,
      hp: Math.ceil(hp),
      prone: p.prone,
      vy: p.vy,
      ads: p.input.aim,
      drop: p.drop,
      gear: p.gear,
      car: p.car,
      seat: p.seat,
      uav: p.uav,
      ammo: p.ammo[gun],
      wait: Math.max(0, p.until - now),
    }
  })
  const shared = {
    code: r.code,
    elapsed: now - r.start,
    phase: r.phase,
    radius: r.radius,
    center: r.center,
    nextCenter: r.nextCenter,
    nextRadius: r.nextRadius,
    zoneStep: r.zoneStep,
    zoneTime: r.zoneTime,
    winner: r.winner,
    players,
    open: r.open,
    cars: r.cars,
    projectiles: r.projectiles,
  }
  for (const p of r.players)
    if (p.ws) {
      const { box, label, port } = nearby(p)
      const self = {
        bag: p.bag,
        gear: p.gear,
        armor: p.armor,
        slots: p.slots,
        boost: p.boost,
        box,
        label,
        port,
      }
      send(p.ws, 'state', {
        ...shared,
        self,
        signals: r.signals.filter((o) => o.team === p.team),
        loot: r.loot.filter((c) => dist(c, p) < 85).map(({ x, y, z, id, name }) => ({ x, y, z, id, name })),
      })
    }
}
function message(ws, m) {
  const p = ws.player,
    r = p?.room,
    now = clock(),
    err = (message) => send(ws, 'error', { message })
  if (m.t === 'ping') return send(ws, 'pong', { time: m.time })
  if (m.t === 'list')
    return send(ws, 'list', {
      rooms: [...rooms.values()].filter((r) => r.phase === 'lobby' || r.mode === 5).map(info),
    })
  if (m.t === 'leave') {
    leave(p)
    return
  }
  if (!p) {
    if (m.t === 'resume') {
      const q = sessions.get(m.token)
      if (!q || q.ws) return send(ws, 'expired', {})
      q.ws = ws
      ws.player = q
      send(ws, 'identity', { id: q.id, token: q.token })
      update(q.room)
      return
    }
    if (m.t === 'join') {
      const room = rooms.get(m.code)
      if (!room) return err('Room not found')
      if (room.players.length >= room.max || (room.phase !== 'lobby' && room.mode !== 5))
        return err('Room is full or already in combat')
      const q = add(room, ws, m.name, m.main)
      if (room.phase !== 'lobby') spawn(room, q)
      update(room)
      return
    }
    if (m.t === 'create') {
      const mode = integer(m.mode, 6),
        region = regions[integer(m.region, regions.length - 1)]
      const squad = mode === 0 && [1, 2, 3, 5].includes(m.squad) ? m.squad : 1
      const max =
        mode === 0 && squad === 3 ? 12 : mode === 6 ? Math.max(2, integer(m.max, 10, 10)) : capacity[mode]
      const teams = [max / squad, 2, 2, 3, 2, 10, Math.max(2, integer(m.teams, max, max))][mode]
      const queue = m.queue === true && mode <= 4
      if (queue) {
        const found = [...rooms.values()].find(
          (r) =>
            r.queueUntil &&
            r.phase === 'lobby' &&
            r.mode === mode &&
            r.region.id === region.id &&
            r.squad === squad &&
            r.players.length < r.max
        )
        if (found) {
          add(found, ws, m.name, m.main)
          if (found.players.length === found.max) start(found)
          else update(found)
          return
        }
      }
      const room = {
        queueUntil: queue ? now + 20 : 0,
        mode,
        squad,
        region,
        max,
        teams,
        fill: mode !== 5 && (queue || !!m.quick || !!m.fill),
        weather: integer(m.weather, 3),
        players: [],
        phase: 'lobby',
        code: randomBytes(3).toString('hex').toUpperCase(),
      }
      rooms.set(room.code, room)
      add(room, ws, m.name, m.main)
      if (m.quick) start(room)
      else update(room)
    }
    return
  }
  if (r.phase === 'lobby') {
    if (m.t === 'team') {
      if (r.players.filter((o) => o.team === m.team).length < Math.ceil(r.max / r.teams))
        p.team = integer(m.team, r.teams - 1, p.team)
      else return err('Team full')
      update(r)
    }
    if (m.t === 'start' && p.id === r.host) {
      if (!r.fill && r.mode !== 5 && new Set(r.players.map((p) => p.team)).size < 2)
        return err('Waiting for an opposing team')
      start(r)
    }
    return
  }
  if (m.t === 'ready') p.ready = true
  if (r.phase === 'finished' || !p.hp) return
  if (m.t === 'travel' && r.mode === 5 && !p.car && !p.uav) {
    const loc = m.point
    if (!Array.isArray(loc) || loc.length !== 2 || !loc.every(Number.isFinite) || !(height(...loc) > 0.65))
      return err('Choose a point on land')
    Object.assign(p, drySpot({ x: loc[0], z: loc[1] }, ...loc), { vy: 0 })
  }
  if (m.t === 'act' && r.phase === 'active') {
    if (['fly', 'swap', 'reload', 'heal'].includes(m.a)) act(p, m.a, now)
    else if (!interact(p, m, now)) err('Unavailable • Check distance, equipment or seat')
  }
  if (m.t === 'input' && [m.a, m.b, m.yaw, m.pitch].every(Number.isFinite)) {
    p.input = {
      a: clamp(m.a, -1, 1),
      b: clamp(m.b, -1, 1),
      run: !!m.run,
      low: !!m.low,
      fire: !!m.fire,
      jump: !!m.jump,
      prone: !!m.prone,
      aim: !!m.aim,
      brake: !!m.brake,
    }
    p.yaw = m.yaw % (Math.PI * 2)
    p.pitch = clamp(m.pitch, -1.5, 1.5)
    p.last = now
  }
}
sockets.on('connection', (ws) => {
  let bucket = 100,
    stamp = clock()
  ws.on('error', () => ws.terminate())
  ws.on('message', (data) => {
    bucket = Math.min(100, bucket + (clock() - stamp) * 70)
    stamp = clock()
    if (--bucket < 0) return
    let m
    try {
      m = JSON.parse(data)
    } catch {
      return
    }
    if (m && typeof m.t === 'string') message(ws, m)
  })
  ws.on('close', () => {
    if (ws.player) {
      ws.player.lost = clock()
      ws.player.input = {}
      ws.player.ws = null
      update(ws.player.room)
    }
  })
})
let last = clock(),
  tick = 0
setInterval(() => {
  const now = clock(),
    dt = Math.min(0.08, now - last)
  last = now
  tick++
  for (const p of sessions.values()) if (!p.ws && now - p.lost > 35) leave(p)
  for (const r of rooms.values())
    if (r.queueUntil && (now >= r.queueUntil || r.players.length >= r.max)) start(r)
  for (const r of rooms.values())
    if (r.phase !== 'lobby') {
      step(r, now, dt)
      if (tick % 2 === 0 && (r.phase !== 'finished' || now - r.end < 1 || tick % 40 === 0)) snapshot(r, now)
    }
}, 25)
http.listen(process.env.PORT || 3000, '0.0.0.0', () => console.log('JEJU ready', http.address()))
