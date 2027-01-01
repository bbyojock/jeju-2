import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { setGeo, height, dist, regions, inside } from '../public/shared.js'
import { fleet, drones, ports } from '../public/catalog.js'
import { spatial, design, houseHit, openings, point, floorAt } from '../public/space.js'
import { vehicles, vehicleAction, leaveSeat, toggleDrone, flyDrone } from '../transport.js'
import { kit, setup, death, tickWorld, interact } from '../survival.js'
const unpack = (k) => gunzipSync(readFileSync('public/' + k + '.gz'))
const h = unpack('elevation')
setGeo(new Uint16Array(h.buffer, h.byteOffset, h.byteLength / 2), unpack('cover'))
const cells = JSON.parse(unpack('osm'))
for (const [k, v] of Object.entries(JSON.parse(unpack('water')))) (cells[k] ??= []).push(...v)
const space = spatial(cells)
const create = (where = regions[8], mode = 5) => {
  const r = { mode, region: where, space, cars: [], open: {}, time: 0, serial: 0 }
  const p = { ...where, id: '1', room: r, y: height(where.x, where.z), hp: 100, main: 0, input: {} }
  kit(p, mode)
  r.players = [p]
  return [p, r]
}
test('SRTM land controls, mapped Udo and buildings, two-way ferry remains at sea', () => {
  const top = regions[2]
  console.log('Hallasan sample', height(top.x, top.z))
  assert.ok(height(top.x, top.z) > 1760)
  assert.ok(space.nearby(81550, 11000, 1350).length > 100)
  const [p, r] = create(ports[0])
  for (let trip = 0; trip < 2; trip++) {
    assert.ok(vehicleAction(r, p, { a: 'vehicle', model: 28 }))
    const v = r.cars.find((c) => c.id === p.car)
    let peak = -1,
      metres = 0
    for (let k = 0; k < 6500; k++) {
      r.time += 0.025
      vehicles(r, r.time, 0.025)
      metres += v.speed * 0.025
      peak = Math.max(peak, height(v.x, v.z))
      if (k === 300) assert.equal(leaveSeat(r, p), false)
      if (v.port !== trip) break
    }
    console.log('Crossing', trip, metres, 'm, maximum terrain', peak)
    assert.ok(metres > 2400)
    assert.equal(v.port, 1 - trip)
    assert.ok(peak <= 0.12)
    assert.ok(leaveSeat(r, p))
    assert.ok(dist(p, ports[1 - trip]) < 30)
    assert.ok(p.y > 0.65 && !space.blocked(p.x, p.z, p.y, r.open))
  }
})
test('31 vehicle models board, operate, carry passengers and disembark', () => {
  const failed = []
  for (const f of fleet) {
    const [p, r] = create(f.boat ? ports[0] : regions[8])
    if (!vehicleAction(r, p, { a: 'vehicle', model: f.id })) {
      failed.push(f.name + ' spawn')
      continue
    }
    const v = r.cars[0],
      q = { ...p, id: '2', car: null, x: v.x, z: v.z, y: v.y }
    r.players.push(q)
    assert.ok(vehicleAction(r, q, { a: 'board', id: v.id }))
    assert.equal(q.seat, 1)
    const start = { ...v }
    for (let i = 0; i < 360; i++) {
      p.input = { b: i < 280 ? 1 : 0, jump: f.air && i < 80, low: f.air && i >= 140, brake: i >= 280 }
      vehicles(r, i * 0.025, 0.025)
      assert.equal(dist(q, v), 0)
    }
    if (Math.hypot(dist(v, start), v.y - start.y) < 1) failed.push(f.name + ' movement')
    if (f.id !== 28 && !leaveSeat(r, q)) failed.push(f.name + ' exit')
    v.hp = 0
    vehicles(r, 10, 0.025)
    assert.equal(p.car, null)
  }
  assert.deepEqual(failed, [])
})
test('drone deployment, climb, signal decay, auto-return and recovery', () => {
  for (const f of drones) {
    const [p, r] = create(regions[8])
    assert.ok(toggleDrone(p, f.id), f.name)
    p.input = { jump: true, b: 1 }
    for (let i = 0; i < 60; i++) flyDrone(p, 0.025)
    assert.ok(p.uav.y > p.y + 5 && p.uav.battery < 100 && p.uav.signal < 100, f.name)
    p.uav.battery = 17
    flyDrone(p, 0.025)
    assert.ok(p.uav.returning)
    for (let i = 0; p.uav && i < 600; i++) flyDrone(p, 0.025)
    assert.equal(p.bag['uav' + f.id], 1)
  }
})
test('real OSM structure, doors, glazing, furniture, stairs in both directions', () => {
  const b = space.nearby(regions[0].x, regions[0].z, 400).find((b) => b.access && b.floors >= 2)
  assert.ok(b)
  const state = {}
  for (const o of openings(b)) {
    const y = b.y + (o.kind === 'window' ? 1.5 : 0)
    assert.ok(houseHit(b, o.x, o.z, y, state))
    state[o.key] = true
    assert.ok(!houseHit(b, o.x, o.z, y, state))
  }
  const desk = point(b, -b.w / 2 + 1.04, b.d / 2 - 1.02)
  assert.ok(houseHit(b, desk.x, desk.z, b.y, state))
  let y = b.y
  for (const direction of [1, -1]) {
    for (let i = -25; i <= 25; i++) {
      const u = (direction * i * b.run) / 50,
        pt = point(b, u, b.stair)
      assert.ok(!houseHit(b, pt.x, pt.z, y, state))
      y = floorAt(b, u, b.stair, y)
    }
    assert.ok(Math.abs(y - b.y - (direction === 1 ? 3.25 : 0)) < 0.01)
  }
})
test('battle royale loot transfers on elimination, safe zone closes', () => {
  const [p, r] = create(regions[8], 0)
  setup(r, space)
  p.drop = 0
  p.y = height(p.x, p.z)
  assert.ok(interact(p, { a: 'collect' }, 1))
  assert.equal(p.gun, 0)
  death(r, p)
  const box = r.loot.at(-1)
  assert.equal(box.bag.gun0, 1)
  assert.equal(box.bag.rifle, 90)
  for (const t of [0, 42, 95, 155, 270, 294]) {
    const prev = r.radius
    tickWorld(r, 0.025, t, () => {}, t)
    assert.ok(r.radius <= prev)
  }
  assert.equal(r.radius, 0)
})
test('moving vehicle takes impact damage, braking stops it, UAV cannot cross a solid wall', () => {
  const [p, r] = create()
  assert.ok(vehicleAction(r, p, { a: 'vehicle', model: 0 }))
  const v = r.cars[0]
  const initial = v.hp
  v.speed = 19
  // A barrier directly ahead using the production collision resolver.
  const original = r.space
  r.space = { ...space, blocked: () => true }
  vehicles(r, 1, 0.025)
  assert.ok(v.hp < initial && v.speed <= 0)
  r.space = original
  p.input = { brake: true }
  for (let i = 0; i < 60; i++) vehicles(r, 2 + i * 0.025, 0.025)
  assert.ok(Math.abs(v.speed) < 0.1)
  assert.ok(leaveSeat(r, p))
  const b = space.nearby(81582, 11962, 8).find((o) => o.x === 81582)
  const from = point(b, 0, b.d / 2 + 1.5)
  Object.assign(p, from, { y: b.y, yaw: b.angle, pitch: 0, input: { b: 1 } })
  assert.ok(toggleDrone(p, 0))
  for (let i = 0; i < 44; i++) flyDrone(p, 0.025)
  assert.ok(dist(b, p.uav) > b.d / 2)
  assert.ok(dist(p, p.uav) > 0.1)
})
test('Cheonjin terminal door and glass interaction change the shared collision state', () => {
  const [p, r] = create(ports[1])
  const b = space.nearby(p.x, p.z).find((o) => o.x === 81582)
  r.loot = []
  // The first pair of pier posts used to intersect the Cheonjin terminal.
  const [x, z] = [81429, 12081]
  const angle = Math.atan2(z - ports[1].z, x - ports[1].x)
  for (const s of [-1, 1]) {
    const X = ports[1].x - Math.sin(angle) * 2 * s,
      Z = ports[1].z + Math.cos(angle) * 2 * s
    assert.equal(r.space.blocked(X, Z, b.y + 2.7, {}, true), houseHit(b, X, Z, b.y + 2.7, {}, true))
  }
  for (const target of openings(b).slice(0, 2)) {
    Object.assign(p, point(b, target.u, target.v + 1.25), { y: b.y })
    const y = b.y + (target.kind === 'door' ? 0 : 1.5)
    assert.ok(r.space.blocked(target.x, target.z, y, r.open))
    assert.ok(interact(p, { a: 'use' }, 0))
    assert.ok(r.open[target.key])
    assert.ok(!r.space.blocked(target.x, target.z, y, r.open))
  }
})
test('concave footprint leaves its courtyard open and shares door planes with collision', () => {
  const { x, z } = regions[2]
  const outline = [
    [-8, -6],
    [8, -6],
    [8, 0],
    [1, 0],
    [1, 6],
    [-8, 6],
  ]
  const row = [0, x, z, 16, 12, 0, 2, { outline }]
  const b = design(row)
  assert.equal(b.edges.length, 6)
  assert.equal(b.access, true)
  assert.equal(inside(b, x + 5, z + 4, 0), false)
  assert.equal(inside(b, x - 5, z + 4, 0), true)
  assert.equal(inside(b, x + 1.15, z + 4, 0.2), true)
  assert.equal(inside(b, x + 1.15, z + 4, 0), false)
  assert.ok(!houseHit(b, x + 5, z + 4, b.y))
  assert.equal(openings(b).filter((o) => o.kind === 'door').length, 2)
  for (const o of openings(b)) {
    const y = b.y + 1.22
    assert.equal(houseHit(b, o.x, o.z, y, {}, true), true)
    assert.equal(houseHit(b, o.x, o.z, y, { [o.key]: true }, true), false)
    assert.equal(houseHit(b, o.x, o.z, y + 3.25, { [o.key]: true }, true), true)
  }
})
test('bundled buildings retain outlines, use types, explicit levels and roof tags', () => {
  let contours = 0,
    floors = 0,
    types = 0,
    roofs = 0,
    complex = 0
  for (const rows of Object.values(cells))
    for (const r of rows) {
      if (r[0] || !r[7]?.outline) continue
      const b = design(r)
      contours++
      if (b.edges) complex++
      if (r[6]) {
        floors++
        assert.equal(b.levels, r[6])
      }
      if (b.meta.type) types++
      if (b.meta.roof) roofs++
    }
  console.log({ contours, floors, types, roofs, complex })
  assert.ok(contours > 24000 && complex > 8000 && floors > 1500 && types > 7000 && roofs > 200)
})
