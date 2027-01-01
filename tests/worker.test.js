import { test } from 'node:test'
import assert from 'node:assert/strict'
import worker from '../worker.js'
test('Worker uses one fixed upstream for HTTP and WebSocket, rejects invalid origins', async (t) => {
  const mock = t.mock.method(globalThis, 'fetch', async (req) => new Response(req.url))
  const env = { GAME_ORIGIN: 'https://origin.example' }
  const req = new Request('https://play.example//else.example:8811/?v=2', {
    headers: { Upgrade: 'websocket', Cookie: 'test=1' },
  })
  const out = await worker.fetch(req, env)
  assert.equal(await out.text(), 'https://origin.example//else.example:8811/?v=2')
  const sent = mock.mock.calls[0].arguments[0]
  assert.equal(sent.headers.get('upgrade'), 'websocket')
  assert.equal(sent.headers.has('cookie'), false)
  assert.equal(
    await (await worker.fetch(new Request('https://play.example/tiles/21_25'), env)).text(),
    'https://origin.example/tiles/21_25'
  )
  for (const origin of ['', 'https://play.example', 'http://unsafe.example', 'https://example.com/path']) {
    assert.equal((await worker.fetch(req, { GAME_ORIGIN: origin })).status, 503)
  }
})
