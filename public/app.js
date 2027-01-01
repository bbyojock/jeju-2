import { modes, capacity, regions, width, depth, guns, dist } from './shared.js'
import { audio } from './sound.js'
const $ = (s) => document.querySelector(s)
const menu = $('#menu'),
  back = $('#backdrop'),
  hud = $('#hud'),
  overlay = $('#overlay'),
  canvas = $('#world')
const icons = () => lucide.createIcons()
const icon = (name) => '<i data-lucide="' + name + '"></i>'
const btn = (action, title, cl = 'secondary') =>
  `<button class="${cl}" data-do="${action}">${title}</button>`
const defaults = {
  Forward: 'KeyW',
  Back: 'KeyS',
  Left: 'KeyA',
  Right: 'KeyD',
  Sprint: 'ShiftLeft',
  Crouch: 'KeyC',
  Jump: 'Space',
  Reload: 'KeyR',
  Switch: 'KeyQ',
  Heal: 'KeyH',
  Map: 'KeyM',
  Camera: 'KeyV',
  Flight: 'KeyG',
  Inventory: 'Tab',
  Use: 'KeyE',
  Collect: 'KeyF',
  Prone: 'KeyZ',
  Drone: 'KeyB',
  Transport: 'KeyT',
  Lights: 'KeyL',
  Ping: 'KeyP',
}
const prefs = {
  name: 'Operator',
  main: 0,
  quality: 1,
  volume: 45,
  mute: false,
  sensitivity: 1,
  fov: 75,
  keys: { ...defaults },
  matches: 0,
  kills: 0,
  wins: 0,
  damage: 0,
  ...JSON.parse(localStorage.jeju || '{}'),
}
prefs.keys = { ...defaults, ...prefs.keys }
let squad = 1
const squadNames = { 1: 'Solo', 2: 'Duo', 3: 'Trio', 5: 'Five' }
const squadSelect = () =>
  '<label>Squad<select id="squad">' +
  [1, 2, 3, 5]
    .map(
      (n) =>
        '<option value="' +
        n +
        '" ' +
        (n === squad ? 'selected' : '') +
        '>' +
        squadNames[n] +
        ' • ' +
        (n === 3 ? 4 : 10 / n) +
        ' teams</option>'
    )
    .join('') +
  '</select></label>'
const save = () => (localStorage.jeju = JSON.stringify(prefs))
const modeIcons = ['crosshair', 'swords', 'users', 'triangle', 'shield', 'compass', 'sliders-horizontal']
let mode = 0,
  region = 0,
  screen = '',
  ws,
  room,
  state,
  id,
  game,
  boot,
  started = false,
  bind,
  notice,
  weather = 0,
  customMax = 10,
  teams = 2,
  fill = true
const send = (t, msg = {}) =>
  ws.readyState === 1 ? ws.send(JSON.stringify({ t, ...msg })) : toast('Reconnecting to server')
function toast(msg) {
  $('#toast').textContent = msg
  $('#toast').hidden = false
  clearTimeout(notice)
  notice = setTimeout(() => ($('#toast').hidden = true), 2700)
}
function connect() {
  ws = new WebSocket(location.origin.replace('http', 'ws'))
  ws.onopen = () => {
    if (sessionStorage.token) send('resume', { token: sessionStorage.token })
    send('ping', { time: Date.now() })
  }
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data)
    if (m.t === 'pong') {
      $('#live').innerHTML =
        icon('signal') + ' Server online &nbsp; / &nbsp; ' + Math.max(1, Date.now() - m.time) + ' ms'
      icons()
    }
    if (m.t === 'error') toast(m.message)
    if (m.t === 'expired') {
      reset()
      toast('Connection expired')
    }
    if (m.t === 'identity') {
      id = m.id
      sessionStorage.token = m.token
    }
    if (m.t === 'room' && m.players.some((p) => p.id === id)) {
      room = m
      if (m.phase === 'lobby') lobby()
      else if (!started) enter()
    }
    if (m.t === 'state' && room && room.code === m.code && m.players.some((p) => p.id === id)) {
      state = m
      if (m.phase === 'finished' && screen !== 'results') results()
      else if (started && game) game.update(m, room)
    }
    if (m.t === 'kill') game?.kill(m)
    if (m.t === 'list' && screen === 'rooms') roomList(m.rooms)
  }
  ws.onclose = () => {
    $('#live').textContent = 'Reconnecting…'
    setTimeout(connect, 1500)
  }
}
setInterval(() => {
  if (ws.readyState === 1) {
    send('ping', { time: Date.now() })
    if (screen === 'rooms') send('list')
  }
}, 4000)
function home() {
  $('#nav').innerHTML = ['Play', 'Island Map', 'Loadout', 'Career']
    .map((n, i) => btn(['home', 'map', 'loadout', 'career'][i], n, i ? '' : 'sel'))
    .join('')
  $('#audio').innerHTML = icon(prefs.mute ? 'volume-x' : 'volume-2')
  $('#profile').innerHTML =
    `<svg class="rank" viewBox="0 0 44 48"><path d="M2 3h40v31L22 46 2 34Z" fill="#161b20cc" stroke="#ccc4a4"/><path d="m8 30 14-8 14 8v6l-14-8-14 8zm0-9 14-8 14 8v6l-14-8-14 8z" fill="#edb967"/><path fill="#fff2c5" d="m22 4 1.4 3 3.5.3-2.7 2.3.8 3.2-3-1.6-3 1.6.8-3.2-2.7-2.3 3.5-.3Z"/></svg><span>${prefs.name}<small>Level ${String(Math.floor((prefs.kills + prefs.matches) / 5) + 1).padStart(2, '0')}</small></span>${icon('chevron-down')}`
  $('#deploy').innerHTML =
    btn(
      'modes',
      icon(modeIcons[mode]) +
        '<span class="mode"><small>Game mode' +
        (mode === 0 ? '<em>' + squadNames[squad] + '</em>' : '') +
        '</small>' +
        modes[mode] +
        '</span><span class="space"></span>' +
        icon('chevron-right'),
      'tile'
    ) +
    btn('quick', 'Deploy' + icon('chevrons-right'), 'primary') +
    btn('rooms', icon('users') + 'Multiplayer Rooms')
  icons()
}
function panel(page, title, body, wide = false, close = true) {
  screen = page
  bind = null
  overlay.hidden = false
  overlay.innerHTML = `<div class="panel ${wide ? 'wide' : ''}"><div class="row"><h2>${title}</h2><div class="space"></div>${close ? btn('close', icon('x'), '') : ''}</div>${body}</div>`
  icons()
}
function dismiss() {
  screen = ''
  overlay.hidden = true
  overlay.innerHTML = ''
  bind = null
}
function close() {
  if (screen === 'results' || screen === 'lobby' || screen === 'loading') return
  if (screen === 'pause') {
    resume()
    return
  }
  if (screen === 'create') {
    rooms()
    return
  }
  if (screen === 'keys') {
    settings()
    return
  }
  if (started) {
    pause()
    return
  }
  home()
  dismiss()
}
function pickMode() {
  panel(
    'modes',
    'Game mode',
    squadSelect() +
      '<div class="grid">' +
      modes
        .map((n, i) =>
          btn(
            'mode/' + i,
            icon(modeIcons[i]) +
              '<span>' +
              n +
              '<small>' +
              [
                'Solo / Duo / Trio / Five',
                '2 • Duel',
                '4 • Two teams',
                '6 • Three teams',
                '6 • Two teams',
                'Explore • No damage',
                '2 – 10 • Configure lobby',
              ][i] +
              '</small></span>',
            'option ' + (mode === i ? 'sel' : '')
          )
        )
        .join('') +
      '</div>' +
      btn('map', icon('map-pin') + regions[region].name + ' &nbsp; / &nbsp; Change region')
  )
}
function island() {
  const me = state?.players.find((p) => p.id === id)
  const pos = (p) => 'style="left:' + (p.x / width) * 100 + '%;top:' + (p.z / depth) * 100 + '%"'
  panel(
    'map',
    'Island map',
    `<div class="map">${regions
      .slice(0, 12)
      .map(
        (p) =>
          `<button ${pos(p)} class="pin ${region === p.id ? 'sel' : ''}" data-do="region/${p.id}">${p.name}</button>`
      )
      .join('')}${me ? '<span class="here" ' + pos(me) + '>' + icon('locate-fixed') + '</span>' : ''}</div>
 <div class="ports">${regions
   .slice(12)
   .map((p) => btn('region/' + p.id, icon('ship') + p.name, region === p.id ? 'sel' : ''))
   .join('')}</div>
 <small>© OpenStreetMap contributors • AWS Terrain Tiles • Copernicus 2024 &nbsp; / &nbsp; North ↑</small>
 ${me ? (room.mode === 5 ? '<h3>Click land to fast travel &nbsp; / &nbsp; ' + prefs.keys.Flight.replace('Key', '') + ' to fly</h3>' : '<h3>' + room.region.name + ' &nbsp; / &nbsp; Position in cyan</h3>') : btn('home', 'Confirm region &nbsp; / &nbsp; ' + regions[region].name, 'primary')}`,
    true
  )
}
const options = (arr, sel) =>
  arr.map((v, i) => `<option value="${i}" ${sel === i ? 'selected' : ''}>${v}</option>`).join('')
function create() {
  panel(
    'create',
    'Create room',
    `<label>Mode<select id="mode">${options(modes, mode)}</select></label><label>Region<select id="region">${options(
      regions.map((p) => p.name),
      region
    )}</select></label>
 ${mode === 6 ? '<label>Players<input id="max" type="number" min="2" max="10" value="' + customMax + '"></label><label>Teams<input id="teams" type="number" min="2" max="' + customMax + '" value="' + teams + '"></label>' : ''}
 ${mode === 0 ? squadSelect() : ''}<label>Weather<select id="weather">${options(['Dynamic', 'Clear', 'Rain', 'Fog'], weather)}</select></label>
 ${mode === 5 ? '' : '<label>Fill empty slots with AI<input type="checkbox" id="fill" ' + (fill ? 'checked' : '') + '></label>'}
 ${btn('createRoom', 'Create room', 'primary')}`
  )
}
function rooms() {
  panel(
    'rooms',
    'Multiplayer rooms',
    `<div class="row"><input maxlength="6" id="code" placeholder="Room code">${btn('join', 'Join')}${btn('refresh', icon('refresh-cw'), '')}</div>${mode <= 4 ? btn('queue', icon('users') + 'Find match • ' + modes[mode] + ' / ' + regions[region].name) : ''}<div id="list" class="stack"></div>${btn('create', 'Create room', 'primary')}`
  )
  send('list')
}
function roomList(list) {
  $('#list').innerHTML =
    list
      .map((r) =>
        btn(
          'join/' + r.code,
          '<strong>' +
            r.code +
            '</strong>' +
            modes[r.mode] +
            ' • ' +
            r.region.name +
            '<span class="space"></span>' +
            r.count +
            '/' +
            r.max +
            icon('chevron-right'),
          'option'
        )
      )
      .join('') || '<small>No open rooms • Create one to host a match</small>'
  icons()
}
function lobby() {
  const r = room
  panel(
    'lobby',
    'Room &nbsp; <strong>' + r.code + '</strong>',
    `<h3>${modes[r.mode]} • ${r.region.name} • ${r.count}/${r.max}</h3>
 ${r.queued ? '<small>Finding players • Unfilled seats go to bots after 20 seconds.</small>' : ''}
 <div class="stack">${r.players.map((p) => `<div class="row">${icon(p.id === r.host ? 'crown' : 'user')} ${p.name} ${p.id === id ? '(You)' : ''} ${!p.online ? ' / Offline' : ''}<span class="space"></span>Team ${p.team + 1}</div>`).join('')}</div>
 ${
   r.teams < r.max
     ? '<label>Your team<select id="team">' +
       options(
         Array.from({ length: r.teams }, (_, i) => 'Team ' + (i + 1)),
         r.players.find((p) => p.id === id).team
       ) +
       '</select></label>'
     : ''
 }
 <small>${r.fill ? 'Empty slots filled by AI' : 'Human players only'} • Share code to join</small><div class="actions">${btn('leave', 'Leave')}${r.host === id ? btn('start', 'Start match', 'primary') : 'Waiting for host'}</div>`,
    false,
    false
  )
}
function settings() {
  panel(
    'settings',
    'Settings',
    `<label>Graphics<select id="quality">${options(['Performance', 'High', 'Ultra'], prefs.quality)}</select></label>
 ${[
   ['volume', 'Volume', 0, 100, 1],
   ['sensitivity', 'Mouse sensitivity', 0.2, 3, 0.1],
   ['fov', 'Field of view', 60, 100, 1],
 ]
   .map(
     ([k, s, min, max, step]) =>
       `<label>${s}<output>${prefs[k]}</output><input type="range" id="${k}" min="${min}" max="${max}" step="${step}" value="${prefs[k]}"></label>`
   )
   .join('')}
 ${btn('keys', icon('keyboard') + 'Key bindings')}${btn('close', 'Done', 'primary')}`
  )
}
function keys() {
  panel(
    'keys',
    'Key bindings',
    '<small>Click to reassign &nbsp; / &nbsp; Mouse 1 fire • Mouse 2 aim</small><div class="grid">' +
      Object.entries(prefs.keys)
        .map(([k, v]) => '<label>' + k + btn('bind/' + k, v.replace('Key', ''), 'key') + '</label>')
        .join('') +
      '</div>' +
      btn('default', 'Reset defaults')
  )
}
function pause() {
  if (!started || screen === 'results') return
  game?.stopInput()
  document.exitPointerLock?.()
  panel(
    'pause',
    'Paused',
    `<small>Room ${room.code} • Online simulation continues</small>${btn('resume', 'Resume', 'primary')}${btn('map', 'Island map')}${btn('settings', 'Settings')}${btn('leave', 'Leave match')}`
  )
}
function resume() {
  dismiss()
  game?.focus()
}
function reset() {
  started = false
  game?.stop()
  document.exitPointerLock?.()
  delete sessionStorage.token
  id = null
  room = state = null
  menu.hidden = back.hidden = false
  canvas.hidden = hud.hidden = true
  dismiss()
  home()
}
function results() {
  game?.stop()
  document.exitPointerLock?.()
  hud.hidden = true
  const me = state.players.find((p) => p.id === id),
    won = room.players.find((p) => p.id === id)?.team === state.winner
  if (me && localStorage.last !== room.code) {
    prefs.matches++
    prefs.kills += me.kills
    prefs.damage += me.damage
    if (won) prefs.wins++
    localStorage.last = room.code
    save()
  }
  panel(
    'results',
    won ? 'Victory' : state.winner === -1 ? 'Draw' : 'Defeat',
    `<h3>${modes[room.mode]} • ${room.region.name}</h3>
 <div><small class="score"><span>Operator</span><span>Team</span><span>Kills</span><span>Damage</span></small>${[
   ...state.players,
 ]
   .sort((a, b) => b.kills - a.kills)
   .map((p) => {
     const q = room.players.find((q) => q.id === p.id)
     return (
       '<div class="score ' +
       (p.id === id ? 'gold' : '') +
       '"><span>' +
       q.name +
       '</span><span>' +
       (q.team + 1) +
       '</span><span>' +
       p.kills +
       '</span><span>' +
       p.damage +
       '</span></div>'
     )
   })
   .join('')}</div>${btn('leave', 'Return to menu', 'primary')}`,
    false,
    false
  )
}
function preload() {
  return (boot ??= import('./game.js').then((mod) => mod.prepare()))
}
async function enter() {
  started = true
  region = room.region.id
  mode = room.mode
  const code = room.code
  panel(
    'loading',
    'Deploying',
    `<h3>${room.region.name}</h3><small>Loading terrain and equipment…</small>${btn('leave', 'Cancel')}`,
    false,
    false
  )
  try {
    const mod = await preload()
    if (room?.code !== code || screen === 'results') return
    game ??= mod.create(canvas, hud, prefs, send, pause)
    await game.start(room, id)
    if (room?.code !== code || screen === 'results') return
    menu.hidden = back.hidden = true
    canvas.hidden = hud.hidden = false
    dismiss()
    if (state) game.update(state, room)
    game.focus()
  } catch (e) {
    console.error(e)
    panel(
      'loading',
      'Unable to deploy',
      '<p>Check WebGL 2 and reload terrain.</p>' + btn('leave', 'Back to menu'),
      false,
      false
    )
    boot = null
  }
}
document.addEventListener('click', (e) => {
  audio.enable(prefs)
  const el = e.target.closest('[data-do]')
  if (!el) {
    if (screen === 'map' && room?.mode === 5 && e.target.matches('.map')) {
      const b = e.target.getBoundingClientRect()
      send('travel', {
        point: [((e.clientX - b.x) * width) / b.width, ((e.clientY - b.y) * depth) / b.height],
      })
      resume()
    }
    return
  }
  audio.play('click')
  const [a, k] = el.dataset.do.split('/'),
    profile = { name: prefs.name, main: prefs.main }
  switch (a) {
    case 'home':
      home()
      dismiss()
      break
    case 'sound':
      prefs.mute = !prefs.mute
      save()
      home()
      break
    case 'settings':
      settings()
      break
    case 'keys':
      keys()
      break
    case 'bind':
      keys()
      bind = k
      document.querySelector('[data-do="bind/' + k + '"]').textContent = 'Press…'
      break
    case 'default':
      prefs.keys = { ...defaults }
      save()
      keys()
      break
    case 'full':
      if (document.fullscreenElement) document.exitFullscreen()
      else document.documentElement.requestFullscreen().catch(() => toast('Fullscreen unavailable'))
      break
    case 'profile':
      panel(
        'profile',
        'Operator',
        `<label>Callsign<input id="name" maxlength="16" value="${prefs.name}"></label>${btn('name', 'Save', 'primary')}`
      )
      break
    case 'name':
      prefs.name =
        $('#name')
          .value.replace(/[^a-zA-Z0-9 _가-힣-]/g, '')
          .trim() || 'Operator'
      save()
      home()
      dismiss()
      break
    case 'career':
      panel(
        'career',
        prefs.name,
        '<h3>Local combat record</h3><div class="grid">' +
          ['matches', 'wins', 'kills', 'damage']
            .map(
              (k) =>
                '<div class="option"><h2>' + prefs[k] + '</h2><span class="mono">' + k + '</span></div>'
            )
            .join('') +
          '</div>'
      )
      break
    case 'loadout':
      panel(
        'loadout',
        'Loadout',
        '<small>Arena primary • Battle Royale starts with a sidearm</small>' +
          guns
            .filter((g) => g.id !== 3 && g.id !== 8)
            .map((g) =>
              btn(
                'gun/' + g.id,
                icon('scan-line') +
                  g.name +
                  '<span class="space"></span><small>' +
                  g.ammo +
                  ' rds • ' +
                  g.power +
                  ' dmg</small>',
                'option ' + (prefs.main === g.id ? 'sel' : '')
              )
            )
            .join('') +
          '<small>Secondary &nbsp; / &nbsp; K5 sidearm &nbsp; • &nbsp; 2 field kits</small>'
      )
      break
    case 'gun':
      prefs.main = +k
      save()
      close()
      break
    case 'modes':
      pickMode()
      break
    case 'mode':
      mode = +k
      home()
      if (mode === 6) create()
      else dismiss()
      break
    case 'map':
      island()
      break
    case 'region':
      if (room) {
        if (room.mode === 5) {
          const { x, z } = regions[+k]
          send('travel', { point: [x, z] })
          resume()
        }
      } else {
        region = +k
        island()
      }
      break
    case 'queue':
    case 'quick':
    case 'createRoom':
      if (a === 'quick' && mode === 6) {
        create()
        break
      }
      send('create', {
        ...profile,
        mode,
        region,
        squad,
        queue: a === 'queue',
        quick: a === 'quick',
        max: customMax,
        teams,
        weather,
        fill,
      })
      break
    case 'create':
      create()
      break
    case 'rooms':
      rooms()
      break
    case 'join':
      send('join', { ...profile, code: k || $('#code').value.trim().toUpperCase() })
      break
    case 'refresh':
      send('list')
      break
    case 'start':
      send('start')
      break
    case 'leave':
      send('leave')
      reset()
      break
    case 'resume':
      resume()
      break
    case 'close':
      close()
      break
  }
})
document.addEventListener('input', ({ target: e }) => {
  if (e.type === 'range') {
    prefs[e.id] = +e.value
    e.previousElementSibling.textContent = e.value
    if (e.id === 'volume') prefs.mute = false
    save()
  }
})
document.addEventListener('change', ({ target: e }) => {
  const n = +e.value
  if (e.id === 'quality') {
    prefs.quality = n
    save()
    game?.resize()
  }
  if (e.id === 'team') {
    send('team', { team: n })
    lobby()
  }
  if (e.id === 'squad') {
    squad = n
    home()
  }
  if (e.id === 'mode') {
    mode = n
    create()
  }
  if (e.id === 'region') region = n
  if (e.id === 'fill') fill = e.checked
  if (e.id === 'weather') weather = n
  if (e.id === 'max') {
    customMax = Math.min(10, Math.max(2, Math.floor(n)))
    teams = Math.min(customMax, teams)
    create()
  }
  if (e.id === 'teams') {
    teams = Math.min(customMax, Math.max(2, Math.floor(n)))
    create()
  }
})
window.addEventListener('keydown', (e) => {
  if (e.repeat) return
  if (game?.inventoryOpen() && e.code === 'Escape') {
    game.closeInventory()
    return
  }
  if (e.code === 'Escape') {
    if (screen) close()
    else if (started) pause()
    return
  }
  if (bind) {
    e.preventDefault()
    const dup = Object.keys(prefs.keys).find((k) => prefs.keys[k] === e.code)
    if (dup) prefs.keys[dup] = prefs.keys[bind]
    prefs.keys[bind] = e.code
    save()
    keys()
    return
  }
  if (game?.inventoryOpen()) return
  if (started && e.code === prefs.keys.Map && (!screen || screen === 'map')) {
    if (screen) resume()
    else {
      game?.stopInput()
      document.exitPointerLock?.()
      island()
    }
  }
})
// Worn ink on the title.
const ink = document.createElement('canvas')
ink.width = 810
ink.height = 460
const ctx = ink.getContext('2d')
ctx.fillStyle = '#f5f4ee'
ctx.fillRect(0, 0, 810, 460)
for (let i = 0; i < 12000; i++) {
  ctx.fillStyle = 'rgba(16,20,22,' + Math.random() * 0.85 + ')'
  ctx.fillRect(
    Math.random() * 810,
    Math.random() * 460,
    Math.random() ** 5 * 5 + 1,
    1 + Math.random() ** 5 * 4
  )
}
$('h1').style.backgroundImage = 'url(' + ink.toDataURL() + ')'
$('h1').style.backgroundSize = '100% 100%'
home()
connect()
preload().catch(() => (boot = null))
