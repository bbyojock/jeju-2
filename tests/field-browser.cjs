const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const dir = process.env.CAPTURES || 'screenshots'
fs.mkdirSync(dir, { recursive: true })
const url = process.env.GAME_URL || 'http://127.0.0.1:3000'
;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/chromium',
    args: ['--disable-gpu-compositing', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  })
  try {
    const page = await browser.newPage({ viewport: { width: 1080, height: 680 } })
    const errors = []
    page.on('pageerror', (e) => {
      if (!errors.length) console.error(e)
      errors.push(String(e))
    })
    page.on('console', (e) => {
      if (e.type() === 'error') {
        console.error(e.text())
        errors.push(e.text())
      }
    })
    page.setDefaultTimeout(180000)
    await page.addInitScript(
      (q) => {
        localStorage.jeju = JSON.stringify({ quality: q })
        const Socket = WebSocket
        window.WebSocket = class extends Socket {
          constructor(...args) {
            super(...args)
            this.addEventListener('message', (e) => {
              const m = JSON.parse(e.data)
              if (m.t === 'state') {
                window.snapshot = m
                window.me = m.players[0]
              }
              if (m.t === 'error') console.error(m.message)
            })
          }
        }
        // Let the software GPU render explicitly stepped frames while the real game and network keep running.
        const raf = window.requestAnimationFrame.bind(window)
        window.requestAnimationFrame = (fn) => {
          if (fn.name !== 'render' || !document.querySelector('#vitals b')) return raf(fn)
          window.draw = () =>
            new Promise((resolve) =>
              raf((t) => {
                fn(t)
                raf(() => resolve())
              })
            )
        }
      },
      Number(process.env.QUALITY || 0)
    )
    await page.goto(url)
    const wait = (fn) => page.waitForFunction(fn, null, { polling: 100 })
    const press = (k) => page.keyboard.press(k)
    const click = (k) => page.locator('[data-do="' + k + '"]').dispatchEvent('click')
    const op = (k, v) => page.locator('[data-op="' + k + '"][data-key="' + v + '"]').dispatchEvent('click')
    const shot = async (name, frame = true) => {
      if (frame) await page.evaluate(() => draw())
      await page.screenshot({ path: dir + '/' + name + '.jpg', quality: 93 })
      console.log(name)
    }
    if (process.env.PORTRAIT) {
      const data = await page.evaluate(async () => {
        const T = await import('/three.js'),
          { soldier } = await import('/models.js')
        await (
          await import('/models.js')
        ).dressed
        const scene = new T.Scene(),
          cam = new T.OrthographicCamera(-2.75, 2.75, 1.12, -1.12, 0.01, 25)
        cam.position.set(0, 1.22, 5)
        cam.lookAt(0, 0.93, 0)
        const renderer = new T.WebGLRenderer({ antialias: true })
        renderer.setSize(1815, 740)
        scene.background = new T.Color(0xc4ced2)
        const hemi = new T.HemisphereLight(0xfffcf4, 0xa5b3bc, 2.3)
        const sun = new T.DirectionalLight(0xffeee0, 2.5)
        sun.position.set(-3, 5, 3)
        scene.add(hemi, sun)
        for (let i = 0; i < 4; i++) {
          const o = soldier()
          o.pose(
            {
              yaw: [2.71, 1.32, -0.5, 2.06][i],
              pitch: 0,
              gun: 0,
              vy: 0,
              gear: { bag: i === 2 || i === 3, grip: i === 1, vest: i !== 3, stock: i === 0 },
              ads: i === 1,
              low: i === 3,
              wait: 0,
            },
            0,
            false
          )
          o.root.position.x = [-2.27, -1.06, 0.47, 1.73][i]
          scene.add(o.root)
        }
        renderer.render(scene, cam)
        return renderer.domElement.toDataURL('image/png').split(',')[1]
      })
      fs.writeFileSync(dir + '/JEJU-operator.png', Buffer.from(data, 'base64'))
      console.log('rendered character views')
      assert.deepEqual(errors, [])
      if (!process.env.FLEET) return
    }
    if (process.env.FLEET) {
      await page.evaluate(async () =>
        Promise.all([(await import('/models.js')).dressed, (await import('/cockpit.js')).cabinReady])
      )
      const sheet = await page.evaluate(async () => {
        const T = await import('/three.js'),
          { buildDrone, buildVehicle } = await import('/mobility.js')
        const renderer = new T.WebGLRenderer({ antialias: true })
        renderer.setSize(1440, 900)
        const { soldier, weapon } = await import('/models.js')
        const test = new T.Scene(),
          person = soldier(),
          arms = weapon(test)
        test.add(person.root)
        const perspective = new T.PerspectiveCamera(56, 1.6, 0.01, 10)
        for (let k = 0; k < 9; k++) {
          const p = {
            gun: k,
            gear: { grip: true, optic: true, mag: true, stock: true },
            yaw: 0,
            pitch: 0.2,
            prone: k === 4,
            low: k === 5,
            run: k === 6,
            vy: k === 2 ? 2 : 0,
            moving: true,
            action: k % 2 ? 'reload' : '',
            wait: 0.6,
            drop: k === 0 ? 1 : 0,
          }
          person.pose(p, 0.5, true)
          arms.pose(p, 0.5, 0.2, 0.2, 0.1, 0.01)
          test.updateMatrixWorld()
          test.traverse((o) => {
            if (!o.matrixWorld.elements.every(Number.isFinite)) throw Error('Invalid pose ' + k)
            if (o.isMesh && !o.geometry.attributes.position.array.every(Number.isFinite))
              throw Error('Invalid geometry ' + k)
          })
          renderer.setSize(360, 220)
          renderer.render(test, perspective)
        }
        renderer.setSize(1440, 900)
        const scene = new T.Scene(),
          cam = new T.OrthographicCamera(-8.4, 8.4, 5.25, -5.25, 0.01, 100)
        cam.position.z = 12
        scene.background = new T.Color(0xbec9d2)
        const light = new T.DirectionalLight(0xffe6ca, 2.7)
        light.position.set(4, 6, 3)
        scene.add(light, new T.HemisphereLight(0xffffff, 0x998b76, 2.2))
        for (let k = 0; k < 36; k++) {
          const model = k < 31 ? buildVehicle(k) : buildDrone(k - 31)
          const state = {
            x: 0,
            y: 0,
            z: 0,
            yaw: 0,
            steer: 0.25,
            tilt: 0,
            roll: 0,
            travel: 2,
            hp: 100,
            speed: 0,
          }
          model.pose(state, 0.42)
          const root = model.root
          root.rotation.set(0.31, 2.18, 0)
          const bounds = new T.Box3().setFromObject(root, true)
          const size = bounds.getSize(new T.Vector3()),
            scale = Math.min(2.55 / size.x, 1.6 / size.y)
          root.scale.multiplyScalar(scale)
          root.position.copy(bounds.getCenter(new T.Vector3()).multiplyScalar(-scale))
          root.position.x += (k % 6) * 2.8 - 7
          root.position.y += 4.375 - Math.floor(k / 6) * 1.75
          scene.add(root)
        }
        renderer.render(scene, cam)
        return renderer.domElement.toDataURL('image/jpeg', 0.94).split(',')[1]
      })
      fs.writeFileSync(dir + '/fleet.jpg', Buffer.from(sheet, 'base64'))
      console.log('Fleet sheet')
      assert.deepEqual(errors, [])
      return
    }
    await click('map')
    await click(process.env.TERMINAL ? 'region/13' : 'region/12')
    await page.getByRole('button', { name: /Confirm region/i }).dispatchEvent('click')
    await click('modes')
    await click('mode/5')
    await click('quick')
    await wait(() => window.snapshot?.phase === 'active' && window.draw !== undefined)
    console.log('Ready')
    if (process.env.TERMINAL) {
      assert.equal(await page.evaluate(() => snapshot.self.port), 1)
      await shot('terminal')
      assert.deepEqual(errors, [])
      return
    }
    if (process.env.DETAIL) {
      await press('v')
      await page.evaluate(() =>
        window.dispatchEvent(new MouseEvent('mousemove', { buttons: 2, movementX: 0, movementY: 112 }))
      )
      await page.evaluate(() => draw())
      await shot('third')
      await press('Tab')
      await op('apply', 'bag')
      await wait(() => snapshot.self.gear.bag)
      await press('Tab')
      await page.keyboard.down('c')
      await wait(() => me.low)
      await shot('loaded')
      await page.keyboard.up('c')
      await press('v')
      for (const id of [0, 15, 22, 24]) {
        await press('t')
        await op('category', id === 0 ? 0 : 1)
        await op('vehicle', id)
        await wait(() => me.car)
        await press('v')
        await shot('driver' + id)
        await press('e')
        await wait(() => !me.car)
      }
      await press('m')
      await click('region/0')
      await wait(() => me.z > 15000)
      await page.evaluate(() => draw())
      await page.waitForTimeout(1200)
      await press('v')
      await shot('seongsan')
      assert.deepEqual(errors, [])
      return
    }
    await shot('port')
    await press('Tab')
    await op('apply', 'optic')
    await wait(() => snapshot.self.gear.optic)
    await shot('pack', false)
    await press('Tab')
    await press('b')
    await wait(() => window.me.uav)
    await page.keyboard.down('Space')
    await wait(() => me.uav.y > 9)
    await page.keyboard.up('Space')
    await press('v')
    await shot('quad')
    await press('b')
    await wait(() => !me.uav && snapshot.self.bag.uav0)
    await press('v')
    await press('t')
    await op('category', 1)
    await op('vehicle', 15)
    await wait(() => me.car)
    await press('l')
    await wait(() => snapshot.cars.some((c) => c.id === me.car && c.lights))
    await shot('truck')
    await press('v')
    await shot('cab')
    await press('e')
    await wait(() => !me.car)
    await press('m')
    await click('region/12')
    await wait(() => snapshot.self.port === 0)
    await press('t')
    await op('category', 2)
    await op('vehicle', 28)
    await wait(() => snapshot.cars.some((c) => c.id === me.car && c.speed > 0))
    await shot('ferry')
    await shot('sailing')
    await page.waitForFunction(
      () => snapshot.cars.some((c) => c.id === me.car && c.port === 1 && c.speed === 0),
      null,
      { timeout: 170000, polling: 150 }
    )
    await press('e')
    await wait(() => !me.car && snapshot.self.port === 1)
    await page.evaluate(() => draw())
    await page.waitForTimeout(1800)
    await shot('udo')
    assert.deepEqual(errors, [])
    console.log('Trip completed')
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
