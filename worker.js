// Optional Cloudflare Worker entrypoint. Both HTTP and the WebSocket upgrade go
// to the same game instance so all room state stays on its authoritative server.
export default {
  async fetch(request, env) {
    let origin
    try {
      origin = new URL(env.GAME_ORIGIN)
    } catch {
      return new Response('Missing GAME_ORIGIN', { status: 503 })
    }
    const client = new URL(request.url)
    if (
      origin.protocol !== 'https:' ||
      origin.host === client.host ||
      origin.username ||
      origin.password ||
      origin.pathname !== '/' ||
      origin.search ||
      origin.hash
    )
      return new Response('Invalid GAME_ORIGIN', { status: 503 })
    if (request.method !== 'GET') return new Response('GET only', { status: 405 })
    origin.pathname = client.pathname
    origin.search = client.search
    const headers = new Headers(request.headers)
    for (const key of ['authorization', 'cookie', 'host', 'proxy-authorization']) headers.delete(key)
    return fetch(new Request(origin, { headers, redirect: 'manual' }))
  },
}
