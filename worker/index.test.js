import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import worker, { isMapsUrl } from './index.js'

const encode = (data) => Buffer.from(typeof data === 'string' ? data : JSON.stringify(data)).toString('base64url')
const rsa = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }
let pair, jwk, redirects, visited

async function token(changes = {}, key = pair.privateKey) {
  const now = Math.floor(Date.now() / 1000)
  const claims = {
    aud: 'travel-planner-fd874', iss: 'https://securetoken.google.com/travel-planner-fd874',
    sub: 'someone', iat: now - 10, exp: now + 3600, ...changes,
  }
  const text = `${encode({ alg: 'RS256', kid: 'k1' })}.${encode(claims)}`
  const signature = await crypto.subtle.sign(rsa.name, key, new TextEncoder().encode(text))
  return `${text}.${Buffer.from(signature).toString('base64url')}`
}
const call = async (url, { auth, origin = 'https://alexarmstead.github.io' } = {}) =>
  worker.fetch(new Request('https://worker.test/resolve', {
    method: 'POST',
    headers: { Origin: origin, Authorization: `Bearer ${auth ?? (await token())}` },
    body: JSON.stringify({ url }),
  }))

beforeAll(async () => {
  pair = await crypto.subtle.generateKey(rsa, true, ['sign', 'verify'])
  jwk = { ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid: 'k1' }
})
beforeEach(() => {
  redirects = {}
  visited = []
  vi.stubGlobal('fetch', async (url) => {
    if (url.includes('googleapis.com')) return Response.json({ keys: [jwk] })
    visited.push(url)
    return redirects[url] ? new Response(null, { status: 302, headers: { Location: redirects[url] } }) : new Response('map')
  })
})
afterEach(() => vi.unstubAllGlobals())

const short = 'https://maps.app.goo.gl/abc'
const final = 'https://www.google.com/maps/place/X/@1,2,3z'

describe('/resolve', () => {
  it('follows a short link to the end', async () => {
    redirects[short] = final
    const response = await call(short)
    expect(await response.json()).toEqual({ url: final })
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('https://alexarmstead.github.io')
  })
  it('leaves out the note about which app shared a short link', async () => {
    redirects[short] = final
    expect(await (await call(`${short}?g_st=com.apple.shortcuts.Run-Workflow.(null)`)).json()).toEqual({ url: final })
    expect(visited).toEqual([short, final])
  })
  it('skips the cookie question', async () => {
    redirects[short] = `https://consent.google.com/m?continue=${encodeURIComponent(final)}`
    expect(await (await call(short)).json()).toEqual({ url: final })
  })
  it('refuses other hosts, before and after a redirect', async () => {
    expect((await call('https://example.com/maps')).status).toBe(400)
    expect((await call(undefined)).status).toBe(400)
    redirects[short] = 'https://example.com/'
    expect((await call(short)).status).toBe(400)
    redirects[short] = `https://consent.google.com/m?continue=${encodeURIComponent('http://127.0.0.1/')}`
    expect((await call(short)).status).toBe(400)
    expect(visited.every((url) => url === short)).toBe(true)
  })
  it('keeps the Maps address when Google then asks for a robot check', async () => {
    const named = 'https://maps.google.com/?q=Some+Cafe,+5+Test+St'
    redirects[short] = named
    redirects[named] = 'https://www.google.com/sorry/index?continue=x'
    expect(await (await call(short)).json()).toEqual({ url: named })
    expect(visited).toEqual([short, named])
  })
  it('stops after a few redirects', async () => {
    redirects[short] = short
    await call(short)
    expect(visited).toHaveLength(6)
  })
})

it('recognizes only Google Maps', () => {
  const check = (url) => isMapsUrl(new URL(url))
  expect(['https://maps.google.co.uk/?q=x', 'https://www.google.com/maps/@1,2,3z', 'https://goo.gl/maps/x'].every(check)).toBe(true)
  expect(['http://maps.app.goo.gl/x', 'https://goo.gl/x', 'https://google.com.evil.com/maps', 'https://www.google.com/url?q=x',
    'https://www.google.com/mapsx', 'https://a@www.google.com/maps', 'https://maps.google.com:8443/'].some(check)).toBe(false)
})

describe('access', () => {
  it('needs the app’s origin', async () => expect((await call(short, { origin: 'https://example.com' })).status).toBe(403))
  it('needs a valid Firebase token', async () => {
    const other = await crypto.subtle.generateKey(rsa, true, ['sign', 'verify'])
    const bad = ['', 'x.y.z', await token({ exp: 1 }), await token({ aud: 'other' }), await token({ iss: 'other' }), await token({}, other.privateKey)]
    for (const auth of bad) expect((await call(short, { auth })).status).toBe(401)
  })
  it('answers the browser’s preflight', async () => {
    const request = new Request('https://worker.test/resolve', { method: 'OPTIONS', headers: { Origin: 'https://alexarmstead.github.io' } })
    expect((await worker.fetch(request)).status).toBe(204)
  })
})
