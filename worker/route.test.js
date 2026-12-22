import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import worker from './index.js'

const PROJECT = 'travel-planner-fd874'
const rsa = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }
const encode = (data) => Buffer.from(data).toString('base64url')
const good = { from: { lat: 48.86, lng: 2.34 }, to: { lat: 48.87, lng: 2.35 }, mode: 'drive' }
const found = { routes: [{ summary: { duration: 1490, distance: 14040 }, geometry: 'abc' }] }
let pair, jwk, answer, asked

async function ask(body, { env = { ORS_KEY: 'secret-key\n' }, signedIn = true } = {}) {
  const now = Math.floor(Date.now() / 1000)
  const claims = { aud: PROJECT, iss: `https://securetoken.google.com/${PROJECT}`, sub: 'ada', iat: now, exp: now + 60 }
  const text = `${encode(JSON.stringify({ alg: 'RS256', kid: 'k1' }))}.${encode(JSON.stringify(claims))}`
  const signature = encode(await crypto.subtle.sign(rsa.name, pair.privateKey, new TextEncoder().encode(text)))
  const headers = { Origin: 'https://alexarmstead.github.io', Authorization: signedIn ? `Bearer ${text}.${signature}` : '' }
  return worker.fetch(new Request('https://w.test/route', { method: 'POST', headers, body: JSON.stringify(body) }), env)
}

beforeAll(async () => {
  pair = await crypto.subtle.generateKey(rsa, true, ['sign', 'verify'])
  jwk = { ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid: 'k1' }
})
beforeEach(() => {
  asked = []
  answer = () => Response.json(found)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  vi.stubGlobal('fetch', async (url, options) => {
    if (url.includes('googleapis.com')) return Response.json({ keys: [jwk] })
    asked.push({ url, ...options, body: JSON.parse(options.body) })
    return answer()
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('returns minutes, km and the line, sending longitude first', async () => {
  const response = await ask(good)
  expect(await response.json()).toEqual({ minutes: 25, km: 14, geometry: 'abc' })
  expect(asked[0].url).toBe('https://api.heigit.org/openrouteservice/v2/directions/driving-car/json')
  expect(asked[0].headers.Authorization).toBe('secret-key')
  expect(asked[0].body.coordinates).toEqual([[2.34, 48.86], [2.35, 48.87]])
  await ask({ ...good, mode: 'walk' })
  expect(asked[1].url).toContain('/foot-walking/')
})

it('tells “no route” from “busy” and from a failure, and never repeats the key', async () => {
  const cases = [
    [() => Response.json({ error: { code: 2010, message: 'x' } }, { status: 404 }), 404, 'no route'],
    [() => new Response('slow down', { status: 429 }), 429, 'busy'],
    [() => Response.json({ error: 'Access disallowed secret-key' }, { status: 403 }), 502, 'routing failed'],
    [() => new Response('oops', { status: 500 }), 502, 'routing failed'],
    [() => Promise.reject(new Error('down')), 502, 'routing failed'],
  ]
  for (const [next, status, error] of cases) {
    answer = next
    const response = await ask(good)
    expect([response.status, await response.json()]).toEqual([status, { error }])
  }
})

it('refuses bad points, unknown modes, strangers, and a Worker with no key, without asking for a route', async () => {
  const bad = [null, {}, { ...good, mode: 'fly' }, { ...good, mode: 'constructor' }, { ...good, from: { lat: 95, lng: 0 } }, { ...good, to: { lat: '1', lng: 2 } }]
  for (const body of bad) expect((await ask(body)).status).toBe(400)
  expect((await ask(good, { signedIn: false })).status).toBe(401)
  expect((await ask(good, { env: {} })).status).toBe(503)
  expect(asked).toEqual([])
})
