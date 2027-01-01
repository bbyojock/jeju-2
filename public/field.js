import { items, mods, limit, carry, drones, fleet, ports } from './catalog.js'
import { guns } from './shared.js'
const button = (text, act, key = '', css = '') =>
  `<button data-op="${act}" data-key="${key}" class="${css}">${text}</button>`
export function panel(send, stop, focus) {
  const el = document.createElement('section')
  el.id = 'field'
  el.hidden = true
  document.body.append(el)
  let state,
    p,
    room,
    page,
    category = 0,
    stamp = ''
  function close(resume = true) {
    el.hidden = true
    stamp = ''
    if (resume) focus()
  }
  function show(type = 'bag') {
    if (!p || !p.hp || p.drop || p.car || p.uav || p.fly) return
    stop()
    document.exitPointerLock?.()
    page = type
    stamp = ''
    el.hidden = false
    redraw()
  }
  function redraw() {
    if (el.hidden) return
    if (!p.hp || p.car || p.uav) {
      close(!!p.hp)
      return
    }
    const s = state.self,
      b = s.box
    const signature = JSON.stringify([page, s.bag, s.gear, s.slots, b, category, p.gun, s.port])
    if (stamp === signature) return
    stamp = signature
    const list = (bag, local) =>
      Object.entries(bag)
        .filter(([, n]) => n > 0)
        .map(([k, n]) => {
          const use =
            mods.includes(k) || k.startsWith('gun')
              ? 'Equip'
              : k.startsWith('uav')
                ? 'Pilot'
                : k === 'smoke' || k === 'frag'
                  ? 'Throw'
                  : k === 'kit' || k === 'boost'
                    ? 'Use'
                    : ''
          return (
            '<div class="item"><span>' +
            items[k] +
            ' <small>× ' +
            n +
            '</small></span>' +
            (local
              ? (use ? button(use, 'apply', k) : '') + button('−1', 'one', k) + button('Drop', 'drop', k)
              : button('+1', 'single', k) + button('Take', 'take', k)) +
            '</div>'
          )
        })
        .join('') || '<small>Nothing here</small>'
    const pack = `<div class="fieldgrid"><div><h3>${b?.name || 'Vicinity'}</h3>${b ? list(b.bag, false) + button('Take all', 'collect', '', 'secondary') : '<small>Move closer to a case or dropped item.</small>'}</div>
   <div><h3>Pack &nbsp; ${Math.ceil(carry(s))} / ${limit(s)}</h3>${list(s.bag, true)}</div>
   <div><h3>Equipped</h3>${s.slots.map((id, i) => '<div class="item ' + (id === p.gun ? 'current' : '') + '">' + (id == null ? '<small>Slot ' + (i + 1) + ' • Empty</small>' : button(i + 1 + ' &nbsp; ' + guns[id].name, 'slot', i) + (i !== 3 ? button('Drop', 'unslot', i) : '')) + '</div>').join('')}
   ${mods
     .filter((k) => s.gear[k])
     .map((k) => '<div class="item">' + items[k] + button('Remove', 'remove', k) + '</div>')
     .join('')}
   <small>Armor ${s.armor} • Boost ${Math.ceil(s.boost)}s</small>
   <small>Use 1–4 for slots. Drop items near a teammate to transfer them.</small></div></div>`
    const garage = () => {
      const headers = ['Road', 'Military', 'Maritime']
      const spec = fleet.filter((f) =>
        category === 0 ? f.id < 15 : category === 1 ? f.id >= 15 && !f.boat : f.boat
      )
      return (
        '<div class="fleetTabs">' +
        headers.map((h, i) => button(h, 'category', i, category === i ? 'sel' : '')).join('') +
        '</div>' +
        (category === 2 && s.port < 0
          ? '<p>Use the island map to travel to Seongsan Port or Cheonjin Port first.</p>'
          : '<small>' +
            (category === 2
              ? ports[s.port].name + ' • Ferry departs five seconds after boarding'
              : 'Free Roam • Choose a transport to take the driver’s seat') +
            '</small><div class="fleet">' +
            spec
              .map((f) =>
                button(
                  '<b>' + f.name + '</b><small>' + f.style + ' / ' + f.seats + ' seats</small>',
                  'vehicle',
                  f.id,
                  'option'
                )
              )
              .join('') +
            '</div>')
      )
    }
    const scroll = el.querySelector('.fieldbody')?.scrollTop || 0
    el.innerHTML =
      '<section><div class="row">' +
      button('Inventory', 'bag', '', page === 'bag' ? 'sel' : '') +
      (room.mode === 5 ? button('Transport', 'garage', '', page === 'garage' ? 'sel' : '') : '') +
      '<span class="space"></span>' +
      button('Close ×', 'close') +
      '</div><div class="fieldbody">' +
      (page === 'garage' ? garage() : pack) +
      '</div></section>'
    el.querySelector('.fieldbody').scrollTop = scroll
  }
  el.addEventListener('click', (ev) => {
    const target = ev.target.closest('[data-op]')
    if (!target) return
    const { op, key } = target.dataset
    const act = (a, fields = {}) => send('act', { a, key, ...fields })
    if (op === 'close') close()
    else if (op === 'bag' || op === 'garage') {
      page = op
      redraw()
    } else if (op === 'category') {
      category = +key
      redraw()
    } else if (op === 'vehicle') {
      act(op, { model: +key })
      close()
    } else if (op === 'take' || op === 'single')
      act('take', { one: op === 'single', id: state.self.box?.id })
    else if (op === 'slot' || op === 'unslot') act(op, { slot: +key })
    else if (op === 'apply') {
      if (key.startsWith('uav')) {
        act('drone', { model: +key.slice(3) })
        close()
      } else if (key === 'frag' || key === 'smoke' || key === 'kit') {
        act(key === 'kit' ? 'heal' : 'useItem')
        close()
      } else act('equip')
    } else if (op === 'one') act('drop', { one: true })
    else act(op)
  })
  return {
    show,
    close,
    visible: () => !el.hidden,
    update(s, player, r) {
      state = s
      p = player
      room = r
      redraw()
    },
  }
}
export function context(state, p, car, room, key) {
  if (p.fly) return key('Flight') + ' Land before using equipment'
  if (p.drop) return 'Canopy • ' + Math.ceil(p.drop * 6) + ' s &nbsp; / &nbsp; WASD steer'
  if (p.uav) {
    const d = p.uav
    return (
      drones[d.type].name +
      ' &nbsp; • &nbsp; ' +
      Math.ceil(d.battery) +
      '% BAT &nbsp; ' +
      Math.round(d.signal) +
      '% LINK &nbsp; • &nbsp; ' +
      (d.returning ? 'Returning' : key('Drone') + ' Recall')
    )
  }
  if (car) {
    const f = fleet[car.model],
      dock = car.model === 28
    return (
      f.name +
      ' &nbsp; / &nbsp; ' +
      (dock
        ? car.depart
          ? 'Departing in ' + Math.ceil(car.depart - state.elapsed) + 's'
          : car.target != null
            ? 'Underway'
            : 'Arrived • ' + key('Use') + ' Disembark'
        : (p.seat ? 'Passenger ' + p.seat : 'Driver') +
          ' &nbsp; ' +
          Math.round(Math.abs(car.speed) * 3.6) +
          ' km/h • ' +
          car.hp +
          ' HP')
    )
  }
  const s = state.self
  return s.label ? key('Use') + ' &nbsp; ' + s.label : ''
}
