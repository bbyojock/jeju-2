// Run against the live server with Playwright and Chromium.
const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const url = process.env.GAME_URL || 'http://127.0.0.1:3000'
;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/chromium',
    args: ['--disable-gpu-compositing', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  })
  try {
    const errors = []
    const pages = await Promise.all(
      [0, 1].map(async (n) => {
        const page = await browser.newPage({ viewport: { width: 900, height: 590 } })
        page.setDefaultTimeout(120000)
        if (process.env.SINGLE_FRAME)
          await page.addInitScript(() => {
            // Slow software GPUs can render one frame during the network assertions.
            const raf = window.requestAnimationFrame.bind(window)
            window.requestAnimationFrame = (fn) =>
              raf((t) => {
                if (fn.name !== 'render' || !document.querySelector('#vitals b')) fn(t)
              })
          })
        page.on('pageerror', (e) => {
          if (!errors.length) console.error(e)
          errors.push(String(e))
        })
        page.on('console', (e) => {
          if (e.type() === 'error') errors.push(e.text())
        })
        await page.addInitScript((n) => {
          localStorage.jeju = JSON.stringify({ name: 'Tester' + n, quality: 0 })
          const Native = WebSocket
          window.WebSocket = class extends Native {
            constructor(...args) {
              super(...args)
              this.addEventListener('message', (e) => {
                const m = JSON.parse(e.data)
                if (m.t === 'identity') window.myID = m.id
                if (m.t === 'room') window.roomInfo = m
                if (m.t === 'state') {
                  window.snapshot = m
                  window.me = m.players.find((p) => p.id === window.myID)
                }
              })
            }
          }
        }, n)
        await page.goto(url)
        return page
      })
    )
    const [a, b] = pages
    const click = (page, key) => page.locator('[data-do="' + key + '"]').dispatchEvent('click')
    await click(a, 'map')
    await click(a, 'region/8')
    await a.getByRole('button', { name: /Confirm region/i }).dispatchEvent('click')
    await click(a, 'settings')
    await click(a, 'keys')
    await click(a, 'bind/Heal')
    await a.keyboard.press('j')
    assert.equal(await a.evaluate(() => JSON.parse(localStorage.jeju).keys.Heal), 'KeyJ')
    await click(a, 'close')
    await a.getByRole('button', { name: 'Done' }).dispatchEvent('click')
    await click(a, 'loadout')
    await click(a, 'gun/1')
    await click(a, 'modes')
    await click(a, 'mode/1')
    await click(a, 'rooms')
    await click(a, 'create')
    assert.equal(await a.inputValue('#region'), '8')
    await a.uncheck('#fill')
    await click(a, 'createRoom')
    await a.waitForFunction(() => window.roomInfo?.phase === 'lobby')
    const code = await a.evaluate(() => roomInfo.code)
    await click(b, 'rooms')
    await b.fill('#code', code)
    await click(b, 'join')
    await a.waitForFunction(() => roomInfo.count === 2)
    console.log('Both browser sessions joined', code)
    await click(a, 'start')
    await Promise.all(
      pages.map((page) =>
        page.waitForFunction(() => window.snapshot?.phase === 'active', null, { polling: 100 })
      )
    )
    console.log('Active')
    await a.bringToFront()
    if (await a.locator('[data-do="resume"]').count()) await click(a, 'resume')
    const base = await a.evaluate(() => me)
    console.log('Initial position', base.x, base.z)
    assert.equal(base.gun, 1)
    await a.evaluate(() =>
      window.dispatchEvent(new MouseEvent('mousemove', { buttons: 2, movementX: 50, movementY: -30 }))
    )
    await a.waitForFunction((yaw) => me.yaw > yaw + 0.03 && me.pitch > 0.02, base.yaw, { polling: 100 })
    console.log('Camera input confirmed by server')
    await a.keyboard.down('w')
    await a.waitForFunction((z) => Math.abs(me.z - z) > 0.3, base.z, { polling: 100 })
    await a.keyboard.up('w')
    console.log('Moved')
    await a.keyboard.press('q')
    await a.waitForFunction(() => me.gun === 3 && !me.action, null, { polling: 100 })
    console.log('Sidearm equipped')
    await a.locator('#world').dispatchEvent('mousedown', { button: 0 })
    await a.waitForFunction(() => me.shots > 0, null, { polling: 100 })
    await a.locator('#world').dispatchEvent('mouseup', { button: 0 })
    await a.keyboard.press('r')
    await a.waitForFunction(() => me.ammo === 15, null, { polling: 100 })
    console.log('Movement, shooting, weapon switch and reload passed')
    await b.bringToFront()
    if (!(await b.locator('[data-do="leave"]').count())) await b.keyboard.press('Escape')
    await click(b, 'leave')
    await a.waitForSelector('[data-do="leave"]')
    assert.match(await a.locator('#overlay').innerText(), /Victory/i)
    await click(a, 'leave')
    await a.waitForSelector('#menu')
    assert.deepEqual(errors, [])
    console.log('Match ended, results and return to menu verified')
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
