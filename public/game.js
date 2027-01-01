import { cabinReady } from './cockpit.js'
import { panel, context } from './field.js'
import { fleet, drones, magazine } from './catalog.js'
import { objects } from './mobility.js'
import * as T from './three.js'
import { world, assets } from './world.js'
import { weapon, soldier, dressed } from './models.js'
import { height, advance, guns, clamp, dist, eyes } from './shared.js'
import { audio } from './sound.js'
export async function prepare() {
  await Promise.all([assets(), dressed, cabinReady])
  return { create }
}
const lerp = (a, b, t) => a + (b - a) * t
export function create(canvas, hud, prefs, send, pause) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: prefs.quality === 2,
    powerPreference: 'high-performance',
  })
  const scene = new T.Scene(),
    view = new T.Scene(),
    cam = new T.PerspectiveCamera(prefs.fov, 1, 0.08, 44000),
    hands = new T.PerspectiveCamera(56, 1, 0.01, 4)
  const environment = world(scene, prefs),
    equipment = weapon(view)
  const keyLight = new T.DirectionalLight(0xffe4bd, 2.7),
    fill = new T.HemisphereLight(0xd4ecff, 0xb99b7c, 1.67)
  keyLight.position.set(-3, 6, -2)
  view.add(keyLight, fill)
  renderer.autoClear = false
  renderer.shadowMap.type = prefs.quality === 2 ? T.PCFShadowMap : T.BasicShadowMap
  let ready = false,
    playing = false,
    active = false,
    frame,
    room,
    id,
    state,
    me,
    subject,
    third,
    keys = {},
    firing,
    aim,
    ads = 0,
    kick = 0,
    look = 0,
    motion = 0,
    yaw = 0,
    pitch = 0,
    stepAt = 0,
    windAt = 0,
    hitAt = 0,
    hurtAt = 0,
    spectator = 0
  let last = 0,
    t = 0,
    elapsed = 0,
    nextHUD = 0,
    inventory = false,
    feed = [],
    pointer = false
  const actors = new Map(),
    extras = objects(scene),
    field = panel(send, stopInput, focus)
  let vehicleView = false,
    cabinPan = 0,
    cabinTilt = -0.29,
    initialCar = null
  function resize() {
    cam.aspect = hands.aspect = innerWidth / innerHeight
    cam.updateProjectionMatrix()
    hands.updateProjectionMatrix()
    renderer.setPixelRatio([0.7, 1, Math.min(devicePixelRatio, 1.6)][prefs.quality])
    renderer.setSize(innerWidth, innerHeight, false)
    renderer.shadowMap.enabled = prefs.quality > 0
  }
  resize()
  window.addEventListener('resize', resize)
  const $ = (s) => hud.querySelector(s)
  function lock() {
    try {
      canvas.requestPointerLock()?.catch(() => {})
    } catch {}
  }
  function focus() {
    active = true
    lock()
  }
  function stopInput() {
    active = false
    keys = {}
    firing = aim = inventory = false
    input()
  }
  function stop() {
    field.close(false)
    audio.motor()
    stopInput()
    playing = false
    cancelAnimationFrame(frame)
  }
  document.addEventListener('pointerlockchange', () => {
    pointer = document.pointerLockElement === canvas
    if (!pointer && active && playing) pause()
  })
  window.addEventListener('blur', () => {
    if (playing && active) pause()
  })
  canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  canvas.addEventListener('mousedown', (e) => {
    if (!playing || !active) return
    if (!pointer) lock()
    if (!me?.hp) {
      spectator++
      return
    }
    if (e.button === 0) firing = true
    if (e.button === 2) aim = true
    input()
  })
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) firing = false
    if (e.button === 2) aim = false
  })
  window.addEventListener('mousemove', (e) => {
    if (!active || !playing || !me?.hp || (!pointer && e.buttons === 0)) return
    const f = 0.002 * prefs.sensitivity * (1 - ads * 0.48)
    if (vehicleView && me.car) {
      cabinPan = clamp(cabinPan + e.movementX * f, -1.48, 1.48)
      cabinTilt = clamp(cabinTilt - e.movementY * f, -1.07, 0.58)
      return
    }
    yaw += e.movementX * f
    pitch = clamp(pitch - e.movementY * f, -1.48, 1.48)
    look = clamp(look + e.movementX, -15, 15)
  })
  function controls() {
    const held = (k) => !!keys[prefs.keys[k]]
    return {
      a: +held('Right') - held('Left'),
      b: +held('Forward') - held('Back'),
      run: held('Sprint') && !aim,
      low: held('Crouch'),
      jump: held('Jump'),
      fire: firing,
      prone: held('Prone'),
      brake: held('Jump'),
      aim,
      yaw,
      pitch,
    }
  }
  function input() {
    if (playing && me?.hp) send('input', controls())
  }
  setInterval(() => {
    if (active) input()
  }, 40)
  window.addEventListener('keydown', (e) => {
    if (field.visible() && e.code === prefs.keys.Inventory) {
      e.preventDefault()
      field.close()
      return
    }
    if (!active || !playing) return
    if (!e.repeat && /^Digit[1-4]$/.test(e.code))
      send('act', { a: 'slot', slot: Number(e.code.slice(5)) - 1 })
    const k = Object.keys(prefs.keys).find((n) => prefs.keys[n] === e.code)
    if (!k) return
    e.preventDefault()
    if (e.repeat) return
    keys[e.code] = true
    if (k === 'Camera') {
      if (me?.car) {
        vehicleView = !vehicleView
        cabinPan = 0
        cabinTilt = -0.29
      } else third = !third
    }
    if (k === 'Inventory' || (k === 'Transport' && room.mode === 5)) {
      field.show(k === 'Inventory' ? 'bag' : 'garage')
      return
    }
    const action = { Use: 'use', Collect: 'collect', Drone: 'drone', Lights: 'lights', Ping: 'ping' }[k]
    if (action) send('act', { a: action, model: 0 })
    const a = { Reload: 'reload', Heal: 'heal', Switch: 'swap', Flight: 'fly' }[k]
    if (a) {
      send('act', { a })
      audio.play('kit')
    }
    input()
  })
  window.addEventListener('keyup', (e) => {
    keys[e.code] = false
    if (e.code === prefs.keys.Inventory) inventory = false
  })
  const wall = new T.Mesh(
    new T.CylinderGeometry(1, 1, 1, 100, 1, true),
    new T.MeshBasicMaterial({
      color: 0x65c9ff,
      opacity: 0.105,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
    })
  )
  scene.add(wall)
  async function start(r, who) {
    ready = false
    room = r
    id = who
    me = state = subject = null
    third = false
    spectator = 0
    feed = []
    hud.innerHTML = `
  <div id="shade"></div><div id="compass"></div><div id="cross"></div><div id="mark" hidden>×</div>
  <div id="match"></div><div id="feed"></div><div id="labels"></div><div id="count"></div>
  <div id="context"></div><div id="vitals"></div><div id="ammo"></div><div id="hint"></div>
  <div id="inventory" hidden></div><canvas id="radar" width="280" height="280"></canvas>`
    actors.forEach((a) => (a.root.visible = false))
    wall.visible = r.mode !== 5
    wall.position.set(r.region.x, height(r.region.x, r.region.z), r.region.z)
    yaw = r.region.yaw
    pitch = 0
    hitAt = hurtAt = 0
    windAt = 0
    nextHUD = 0
    t = 0
    await environment.load(r.region)
    playing = true
    last = performance.now()
    frame = requestAnimationFrame(render)
  }
  function update(snapshot, r) {
    if (!playing) return
    room = r
    state = snapshot
    elapsed = state.elapsed
    const p = state.players.find((p) => p.id === id)
    if (!p) return
    if (!me) {
      yaw = p.yaw
      pitch = p.pitch
    }
    if (me) {
      if (me.shots < p.shots) {
        kick = 1
        audio.play('shot', 1, p.gun)
      }
      if (me.hit < p.hit) {
        hitAt = t + 0.17
        audio.play('hit')
      }
      if (me.hp > p.hp) hurtAt = t + 0.42
      if (!p.car && !p.uav && !p.drop && dist(me, p) < 2) {
        p.x = lerp(me.x, p.x, 0.38)
        p.z = lerp(me.z, p.z, 0.38)
      }
    }
    me = { ...p }
    field.update(snapshot, me, r)
    if (me.car !== initialCar) {
      vehicleView = false
      initialCar = me.car
      yaw = state.cars.find((v) => v.id === me.car)?.yaw ?? me.yaw
      pitch = 0
    }
    if (!me.hp && field.visible()) field.close(false)
    const alive = state.players.filter((p) => p.hp > 0)
    subject = me.hp || !alive.length ? me : alive[spectator % alive.length]
    for (const [key, a] of actors)
      if (!state.players.some((q) => q.id === key)) {
        scene.remove(a.root)
        actors.delete(key)
      }
    for (const q of state.players) {
      if (!actors.has(q.id)) {
        const a = soldier()
        actors.set(q.id, a)
        scene.add(a.root)
        a.root.position.set(q.x, q.y, q.z)
      }
      const a = actors.get(q.id)
      if (q.shots > a.shots) {
        a.flash = t + 0.09
        if (q !== p) audio.play('echo', Math.min(0.9, 7 / dist(me, q)))
      }
      a.shots = q.shots
      if (!q.hp && !a.deadAt) a.deadAt = t
      if (q.hp) a.deadAt = 0
    }
  }
  function kill(m) {
    feed.unshift({ text: m.by + ' &nbsp; › &nbsp; ' + m.name, end: t + 4 })
  }
  function radar(p) {
    const c = $('#radar').getContext('2d')
    c.clearRect(0, 0, 280, 280)
    c.save()
    c.translate(140, 140)
    environment.radar(c, p)
    for (const [list, col] of [
      [state.cars, '#73d6fc'],
      [state.loot, '#ffca66'],
      [state.signals, '#4cfcb2'],
    ]) {
      c.fillStyle = col
      for (const o of list) c.fillRect((o.x - p.x) * 2 - 3, (o.z - p.z) * 2 - 3, 7, 7)
    }
    if (room.mode === 0) {
      c.strokeStyle = 'white'
      c.lineWidth = 2
      c.beginPath()
      c.arc((state.nextCenter.x - p.x) * 2, (state.nextCenter.z - p.z) * 2, state.nextRadius * 2, 0, 7)
      c.stroke()
    }
    c.strokeStyle = '#ffffff32'
    c.lineWidth = 1.5
    for (let i = -120; i <= 120; i += 40) {
      c.beginPath()
      c.moveTo(i, -140)
      c.lineTo(i, 140)
      c.moveTo(-140, i)
      c.lineTo(140, i)
      c.stroke()
    }
    c.fillStyle = 'white'
    c.font = 'bold 22px Barlow'
    c.fillText('N', -6, -114)
    if (room.mode !== 5) {
      c.strokeStyle = '#81dcff'
      c.lineWidth = 3
      c.beginPath()
      c.arc((state.center.x - p.x) * 2, (state.center.z - p.z) * 2, state.radius * 2, 0, 7)
      c.stroke()
    }
    for (const q of state.players) {
      if (!q.hp || q.id === p.id) continue
      const friend = team(q) === team(p)
      if (!friend && dist(q, p) > 36) continue
      c.fillStyle = friend ? '#67d5f4' : '#ff794b'
      c.beginPath()
      c.arc((q.x - p.x) * 2, (q.z - p.z) * 2, 6, 0, 7)
      c.fill()
    }
    c.rotate(p.yaw)
    c.fillStyle = '#ffb749'
    c.beginPath()
    c.moveTo(0, -17)
    c.lineTo(12, 14)
    c.lineTo(0, 9)
    c.lineTo(-12, 14)
    c.fill()
    c.restore()
  }
  const user = (p) => room.players.find((o) => o.id === p.id)
  const team = (p) => user(p)?.team
  function ui(p, env) {
    const angle = ((Math.round((p.yaw * 180) / Math.PI) % 360) + 360) % 360
    const dir = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(angle / 45) % 8]
    $('#compass').innerHTML =
      '┊ &nbsp;╷ &nbsp;┃ &nbsp;╷ &nbsp; <b>' +
      dir +
      ' &nbsp; ' +
      angle +
      '°</b> &nbsp; ╷ &nbsp;┃ &nbsp;╷ &nbsp;┊'
    const free = room.mode === 5
    const region = free
      ? Math.round(p.y) +
        ' m • ' +
        (env.rain ? 'Rain' : env.fog ? 'Fog' : env.day < 0.2 ? 'Night' : 'Clear')
      : room.region.name
    $('#match').innerHTML =
      '<strong>' +
      region +
      '</strong><br>' +
      (free
        ? 'Free roam'
        : state.players.filter((q) => q.hp).length +
          ' alive &nbsp; / &nbsp; ' +
          me.kills +
          ' kills &nbsp; / &nbsp; ' +
          Math.round(state.radius) +
          ' m')
    if (room.mode === 0)
      $('#match').innerHTML += '<br>Zone ' + state.zoneStep + ' • ' + (state.zoneTime || 0) + ' s'
    $('#vitals').innerHTML =
      '<small>' +
      user(p)?.name +
      ' &nbsp; / &nbsp; Team ' +
      (team(p) + 1) +
      '</small><b>+ ' +
      p.hp +
      '</b><span><i style="width:' +
      p.hp +
      '%"></i></span>'
    $('#ammo').innerHTML =
      '<small>' +
      guns[p.gun].name +
      '</small><b>' +
      String(p.ammo).padStart(2, '0') +
      '</b> / ' +
      (p.gun === 8 ? '∞' : state.self.bag[guns[p.gun].calibre] || 0) +
      ' &nbsp; <strong>✚ ' +
      p.kits +
      '</strong>'
    $('#count').innerHTML =
      state.phase === 'loading'
        ? room.count > 1
          ? '<small>Waiting for squad</small>'
          : ''
        : state.phase === 'countdown'
          ? '<small>Deploying in</small>' + Math.max(1, Math.ceil(-elapsed))
          : ''
    const key = (k) => prefs.keys[k].replace('Key', '')
    $('#context').innerHTML = !me.hp
      ? 'Spectating • ' + user(p)?.name + ' &nbsp; / &nbsp; Click to cycle'
      : p.action
        ? p.action + ' &nbsp; ' + p.wait.toFixed(1)
        : !free && dist(p, state.center) > state.radius
          ? 'Return to the zone'
          : !p.ammo
            ? key('Reload') + ' &nbsp; Reload'
            : !pointer
              ? 'Click to look around'
              : ''
    $('#hint').innerHTML = free
      ? key('Map') +
        ' MAP &nbsp; ' +
        key('Flight') +
        ' FLIGHT &nbsp; ' +
        key('Camera') +
        ' VIEW &nbsp; ESC MENU'
      : key('Switch') +
        ' SWAP &nbsp; ' +
        key('Reload') +
        ' RELOAD &nbsp; ' +
        key('Heal') +
        ' HEAL &nbsp; ESC MENU'
    feed = feed.filter((k) => k.end > t).slice(0, 4)
    $('#feed').innerHTML = feed.map((k) => k.text).join('<br>')
    $('#mark').hidden = t >= hitAt
    $('#shade').style.opacity = clamp((hurtAt - t) * 2, 0, 1)
    const car = state.cars.find((v) => v.id === p.car)
    const action = context(state, p, car, room, key)
    $('#context').style.top = car || p.uav ? '14%' : third ? '33%' : '66%'
    if (me.hp && action && !p.action) $('#context').innerHTML = action
    $('#ammo').hidden = !!(car || p.uav || p.drop)
    $('#cross').hidden = !!car
    $('#hint').innerText = p.uav
      ? 'WASD MOVE   SPACE / C ALTITUDE   V VIEW   B RECALL'
      : car
        ? car.model === 28
          ? 'E DISEMBARK AT PORT   V VIEW'
          : fleet[car.model].air
            ? 'WASD FLY   SPACE / C ALTITUDE   V VIEW   E EXIT'
            : 'WASD DRIVE   SPACE BRAKE   L LIGHTS   V VIEW   E EXIT'
        : (free ? key('Transport') + ' VEHICLES    M MAP    G FLY' : 'F TAKE   P PING    H HEAL') +
          '    TAB PACK    E USE    B DRONE    ESC MENU'
    for (const o of state.signals) {
      const d = dist(o, p)
      $('#match').innerHTML +=
        '<br><strong>◆ ' +
        Math.round(d) +
        ' m • ' +
        Math.round(((Math.atan2(o.x - p.x, p.z - o.z) * 180) / Math.PI + 360) % 360) +
        '°</strong>'
    }
    let labels = ''
    for (const q of state.players)
      if (q.hp && q !== p && q.id !== p.id && team(p) === team(q)) {
        const v = new T.Vector3(q.x, q.y + 2.1, q.z).project(cam)
        if (v.z < 1)
          labels +=
            '<span style="left:' +
            (v.x + 1) * 50 +
            '%;top:' +
            (1 - v.y) * 50 +
            '%">' +
            user(q)?.name +
            '</span>'
      }
    $('#labels').innerHTML = labels
    radar(p.uav || p)
  }
  function render(now) {
    if (!playing) return
    frame = requestAnimationFrame(render)
    const dt = clamp((now - last) / 1000, 0, 0.1)
    last = now
    t += dt
    elapsed += dt
    if (!subject) return
    const p = subject
    if (p === me) {
      p.yaw = yaw
      p.pitch = pitch
      if (state.phase === 'active' && active && !p.car && !p.uav && !p.drop)
        advance(me, controls(), dt, environment.blocked)
    }
    environment.load(p.uav || p)
    environment.sync(state, p)
    extras.sync(state, p, t, third)
    const car = state.cars.find((v) => v.id === p.car)
    audio.motor(
      p.uav
        ? 'drone'
        : car
          ? fleet[car.model].air
            ? 'rotor'
            : fleet[car.model].boat
              ? 'marine'
              : 'engine'
          : '',
      car?.speed || p.uav?.speed || 0
    )
    const cameraBack = third && !aim && !p.fly
    for (const q of state.players) {
      const a = actors.get(q.id)
      if (q.car) {
        const vehicle = state.cars.find((c) => c.id === q.car),
          rig = vehicle && extras.get(vehicle)
        a.root.visible = !!rig && !(vehicleView && p.id === q.id)
        if (rig && a.root.visible) {
          const hips = rig.seat(q.seat)
          a.root.position.copy(rig.body.localToWorld(hips))
          a.pose({ ...q, yaw: vehicle.yaw }, t, false)
          a.root.quaternion.copy(rig.body.getWorldQuaternion(new T.Quaternion()))
        }
        continue
      }
      a.root.visible =
        (!q.hp ? !!a.deadAt && t - a.deadAt < 4 : true) &&
        !q.fly &&
        !q.car &&
        (q.id !== p.id || cameraBack || !!p.uav || !!p.drop)
      if (!a.root.visible) continue
      const target = q.id === p.id ? p : q
      a.root.position.lerp(
        new T.Vector3(target.x, target.y, target.z),
        q.id === p.id ? 1 : 1 - Math.exp(-dt * 18)
      )
      a.pose(target, t, a.flash > t, a.deadAt ? t - a.deadAt : 0)
    }
    const speed = p.run ? 1.4 : 1
    motion = lerp(motion, p.moving && !p.fly ? speed : 0, Math.min(1, dt * 8))
    ads = lerp(ads, aim && !p.action ? 1 : 0, Math.min(1, dt * 14))
    cam.fov = lerp(
      prefs.fov + (p.run ? 6 : 0),
      prefs.fov / (p.uav ? 3 : car ? 1 : guns[p.gun].zoom * (p.gear.optic ? 1.45 : 1)),
      ads
    )
    cam.updateProjectionMatrix()
    const bob = Math.sin(t * 11 * speed) * 0.029 * motion * (1 - ads)
    cam.rotation.set(
      p.pitch + kick * (p.gear.grip ? 0.008 : 0.023),
      -p.yaw,
      bob * (p.gear.stock ? 0.08 : 0.22),
      'YXZ'
    )
    cam.position.set(p.x, p.y + eyes(p) + bob, p.z)
    if (cameraBack) {
      const anchor = cam.position.clone()
      cam.translateZ(p.prone ? 2.38 : p.low ? 1.94 : 2.12)
      cam.translateY(p.prone ? 0.49 : 0.26)
      cam.translateX(0.52)
      if (!car && !p.uav && !p.drop) {
        const sample = new T.Vector3()
        for (let k = 1; k <= 14; k++) {
          sample.lerpVectors(anchor, cam.position, k / 14)
          if (environment.blocked(sample.x, sample.z)) {
            cam.position.lerpVectors(anchor, cam.position, (k - 1) / 14)
            if (k < 5) actors.get(p.id).root.visible = false
            break
          }
        }
      }
      cam.position.y = Math.max(cam.position.y, height(cam.position.x, cam.position.z) + 0.32)
    }
    if (car) {
      const f = fleet[car.model],
        g = extras.get(car)
      if (vehicleView) {
        const viewPos = g.seat(p.seat)
        viewPos.y += 0.657
        viewPos.z += 0.039
        g.body.localToWorld(viewPos)
        cam.position.copy(viewPos)
        g.body.getWorldQuaternion(cam.quaternion)
        cam.rotateY(-cabinPan)
        cam.rotateX(cabinTilt)
      } else {
        cam.position.set(car.x, car.y + f.height * 0.95, car.z)
        cam.rotation.set(-0.258, -car.yaw + 0.23, 0, 'YXZ')
        cam.translateZ(f.length * 0.96 + 2.16)
        cam.position.y = Math.max(cam.position.y, height(cam.position.x, cam.position.z) + 1)
      }
    } else if (p.uav) {
      const d = p.uav
      cam.position.set(d.x, d.y, d.z)
      cam.rotation.set(d.returning ? d.pitch : p.pitch, -(d.returning ? d.yaw : p.yaw), 0, 'YXZ')
      if (third) {
        cam.translateZ(0.64 + drones[d.type].span * 1.72)
        cam.translateY(0.18)
      }
    } else if (p.drop) {
      cam.position.y += 2.1
      cam.rotation.x = clamp(p.pitch - 0.45, -1.45, 0.22)
      cam.translateZ(6.6)
    }
    wall.position.x = state.center.x
    wall.position.z = state.center.z
    const env = environment.sky(cam, Math.max(0, elapsed), room.weather, car)
    wall.scale.set(state.radius, 500, state.radius)
    renderer.clear()
    renderer.render(scene, cam)
    if (!cameraBack && !p.fly && !car && !p.uav && !p.drop) {
      equipment.pose(p, t, motion, ads, kick, look)
      fill.intensity = 0.6 + env.day * 1.16
      keyLight.intensity = 0.42 + env.day * 2.48
      renderer.clearDepth()
      renderer.render(view, hands)
    }
    kick *= Math.exp(-dt * 16)
    look *= Math.exp(-dt * 10)
    if (!ready) {
      ready = true
      send('ready')
    }
    if (t >= nextHUD) {
      ui(p, env)
      nextHUD = t + 0.066
    }
    if (t > stepAt && motion > 0.55) {
      audio.play('step')
      stepAt = t + 0.37 / speed
    }
    if (t > windAt) {
      audio.play(env.rain ? 'rain' : p.y < 7 ? 'sea' : 'wind')
      windAt = t + 1.2
    }
  }
  return {
    start,
    stop,
    update,
    kill,
    focus,
    stopInput,
    resize,
    inventoryOpen: field.visible,
    closeInventory: field.close,
  }
}
