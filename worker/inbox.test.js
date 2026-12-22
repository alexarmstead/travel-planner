import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import worker from './index.js'

const ORIGIN = 'https://alexarmstead.github.io'
const PROJECT = 'travel-planner-fd874'
const rsa = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }
const encode = (data) => Buffer.from(data).toString('base64url')
let pair, jwk, DB

/** The part of Cloudflare's D1 that the Worker uses, on an in-memory SQLite. */
function fakeD1() {
  const sqlite = new DatabaseSync(':memory:')
  const prepare = (sql, args = []) => ({
    bind: (...next) => prepare(sql, next),
    run: async () => sqlite.prepare(sql).run(...args),
    all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
    first: async () => sqlite.prepare(sql).get(...args) ?? null,
  })
  return { prepare, batch: async (list) => { for (const s of list) await s.run() } }
}

async function app(path, sub, body = {}) {
  const now = Math.floor(Date.now() / 1000)
  const claims = { aud: PROJECT, iss: `https://securetoken.google.com/${PROJECT}`, sub, iat: now, exp: now + 60 }
  const text = `${encode(JSON.stringify({ alg: 'RS256', kid: 'k1' }))}.${encode(JSON.stringify(claims))}`
  const signature = encode(await crypto.subtle.sign(rsa.name, pair.privateKey, new TextEncoder().encode(text)))
  const headers = { Origin: ORIGIN, Authorization: `Bearer ${text}.${signature}` }
  const response = await worker.fetch(new Request(`https://w.test${path}`, { method: 'POST', headers, body: JSON.stringify(body) }), { DB })
  return response.json()
}
const shortcut = (body, env = { DB }) =>
  worker.fetch(new Request('https://w.test/save', { method: 'POST', body: JSON.stringify(body) }), env)

beforeAll(async () => {
  pair = await crypto.subtle.generateKey(rsa, true, ['sign', 'verify'])
  jwk = { ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid: 'k1' }
})
beforeEach(() => {
  DB = fakeD1()
  vi.stubGlobal('fetch', async (url) => {
    if (url.includes('googleapis.com')) return Response.json({ keys: [jwk] })
    const next = url.includes('/abc') && 'https://www.google.com/maps/place/X/@1,2,3z'
    return next ? new Response(null, { status: 302, headers: { Location: next } }) : new Response('map')
  })
})
afterEach(() => vi.unstubAllGlobals())

const text = 'Some Cafe\nhttps://maps.app.goo.gl/abc?g_st=ic'

it('carries a shared place from the shortcut to its owner only, until it is dealt with', async () => {
  const { key } = await app('/key', 'ada')
  await app('/key', 'grace')
  const saved = await shortcut({ key, text })
  expect(await saved.text()).toBe('Saved to Trips')
  expect((await app('/inbox', 'grace')).items).toEqual([])
  const { items } = await app('/inbox', 'ada')
  expect(items).toEqual([{ id: expect.any(String), link: 'https://maps.app.goo.gl/abc?g_st=ic', url: 'https://www.google.com/maps/place/X/@1,2,3z' }])
  await app('/inbox', 'grace', { done: [items[0].id] })
  expect((await app('/inbox', 'ada')).items).toHaveLength(1)
  expect((await app('/inbox', 'ada', { done: [items[0].id] })).items).toEqual([])
})

it('refuses unknown and replaced keys, and stores no key in the clear', async () => {
  const { key: old } = await app('/key', 'ada')
  const { key } = await app('/key', 'ada')
  expect((await shortcut({ key: old, text })).status).toBe(401)
  expect((await shortcut({ key: 'guess', text })).status).toBe(401)
  expect((await shortcut({ key, text })).status).toBe(200)
  const { results } = await DB.prepare('SELECT * FROM keys').all()
  expect(JSON.stringify(results)).not.toContain(key)
})

const waiting = async () => (await app('/inbox', 'ada')).items.map(({ link, url }) => [link, url])

it('takes any other link as it is, without opening it, and prefers a Google Maps link', async () => {
  const { key } = await app('/key', 'ada')
  const visited = vi.spyOn(globalThis, 'fetch')
  expect(await (await shortcut({ key, text: 'Look: http://bistro.example.com/menu.' })).text()).toBe('Saved to Trips')
  await shortcut({ key, text: 'See https://en.example.org/wiki/Cellar_(wine)' })
  expect(visited).not.toHaveBeenCalled()
  await shortcut({ key, text: `https://bistro.example.com/ and ${text}` })
  expect(await waiting()).toEqual([
    ['https://bistro.example.com/menu', 'https://bistro.example.com/menu'],
    ['https://en.example.org/wiki/Cellar_(wine)', 'https://en.example.org/wiki/Cellar_(wine)'],
    ['https://maps.app.goo.gl/abc?g_st=ic', 'https://www.google.com/maps/place/X/@1,2,3z'],
  ])
})

it('keeps words with no link, and never more than it can use', async () => {
  const { key } = await app('/key', 'ada')
  expect((await shortcut({ key, text: ' Test Cellar, Sometown\nTable for two ' })).status).toBe(200)
  await shortcut({ key, text: 'x'.repeat(9000) })
  const [first, second] = await waiting()
  expect(first).toEqual(['', 'text:Test Cellar, Sometown\nTable for two'])
  expect(second[1]).toHaveLength(4005)
})

it('refuses empty and very short shares, a missing text, and a missing database', async () => {
  const { key } = await app('/key', 'ada')
  for (const nothing of ['', '   ', 'ok']) expect((await shortcut({ key, text: nothing })).status).toBe(400)
  expect((await shortcut({ key })).status).toBe(400)
  expect((await shortcut({ key, text }, {})).status).toBe(503)
  expect(await waiting()).toEqual([])
})

it('keeps the words of a shared confirmation, whatever links it holds', async () => {
  const { key } = await app('/key', 'ada')
  const email = `Your table is booked. ${'We look forward to seeing you. '.repeat(8)} Map: https://maps.app.goo.gl/abc`
  await shortcut({ key, text: email })
  expect((await app('/inbox', 'ada')).items.map((i) => [i.link, i.url])).toEqual([['', `text:${email}`]])
})
