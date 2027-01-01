import { before, after, test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { WebSocket } from 'ws'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import { capacity } from '../public/shared.js'

const port = process.env.TEST_PORT || 39234
let server
before(async () => {
  server = spawn(process.execPath, ['server.js'], {
    env: { ...process.env, PORT: port },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  await Promise.race([
    once(server.stdout, 'data'),
    once(server, 'exit').then(() => {
      throw Error('server did not start')
    }),
  ])
})
after(() => server.kill())
async function connect() {
  const ws = new WebSocket('ws://127.0.0.1:' + port)
  const log = []
  ws.on('message', (buf) => log.push(JSON.parse(buf)))
  await once(ws, 'open')
  return {
    send: (t, data = {}) => ws.send(JSON.stringify({ t, ...data })),
    close: () => ws.close(),
    async wait(t, pred = () => true) {
      for (let i = 0; i < 600; i++) {
        const result = log.find((m) => m.t === t && pred(m))
        if (result) return result
        await delay(20)
      }
      throw Error('Missing ' + t + ' ' + pred + ' ' + JSON.stringify(log.at(-1)))
    },
  }
}
test('ten separate sockets, capacity, reconnection and host migration', async () => {
  const all = await Promise.all(Array.from({ length: 11 }, connect))
  const a = all[0]
  a.send('create', { mode: 0 })
  const { code } = await a.wait('room')
  for (const b of all.slice(1, 10)) b.send('join', { code })
  const full = await a.wait('room', (m) => m.count === 10)
  assert.equal(new Set(full.players.map((p) => p.team)).size, 10)
  const next = all[10]
  next.send('join', { code })
  await next.wait('error', (m) => m.message.includes('full'))
  const identity = await a.wait('identity')
  a.close()
  await all[1].wait('room', (m) => m.players.some((p) => !p.online))
  next.send('resume', { token: identity.token })
  assert.equal((await next.wait('identity')).id, identity.id)
  next.send('leave')
  await all[1].wait('room', (m) => m.count === 9 && m.host !== identity.id)
  all.slice(1).forEach((c) => c.close())
})
test('all modes start, movement, validated hits and match result', async () => {
  await Promise.all(
    capacity.map(async (n, mode) => {
      const a = await connect()
      a.send('create', { mode, region: 8, quick: mode !== 1, main: 2 })
      let peer
      if (mode === 1) {
        const lobby = await a.wait('room')
        peer = await connect()
        peer.send('join', { code: lobby.code })
        await a.wait('room', (m) => m.count === 2)
        a.send('start')
        await peer.wait('room', (m) => m.phase === 'loading')
        peer.send('ready')
      }
      const r = await a.wait('room', (m) => m.count === (mode === 5 ? 1 : n))
      assert.equal(r.count, mode === 5 ? 1 : n)
      a.send('ready')
      const s = await a.wait('state', (m) => m.phase === 'active')
      if (mode === 5) {
        a.send('travel', { point: [0, 0] })
        await a.wait('error')
        a.send('input', { yaw: 0, pitch: 0, a: 0, b: 999, x: 0 })
        const moved = await a.wait('state', (m) => m.players[0].z < s.players[0].z)
        assert.ok(s.players[0].z - moved.players[0].z < 1)
        a.send('act', { a: 'swap' })
        await a.wait('state', (m) => m.players[0].gun === 3 && !m.players[0].action)
        a.send('act', { a: 'fly' })
        await a.wait('state', (m) => m.players[0].fly)
      }
      if (mode === 1) {
        const [me, bot] = s.players
        const pitch = Math.atan2(bot.y - me.y - 0.5, 42)
        a.send('input', { yaw: r.region.yaw, pitch, a: 0, b: 0, fire: true })
        await a.wait('state', (m) => m.players[0].damage > 0)
        let last
        for (let i = 0; i < 16; i++) {
          const snap = await a.wait(
            'state',
            (m) => m.elapsed > (last?.elapsed || 0) + 0.05 || m.phase === 'finished'
          )
          last = snap
          if (snap.phase === 'finished') break
          const [p, q] = snap.players
          a.send('input', { a: 0, b: 0, yaw: Math.atan2(q.x - p.x, p.z - q.z), pitch, fire: true })
        }
        const end = await a.wait('state', (m) => m.phase === 'finished')
        assert.equal(end.winner, 0)
        assert.equal(end.players[0].damage, 100)
        peer.close()
      }
      a.send('leave')
      a.close()
    })
  )
})
test('two players share gear, drone telemetry, vehicle seats, motion and ferry', async (t) => {
  const [a, b] = await Promise.all([connect(), connect()])
  t.after(() => {
    a.close()
    b.close()
  })
  a.send('create', { mode: 5, region: 8 })
  const { code } = await a.wait('room')
  b.send('join', { code })
  await a.wait('room', (r) => r.count === 2)
  a.send('start')
  await b.wait('room', (r) => r.phase === 'loading')
  for (const p of [a, b]) p.send('ready')
  const s = await a.wait('state', (s) => s.phase === 'active')
  const [me, peer] = s.players
  const act = (client, a, data = {}) => client.send('act', { a, ...data })
  const move = (b, jump = false) => a.send('input', { a: 0, b, jump, yaw: me.yaw, pitch: 0 })
  act(a, 'equip', { key: 'optic' })
  await b.wait('state', (s) => s.players[0].gear.optic)
  act(a, 'drop', { key: 'helmet' })
  b.send('travel', { point: [me.x, me.z] })
  const drop = await b.wait('state', (s) => s.self.box?.bag.helmet)
  act(b, 'take', { key: 'helmet', id: drop.self.box.id })
  await b.wait('state', (s) => s.self.bag.helmet === 2)
  act(a, 'drone', { model: 1 })
  move(1, true)
  const flying = await b.wait('state', (s) => s.players[0].uav?.y > me.y + 4)
  assert.ok(flying.players[0].uav.signal < 100)
  move(0)
  act(a, 'drone', { model: 1 })
  await b.wait('state', (s) => s.elapsed > flying.elapsed && !s.players[0].uav)
  act(a, 'vehicle', { model: 15 })
  const seated = await b.wait('state', (s) => s.players[0].car)
  const car = seated.cars.find((v) => v.id === seated.players[0].car)
  b.send('travel', { point: [car.x + 2, car.z] })
  act(b, 'board', { id: car.id })
  act(a, 'lights')
  const together = await a.wait('state', (s) => s.players[1].seat === 1)
  assert.equal(together.players[1].car, car.id)
  move(1)
  const driven = await b.wait('state', (s) =>
    s.cars.some((v) => v.id === car.id && v.travel > 0.23 && v.lights)
  )
  assert.equal(driven.players[0].x, driven.players[1].x)
  move(0, true)
  act(b, 'exit')
  act(a, 'exit')
  await a.wait('state', (s) => s.elapsed > driven.elapsed && s.players.every((p) => !p.car))
  for (const c of [a, b]) {
    c.send('travel', { point: [79985, 14140] })
    act(c, 'vehicle', { model: 28 })
  }
  const ferry = await b.wait('state', (s) =>
    s.cars.some(
      (v) => v.model === 28 && v.passengers.includes(me.id) && v.passengers.includes(peer.id) && v.speed > 0
    )
  )
  assert.equal(ferry.players[0].car, ferry.players[1].car)
})
test('battle royale team sizes, canopy landing and bot looting', async (t) => {
  await Promise.all(
    [2, 3, 5].map(async (squad) => {
      const c = await connect()
      t.after(() => c.close())
      c.send('create', { mode: 0, region: 8, quick: true, squad })
      const r = await c.wait('room')
      assert.equal(r.teams, squad === 3 ? 4 : 10 / squad)
      for (let i = 0; i < r.teams; i++) assert.equal(r.players.filter((p) => p.team === i).length, squad)
      c.send('ready')
      await c.wait('state', (s) => s.phase === 'active' && s.players.every((p) => p.drop > 0))
      await c.wait('state', (s) => s.elapsed >= 6 && s.players.slice(1).some((p) => !p.drop && p.gun !== 3))
    })
  )
})
test('queue groups compatible clients and starts a full duel without bots', async (t) => {
  const [a, b] = await Promise.all([connect(), connect()])
  t.after(() => {
    a.close()
    b.close()
  })
  a.send('create', { mode: 1, queue: true, region: 1 })
  const lobby = await a.wait('room', (m) => m.queued)
  b.send('create', { mode: 1, queue: true, region: 1 })
  const ready = await b.wait('room', (m) => m.phase === 'loading')
  assert.equal(ready.code, lobby.code)
  assert.equal(ready.players.filter((o) => !o.bot).length, 2)
})
